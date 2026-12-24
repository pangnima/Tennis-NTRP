-- 20261224061253 0149_match_games_without_member
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0149 매칭 게임은 비회원끼리도 저장된다 (12-24)
--
-- 왜: 「게임마다 회원이 한 명은 있어야 한다」(`no_member_player`)는 직접 기록의 규칙이었다 — 남의 전적을 아무나 만들지 못하게,
--     그리고 그 게임을 볼 회원이 있게. 매칭 게임은 사정이 다르다: 매칭의 명단이 주인이고(참가 회원 누구나 보고 고친다),
--     명단의 비회원은 나중에 가입해 그 자리를 이어받는다(`claim_match_guest` — 그때 그 게임이 전적이 된다).
--     그런데 이 규칙 때문에 회원이 1~2명뿐인 모임(8~12명)은 대진의 절반 넘게를 저장할 수 없었다 — 자동 대진표는 회원을 매 게임 세웠고,
--     비회원 대진표 작성기(`/bracket`)로 짠 대진은 매칭으로 옮길 수 없었다.
-- 결정(오너 12-24): **매칭 게임만** 규칙을 푼다. 직접 기록(`record_game`)은 그대로다 — 기록자가 뛴 게임이 있어야 하고 게임마다 회원이 한 명은 있어야 한다.
-- 어떻게: 선수 검증 · 삽입은 여전히 한 곳이다. 본문을 인자 다섯의 판으로 옮기고(`p_require_member`), 넷짜리는 그 판을 `true`로 부르는 얇은 겉이 된다
--         (인자를 늘리면 `create or replace`가 오버로드를 만든다 — 0116은 지우고 다시 만들었지만 여기서는 **더하기만** 한다:
--          다섯째 인자에 기본값이 없어 넷 · 셋짜리 호출은 언제나 옛 이름표로 간다). `save_match_games`만 `false`로 부른다.
--         떠 있는 옛 앱은 보드에서 회원 없는 줄을 스스로 막으므로 DB를 먼저 풀어도 달라지는 것이 없다(prod DB 먼저 → 앱).

-- ─── 1. 선수 검증 · 삽입(내부) — 본문. 0116과 같고 회원 검사만 인자를 따른다 ───────────────
create function public.insert_game_players(p_game_id uuid, p_doubles boolean, p_players jsonb, p_prev jsonb, p_require_member boolean)
returns uuid[] language plpgsql security definer set search_path = public as $$
declare
    v_expected integer := case when p_doubles then 4 else 2 end;
    v_member_ids uuid[];
    p jsonb;
    v_user public.users;
    v_name text;
    v_old jsonb;
