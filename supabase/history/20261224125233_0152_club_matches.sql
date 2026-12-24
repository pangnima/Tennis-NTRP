-- 20261224125233 0152_club_matches
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0152 클럽 매칭 (P8 2단계 — 오너 결정 12-24)
--
-- 왜: 클럽의 정모를 매칭으로 연다. 매칭은 제자리(`matches`)에 살고 클럽 꼬리표만 단다 — 게임 보드 · 정산 · 댓글 · 알림이 그대로 쓰인다.
-- 결정: ① 칸 둘 — `club_id`(꼬리표) · `club_only`(「클럽 회원만」). 「클럽 회원만」은 공개 매칭의 한 갈래다(CHECK: 클럽이 있고 `is_listed`)
--       ② **클럽 회원만 매칭은 클럽 밖 회원에게 행째 보이지 않는다** — `matches_select` 한 곳에서 가린다(쿼리마다 거르면 하나만 빠져도 샌다).
--          **참가자는 클럽을 나가도 계속 읽는다**(`is_match_member`) — 매칭 참가는 매칭의 일이다(내 매칭 · 경기 결과에서 사라지면 안 된다)
--       ③ 클럽 회원은 **신청 없이 바로 참가**한다(선착순 — 클럽에 들어올 때 이미 승인을 거쳤다). 정원 · 모집 마감 · 확정 규칙은 그대로다
--       ④ 호스트의 초대 링크 · 회원 초대 · 비회원 추가 · 비회원 자리 승계는 **고치지 않는다** — 클럽 밖 게스트를 부르는 것은 호스트의 뜻이다
--       ⑤ 만드는 문은 새 겉 함수 `create_club_match`다 — `create_match`의 서명을 바꾸지 않는다(더하기만 하는 변경, 0148 `_once`와 같은 결)
--       ⑥ 「클럽 회원만」은 만든 뒤 바꾸지 않는다(1차). 꼬리표만 단 「전체 공개」 매칭은 보통 공개 매칭이다(신청 → 호스트 승인)
--       ⑦ 클럽 회원만 매칭은 커뮤니티 글에 붙일 수 없다(모두가 읽는 글이다)
--
-- 기존 함수 다섯(`join_match` · `apply_match` · `update_match` · `assert_post_input` · `get_invited_match`)은 지금 정의를 그대로 옮기고
-- `(0152)` 줄만 더했다. 더하기만 하는 변경이다(prod DB 먼저) — 옛 앱은 새 칸을 읽지 않고, 클럽 매칭은 스위치가 켜진 앱만 만든다.

-- ─── 1. 꼬리표 ───────────────────────────────────────────────────────────────
alter table public.matches
    add column club_id   uuid references public.clubs(id),
    add column club_only boolean not null default false;
alter table public.matches
    add constraint matches_club_only_check check (not club_only or (club_id is not null and is_listed));
create index matches_club_idx on public.matches (club_id, played_at desc) where club_id is not null;
comment on column public.matches.club_id is '클럽 매칭의 꼬리표(0152). null = 클럽과 무관한 매칭. 클럽은 지워지지 않는다(닫힐 뿐이다).';
comment on column public.matches.club_only is '「클럽 회원만」(0152) — 클럽 회원과 참가자만 읽고, 클럽 회원은 신청 없이 바로 참가한다. 만든 뒤 바꾸지 않는다.';

-- ─── 2. 가시성 — 정책 한 곳 + 명단 · 게임의 문 ────────────────────────────────
-- 싼 식이 먼저다: 대부분의 행은 `not club_only`에서 끝난다. `my_club_ids()`는 `(select …)`라 문장마다 한 번만 돈다(InitPlan)
alter policy matches_select on public.matches
    using (not club_only
           or club_id = any((select public.my_club_ids())::uuid[])
           or public.is_match_member(id));

-- 명단 · 게임 · 수정 기록의 문(0096 · 0099) — 공개 매칭이어도 클럽 회원만 매칭이면 클럽 회원에게만
create or replace function public.can_see_match(p_match_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1 from public.matches m
        where m.id = p_match_id
          and (public.is_match_member(m.id)
               or (m.is_listed and (not m.club_only or m.club_id = any(public.my_club_ids())))));
$$;

-- ─── 3. 만들기 — 새 겉 함수 ─────────────────────────────────────────────────
-- 클럽 회원 누구나 연다. p_club_only = true(기본) 「클럽 회원만」 / false 「전체 공개」 + 꼬리표.
-- 알림 `club_match`는 배열로 **한 번** 보낸다(푸시 트리거가 문장마다 한 번 돈다 — 회원마다 부르면 200번이 된다).
-- 받는 사람 = 호스트 · 이미 초대된 회원(`match_added`를 받았다)을 뺀 클럽 회원
create or replace function public.create_club_match(
    p_club_id uuid, p_club_only boolean, p_title text, p_match_type text, p_played_at date, p_played_time time,
    p_duration_minutes integer, p_surface text, p_court_name text, p_notes text,
    p_invitee_ids uuid[] default '{}', p_court_no text default null, p_court_fee integer default null, p_capacity integer default null)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'member');   -- 클럽 회원이 아니면 `club_not_found`
    v_uid uuid := auth.uid();
    v_id uuid;
