-- 20261224001417 0144_friends
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0144 친구 (오너 결정 12-24) — 요청 → 수락하면 서로 친구.
--
-- 왜: 자주 함께 치는 사람을 초대할 때마다 검색하지 않고, 그 사람의 통계로 바로 가는 목록이 필요하다.
-- 결정: ① **요청 → 수락**(오너 12-24 — 「기다리는 단계」의 두 번째 예외. 첫째는 공개 매칭 참가 승인 0099).
--          서로 요청을 보냈으면 수락 없이 바로 친구가 된다
--       ② 요청과 수락은 알린다(`friend_requested` · `friend_accepted`). **거절 · 요청 취소 · 친구 해제는 알리지 않는다**
--       ③ 친구에게만 열리는 정보는 없다 — 통계 비공개는 친구에게도 비공개다(목록과 초대의 지름길일 뿐)
--       ④ 차단하면 친구 · 요청이 함께 지워지고, 차단 사이에는 요청할 수 없다. 거절 사유(탈퇴 · 차단)는
--          `friend_not_allowed` 하나다 — 쪽지(`message_not_allowed`)처럼 차단 사실이 드러나지 않게
--       ⑤ 상한: 친구 300명 · 요청은 하루 30번. 같은 사람에게 가는 요청 알림은 하루 1건(`dedupe_key`)
--
-- 테이블 2개(30 → 32) · 휴대폰 알림 20종. 더하기만 하는 변경이다(prod DB 먼저).
-- ⚠ 알림 타입 22종의 CHECK는 **0146**에 있다 — 0146이 적용되기 전에는 친구 요청 · 수락이 알림을 넣다가 실패한다. 둘을 함께 적용한다.

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.friend_requests (
    from_id uuid not null references public.users(id) on delete cascade,
    to_id uuid not null references public.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (from_id, to_id),
    constraint friend_requests_not_self_check check (from_id <> to_id)
);
comment on table public.friend_requests is '친구 요청(0144). 행이 있으면 기다리는 중 — 수락하면 friendships로 옮겨지고, 거절 · 취소면 지워진다. 보낸 사람과 받은 사람만 읽는다. 쓰기는 RPC 전용.';
create index friend_requests_to_idx on public.friend_requests (to_id, created_at desc);

create table public.friendships (
    user_low uuid not null references public.users(id) on delete cascade,
    user_high uuid not null references public.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_low, user_high),
    constraint friendships_order_check check (user_low < user_high)
);
comment on table public.friendships is '친구(0144). 두 사람당 한 행(user_low < user_high) — 행이 있으면 서로 친구. 두 사람만 읽는다. 쓰기는 RPC 전용.';
create index friendships_high_idx on public.friendships (user_high);

alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
create policy friend_requests_select on public.friend_requests
    for select to authenticated using (from_id = (select auth.uid()) or to_id = (select auth.uid()));
create policy friendships_select on public.friendships
    for select to authenticated using (user_low = (select auth.uid()) or user_high = (select auth.uid()));
revoke all on public.friend_requests from anon, authenticated;
revoke all on public.friendships from anon, authenticated;
grant select on public.friend_requests to authenticated;
grant select on public.friendships to authenticated;

-- ─── 2. 휴대폰 알림 20종 — 알림 타입 CHECK(22종)는 0146이 갈아 끼운다(지우는 문장이라 따로 뗐다) ──
create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted',
        'match_updated', 'match_ended', 'match_confirmed',
        'game_recorded', 'game_updated', 'game_deleted',
        'weekly_report', 'friend_requested', 'friend_accepted');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

