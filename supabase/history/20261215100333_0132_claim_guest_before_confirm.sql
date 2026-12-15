-- 20261215100333 0132_claim_guest_before_confirm
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0132 승계는 **최종 확정 전에만** + 승계가 남기는 흔적(오너 결정 12-15, 0130·0131 점검의 보완).
--
-- 0130·0131은 확정된 매칭에서도 승계를 받았다. 그런데 확정은 되돌릴 수 없는 잠금이다(0118 — 지난 기록이 랭킹·레이팅을
-- 뒤늦게 흔들지 않게): 확정 뒤의 승계는 잠긴 게임의 선수와 NTRP 스냅샷을 바꾸고, 잘못 승계돼도 [내보내기]·보드 수정이
-- 모두 막혀 되돌릴 길이 없다. 그래서 **열쇠 둘(등록한 기기의 비회원 id · 이 기기에서 고른 이름) 모두 확정 전에만** 받는다.
-- 호스트의 [최종 확정]도 24시간 자동 확정도 같다. 확정 전이라 잘못된 승계는 호스트가 [내보내기] → 비회원을 다시 올리고 →
-- 보드에서 그 게임의 선수를 바꿔 되돌릴 수 있다.
--
-- 같은 점검에서 나온 넷을 함께 고친다(시그니처·권한은 0131 그대로):
--   ① 확정 가드 — 매칭을 잠근 **뒤에** `confirmed_at`을 다시 읽는다(`set_match_confirmed`와 겹쳐도 확정이 이긴다).
--   ② 승계한 게임의 version을 올린다(`games.updated_at`) — 0131은 `game_players`만 고쳐서, 승계 전에 열어 둔 보드가
--      그 줄을 저장하면 충돌 없이(`save_match_games`의 version이 그대로였다) 선수가 다시 비회원 이름으로 돌아갔다.
--      이제 그 저장은 `game_conflict`를 받는다. 스코어가 있던 게임은 **수정 기록**에도 남긴다(「선수 변경」 — 참가자 모두가 본다).
--      둘 다 「스코어가 바뀐 것」으로 세므로 24시간 자동 확정 시계가 승계 시점부터 다시 돈다(`match_auto_confirm_at`).
--   ③ 호스트 알림에 **어느 비회원 자리**인지 싣는다(`payload.claimedGuest`) — 이름 열쇠는 비밀이 아니라 호스트가 안전판인데,
--      「OO님이 참가했습니다」만으로는 명단에서 무엇이 바뀌었는지 알 수 없었다. 타입은 늘리지 않는다(`guestName`·`viaLink`와 같은 방식).
--   ④ 레이팅 캐시를 다시 계산할 사람 — 명단의 회원 ∪ **그 매칭 게임의 회원 선수**. 매칭을 떠났어도 게임에 남은 회원(0112)은
--      상대의 NTRP 스냅샷이 바뀌었는데 명단에 없어 빠졌다.
-- 덤: 승계하려는 계정이 **그 비회원과 같은 게임에 이미 선수로** 있으면(매칭을 떠났다 돌아온 회원) 그 비회원은 본인이 아니다 —
--      `(game_id, user_id)` 유일 제약에 부딪혀 오류로 끝나던 것을 `not_found`로 조용히 넘긴다(참가는 `join_match`가 이어받는다).

