-- 20261225082235 0159_club_logo_and_mute
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-25
-- 0159 — 클럽 2차: 클럽 랭킹 · 로고 · 알림 끄기 (오너 결정 12-25)
--
-- 결정: ① **클럽 랭킹** = 클럽 회원끼리의 순위. 「전체」는 전체 랭킹과 같은 규칙(티어 · 점수 순, 5게임 이상), 「이번 달」은
--          그달에 친 게임의 **승 → 승률 → 게임 수** 순(1게임 이상). 세는 게임은 **그 회원이 친 모든 게임**이다(클럽 매칭만이 아니다 —
--          클럽 꼬리표가 붙은 게임만 세면 직접 기록 · 공개 매칭이 빠져 「같은 회원인데 화면마다 전적이 다르다」가 된다).
--          통계를 비공개로 둔 회원은 오르지 않는다(전체 랭킹과 같다). 클럽 회원만 읽는다.
--       ② **클럽 로고** = 클럽장만 올리고 지운다. 파일은 공개 버킷 `club-logos`(2MB · webp · png · jpeg)의 `<클럽 id>/<uuid>.<확장자>`,
--          클럽 행에는 **경로**만 적는다(`logo_path` — 주소는 앱이 만든다). 로고는 클럽 찾기 · 초대 카드에도 보이는 그림이라
--          누구나 읽는다(공개 버킷) — 그래서 신고 스냅샷에도 경로를 싣는다.
--       ③ **클럽 알림 끄기** = 회원마다 클럽마다. 끄면 「클럽 새 매칭」 · 「클럽 새 공지」를 받지 않는다. 가입 신청(클럽장 · 운영진) ·
--          내 자격이 바뀐 것은 끄지 않는다(내가 볼 일이다). 끈 사실은 **본인만 안다** — `club_members`는 같은 클럽 회원에게 행째
--          읽히므로 새 칸은 컬럼 권한으로 닫고 내 값은 RPC로 읽는다(`users`의 이메일과 같은 방식).
-- 테이블은 늘지 않는다(40개). 알림 타입도 그대로다(26종). 더하기만 하는 변경(prod DB 먼저) —
-- ⚠ 단 `club_members`의 SELECT를 컬럼 권한으로 바꾼다: 지금 앱은 `club_id · user_id · role · joined_at`만 읽어 옛 앱도 그대로 돈다.

