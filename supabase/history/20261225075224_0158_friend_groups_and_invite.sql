-- 20261225075224 0158_friend_groups_and_invite
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-25
-- 0158 친구 초대 링크 + 친구 그룹 (12-25, 오너 결정)
--
-- 왜: ① 친구는 요청 → 맺기 두 걸음이라 단톡방의 여러 사람과 한 번에 친구가 되기 어렵다 — 링크 하나를 건네고 연 사람이 [친구 맺기]를 누르면
--        바로 서로 친구가 되게 한다(클럽 초대 링크와 같은 결 — 링크를 건넨 것이 내 뜻이다)
--     ② 친구가 늘면 매칭에 부를 사람을 매번 하나씩 고른다 — 「화요 모임」 같은 묶음을 만들어 한 번에 고른다
-- 결정: ① 초대 링크 = 회원당 토큰 하나(`friend_invite_tokens` — null = 꺼짐, 다시 만들면 옛 링크는 무효. 정책 0개, `club_secrets`와 같다).
--          처음에는 꺼져 있다(행 없음) — 켜는 것은 본인의 [링크 만들기]
--       ② 링크는 **로그인한 회원만** 연다(비로그인은 로그인 뒤 그 주소로 돌아온다 — 앱의 보호 경로). 보이는 것은 주인의 이름 · 닉네임 · 사진뿐
--       ③ 링크로 맺기는 **「친구 요청 받기」 스위치(0147)와 무관**하다 — 스위치는 모르는 사람의 요청을 막는 것이고 링크는 내가 건넨 초대다.
--          끄는 손은 링크의 [끄기]. 차단 · 탈퇴는 그대로 막는다(없는 링크와 가르지 않는다 — `friend_invite_not_found` 하나)
--       ④ 알림 타입을 늘리지 않는다 — 주인에게 기존 `friend_accepted`(「친구가 됐습니다」)
--       ⑤ 그룹 = **주인만 보는** 묶음(N:M — 한 친구가 여러 그룹에). 친구에게도 보이지 않고 알리지 않는다. 20개까지, 이름 1~20자(한 사람 안에서 유일)
--       ⑥ 친구가 아니게 되면 그룹에서도 빠진다 — 친구 해제 · 차단 · 탈퇴가 모두 `friendships` 행을 지우므로 **그 테이블의 AFTER DELETE 트리거 한 곳**에서 정리한다
--
-- 더하기만 하는 변경이다(prod DB 먼저). 고친 기존 함수는 `purge_friends_on_withdrawal` 하나(탈퇴한 사람의 그룹 · 토큰 삭제를 더했다).

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.friend_invite_tokens (
    user_id uuid primary key references public.users(id) on delete cascade,
    token text unique,
    rotated_at timestamptz not null default now()
);
comment on table public.friend_invite_tokens is '친구 초대 링크의 토큰(0158). 회원당 한 행 — token null = 꺼짐, 다시 만들면 옛 링크는 무효. 정책 0개 — RPC 전용.';

create table public.friend_groups (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references public.users(id) on delete cascade,
    name text not null,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    constraint friend_groups_name_check check (char_length(name) between 1 and 20)
);
comment on table public.friend_groups is '친구 그룹(0158). 주인만 보는 친구 묶음 — 한 사람 20개까지, 이름은 한 사람 안에서 유일(대소문자 무시). 쓰기는 RPC 전용.';
create unique index friend_groups_owner_name_key on public.friend_groups (owner_id, lower(name));
create index friend_groups_owner_idx on public.friend_groups (owner_id, sort_order, created_at);

-- `owner_id`를 함께 둔다 — 정책식이 `friend_groups`를 다시 읽지 않고, 친구가 끊길 때의 정리가 한 문장이다(쓰기는 RPC뿐이라 어긋나지 않는다)
create table public.friend_group_members (
    group_id uuid not null references public.friend_groups(id) on delete cascade,
    friend_id uuid not null references public.users(id) on delete cascade,
    owner_id uuid not null references public.users(id) on delete cascade,
    added_at timestamptz not null default now(),
    primary key (group_id, friend_id)
);
comment on table public.friend_group_members is '친구 그룹의 소속(0158). 행이 있으면 그 그룹에 든 친구 — 한 친구가 여러 그룹에 든다. 친구가 아니게 되면 트리거가 지운다. 주인만 읽는다. 쓰기는 RPC 전용.';
create index friend_group_members_owner_friend_idx on public.friend_group_members (owner_id, friend_id);