begin
    if p_players is null or jsonb_typeof(p_players) <> 'array' or jsonb_array_length(p_players) <> v_expected then
        raise exception 'invalid_players';
    end if;
    if (select count(distinct (e->>'team') || ':' || (e->>'slot')) from jsonb_array_elements(p_players) e
        where (e->>'team') in ('1', '2') and (e->>'slot') in ('1', '2') and (p_doubles or (e->>'slot') = '1')) <> v_expected then
        raise exception 'invalid_players';
    end if;
    if (select count(*) <> count(distinct e->>'userId') from jsonb_array_elements(p_players) e where e->>'userId' is not null) then
        raise exception 'duplicate_player';
    end if;
    v_member_ids := coalesce((select array_agg((e->>'userId')::uuid) from jsonb_array_elements(p_players) e where e->>'userId' is not null), '{}'::uuid[]);
    -- 매칭 게임은 비회원끼리도 된다(0149) — 직접 기록만 회원 한 명을 요구한다
    if p_require_member and cardinality(v_member_ids) = 0 then raise exception 'no_member_player'; end if;

    for p in select value from jsonb_array_elements(p_players) loop
        if p->>'userId' is not null then
            select * into v_user from public.users where id = (p->>'userId')::uuid;
            if not found then raise exception 'player_not_found'; end if;
            if v_user.deleted_at is not null then
                -- 탈퇴한 회원 — 원래 이 게임에 있었을 때만, 옛 스냅샷 그대로
                v_old := p_prev -> (p->>'userId');
                if v_old is null then raise exception 'player_not_found'; end if;
                insert into public.game_players (game_id, team, slot, user_id, name, hand, ntrp)
                values (p_game_id, (p->>'team')::int, (p->>'slot')::int, v_user.id, v_old->>'name', v_old->>'hand',
                        (v_old->>'ntrp')::numeric);
            else
                insert into public.game_players (game_id, team, slot, user_id, name, hand, ntrp)
                values (p_game_id, (p->>'team')::int, (p->>'slot')::int, v_user.id, v_user.name, v_user.dominant_hand,
                        coalesce(v_user.personal_ntrp, v_user.ntrp));
            end if;
        else
            v_name := btrim(coalesce(p->>'name', ''));
            if char_length(v_name) not between 1 and 20 then raise exception 'invalid_player_name'; end if;
            if p->>'ntrp' is not null and (p->>'ntrp')::numeric not between 1 and 7 then raise exception 'invalid_player_ntrp'; end if;
            insert into public.game_players (game_id, team, slot, user_id, name, hand, ntrp, gender)
            values (p_game_id, (p->>'team')::int, (p->>'slot')::int, null, v_name,
                    case when p->>'hand' in ('right', 'left') then p->>'hand' end, (p->>'ntrp')::numeric,
                    case when p->>'gender' in ('male', 'female') then p->>'gender' end);
        end if;
    end loop;
    return v_member_ids;
end;
$$;
revoke all on function public.insert_game_players(uuid, boolean, jsonb, jsonb, boolean) from public, anon, authenticated;

-- ─── 2. 넷짜리 — 직접 기록(`record_game`)이 부르는 이름표. 회원 한 명을 요구한다 ───────────────
create or replace function public.insert_game_players(p_game_id uuid, p_doubles boolean, p_players jsonb, p_prev jsonb default null)
returns uuid[] language plpgsql security definer set search_path = public as $$
begin
    return public.insert_game_players(p_game_id, p_doubles, p_players, p_prev, true);
end;
$$;
revoke all on function public.insert_game_players(uuid, boolean, jsonb, jsonb) from public, anon, authenticated;

