-- 0116 탈퇴한 사람이 든 매칭 게임도 고칠 수 있게
--
-- 왜(12-01 발견): save_match_games는 기존 게임을 고칠 때 선수를 지웠다 다시 넣는데, insert_game_players가 탈퇴한 회원을
-- `player_not_found`로 거절했다. 그래서 탈퇴자가 한 명이라도 든 게임은 스코어 오타 하나도 아무도 못 고쳤다(지우는 것만 됐다).
-- 0112가 "매칭을 떠난 사람"은 풀었지만 "탈퇴한 사람"은 그대로였다.
--
-- 결정: **그 게임에 원래 있던 회원**이면 탈퇴했어도 그대로 둘 수 있다 — 이름·손·NTRP는 **옛 스냅샷**을 살린다
-- (지금의 users 행은 익명화돼 있다). 새로 넣는 선수로 탈퇴 회원을 고를 수는 없다(전과 같다).
-- insert_game_players에 「옛 선수 스냅샷」 인자를 더한다 — 인자가 늘어 create or replace가 오버로드를 만들므로 drop 후 create.
-- 그 밖의 본문은 0111(insert_game_players)·0112(save_match_games)와 같다.

drop function public.insert_game_players(uuid, boolean, jsonb);

-- p_prev = { "<userId>": { "name", "hand", "ntrp" } } — 고치기 전 이 게임에 있던 회원의 스냅샷(없으면 null)
create function public.insert_game_players(p_game_id uuid, p_doubles boolean, p_players jsonb, p_prev jsonb default null)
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
    if cardinality(v_member_ids) = 0 then raise exception 'no_member_player'; end if;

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
revoke all on function public.insert_game_players(uuid, boolean, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.save_match_games(p_match_id uuid, p_upserts jsonb, p_deletes uuid[] default '{}'::uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_doubles boolean;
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
        v_ids := public.insert_game_players(v_id, v_doubles, r->'players', v_prev_rows);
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
            case when v_recorded then 'game_recorded' else 'game_updated' end, p_match_id, null, v_uid);
    end if;
    return jsonb_build_object('memberIds', to_jsonb(array(select distinct unnest(v_all))), 'rows', v_rows);
end;
$$;