-- ─── 1. 칸 ───────────────────────────────────────────────────────────────────
alter table public.clubs
    add column logo_path text
    constraint clubs_logo_path_shape check (
        logo_path is null
        or logo_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$'));
comment on column public.clubs.logo_path is '클럽 로고의 경로(0159) — 공개 버킷 club-logos의 「<클럽 id>/<uuid>.webp|jpg|png」. null = 로고 없음(이름 첫 글자). 쓰기는 set_club_logo(클럽장만).';

alter table public.club_members
    add column muted_notifications boolean not null default false;
comment on column public.club_members.muted_notifications is '이 클럽의 알림 끄기(0159) — 켜면 club_match · club_notice를 받지 않는다. 본인만 안다: SELECT 권한이 없다(get_my_club_mute로 읽는다).';

-- 같은 클럽 회원이 남의 끄기 설정을 읽지 못하게 — 표 전체 SELECT를 걷고 지금 쓰는 네 칸만 연다(RLS는 행만 가른다)
revoke select on public.club_members from authenticated;
grant select (club_id, user_id, role, joined_at) on public.club_members to authenticated;

-- ─── 2. 클럽 랭킹 ────────────────────────────────────────────────────────────
-- `get_member_rankings`(0123)와 같은 열. 클럽 회원이 아니면 0줄(내 클럽인지는 `my_club_ids`가 본다).
-- p_since가 없으면 티어 순, 있으면 그날부터의 게임으로 승 → 승률 → 게임 수 순(동률은 티어 순이 잇는다).
create or replace function public.get_club_rankings(
    p_club_id uuid, p_kind text default 'all', p_since date default null, p_min_games integer default 5)
returns table(user_id uuid, name text, nickname text, profile_image text, rating numeric, step smallint, games integer, wins integer, losses integer)
language sql stable security definer
set search_path = public
as $$
    with tally as (
        select p.user_id,
               count(*)::int as games,
               count(*) filter (where (p.team = 1 and (s->>'t1')::int > (s->>'t2')::int)
                                   or (p.team = 2 and (s->>'t2')::int > (s->>'t1')::int))::int as wins,
               count(*) filter (where (p.team = 1 and (s->>'t1')::int < (s->>'t2')::int)
                                   or (p.team = 2 and (s->>'t2')::int < (s->>'t1')::int))::int as losses
        from public.club_members cm
        join public.game_players p on p.user_id = cm.user_id
        join public.games g on g.id = p.game_id
        cross join lateral jsonb_array_elements(g.sets) s
        where cm.club_id = p_club_id
          and p_club_id = any (public.my_club_ids())
          and (p_since is null or g.played_at >= p_since)
          and (p_kind = 'all' or (p_kind = 'singles' and g.match_type = 'singles') or (p_kind = 'doubles' and g.match_type <> 'singles'))
        group by p.user_id
    )
    select u.id, u.name, u.nickname, u.profile_image, coalesce(u.personal_ntrp, u.ntrp) as rating, u.personal_step as step,
           t.games, t.wins, t.losses
    from tally t join public.users u on u.id = t.user_id
    where u.deleted_at is null and not u.stats_hidden
      and t.games >= greatest(coalesce(p_min_games, 0), 0)
    order by case when p_since is not null then t.wins end desc nulls last,
             case when p_since is not null then t.wins::numeric / nullif(t.wins + t.losses, 0) end desc nulls last,
             case when p_since is not null then t.games end desc nulls last,
             u.personal_step desc nulls last, coalesce(u.personal_ntrp, u.ntrp) desc nulls last, t.wins desc, t.games desc, u.created_at
    limit 200;
$$;
revoke execute on function public.get_club_rankings(uuid, text, date, integer) from public, anon;
grant execute on function public.get_club_rankings(uuid, text, date, integer) to authenticated;

-- ─── 3. 로고 — 버킷 · 정책 · 정하기 ──────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-logos', 'club-logos', true, 2097152, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

-- 이 경로가 내가 클럽장인 클럽의 폴더인가 — 정책식이 읽는다. 폴더 이름이 uuid 모양일 때만 캐스팅한다(아니면 false)
create or replace function public.is_club_logo_owner(p_name text)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select case
        when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$' then exists (
            select 1 from public.club_members cm
            where cm.club_id = split_part(p_name, '/', 1)::uuid and cm.user_id = (select auth.uid()) and cm.role = 'owner')
        else false
    end;
$$;
revoke execute on function public.is_club_logo_owner(text) from public, anon;
grant execute on function public.is_club_logo_owner(text) to authenticated;

-- 올리기 · 지우기 = 그 클럽의 클럽장만. 읽기 정책은 지울 때(Storage가 지울 파일을 먼저 읽는다) 쓰인다 —
-- 공개 버킷의 내려받기는 정책을 보지 않고, 버킷 전체를 여는 읽기 정책은 두지 않는다(목록이 열린다)
create policy "club_logos_insert" on storage.objects for insert to authenticated
    with check (bucket_id = 'club-logos' and public.is_club_logo_owner(name));
create policy "club_logos_delete" on storage.objects for delete to authenticated
    using (bucket_id = 'club-logos' and public.is_club_logo_owner(name));
create policy "club_logos_select" on storage.objects for select to authenticated
    using (bucket_id = 'club-logos' and public.is_club_logo_owner(name));

