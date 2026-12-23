-- 20261223065103 0138_update_match_guest
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0138 명단의 비회원 정보 고치기 (오너 결정 12-23)
--
-- 한번 넣은 비회원은 고칠 길이 없었다 — [빼기] 뒤 다시 넣어야 했고, 그러면 그 사람이 든 예정 게임이 지워졌다(0134).
-- 비회원의 NTRP는 자동 대진표의 팀 균형과 상대한 회원의 레이팅에 들어가는 값이라 틀린 채 두면 남의 기록이 틀어진다.
--
--   · 고치는 것은 **NTRP · 성별 · 주력손**뿐이다. 이름은 게임의 선수 키(`guest:<이름>`)이자 정산 줄 · 전용 초대 링크의 열쇠라 바꾸지 않는다.
--   · **호스트만**, **최종 확정 전에만**. 참가자의 수정 요청은 매칭 댓글로 한다(기다리는 단계를 더하지 않는다).
--   · 그 매칭 게임에 서 있는 그 비회원의 스냅샷(`game_players`)도 함께 고친다 — 스코어가 들어간 게임까지.
--     값이 실제로 바뀐 게임만 version(`updated_at`)을 올려, 고치기 전에 연 보드의 저장은 `game_conflict`가 된다
--     (보드는 비회원의 NTRP를 제 화면의 값으로 보내므로, 올리지 않으면 옛 값이 다시 덮인다).
--   · 수정 기록(`game_edits`)은 남기지 않는다 — 기록이 담는 것은 스코어와 선수이고(`game_snapshot`), 선수는 그대로다.
--   · 돌려주는 `memberIds` = 레이팅 캐시를 다시 계산할 회원(스코어 게임의 값이 바뀌었을 때만 채운다).

create or replace function public.update_match_guest(p_guest_id uuid, p_ntrp numeric, p_gender text default null, p_hand text default null)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_guest public.match_guests;
    v_match public.matches;
    v_gender text := case when p_gender in ('male', 'female') then p_gender end;
    v_hand text := case when p_hand in ('right', 'left') then p_hand end;
    v_game_ids uuid[];
    v_members uuid[] := '{}'::uuid[];
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    if p_ntrp is null or p_ntrp not between 1 and 7 then raise exception 'invalid_player_ntrp'; end if;

    select * into v_guest from public.match_guests where id = p_guest_id;
    if not found then raise exception 'guest_not_found'; end if;
    select * into v_match from public.matches where id = v_guest.match_id for update;
    if v_match.host_id <> v_uid then raise exception 'not_host'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    -- 잠근 뒤 다시 읽는다 — 그 사이 승계 · 빼기로 사라졌을 수 있다
    select * into v_guest from public.match_guests where id = p_guest_id for update;
    if not found then raise exception 'guest_not_found'; end if;

    update public.match_guests set ntrp = p_ntrp, gender = v_gender, hand = v_hand where id = p_guest_id;

    -- 그 매칭 게임의 스냅샷 — 값이 다른 줄만
    with changed as (
        update public.game_players p
        set ntrp = p_ntrp, gender = v_gender, hand = v_hand
        from public.games g
        where g.id = p.game_id and g.match_id = v_match.id
          and p.user_id is null and p.name = v_guest.name
          and (p.ntrp is distinct from p_ntrp or p.gender is distinct from v_gender or p.hand is distinct from v_hand)
        returning p.game_id
    )
    select coalesce(array_agg(distinct game_id), '{}'::uuid[]) into v_game_ids from changed;

    if cardinality(v_game_ids) > 0 then
        update public.games set updated_at = now(), updated_by = v_uid where id = any(v_game_ids);
        -- 스코어가 있는 게임의 값이 바뀌었으면 그 매칭 게임의 회원 선수 전원을 다시 계산한다
        if exists (select 1 from public.games where id = any(v_game_ids) and jsonb_array_length(sets) > 0) then
            v_members := array(
                select distinct p.user_id from public.game_players p join public.games g on g.id = p.game_id
                where g.match_id = v_match.id and p.user_id is not null);
        end if;
    end if;

    return jsonb_build_object('games', cardinality(v_game_ids), 'memberIds', to_jsonb(v_members));
end;
$$;
revoke execute on function public.update_match_guest(uuid, numeric, text, text) from public, anon;
grant execute on function public.update_match_guest(uuid, numeric, text, text) to authenticated;

