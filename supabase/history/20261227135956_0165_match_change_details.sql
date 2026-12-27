-- 20261227135956 0165_match_change_details
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-27
-- 0165 매칭 변경 알림 — 전 → 후 값 · 신청 중인 회원 · 예약 알림 다시 잡기 (12-27, N-P1-6)
--
-- 왜: 「매칭 변경」(0135)은 「일시를 바꿨어요」까지만 말했다 — 무엇이 무엇으로 바뀌었는지는 매칭 화면을 열어 지난 기억과 견줘야 했다.
--     신청 중인 회원은 아예 받지 못했고(바뀐 날짜에 못 나오면 신청을 거둬야 한다), 「내일 매칭」 · 「경기 종료」는 매칭당 한 번만 나가게
--     묶여 있어(`dedupe_key = 'match_tomorrow:<id>'` · `'match_ended:<id>'`) 이미 나간 뒤 날짜를 옮기면 새 날짜의 알림이 다시 가지 않았다.
-- 결정: ① 알리는 항목에 **코트비**를 더한다(오너 결정 12-27 — 코트비만 바꿔도 알린다). 제목 · 메모 · 정원 · 공개 범위는 그대로 알리지 않는다
--       ② payload에 **`before`**(바뀐 항목의 옛 값만)를 싣는다. 바뀐 뒤의 일시 · 코트 이름은 `send_notifications`의 스냅샷이 이미 싣고,
--          스냅샷에 없는 두 칸(`courtNo` · `courtFee`)만 바뀐 뒤의 값을 따로 싣는다. 문장은 앱이 만든다(`lib/notifications/match-change.ts`)
--       ③ 받는 사람 = 참가 회원 ∪ **신청 중인 회원**. 비공개로 바꾸는 저장이면 신청은 위에서 이미 정리됐다(`clear_match_applications`)
--       ④ 예약 알림은 **낡은 행을 지워** 다시 잡는다 — 멱등 키는 그대로 둔다(키에 날짜를 넣으면 배포 순간 이미 나간 매칭에 한 번씩
--          더 나가고, 낡은 「내일 매칭」이 목록에 남는다). 날짜가 바뀌면 `match_tomorrow`, 종료 시각(날짜 · 시각 · 길이)이 바뀌면 `match_ended`.
--          `run_match_jobs`는 고치지 않는다 — 그 점검은 원래 지금의 일시를 읽는다
--
-- `update_match`는 0152의 정의를 그대로 옮기고 끝의 알림 부분만 고쳤다(서명 그대로 — 권한은 남는다).
-- 더하기만 하는 변경이다(prod DB 먼저): 옛 앱은 모르는 키를 읽지 않고, `fee`만 바뀐 알림은 「일정을 바꿨어요」로 읽는다.