alter table public.friend_invite_tokens enable row level security;
alter table public.friend_groups enable row level security;
alter table public.friend_group_members enable row level security;
create policy friend_groups_select on public.friend_groups
    for select to authenticated using (owner_id = (select auth.uid()));
create policy friend_group_members_select on public.friend_group_members
    for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.friend_invite_tokens, public.friend_groups, public.friend_group_members from anon, authenticated;
grant select on public.friend_groups, public.friend_group_members to authenticated;

-- ─── 2. 초대 링크 ────────────────────────────────────────────────────────────
-- 내 링크의 토큰 — 꺼져 있으면(행이 없어도) null
create or replace function public.get_my_friend_invite()
returns text
language plpgsql stable security definer
set search_path = public
as $$
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    return (select t.token from public.friend_invite_tokens t where t.user_id = auth.uid());
end;
$$;
revoke execute on function public.get_my_friend_invite() from public, anon;
grant execute on function public.get_my_friend_invite() to authenticated;

-- 링크 만들기 · 다시 만들기(p_enabled = true — 옛 링크는 무효) · 끄기(false). 지금의 토큰을 돌려준다
create or replace function public.set_my_friend_invite(p_enabled boolean)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_token text;
begin
    perform public.throttle_hit('friend_invite_manage', 30, interval '1 hour');
    insert into public.friend_invite_tokens (user_id, token)
    values (v_uid, case when coalesce(p_enabled, false) then replace(gen_random_uuid()::text, '-', '') end)
    on conflict (user_id) do update set token = excluded.token, rotated_at = now()
    returning token into v_token;
    return v_token;
end;
$$;
revoke execute on function public.set_my_friend_invite(boolean) from public, anon;
grant execute on function public.set_my_friend_invite(boolean) to authenticated;

-- 링크로 읽는 주인 — **로그인한 회원만**. 이름은 그대로 준다(앱이 서버에서 가린다 — `search_friends_candidates`와 같다).
-- `state` = `self`(내 링크) · `friends`(이미 친구) · `open`(맺을 수 있다). 없는 · 꺼진 링크 · 탈퇴한 주인 · 차단한 사이는 null 하나
create or replace function public.get_friend_invite(p_token text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
    select jsonb_strip_nulls(jsonb_build_object(
        'userId', u.id, 'name', u.name, 'nickname', u.nickname, 'profileImage', u.profile_image,
        'state', case
            when u.id = (select auth.uid()) then 'self'
            when exists (select 1 from public.friendships f
                         where f.user_low = least((select auth.uid()), u.id) and f.user_high = greatest((select auth.uid()), u.id)) then 'friends'
            else 'open' end))
    from public.friend_invite_tokens t join public.users u on u.id = t.user_id
    where (select auth.uid()) is not null
      and p_token is not null and t.token = p_token
      and u.deleted_at is null
      and not exists (
          select 1 from public.user_blocks b
          where (b.blocker_id = (select auth.uid()) and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = (select auth.uid())));
$$;
revoke execute on function public.get_friend_invite(text) from public, anon;
grant execute on function public.get_friend_invite(text) to authenticated;

-- 링크로 친구 맺기 — 요청 · 승인 없이 바로 서로 친구. 주인의 id를 돌려준다(이미 친구면 조용히 통과).
-- 오가던 요청은 함께 지워진다(`link_friends`). 상한은 양쪽 모두 본다 — 주인이 가득 찼으면 `friend_peer_limit`
create or replace function public.accept_friend_invite(p_token text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_owner uuid;
begin
    select t.user_id into v_owner from public.friend_invite_tokens t where p_token is not null and t.token = p_token;
    if v_owner is null then raise exception 'friend_invite_not_found'; end if;
    if v_owner = v_uid then raise exception 'friend_self'; end if;
    if not public.is_active_member(v_owner) or exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = v_uid and b.blocked_id = v_owner) or (b.blocker_id = v_owner and b.blocked_id = v_uid)
    ) then
        raise exception 'friend_invite_not_found';   -- 차단 · 탈퇴를 없는 링크와 가르지 않는다
    end if;
    if exists (select 1 from public.friendships f where f.user_low = least(v_uid, v_owner) and f.user_high = greatest(v_uid, v_owner)) then
        return v_owner;
    end if;
    if (select count(*) from public.friendships f where f.user_low = v_uid or f.user_high = v_uid) >= 300 then
        raise exception 'friend_limit';
    end if;
    if (select count(*) from public.friendships f where f.user_low = v_owner or f.user_high = v_owner) >= 300 then
        raise exception 'friend_peer_limit';
    end if;
    perform public.throttle_hit('friend_invite_accept', 30, interval '1 day');

    perform public.link_friends(v_uid, v_owner);
    perform public.send_notifications(array[v_owner], 'friend_accepted', null, null, v_uid);
    return v_owner;
