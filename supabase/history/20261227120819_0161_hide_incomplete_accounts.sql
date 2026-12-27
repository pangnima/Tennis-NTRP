-- 20261227120819 0161_hide_incomplete_accounts
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-27
-- 0161 프로필을 아직 채우지 않은 계정은 친구 찾기에 뜨지 않는다 (12-27)
--
-- 왜: 가입이 두 단계가 됐다(오너 결정 12-27) — 1단계는 계정(아이디 · 이메일 · 비밀번호)만 만들고 프로필은 2단계(`/onboarding/profile`)가 받는다.
--     그 사이의 계정은 `handle_new_user`가 이름 · 닉네임을 **이메일 앞부분**으로 채운 임시값을 갖는다(`ntrp is null`이 그 상태의 술어 — 0084).
--     이메일은 본인만 읽는 칸(0110)인데, 임시 닉네임이 검색에 뜨면 그 앞부분이 남에게 보인다. 소셜 가입 도중의 계정도 같은 상태였다 —
--     아이디 가입까지 넓어져 닫는다.
-- 결정: `search_friends_candidates`에 `ntrp is not null` 한 줄. 돌려주는 모양 · 권한 · 시도 제한은 0157 그대로다.
--       회원 검색(브라우저 조회)은 앱이 같은 조건을 건다(`member-search/query-users.ts`).
--       추천(`suggest_friends_from_matches`)은 같은 게임을 친 회원이라 프로필을 채운 사람만 나온다 — 그대로 둔다.
--
-- 더하기만 하는 변경이다(prod DB 먼저 — 옛 앱은 결과가 줄어들 뿐이다).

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
      and u.ntrp is not null   -- 프로필을 아직 채우지 않은 계정(가입 2단계 전)은 없다(0161)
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