create or replace function public.claim_match_guest(p_token text, p_guest_id uuid default null, p_guest_name text default null)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_guest public.match_guests;
    v_user public.users;
    v_game public.games;
    v_before jsonb;
    v_name text := nullif(btrim(coalesce(p_guest_name, '')), '');
    v_games integer := 0;
    v_members uuid[];
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;

    select m.* into v_match
    from public.match_secrets s join public.matches m on m.id = s.match_id
    where s.invite_token = p_token;
    if not found then return jsonb_build_object('status', 'not_found'); end if;
    -- 링크가 닫힌 뒤에는 아무것도 바꾸지 않는다(`get_invited_match`와 같은 창)
    if public.match_end_at(v_match) + interval '7 days' < now() then
        return jsonb_build_object('status', 'not_found');
    end if;
    -- 이미 이 매칭의 참가자 — 남의 비회원 자리를 덮지 않는다
    if exists (select 1 from public.match_members where match_id = v_match.id and user_id = v_uid) then
        return jsonb_build_object('status', 'already_member', 'matchId', v_match.id);
    end if;

    -- 같은 자리를 둘이 동시에 잡지 않게 잠그고, **잠근 뒤의 값**으로 확정을 본다
    select * into v_match from public.matches where id = v_match.id for update;
    if v_match.confirmed_at is not null then
        return jsonb_build_object('status', 'not_found', 'matchId', v_match.id);
    end if;

    -- 등록한 기기의 비회원 id가 먼저, 없으면 이 기기에서 고른 이름
    if p_guest_id is not null then
        select * into v_guest from public.match_guests where id = p_guest_id and match_id = v_match.id;
    elsif v_name is not null then
        select * into v_guest from public.match_guests where match_id = v_match.id and name = v_name;
    end if;
    if v_guest.id is null then
        -- 이미 승계됐거나(행이 지워졌다) 빠진 자리 — 두 번째 승계는 없다
        return jsonb_build_object('status', 'not_found', 'matchId', v_match.id);
    end if;
    -- 그 비회원과 같은 게임에 내가 이미 선수로 있다 — 그 비회원은 내가 아니다
    if exists (
        select 1 from public.games g
        join public.game_players mine on mine.game_id = g.id and mine.user_id = v_uid
        join public.game_players theirs on theirs.game_id = g.id and theirs.user_id is null and theirs.name = v_guest.name
        where g.match_id = v_match.id
    ) then
        return jsonb_build_object('status', 'not_found', 'matchId', v_match.id);
    end if;

    select * into v_user from public.users where id = v_uid;

    -- ① 자리 — 비회원 행을 지우고 회원 행을 넣는다. 인원은 그대로라 정원 검사를 하지 않는다
    delete from public.match_guests where id = v_guest.id;
    insert into public.match_members (match_id, user_id) values (v_match.id, v_uid) on conflict do nothing;
    delete from public.match_applications where match_id = v_match.id and user_id = v_uid;

    -- ② 대진·스코어 — 그 매칭 게임에 그 이름으로 서 있던 비회원 선수를 내 계정으로. 게임마다 version을 올리고,
    --    스코어가 있던 게임은 수정 기록을 남긴다(예정 대진은 「기록」이 아니라 남기지 않는다 — 0105와 같은 규칙)
    for v_game in
        select g.* from public.games g
        where g.match_id = v_match.id
          and exists (select 1 from public.game_players p
                      where p.game_id = g.id and p.user_id is null and p.name = v_guest.name)
        order by g.created_at
        for update
    loop
        v_before := case when jsonb_array_length(v_game.sets) > 0 then public.game_snapshot(v_game.id) end;
        update public.game_players p
        set user_id = v_uid, name = v_user.name, hand = v_user.dominant_hand,
            ntrp = coalesce(v_user.personal_ntrp, v_user.ntrp), gender = null
        where p.game_id = v_game.id and p.user_id is null and p.name = v_guest.name;
        update public.games set updated_at = now(), updated_by = v_uid where id = v_game.id;
        if v_before is not null then
            perform public.log_game_edit(v_game, 'edit', v_before, public.game_snapshot(v_game.id), v_uid);
        end if;
        v_games := v_games + 1;
    end loop;

    -- ③ 정산 표시 — 비회원 이름으로 난 줄을 내 계정으로(한 사람에게 한 줄뿐이다 — 0122)
    update public.match_payments
    set user_id = v_uid, name = left(v_user.name, 20)
    where match_id = v_match.id and user_id is null and name = v_guest.name
      and not exists (select 1 from public.match_payments x
                      where x.match_id = v_match.id and x.user_id = v_uid);
    delete from public.match_payments
    where match_id = v_match.id and user_id is null and name = v_guest.name;

    -- ④ 호스트에게 알린다 — 참가와 같은 사건이되, 어느 비회원 자리를 이어받았는지 싣는다
    perform public.send_notifications(array[v_match.host_id], 'match_joined', v_match.id, null, v_uid,
                                      jsonb_build_object('claimedGuest', v_guest.name));

    -- 다시 계산할 사람 — 명단의 회원 ∪ 이 매칭 게임의 회원 선수(매칭을 떠났어도 게임에 남은 사람)
    v_members := array(
        select mm.user_id from public.match_members mm where mm.match_id = v_match.id
        union
        select p.user_id from public.game_players p join public.games g on g.id = p.game_id
        where g.match_id = v_match.id and p.user_id is not null);
    return jsonb_build_object(
        'status', 'claimed', 'matchId', v_match.id, 'guestName', v_guest.name,
        'games', v_games, 'memberIds', to_jsonb(v_members));
end;
$$;
revoke execute on function public.claim_match_guest(text, uuid, text) from public, anon;
grant execute on function public.claim_match_guest(text, uuid, text) to authenticated;

