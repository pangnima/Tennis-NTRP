-- 20261224003355 0147_friend_policy
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0147 「친구 요청 받기」 스위치 (12-24)
--
-- 왜: 0144는 요청을 막는 길이 차단뿐이었다. 요청 자체를 받고 싶지 않은 회원에게 스위치를 준다(「쪽지 받기」와 같은 자리 · 같은 모양).
-- 결정: ① `users.friend_policy` = 'all'(기본) | 'none'. 공개 컬럼이다 — 남의 프로필이 [친구 요청] 버튼을 그리지 않게 읽는다
--       ② 끈 회원에게 가는 **새 요청만** 막는다(`friend_not_allowed` — 탈퇴 · 차단과 한 코드). 이미 친구인 사이 · 이미 와 있는 요청 · 끈 회원이
--          **보내는** 요청은 그대로다(쪽지와 다르다 — 친구는 답을 못 받는 일이 없다: 내가 보낸 요청에 상대가 답하면 된다)
--       ③ 끈 회원이 먼저 보낸 요청이 와 있으면 그대로 맺을 수 있다(`request_friend`의 맞요청 갈래는 스위치를 보지 않는다)
--
-- 더하기만 하는 변경이다(prod DB 먼저). 본인 UPDATE는 기존 `users` 정책 그대로(보호 칸이 아니다).

alter table public.users
    add column friend_policy text not null default 'all'
    constraint users_friend_policy_check check (friend_policy in ('all', 'none'));
comment on column public.users.friend_policy is
    '친구 요청 받기(0147) — all | none. none이면 새 친구 요청을 받지 않는다(보내는 것은 된다). 공개 컬럼.';
grant select (friend_policy) on public.users to authenticated;

-- 0144의 request_friend + 스위치 한 갈래(맞요청 뒤 · 새 요청 앞)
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
    -- 요청을 받지 않는 회원(0147) — 새 요청만 막는다. 같은 코드라 까닭이 드러나지 않는다
    if (select u.friend_policy from public.users u where u.id = p_user_id) = 'none' then
        raise exception 'friend_not_allowed';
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

