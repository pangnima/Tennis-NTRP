-- 0117 랭킹이 패 수도 돌려준다 — 승률 정의를 앱 전체와 같게
--
-- 왜: 앱의 승률은 `winRateOf(wins, losses)` = 승 ÷ (승 + 패) — 무승부는 분모에 넣지 않는다. 랭킹 화면만 이 RPC가
-- `games`·`wins`밖에 주지 않아 승 ÷ 게임 수(무 포함)로 셌다. 무승부(5:5 등)는 지금도 저장된다.
-- 결정: `losses`(엄격한 <) 칸을 더한다. 반환 칼럼이 바뀌어 create or replace가 안 되므로 drop 후 create, 권한을 다시 건다.
-- 그 밖의 본문(집계·정렬·한도)은 0111과 같다.

drop function public.get_member_rankings(text, integer, integer);

create function public.get_member_rankings(p_kind text default 'all', p_min_games integer default 5, p_limit integer default 100)
returns table(user_id uuid, name text, nickname text, profile_image text, rating numeric, games integer, wins integer, losses integer)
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
    select u.id, u.name, u.nickname, u.profile_image, coalesce(u.personal_ntrp, u.ntrp) as rating, t.games, t.wins, t.losses
    from tally t join public.users u on u.id = t.user_id
    where (select auth.uid()) is not null
      and u.deleted_at is null and not u.stats_hidden
      and t.games >= greatest(coalesce(p_min_games, 0), 0)
    order by coalesce(u.personal_ntrp, u.ntrp) desc nulls last, t.wins desc, t.games desc, u.created_at
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

revoke execute on function public.get_member_rankings(text, integer, integer) from public, anon;
grant execute on function public.get_member_rankings(text, integer, integer) to authenticated;