-- ─── 3. 매칭 게임 보드 저장 — 본문은 0137과 같고 선수 삽입만 「회원 없이도」로 부른다 ───────────────
create or replace function public.save_match_games(p_match_id uuid, p_upserts jsonb, p_deletes uuid[] default '{}'::uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_doubles boolean;
    v_had_scores boolean;
    v_game public.games;
    r jsonb;
    v_id uuid;
    v_version timestamptz;
    v_sets jsonb;
    v_ids uuid[];
    v_prev uuid[];
    v_prev_rows jsonb;
    v_all uuid[] := '{}'::uuid[];
    v_rows jsonb := '[]'::jsonb;
    v_recorded boolean := false;
    v_updated boolean := false;
    v_before jsonb;
    v_after jsonb;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    if not exists (select 1 from public.match_members where match_id = p_match_id and user_id = v_uid) then
        raise exception 'not_match_member';
    end if;
    if p_upserts is null or jsonb_typeof(p_upserts) <> 'array' then raise exception 'invalid_players'; end if;
    v_doubles := v_match.match_type <> 'singles';
    -- 이 저장 전에 스코어가 있던 게임이 있었나 — 없었다면 이번 기록이 「첫 스코어」다(휴대폰 알림은 매칭당 그 한 번)
    v_had_scores := exists (select 1 from public.games g where g.match_id = p_match_id and jsonb_array_length(g.sets) > 0);

    for v_id in select unnest(coalesce(p_deletes, '{}'::uuid[])) loop
        select * into v_game from public.games where id = v_id and match_id = p_match_id for update;
        if not found then raise exception 'game_not_found'; end if;
        v_all := v_all || public.game_member_ids(v_id);
        if jsonb_array_length(v_game.sets) > 0 then
            v_updated := true;
            perform public.log_game_edit(v_game, 'delete', public.game_snapshot(v_id), null, v_uid);
        end if;
        delete from public.games where id = v_id;
    end loop;

    for r in select value from jsonb_array_elements(p_upserts) loop
        v_sets := public.normalize_game_sets(coalesce(r->'sets', '[]'::jsonb), v_doubles, true);
        v_before := null;
        v_prev := '{}'::uuid[];
        v_prev_rows := null;
        if r->>'id' is null then
            insert into public.games (match_id, created_by, match_type, played_at, played_time, surface, court_name, sets)
            values (p_match_id, v_uid, v_match.match_type, v_match.played_at, v_match.played_time, v_match.surface,
                    v_match.court_name, v_sets)
            returning id, created_at into v_id, v_version;
            if jsonb_array_length(v_sets) > 0 then v_recorded := true; end if;
        else
            select * into v_game from public.games where id = (r->>'id')::uuid and match_id = p_match_id for update;
            if not found then raise exception 'game_not_found'; end if;
            if r->>'version' is null or coalesce(v_game.updated_at, v_game.created_at) <> (r->>'version')::timestamptz then
                raise exception 'game_conflict';
            end if;
            v_prev := public.game_member_ids(v_game.id);   -- 원래 이 게임에 있던 회원 — 떠났어도 남겨 둘 수 있다
            -- 그 회원들의 스냅샷 — 탈퇴한 사람은 이 값으로 다시 넣는다(0116)
            select jsonb_object_agg(gp.user_id::text, jsonb_build_object('name', gp.name, 'hand', gp.hand, 'ntrp', gp.ntrp))
            into v_prev_rows
            from public.game_players gp where gp.game_id = v_game.id and gp.user_id is not null;
            v_all := v_all || v_prev;
            if jsonb_array_length(v_game.sets) = 0 and jsonb_array_length(v_sets) > 0 then v_recorded := true;
            elsif v_game.sets is distinct from v_sets then v_updated := true;
            end if;
            if jsonb_array_length(v_game.sets) > 0 then v_before := public.game_snapshot(v_game.id); end if;
            update public.games set sets = v_sets, updated_by = v_uid, updated_at = now() where id = v_game.id
            returning updated_at into v_version;
            delete from public.game_players where game_id = v_game.id;
            v_id := v_game.id;
        end if;
        -- 회원이 없는 게임도 받는다(0149) — 매칭 게임은 매칭의 명단이 주인이다
        v_ids := public.insert_game_players(v_id, v_doubles, r->'players', v_prev_rows, false);
        if exists (select 1 from unnest(v_ids) u
                   where u <> all(v_prev)
                     and not exists (select 1 from public.match_members mm where mm.match_id = p_match_id and mm.user_id = u)) then
            raise exception 'player_not_member';
        end if;
        if v_before is not null then
            v_after := public.game_snapshot(v_id);
            if v_before is distinct from v_after then
                perform public.log_game_edit(v_game, 'edit', v_before, v_after, v_uid);
            end if;
        end if;
        v_all := v_all || v_ids;
        v_rows := v_rows || jsonb_build_array(jsonb_build_object('id', v_id, 'version', v_version));
    end loop;

    if v_recorded or v_updated then
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = p_match_id),
            case when v_recorded then 'game_recorded' else 'game_updated' end, p_match_id, null, v_uid,
            case when v_recorded and not v_had_scores then jsonb_build_object('firstScore', true) else '{}'::jsonb end);
    end if;
    return jsonb_build_object('memberIds', to_jsonb(array(select distinct unnest(v_all))), 'rows', v_rows);
end;
$$;
revoke execute on function public.save_match_games(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.save_match_games(uuid, jsonb, uuid[]) to authenticated;