-- 로고 정하기 — 클럽장만. p_path = null이면 로고를 뗀다. **예전 경로를 돌려준다**(앱이 그 파일을 지운다 — 0142와 같은 결).
-- 경로는 이 클럽 폴더의 실제 파일이어야 한다(`invalid_logo_path`).
create or replace function public.set_club_logo(p_club_id uuid, p_path text)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'owner');   -- 없는 클럽 `club_not_found` · 클럽장이 아니면 `club_forbidden`
    v_old text;
begin
    perform public.throttle_hit('club_logo', 20, interval '1 hour');
    if p_path is not null then
        if p_path !~ ('^' || p_club_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$')
           or not exists (select 1 from storage.objects o where o.bucket_id = 'club-logos' and o.name = p_path) then
            raise exception 'invalid_logo_path';
        end if;
    end if;
    select c.logo_path into v_old from public.clubs c where c.id = p_club_id;
    update public.clubs set logo_path = p_path, updated_at = now() where id = p_club_id;
    return case when v_old is distinct from p_path then v_old end;
end;
$$;
revoke execute on function public.set_club_logo(uuid, text) from public, anon;
grant execute on function public.set_club_logo(uuid, text) to authenticated;

-- 초대 카드에도 로고 — 0151의 정의 + `logoPath`
create or replace function public.get_invited_club(p_token text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
    select jsonb_strip_nulls(jsonb_build_object(
        'id', case when (select auth.uid()) is not null then c.id end,
        'name', c.name, 'intro', c.intro, 'region', c.region, 'logoPath', c.logo_path,
        'memberCount', c.member_count, 'full', c.member_count >= 200,
        'joined', exists (select 1 from public.club_members cm where cm.club_id = c.id and cm.user_id = (select auth.uid()))))
    from public.club_secrets s join public.clubs c on c.id = s.club_id
    where s.invite_token = p_token and c.closed_at is null and c.hidden_at is null;
$$;
revoke execute on function public.get_invited_club(text) from public;
grant execute on function public.get_invited_club(text) to anon, authenticated;

-- 신고 스냅샷에도 로고 경로 — 0155의 정의 + 클럽 갈래의 `logoPath`(관리자가 신고 시점의 그림을 본다)
create or replace function public.report_target(p_kind text, p_target_id uuid)
returns table(author_id uuid, snapshot jsonb)
language sql stable security definer
set search_path = public
as $$
    select p.author_id, jsonb_strip_nulls(jsonb_build_object(
        'title', p.title, 'body', b.body, 'category', p.category, 'postId', p.id,
        'imageCount', nullif(p.image_count, 0),
        'clubId', p.club_id, 'clubName', cl.name,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.posts p
    left join public.post_bodies b on b.post_id = p.id
    left join public.clubs cl on cl.id = p.club_id
    left join public.users u on u.id = p.author_id
    where p_kind = 'post' and p.id = p_target_id
    union all
    select c.author_id, jsonb_strip_nulls(jsonb_build_object(
        'body', c.body, 'postId', c.post_id, 'title', p.title,
        'clubId', p.club_id, 'clubName', cl.name,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.post_comments c
    join public.posts p on p.id = c.post_id
    left join public.clubs cl on cl.id = p.club_id
    left join public.users u on u.id = c.author_id
    where p_kind = 'post_comment' and c.id = p_target_id
    union all
    select m.sender_id, jsonb_strip_nulls(jsonb_build_object(
        'body', m.body, 'authorName', u.name, 'authorNickname', u.nickname))
    from public.messages m
    left join public.users u on u.id = m.sender_id
    where p_kind = 'message' and m.id = p_target_id
    union all
    select o.user_id, jsonb_strip_nulls(jsonb_build_object(
        'title', c.name, 'body', nullif(btrim(coalesce(c.intro, '')), ''), 'clubId', c.id,
        'region', c.region, 'memberCount', c.member_count, 'logoPath', c.logo_path,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.clubs c
    left join public.club_members o on o.club_id = c.id and o.role = 'owner'
    left join public.users u on u.id = o.user_id
    where p_kind = 'club' and c.id = p_target_id and c.closed_at is null;
$$;
revoke execute on function public.report_target(text, uuid) from public, anon, authenticated;

-- ─── 4. 알림 끄기 ────────────────────────────────────────────────────────────
-- 내 값 읽기 — 클럽 회원이 아니면 false(없는 클럽과 가르지 않는다)
create or replace function public.get_my_club_mute(p_club_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select coalesce((
        select cm.muted_notifications from public.club_members cm
        where cm.club_id = p_club_id and cm.user_id = (select auth.uid())), false);
$$;
revoke execute on function public.get_my_club_mute(uuid) from public, anon;
grant execute on function public.get_my_club_mute(uuid) to authenticated;

-- 끄기 · 켜기 — 클럽 회원 누구나 제 것만. 아무에게도 알리지 않는다
create or replace function public.set_club_muted(p_club_id uuid, p_muted boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'member');   -- 클럽 회원이 아니면 `club_not_found`
begin
    perform public.throttle_hit('club_mute', 30, interval '1 hour');
    update public.club_members set muted_notifications = coalesce(p_muted, false)
    where club_id = p_club_id and user_id = auth.uid();
end;
$$;
revoke execute on function public.set_club_muted(uuid, boolean) from public, anon;
grant execute on function public.set_club_muted(uuid, boolean) to authenticated;

-- 「클럽 새 매칭」 — 0152의 정의 + 받는 사람에서 알림을 끈 회원을 뺀다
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
                and not cm.muted_notifications   -- (0159) 이 클럽의 알림을 끈 회원
                and not exists (select 1 from public.match_members mm where mm.match_id = v_id and mm.user_id = cm.user_id)),
        'club_match', v_id, null, v_uid, public.club_payload(p_club_id));
    return v_id;
end;
$$;
revoke execute on function public.create_club_match(uuid, boolean, text, text, date, time, integer, text, text, text, uuid[], text, integer, integer) from public, anon;
grant execute on function public.create_club_match(uuid, boolean, text, text, date, time, integer, text, text, text, uuid[], text, integer, integer) to authenticated;

-- 「클럽 새 공지」 — 0153의 정의 + 같은 한 줄
create or replace function public.create_club_post(p_club_id uuid, p_category text, p_title text, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'member');   -- 클럽 회원이 아니면 `club_not_found`
    v_uid uuid := auth.uid();
    v_id uuid;
begin
    if p_category is null or p_category not in ('free', 'notice') then raise exception 'invalid_post_category'; end if;
    if p_category = 'notice' and v_role = 'member' then raise exception 'club_forbidden'; end if;
    perform public.assert_post_input(v_uid, 'free', p_title, p_body, null, null);
    perform public.throttle_hit('post_create', 5, interval '10 minutes');
    if p_category = 'notice' then perform public.throttle_hit('club_notice', 5, interval '1 day'); end if;

    insert into public.posts (author_id, category, title, club_id)
    values (v_uid, p_category, btrim(p_title), p_club_id)
    returning id into v_id;
    insert into public.post_bodies (post_id, body) values (v_id, btrim(p_body));

    if p_category = 'notice' then
        perform public.send_notifications(
            array(select cm.user_id from public.club_members cm
                  where cm.club_id = p_club_id and cm.user_id <> v_uid
                    and not cm.muted_notifications),   -- (0159) 이 클럽의 알림을 끈 회원
            'club_notice', null, null, v_uid,
            public.club_payload(p_club_id) || jsonb_build_object('postId', v_id, 'postTitle', btrim(p_title)),
            'club_notice:' || v_id);
    end if;
    return v_id;
end;
$$;
revoke execute on function public.create_club_post(uuid, text, text, text) from public, anon;
grant execute on function public.create_club_post(uuid, text, text, text) to authenticated;