end;
$$;
revoke execute on function public.accept_friend_invite(text) from public, anon;
grant execute on function public.accept_friend_invite(text) to authenticated;

-- ─── 3. 그룹 ─────────────────────────────────────────────────────────────────
-- 이름 다듬기 — 앞뒤 공백을 떼고 연속 공백을 하나로. 1~20자가 아니면 `invalid_friend_group_name`
create or replace function public.friend_group_name(p_name text)
returns text
language plpgsql immutable
set search_path = public
as $$
declare
    v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
    if char_length(v_name) not between 1 and 20 then raise exception 'invalid_friend_group_name'; end if;
    return v_name;
end;
$$;
revoke execute on function public.friend_group_name(text) from public, anon, authenticated;

-- 자격은 한 곳 — 없는 것과 남의 것을 가르지 않는다(`lock_my_racket`과 같다)
create or replace function public.lock_my_friend_group(p_group_id uuid)
returns public.friend_groups
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_group public.friend_groups;
begin
    select * into v_group from public.friend_groups where id = p_group_id and owner_id = v_uid for update;
    if not found then raise exception 'friend_group_not_found'; end if;
    return v_group;
end;
$$;
revoke execute on function public.lock_my_friend_group(uuid) from public, anon, authenticated;

create or replace function public.create_friend_group(p_name text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_name text := public.friend_group_name(p_name);
    v_id uuid;
begin
    -- 같은 회원의 만들기를 줄 세운다 — 동시에 눌러도 상한(20)을 넘지 않는다
    perform pg_advisory_xact_lock(hashtext('friend_groups:' || v_uid::text));
    if (select count(*) from public.friend_groups g where g.owner_id = v_uid) >= 20 then
        raise exception 'friend_group_limit';
    end if;
    if exists (select 1 from public.friend_groups g where g.owner_id = v_uid and lower(g.name) = lower(v_name)) then
        raise exception 'friend_group_name_taken';
    end if;
    perform public.throttle_hit('friend_group_manage', 120, interval '1 hour');
    insert into public.friend_groups (owner_id, name, sort_order)
    values (v_uid, v_name, coalesce((select max(g.sort_order) from public.friend_groups g where g.owner_id = v_uid), 0) + 1)
    returning id into v_id;
    return v_id;
end;
$$;
revoke execute on function public.create_friend_group(text) from public, anon;
grant execute on function public.create_friend_group(text) to authenticated;

create or replace function public.rename_friend_group(p_group_id uuid, p_name text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_group public.friend_groups := public.lock_my_friend_group(p_group_id);
    v_name text := public.friend_group_name(p_name);
begin
    if exists (select 1 from public.friend_groups g
               where g.owner_id = v_group.owner_id and g.id <> v_group.id and lower(g.name) = lower(v_name)) then
        raise exception 'friend_group_name_taken';
    end if;
    perform public.throttle_hit('friend_group_manage', 120, interval '1 hour');
    update public.friend_groups set name = v_name where id = v_group.id;
end;
$$;
revoke execute on function public.rename_friend_group(uuid, text) from public, anon;
grant execute on function public.rename_friend_group(uuid, text) to authenticated;

-- 순서 바꾸기 — 받은 배열의 차례대로 1, 2, 3…. 내 그룹만 움직인다(남의 id는 조용히 건너뛴다)
create or replace function public.reorder_friend_groups(p_group_ids uuid[])
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
begin
    perform public.throttle_hit('friend_group_manage', 120, interval '1 hour');
    update public.friend_groups g set sort_order = o.ord
    from unnest(coalesce(p_group_ids, '{}'::uuid[])) with ordinality as o(id, ord)
    where g.id = o.id and g.owner_id = v_uid;
end;
$$;
revoke execute on function public.reorder_friend_groups(uuid[]) from public, anon;
grant execute on function public.reorder_friend_groups(uuid[]) to authenticated;

-- 그룹 삭제 — 소속만 함께 지워진다(친구 관계는 그대로)
create or replace function public.delete_friend_group(p_group_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_group public.friend_groups := public.lock_my_friend_group(p_group_id);
begin
    delete from public.friend_groups where id = v_group.id;
end;
$$;
revoke execute on function public.delete_friend_group(uuid) from public, anon;
grant execute on function public.delete_friend_group(uuid) to authenticated;

-- 한 친구가 든 그룹을 통째로 정한다 — 받은 배열에 있는 내 그룹에만 들고 나머지에서는 빠진다(빈 배열 = 모든 그룹에서 빠짐).
-- 친구가 아니면 `friend_not_found`, 배열에 없는 · 남의 그룹이 섞였으면 `friend_group_not_found`
create or replace function public.set_friend_groups(p_friend_id uuid, p_group_ids uuid[])
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_ids uuid[] := array(select distinct x from unnest(coalesce(p_group_ids, '{}'::uuid[])) as x where x is not null);
begin
    if p_friend_id is null or not exists (
        select 1 from public.friendships f
        where f.user_low = least(v_uid, p_friend_id) and f.user_high = greatest(v_uid, p_friend_id)
    ) then
        raise exception 'friend_not_found';
    end if;
    if (select count(*) from public.friend_groups g where g.owner_id = v_uid and g.id = any(v_ids)) <> coalesce(array_length(v_ids, 1), 0) then
        raise exception 'friend_group_not_found';
    end if;
    perform public.throttle_hit('friend_group_manage', 120, interval '1 hour');
    delete from public.friend_group_members m
    where m.owner_id = v_uid and m.friend_id = p_friend_id and not (m.group_id = any(v_ids));
    insert into public.friend_group_members (group_id, friend_id, owner_id)
    select x, p_friend_id, v_uid from unnest(v_ids) as x
    on conflict do nothing;
end;
$$;
revoke execute on function public.set_friend_groups(uuid, uuid[]) from public, anon;
grant execute on function public.set_friend_groups(uuid, uuid[]) to authenticated;

-- ─── 4. 친구가 아니게 되면 그룹에서도 빠진다 ─────────────────────────────────
-- 친구 해제(`remove_friend`) · 차단(`set_user_block`) · 탈퇴(`purge_friends_on_withdrawal`)가 모두 `friendships` 행을 지운다 — 여기 한 곳에서 정리한다
create or replace function public.clear_group_members_on_unfriend()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    delete from public.friend_group_members m
    where (m.owner_id = old.user_low and m.friend_id = old.user_high)
       or (m.owner_id = old.user_high and m.friend_id = old.user_low);
    return null;
end;
$$;
revoke execute on function public.clear_group_members_on_unfriend() from public, anon, authenticated;
create trigger friendships_clear_group_members
    after delete on public.friendships
    for each row execute function public.clear_group_members_on_unfriend();

-- 탈퇴 — 친구 · 요청(0144)에 더해 그 사람의 그룹 · 초대 링크를 지운다(남의 그룹에 든 소속은 위 트리거가 지운다)
create or replace function public.purge_friends_on_withdrawal()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    delete from public.friendships where user_low = new.id or user_high = new.id;
    delete from public.friend_requests where from_id = new.id or to_id = new.id;
    delete from public.friend_groups where owner_id = new.id;
    delete from public.friend_invite_tokens where user_id = new.id;
    return null;
end;
$$;
revoke execute on function public.purge_friends_on_withdrawal() from public, anon, authenticated;

