-- 20261225072924 0157_friend_search_and_suggest
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-25
-- 0157 친구 찾기 — 닉네임 · 이름 검색 + 함께 친 회원 추천 (12-25)
--
-- 왜: 친구(0144)는 남의 통계 머리의 [친구 요청]으로만 걸 수 있어 친구를 **찾는 길**이 없었다 — 친구 0명인 회원이 친구 화면에서 할 일이 없다.
-- 결정: ① 읽는 함수 둘만 더한다. 테이블은 없고, 쓰기는 기존 `request_friend` · `respond_friend_request` · `cancel_friend_request` 그대로다
--       ② 검색 `search_friends_candidates` — 2자 이상 · 15건 · 10분에 60번. 본인 · 탈퇴 · 차단(어느 쪽이 걸었든)은 결과에 없다
--          (차단한 사이는 「없는 회원」과 가를 수 없다). 사이는 앱의 넷 그대로(`none` · `sent` · `received` · `friends`)이고,
--          `accepts`는 그 회원이 새 요청을 받는가다(`users.friend_policy` — 공개 칸, 0147)
--       ③ 추천 `suggest_friends_from_matches` — 최근 180일에 나와 **같은 게임**에 있던 회원(스코어가 있는 게임만 — 예정 대진은 친 것이 아니다).
--          친구 · 오가는 요청 · 차단(양방향) · 탈퇴 · 요청을 받지 않는 회원은 뺀다 — [친구 요청]이 서는 사람만 10명
--       ④ 이름은 그대로 돌려준다(`get_member_rankings`와 같다 — `users.name`은 로그인 회원에게 열린 칸이다). 가리는 곳은 서버다:
--          앱은 서버 액션 · 서버 컴포넌트에서만 부르고 「닉네임(김*수)」로 바꿔 브라우저에 보낸다(SQL에 가리기 규칙을 두 벌 두지 않는다)
--
-- 더하기만 하는 변경이다(prod DB 먼저).

-- ─── 1. 검색 — 닉네임 · 이름 부분 일치 ───────────────────────────────────────
create or replace function public.search_friends_candidates(p_query text)
returns table(user_id uuid, name text, nickname text, profile_image text, state text, accepts boolean)
language plpgsql volatile security definer
set search_path = public
as $$
#variable_conflict use_column
declare
    v_uid uuid := auth.uid();
    -- 앞뒤 공백을 떼고 연속 공백을 하나로 — 앱의 `normalizeUserSearchQuery`와 같다
    v_query text := regexp_replace(btrim(coalesce(p_query, '')), '\s+', ' ', 'g');
    v_escaped text;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if char_length(v_query) < 2 then return; end if;
    perform public.throttle_hit('friend_search', 60, interval '10 minutes');
    -- LIKE의 와일드카드를 글자로 — `_`는 한 글자 와일드카드라 그대로 두면 `kim_a`가 `kimba`에도 걸린다
    v_escaped := replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_');

    return query
    select u.id, u.name, u.nickname, u.profile_image,
           case
               when exists (select 1 from public.friendships f
                            where f.user_low = least(v_uid, u.id) and f.user_high = greatest(v_uid, u.id)) then 'friends'
               when exists (select 1 from public.friend_requests r where r.from_id = v_uid and r.to_id = u.id) then 'sent'
               when exists (select 1 from public.friend_requests r where r.from_id = u.id and r.to_id = v_uid) then 'received'
               else 'none'
           end,
           u.friend_policy = 'all'
    from public.users u
    where u.deleted_at is null
      and u.id <> v_uid
      and (u.nickname ilike '%' || v_escaped || '%' or u.name ilike '%' || v_escaped || '%')
      and not exists (
          select 1 from public.user_blocks b
          where (b.blocker_id = v_uid and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = v_uid))
    -- 검색어로 **시작하는** 사람이 먼저(「김」을 치면 김씨가 먼저) → 닉네임순. 상한에 걸릴 때 어떤 15건인지가 늘 같다
    order by case when u.nickname ilike v_escaped || '%' or u.name ilike v_escaped || '%' then 0 else 1 end,
             u.nickname nulls last, u.name, u.id
    limit 15;
end;
$$;
revoke execute on function public.search_friends_candidates(text) from public, anon;
grant execute on function public.search_friends_candidates(text) to authenticated;

-- ─── 2. 추천 — 최근에 함께 친 회원 ───────────────────────────────────────────
create or replace function public.suggest_friends_from_matches()
returns table(user_id uuid, name text, nickname text, profile_image text, games integer, last_played_at date)
language sql stable security definer
set search_path = public
as $$
    with together as (
        select other.user_id as peer_id, count(distinct g.id)::int as games, max(g.played_at) as last_played_at
        from public.game_players me
        join public.games g on g.id = me.game_id
        join public.game_players other on other.game_id = g.id
        where me.user_id = (select auth.uid())
          and other.user_id is not null
          and other.user_id <> me.user_id
          and jsonb_array_length(g.sets) > 0
          and g.played_at >= (now() at time zone 'Asia/Seoul')::date - 180
        group by other.user_id
    )
    select u.id, u.name, u.nickname, u.profile_image, t.games, t.last_played_at
    from together t
    join public.users u on u.id = t.peer_id
    where u.deleted_at is null
      and u.friend_policy = 'all'
      and not exists (
          select 1 from public.friendships f
          where f.user_low = least((select auth.uid()), u.id) and f.user_high = greatest((select auth.uid()), u.id))
      and not exists (
          select 1 from public.friend_requests r
          where (r.from_id = (select auth.uid()) and r.to_id = u.id) or (r.from_id = u.id and r.to_id = (select auth.uid())))
      and not exists (
          select 1 from public.user_blocks b
          where (b.blocker_id = (select auth.uid()) and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = (select auth.uid())))
    order by t.last_played_at desc, t.games desc, u.nickname nulls last, u.id
    limit 10;
$$;
revoke execute on function public.suggest_friends_from_matches() from public, anon;
grant execute on function public.suggest_friends_from_matches() to authenticated;