begin
    perform public.throttle_hit('club_match', 10, interval '1 day');
    v_id := public.create_match(p_title, p_match_type, p_played_at, p_played_time, p_duration_minutes, p_surface, p_court_name, p_notes,
                                true, p_invitee_ids, null, p_court_no, p_court_fee, p_capacity);
    update public.matches set club_id = p_club_id, club_only = coalesce(p_club_only, true) where id = v_id;
    perform public.send_notifications(
        array(select cm.user_id from public.club_members cm
              where cm.club_id = p_club_id and cm.user_id <> v_uid
                and not exists (select 1 from public.match_members mm where mm.match_id = v_id and mm.user_id = cm.user_id)),
        'club_match', v_id, null, v_uid, public.club_payload(p_club_id));
    return v_id;
end;
$$;
revoke execute on function public.create_club_match(uuid, boolean, text, text, date, time, integer, text, text, text, uuid[], text, integer, integer) from public, anon;
grant execute on function public.create_club_match(uuid, boolean, text, text, date, time, integer, text, text, text, uuid[], text, integer, integer) to authenticated;

-- ─── 4. 참가 — 클럽 회원은 바로(0104의 정의 + 두 곳) ─────────────────────────
create or replace function public.join_match(p_match_id uuid default null, p_token text default null, p_password text default null)
returns jsonb
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_hash text;
    v_ok boolean := false;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    if p_token is not null then
        select m.* into v_match from public.match_secrets s join public.matches m on m.id = s.match_id
        where s.invite_token = p_token and (p_match_id is null or m.id = p_match_id);
        if not found then raise exception 'invalid_invite_token'; end if;
        v_ok := true;
    else
        select * into v_match from public.matches where id = p_match_id;
        if not found then raise exception 'match_not_found'; end if;
        -- (0152) 클럽 회원만 매칭은 클럽 밖 회원에게 없는 매칭이다. 호스트가 부른 참가자는 바로 아래에서 조용히 통과한다
        if v_match.club_only and not public.is_match_member(v_match.id)
           and not (v_match.club_id = any(public.my_club_ids())) then
            raise exception 'match_not_found';
        end if;
    end if;

    if exists (select 1 from public.match_members where match_id = v_match.id and user_id = v_uid) then
        return jsonb_build_object('status', 'joined', 'matchId', v_match.id);   -- 이미 참가 중이면 조용히 통과
    end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    if v_match.closed_at is not null then raise exception 'recruitment_closed'; end if;

    -- (0152) 클럽 회원만 매칭 — 여기까지 온 사람은 클럽 회원이다. 신청 · 비밀번호 없이 바로 참가한다(선착순)
    if not v_ok and not v_match.club_only then
        if v_match.is_listed then raise exception 'use_application'; end if;
        perform public.throttle_hit('join_password', 10, interval '10 minutes');
        select password_hash into v_hash from public.match_secrets where match_id = v_match.id;
        if v_hash is null or p_password is null or crypt(p_password, v_hash) <> v_hash then
            return jsonb_build_object('status', 'wrong_password', 'matchId', v_match.id);
        end if;
    end if;

    -- 비밀번호가 맞은 뒤에 본다 — 비밀번호를 모르는 사람에게 인원을 흘리지 않는다. 같은 자리를 둘이 잡지 않게 매칭을 잠근다
    perform 1 from public.matches where id = v_match.id for update;
    if public.match_is_full(v_match.id) then raise exception 'match_full'; end if;

    insert into public.match_members (match_id, user_id) values (v_match.id, v_uid) on conflict do nothing;
    delete from public.match_applications where match_id = v_match.id and user_id = v_uid;
    perform public.send_notifications(array[v_match.host_id], 'match_joined', v_match.id, null, v_uid);
    return jsonb_build_object('status', 'joined', 'matchId', v_match.id);
end;
$$;