create or replace function public.update_match(
    p_match_id uuid, p_title text, p_match_type text, p_played_at date, p_played_time time without time zone,
    p_duration_minutes integer, p_surface text, p_court_name text, p_notes text, p_listed boolean,
    p_password text default null, p_court_no text default null, p_court_fee integer default null, p_capacity integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_title text;
    v_court text;
    v_no text := nullif(btrim(p_court_no), '');
    v_capacity integer;
    v_listed boolean;
    v_changed text[];
    v_date_changed boolean;
    v_when_changed boolean;
    v_court_changed boolean;
    v_fee_changed boolean;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id <> v_uid then raise exception 'not_host'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    v_title := public.normalize_match_title(p_title);
    v_court := public.canonical_court_name(p_court_name);
    if v_court is null or char_length(v_court) > 40 then raise exception 'invalid_court'; end if;
    if v_no is not null and char_length(v_no) > 10 then raise exception 'invalid_court_no'; end if;
    if p_court_fee is not null and (p_court_fee < 0 or p_court_fee > 10000000) then raise exception 'invalid_court_fee'; end if;
    v_capacity := coalesce(p_capacity, v_match.capacity);
    if v_capacity < 2 or v_capacity > 50 then raise exception 'invalid_capacity'; end if;
    if v_capacity < public.match_headcount(p_match_id) then
        raise exception 'capacity_below_members';
    end if;
    if p_played_at is null then raise exception 'invalid_played_at'; end if;
    if p_match_type is distinct from v_match.match_type and exists (select 1 from public.games where match_id = p_match_id) then
        raise exception 'match_type_locked';
    end if;
    v_listed := coalesce(p_listed, v_match.is_listed);
    -- (0152) 「클럽 회원만」은 공개 매칭의 한 갈래다 — 비공개로 바꾸면 비밀번호 문이 열려 클럽 밖으로 샌다
    if v_match.club_only and not v_listed then raise exception 'club_match_listed'; end if;

    if not v_listed then
        if v_match.is_listed then
            update public.match_secrets set password_hash = public.hash_match_password(p_password) where match_id = p_match_id;
            perform public.clear_match_applications(p_match_id, v_uid, 'private');
        elsif nullif(p_password, '') is not null then
            update public.match_secrets set password_hash = public.hash_match_password(p_password) where match_id = p_match_id;
        end if;
    elsif not v_match.is_listed then
        update public.match_secrets set password_hash = null where match_id = p_match_id;
    end if;

    update public.matches set
        title = v_title, match_type = p_match_type, played_at = p_played_at, played_time = p_played_time,
        duration_minutes = coalesce(p_duration_minutes, duration_minutes), surface = p_surface,
        court_name = v_court, court_no = v_no, court_fee = p_court_fee, capacity = v_capacity,
        notes = nullif(btrim(p_notes), ''), is_listed = v_listed
    where id = p_match_id;
    update public.games set played_at = p_played_at, played_time = p_played_time, surface = p_surface, court_name = v_court
    where match_id = p_match_id;

    -- (0165) 무엇이 바뀌었나 — 일시 · 길이(when) · 코트 이름 · 번호(court) · 코트비(fee)
    v_date_changed := p_played_at is distinct from v_match.played_at;
    v_when_changed := v_date_changed
        or p_played_time is distinct from v_match.played_time
        or coalesce(p_duration_minutes, v_match.duration_minutes) is distinct from v_match.duration_minutes;
    v_court_changed := v_court is distinct from v_match.court_name or v_no is distinct from v_match.court_no;
    v_fee_changed := p_court_fee is distinct from v_match.court_fee;

    -- (0165) 예약 알림 다시 잡기 — 매칭당 한 번의 멱등 키라, 이미 나간 행을 지워야 새 일시 기준으로 다시 간다(`run_match_jobs`).
    --        낡은 「내일 19:00 매칭」 · 「…에 자동으로 최종 확정돼요」가 목록에 남지도 않는다
    if v_date_changed then
        delete from public.notifications where match_id = p_match_id and type = 'match_tomorrow';
    end if;
    if v_when_changed then
        delete from public.notifications where match_id = p_match_id and type = 'match_ended';
    end if;

    -- 매칭 변경(0135 · 0165) — 참가 회원과 신청 중인 회원에게. 공통 스냅샷은 바뀐 뒤의 값이고, `before`가 바뀐 항목의 옛 값이다
    v_changed := array_remove(array[
        case when v_when_changed then 'when' end,
        case when v_court_changed then 'court' end,
        case when v_fee_changed then 'fee' end], null);
    if cardinality(v_changed) > 0 then
        perform public.send_notifications(
            (select coalesce(array_agg(t.user_id), '{}'::uuid[]) from (
                select user_id from public.match_members where match_id = p_match_id
                union
                select user_id from public.match_applications where match_id = p_match_id) t),
            'match_updated', p_match_id, null, v_uid,
            jsonb_build_object(
                'changed', to_jsonb(v_changed),
                'before', jsonb_strip_nulls(jsonb_build_object(
                    'playedAt', case when v_when_changed then v_match.played_at end,
                    'playedTime', case when v_when_changed then to_char(v_match.played_time, 'HH24:MI') end,
                    'durationMinutes', case when v_when_changed then v_match.duration_minutes end,
                    'courtName', case when v_court_changed then v_match.court_name end,
                    'courtNo', case when v_court_changed then v_match.court_no end,
                    'courtFee', case when v_fee_changed then v_match.court_fee end)))
            || jsonb_strip_nulls(jsonb_build_object(
                'courtNo', case when v_court_changed then v_no end,
                'courtFee', case when v_fee_changed then p_court_fee end)));
    end if;
end;
$$;
