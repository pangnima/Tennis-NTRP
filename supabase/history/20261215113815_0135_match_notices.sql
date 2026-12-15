-- 20261215113815 0135_match_notices
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0135 알림 두 가지 — 「경기 종료」(자동 확정 안내) · 「매칭 변경」 + 「내 알림 기기가 있나」 조회(오너 결정 12-15 밤).
--
-- 1) 경기 종료 `match_ended` — 매칭은 경기 종료 + 24시간에 자동으로 최종 확정된다(0133). 그 시각을 매칭 화면에만 적어 두면
--    보지 않은 사람은 모른다. 경기가 끝난 뒤 첫 점검(pg_cron 30분 주기)에 **참가 회원 전원**(호스트 포함)에게 한 번 알린다.
--    문구의 확정 시각은 앱이 payload의 매칭 스냅샷(일시·길이)에서 만든다(`lib/notifications/labels.ts`). 매칭마다 1번(`match_ended:<id>`).
--    적용 뒤 첫 점검에서는 최근 24시간 안에 끝난 확정 전 매칭이 한 번 받는다.
-- 2) 매칭 변경 `match_updated` — 지금까지 호스트가 일시·코트를 바꿔도 참가자에게 알림이 없었다. **일시·길이(→ when) · 코트 이름·번호(→ court)**가
--    바뀌면 참가 회원에게 알린다(호스트 본인은 `send_notifications`가 뺀다). 제목·메모·비용·정원·공개 여부만 바꾼 것은 알리지 않는다.
--    바뀐 뒤의 일시·코트는 스냅샷이 말하고, payload에는 무엇이 바뀌었는지만 담는다(`changed`). 바뀌기 전 값 · 신청자에게도 ·
--    날짜를 옮긴 뒤 「내일 매칭」 다시 보내기 같은 보완은 ROADMAP 후보다.
-- 3) 둘 다 휴대폰 알림 대상이다(내가 볼 일 — 11 → 13종, 앱 거울 `PUSH_TYPES`). 알림 타입은 17 → 19종.
-- 4) `has_push_subscription()` — 내 계정에 휴대폰 알림을 켠 기기가 하나라도 있나. 매칭룸의 경고문(「알림을 받는 기기가 없습니다」)이 읽는다.
--
-- 배포 순서: DB 먼저(더하기만 하는 변경). 옛 앱은 모르는 타입을 빈 문구로 그리고, 휴대폰 발송은 앱의 `isPushType`이 걸러 건너뛴다.
-- 정확한 알림 목록(언제·누구에게·휴대폰 여부)은 `docs/notifications.md`.

-- ─── 1. 알림 타입 19종 ──────────────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'match_updated', 'match_ended',
    'game_recorded', 'game_updated', 'game_deleted', 'post_commented', 'message_received']));

-- ─── 2. 휴대폰으로도 울리는 타입 13종 ───────────────────────────────────────
create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted',
        'match_updated', 'match_ended');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

-- ─── 3. 예약 작업 — 「경기 종료」 알림을 더한다(나머지는 0133 그대로) ─────────
create or replace function public.run_match_jobs()
returns void language plpgsql security definer set search_path = public as $$
declare
    r record;
    v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
    -- 전날 20:00 KST 이후 — 내일 매칭 참가자 전원(멱등 키로 1회)
    if extract(hour from now() at time zone 'Asia/Seoul') >= 20 then
        for r in select m.id from public.matches m where m.played_at = v_today + 1 and m.confirmed_at is null loop
            perform public.send_notifications(
                (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
                'match_tomorrow', r.id, null, null, '{}'::jsonb, format('match_tomorrow:%s', r.id));
        end loop;
    end if;

    -- 경기가 시작된 매칭의 참가 신청은 사라진다(처리되지 않은 신청이 영영 남지 않게)
    delete from public.match_applications a using public.matches m
    where a.match_id = m.id and public.match_start_at(m) <= now();

    -- 경기 종료(0135) — 끝난 뒤 첫 점검에 참가 회원 전원에게 자동 확정 시각을 알린다(멱등 키로 1회, 확정 전 · 자동 확정 시각 전만)
    for r in
        select m.id from public.matches m
        where m.confirmed_at is null
          and public.match_end_at(m) <= now()
          and public.match_auto_confirm_at(m) > now()
    loop
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
            'match_ended', r.id, null, null, '{}'::jsonb, format('match_ended:%s', r.id));
    end loop;

    -- 자동 확정 — 경기 종료 + 24시간(0133, 점수 있는 게임이 있을 때만, 예정 게임은 지운다)
    for r in
        select m.id from public.matches m
        where m.confirmed_at is null
          and exists (select 1 from public.games g where g.match_id = m.id and jsonb_array_length(g.sets) > 0)
          and public.match_auto_confirm_at(m) <= now()
    loop
        delete from public.games where match_id = r.id and jsonb_array_length(sets) = 0;
        update public.matches set confirmed_at = now() where id = r.id;
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
            'match_confirmed', r.id, null, null, jsonb_build_object('auto', true));
    end loop;

    -- 매칭 밖 게임 — 경기가 끝나고 스코어가 24시간 동안 바뀌지 않으면 잠근다
    update public.games g set locked_at = now()
    where g.match_id is null and g.locked_at is null
      and greatest(public.game_end_at(g), coalesce(g.updated_at, g.created_at)) + interval '24 hours' <= now();
end;
$$;

-- ─── 4. 매칭 수정 — 일시·코트가 바뀌면 「매칭 변경」(나머지는 이전 정의 그대로) ─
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

    -- 매칭 변경(0135) — 일시·길이(when) · 코트 이름·번호(court)가 바뀌었으면 참가 회원에게. 스냅샷은 바뀐 뒤의 값이다
    v_changed := array_remove(array[
        case when p_played_at is distinct from v_match.played_at
                  or p_played_time is distinct from v_match.played_time
                  or coalesce(p_duration_minutes, v_match.duration_minutes) is distinct from v_match.duration_minutes
             then 'when' end,
        case when v_court is distinct from v_match.court_name or v_no is distinct from v_match.court_no
             then 'court' end], null);
    if cardinality(v_changed) > 0 then
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = p_match_id),
            'match_updated', p_match_id, null, v_uid, jsonb_build_object('changed', to_jsonb(v_changed)));
    end if;
end;
$$;

-- ─── 5. 내 계정에 휴대폰 알림 기기가 있나 ─────────────────────────────────────
create or replace function public.has_push_subscription()
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (select 1 from public.push_subscriptions where user_id = (select auth.uid()));
$$;
revoke execute on function public.has_push_subscription() from public, anon;
grant execute on function public.has_push_subscription() to authenticated;