-- 참가 신청(0104의 정의 + 한 곳) — 클럽 회원만 매칭에는 신청이 없다
create or replace function public.apply_match(p_match_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if not v_match.is_listed then raise exception 'match_private'; end if;
    if exists (select 1 from public.match_members where match_id = p_match_id and user_id = v_uid) then return; end if;
    -- (0152) 클럽 회원만 매칭에는 신청이 없다 — 클럽 회원은 `join_match`로 바로 참가하고, 클럽 밖 회원에게는 없는 매칭이다
    if v_match.club_only then
        if v_match.club_id = any(public.my_club_ids()) then raise exception 'club_match_direct'; end if;
        raise exception 'match_not_found';
    end if;
    if v_match.closed_at is not null then raise exception 'recruitment_closed'; end if;
    if v_match.confirmed_at is not null or public.match_start_at(v_match) <= now() then raise exception 'application_closed'; end if;
    if public.match_is_full(p_match_id) then raise exception 'match_full'; end if;
    insert into public.match_applications (match_id, user_id) values (p_match_id, v_uid) on conflict do nothing;
    if found then
        perform public.send_notifications(array[v_match.host_id], 'match_applied', p_match_id, null, v_uid);
    end if;
end;
$$;

-- ─── 5. 수정 — 「클럽 회원만」은 비공개로 바꿀 수 없다(0135의 정의 + 한 곳) ──────────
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

-- ─── 6. 커뮤니티 글에 붙이기 — 클럽 회원만 매칭은 붙이지 않는다(0126의 정의 + 한 줄) ──
create or replace function public.assert_post_input(
    p_uid uuid, p_category text, p_title text, p_body text, p_match_id uuid, p_keep_match uuid default null
)
returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
    if p_category is null or p_category not in ('free', 'sub', 'recruit', 'request', 'notice') then
        raise exception 'invalid_post_category';
    end if;
    if p_category = 'notice' and not public.is_admin() then raise exception 'not_admin'; end if;
    if char_length(btrim(coalesce(p_title, ''))) not between 1 and 60 then raise exception 'invalid_post_title'; end if;
    if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then raise exception 'invalid_post_body'; end if;
    if p_match_id is not null then
        if p_category not in ('sub', 'recruit') then raise exception 'post_match_not_allowed'; end if;
        if p_match_id is distinct from p_keep_match and not exists (
            select 1 from public.matches m
            where m.id = p_match_id and m.host_id = p_uid and m.confirmed_at is null
              and not m.club_only   -- (0152) 클럽 회원만 매칭은 모두가 읽는 글에 붙이지 않는다
        ) then
            raise exception 'post_match_not_allowed';
        end if;
    end if;
end;
$$;

-- ─── 7. 초대 링크로 읽는 매칭 — 새 칸 둘을 빼고 준다(0109의 정의 + 한 곳) ───────────
create or replace function public.get_invited_match(p_token text, p_guest_id uuid default null)
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
    v_match public.matches;
begin
    select m.* into v_match from public.match_secrets s join public.matches m on m.id = s.match_id where s.invite_token = p_token;
    if not found then return null; end if;
    if public.match_end_at(v_match) + interval '7 days' < now() then return null; end if;
    return jsonb_strip_nulls(jsonb_build_object(
        -- 등록한 기기가 들고 온 비회원 id가 이 매칭의 것이면 그 사람의 선수 키(빼졌거나 남의 값이면 없다)
        'meKey', (select 'guest:' || g.name from public.match_guests g where g.id = p_guest_id and g.match_id = v_match.id)))
    || jsonb_build_object(
        'match', to_jsonb(v_match) - 'host_id' - 'club_id' - 'club_only',   -- (0152) 클럽 꼬리표는 초대 화면(비로그인)에 싣지 않는다
        'hostName', (select u.name from public.users u where u.id = v_match.host_id),
        'roster', coalesce((
            select jsonb_agg(r.j order by r.ord, r.at) from (
                select jsonb_build_object(
                           'key', substr(md5(v_match.id::text || mm.user_id::text), 1, 12), 'name', u.name, 'gender', u.gender,
                           'kind', case when mm.role = 'host' then 'host' else 'member' end, 'deleted', (u.deleted_at is not null)) as j,
                       case when mm.role = 'host' then 0 else 1 end as ord, mm.joined_at as at
                from public.match_members mm join public.users u on u.id = mm.user_id
                where mm.match_id = v_match.id
                union all
                select jsonb_build_object('key', 'guest:' || g.name, 'name', g.name, 'gender', g.gender, 'kind', 'guest', 'deleted', false),
                       2, g.created_at
                from public.match_guests g where g.match_id = v_match.id
            ) r), '[]'::jsonb),
        'games', coalesce((
            select jsonb_agg(jsonb_build_object(
                'sets', g.sets,
                'players', (
                    select jsonb_agg(jsonb_build_object(
                        'team', p.team, 'slot', p.slot, 'member', (p.user_id is not null),
                        'key', case when p.user_id is null then 'guest:' || p.name
                                    else substr(md5(v_match.id::text || p.user_id::text), 1, 12) end,
                        'name', p.name, 'gender', coalesce(p.gender, pu.gender)) order by p.team, p.slot)
                    from public.game_players p left join public.users pu on pu.id = p.user_id
                    where p.game_id = g.id)
            ) order by g.created_at)
            from public.games g where g.match_id = v_match.id), '[]'::jsonb)
    );
end;
$$;

