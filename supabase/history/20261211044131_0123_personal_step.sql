-- 20261211044131 0123_personal_step
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-11
-- 0123 지금 칸(personal_step) — 티어 사다리의 강등 완충을 위해 「지키고 있는 칸」을 저장한다
--
-- 왜: 오너 결정 12-11 — ① 티어 구간을 가입 값 가운데로 정렬 ② 강등 완충(칸의 하한보다 40P 더 내려가야 강등)
-- ③ 티어 안에 3단계(하·중·상). 완충이 생기면 칸은 「지난 칸 + 지금 값」으로 정해져 값(`personal_ntrp`)만으로는 알 수 없다.
-- 통계 화면은 기록을 처음부터 재생하므로 알지만 랭킹·참가자 표는 캐시만 읽는다 → 칸도 캐시한다.
-- 정본은 앱 `lib/rating/tier.ts`의 `nextRung`이고 이 칸은 그 결과의 사본이다(`lib/games/recompute.ts`가 `personal_ntrp`와 함께 쓴다).
-- 칸 번호 = 티어 × 3 + 단계 (0 = 아이언 하 … 20 = 마스터 상 · 21 = 챌린저). 정수라 랭킹 정렬에 그대로 쓴다.
--
-- 더하기만 하는 변경이다(DB 먼저 → 앱). 옛 앱은 새 칸과 랭킹의 새 반환 칸(`step`)을 읽지 않을 뿐이다.

-- ─── 1. 칸 + 컬럼 권한 ───────────────────────────────────────────────────────
-- users는 컬럼 권한으로 읽는다(0110) — 공개 컬럼은 따로 준다. 값(`personal_ntrp`)이 공개라 그 이름표인 칸도 공개다.
alter table public.users
    add column personal_step smallint constraint users_personal_step_check check (personal_step between 0 and 21);

comment on column public.users.personal_step is
    '티어 사다리의 지금 칸(티어 × 3 + 단계, 21 = 챌린저) — personal_ntrp와 함께 서버가 쓰는 캐시. null = 경기 기록 없음';

grant select (personal_step) on public.users to authenticated;

-- ─── 2. 보호 칸 — personal_ntrp와 같은 잠금 ──────────────────────────────────
-- 회원 세션으로는 못 쓴다(랭킹이 읽는 값이다). 탈퇴한 행은 비운다 — 기준을 `old`에서 `new`로 옮겨
-- 탈퇴 익명화 UPDATE 자신도 여기서 비운다(`delete_my_account`를 다시 정의하지 않는다. 그 함수는 이미 personal_ntrp를 null로 쓴다).
create or replace function public.guard_user_protected_columns()
returns trigger language plpgsql set search_path = public as $$
begin
    if new.deleted_at is not null then
        new.personal_ntrp := null;
        new.personal_step := null;
    end if;
    if current_user not in ('authenticated', 'anon') then return new; end if;
    if new.role is distinct from old.role then raise exception 'protected_column'; end if;
    -- 탈퇴는 한 방향이다 — 찍힌 시각을 지우거나 바꿀 수 없다
    if old.deleted_at is not null and new.deleted_at is distinct from old.deleted_at then
        raise exception 'protected_column';
    end if;
    -- 이메일은 로그인 계정(auth)의 거울이다 — 탈퇴 익명화로 바꾸는 것만 허용
    if new.email is distinct from old.email and new.deleted_at is null then
        raise exception 'protected_column';
    end if;
    if new.personal_ntrp is distinct from old.personal_ntrp
       and not (new.personal_ntrp is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    if new.personal_step is distinct from old.personal_step
       and not (new.personal_step is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    if new.ntrp is distinct from old.ntrp
       and (old.ntrp is not null or new.ntrp is null or new.ntrp < 1.0 or new.ntrp > 7.0) then
        raise exception 'protected_column';
    end if;
    if new.login_id is distinct from old.login_id and old.login_id is not null
       and not (new.login_id is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    return new;
end;
$$;
revoke all on function public.guard_user_protected_columns() from public, anon, authenticated;

-- ─── 3. 랭킹 — 칸을 돌려주고 칸 → 값 순으로 세운다 ───────────────────────────
-- 완충 중인 회원(「플래티넘 하 0P」, 값 2.72)이 값이 조금 높은 아래 칸 회원(「골드 상 94P」, 값 2.74) 밑에 서면
-- 화면의 「티어 → 단계 → 점수」 순서가 깨진다. 칸이 같으면 값의 내림차순(= 점수 순)이다.
-- 반환 칼럼이 바뀌어 create or replace가 안 되므로 drop 후 create, 권한을 다시 건다. 집계·한도는 0117과 같다.
drop function public.get_member_rankings(text, integer, integer);

create function public.get_member_rankings(p_kind text default 'all', p_min_games integer default 5, p_limit integer default 100)
returns table(user_id uuid, name text, nickname text, profile_image text, rating numeric, step smallint, games integer, wins integer, losses integer)
language sql stable security definer set search_path = public as $$
    with tally as (
        select p.user_id,
               count(*)::int as games,
               count(*) filter (where (p.team = 1 and (s->>'t1')::int > (s->>'t2')::int)
                                   or (p.team = 2 and (s->>'t2')::int > (s->>'t1')::int))::int as wins,
               count(*) filter (where (p.team = 1 and (s->>'t1')::int < (s->>'t2')::int)
                                   or (p.team = 2 and (s->>'t2')::int < (s->>'t1')::int))::int as losses
        from public.game_players p
        join public.games g on g.id = p.game_id
        cross join lateral jsonb_array_elements(g.sets) s
        where p.user_id is not null
          and (p_kind = 'all' or (p_kind = 'singles' and g.match_type = 'singles') or (p_kind = 'doubles' and g.match_type <> 'singles'))
        group by p.user_id
    )
    select u.id, u.name, u.nickname, u.profile_image, coalesce(u.personal_ntrp, u.ntrp) as rating, u.personal_step as step,
           t.games, t.wins, t.losses
    from tally t join public.users u on u.id = t.user_id
    where (select auth.uid()) is not null
      and u.deleted_at is null and not u.stats_hidden
      and t.games >= greatest(coalesce(p_min_games, 0), 0)
    order by u.personal_step desc nulls last, coalesce(u.personal_ntrp, u.ntrp) desc nulls last, t.wins desc, t.games desc, u.created_at
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;
revoke execute on function public.get_member_rankings(text, integer, integer) from public, anon;
grant execute on function public.get_member_rankings(text, integer, integer) to authenticated;