-- ─── 3. 친구 맺기(내부) — 요청 둘(양방향)을 지우고 친구 행 하나를 만든다 ──────
create or replace function public.link_friends(p_a uuid, p_b uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
begin
    delete from public.friend_requests
    where (from_id = p_a and to_id = p_b) or (from_id = p_b and to_id = p_a);
    insert into public.friendships (user_low, user_high) values (least(p_a, p_b), greatest(p_a, p_b))
    on conflict do nothing;
end;
$$;
revoke all on function public.link_friends(uuid, uuid) from public, anon, authenticated;

-- ─── 4. 친구 요청 — 'requested'(보냈다) | 'friends'(이미 친구였거나, 상대의 요청이 와 있어 바로 친구가 됐다) ──
create or replace function public.request_friend(p_user_id uuid)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_low uuid;
    v_high uuid;
begin
    if p_user_id is null or p_user_id = v_uid then raise exception 'friend_self'; end if;
    v_low := least(v_uid, p_user_id);
    v_high := greatest(v_uid, p_user_id);
    if exists (select 1 from public.friendships f where f.user_low = v_low and f.user_high = v_high) then
        return 'friends';
    end if;
    -- 탈퇴 · 차단(어느 쪽이 걸었든)은 한 코드로 — 차단 사실이 드러나지 않게
    if not public.is_active_member(p_user_id) or exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = v_uid and b.blocked_id = p_user_id) or (b.blocker_id = p_user_id and b.blocked_id = v_uid)
    ) then
        raise exception 'friend_not_allowed';
    end if;
    if (select count(*) from public.friendships f where f.user_low = v_uid or f.user_high = v_uid) >= 300 then
        raise exception 'friend_limit';
    end if;

    -- 상대의 요청이 와 있으면 수락과 같다
    if exists (select 1 from public.friend_requests r where r.from_id = p_user_id and r.to_id = v_uid) then
        perform public.link_friends(v_uid, p_user_id);
        perform public.send_notifications(array[p_user_id], 'friend_accepted', null, null, v_uid);
        return 'friends';
    end if;
    if exists (select 1 from public.friend_requests r where r.from_id = v_uid and r.to_id = p_user_id) then
        return 'requested';
    end if;

    perform public.throttle_hit('friend_request', 30, interval '1 day');
    insert into public.friend_requests (from_id, to_id) values (v_uid, p_user_id);
    -- 같은 사람에게 가는 요청 알림은 하루 1건 — 취소하고 다시 보내는 것으로 알림을 쌓지 못한다
    perform public.send_notifications(array[p_user_id], 'friend_requested', null, null, v_uid, '{}'::jsonb,
        'friend_requested:' || v_uid::text || ':' || to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDD'));
    return 'requested';
end;
$$;
revoke execute on function public.request_friend(uuid) from public, anon;
grant execute on function public.request_friend(uuid) to authenticated;

-- ─── 5. 받은 요청에 답하기 — 수락이면 친구, 거절이면 요청만 지운다(알리지 않는다) ──
create or replace function public.respond_friend_request(p_user_id uuid, p_accept boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
begin
    if not exists (select 1 from public.friend_requests r where r.from_id = p_user_id and r.to_id = v_uid) then
        raise exception 'friend_request_not_found';
    end if;
    if not coalesce(p_accept, false) then
        delete from public.friend_requests where from_id = p_user_id and to_id = v_uid;
        return;
    end if;
    if (select count(*) from public.friendships f where f.user_low = v_uid or f.user_high = v_uid) >= 300 then
        raise exception 'friend_limit';
    end if;
    perform public.link_friends(v_uid, p_user_id);
    perform public.send_notifications(array[p_user_id], 'friend_accepted', null, null, v_uid);
end;
$$;
revoke execute on function public.respond_friend_request(uuid, boolean) from public, anon;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;

-- ─── 6. 보낸 요청 취소 · 친구 해제 — 없으면 아무 일도 없다(알리지 않는다) ─────
create or replace function public.cancel_friend_request(p_user_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    delete from public.friend_requests where from_id = v_uid and to_id = p_user_id;
end;
$$;
revoke execute on function public.cancel_friend_request(uuid) from public, anon;
grant execute on function public.cancel_friend_request(uuid) to authenticated;

create or replace function public.remove_friend(p_user_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    delete from public.friendships
    where user_low = least(v_uid, p_user_id) and user_high = greatest(v_uid, p_user_id);
end;
$$;
revoke execute on function public.remove_friend(uuid) from public, anon;
grant execute on function public.remove_friend(uuid) to authenticated;

-- ─── 7. 차단하면 친구 · 요청도 지운다(0125의 set_user_block에 두 줄) ──────────
create or replace function public.set_user_block(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
begin
    if p_user_id is null or p_user_id = v_uid then raise exception 'cannot_block_self'; end if;
    if not coalesce(p_blocked, false) then
        delete from public.user_blocks where blocker_id = v_uid and blocked_id = p_user_id;
        return;
    end if;
    if not public.is_active_member(p_user_id) then raise exception 'block_target_not_found'; end if;
    perform public.throttle_hit('user_block', 30, interval '1 hour');
    insert into public.user_blocks (blocker_id, blocked_id) values (v_uid, p_user_id)
    on conflict do nothing;
    delete from public.friendships
    where user_low = least(v_uid, p_user_id) and user_high = greatest(v_uid, p_user_id);
    delete from public.friend_requests
    where (from_id = v_uid and to_id = p_user_id) or (from_id = p_user_id and to_id = v_uid);
end;
$$;
revoke execute on function public.set_user_block(uuid, boolean) from public, anon;
grant execute on function public.set_user_block(uuid, boolean) to authenticated;

-- ─── 8. 탈퇴하면 지운다 — `users` 행은 익명화되어 남는다 ─────────────────────
create or replace function public.purge_friends_on_withdrawal()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    delete from public.friendships where user_low = new.id or user_high = new.id;
    delete from public.friend_requests where from_id = new.id or to_id = new.id;
    return null;
end;
$$;
revoke execute on function public.purge_friends_on_withdrawal() from public, anon, authenticated;
create trigger users_purge_friends
    after update of deleted_at on public.users
    for each row when (old.deleted_at is null and new.deleted_at is not null)
    execute function public.purge_friends_on_withdrawal();

