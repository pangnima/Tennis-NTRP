-- 20261215105254 0133_auto_confirm_fixed
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0133 자동 확정은 **무조건 경기 종료 + 24시간** · 그 뒤에는 승계도 없다(오너 결정 12-15).
--
-- 0118의 자동 확정은 `max(경기 종료, 마지막 스코어 변경, 마지막 수정 기록) + 24시간`이었다 — 스코어를 고치면 24시간이 다시 돈다.
-- 그래서 누가 10시간마다 스코어를 고치면(또는 0132의 승계가 이어지면) 확정이 **끝없이 미뤄진다**. 확정이 미뤄지면 지난 기록이
-- 랭킹·레이팅을 계속 흔들 수 있고, 승계의 기한도 함께 밀린다.
--
-- 시계를 다시 돌리는 것을 없앤다: 매칭의 자동 확정 시각 = **경기 종료 + 24시간** 하나. 기한을 정하는 입력이 매칭의 일시·길이뿐이라
-- 스코어 입력·수정·삭제·승계 어느 것도 기한을 늘리지 못한다.
--   · `run_match_jobs()`는 이 헬퍼를 부르므로 손대지 않는다 — 스코어 있는 게임이 있을 때만 확정하는 것도 그대로다.
--     종료 24시간 뒤에 처음 스코어를 적은 매칭은 다음 점검(30분 주기)에 확정된다(늦은 기록의 유예는 추후 보완 — 오너).
--   · **매칭 밖 직접 기록의 자동 잠금은 그대로**다(기록·수정 뒤 24시간 — `run_match_jobs`의 식. 오너 결정 12-15:
--     지난 경기를 나중에 몰아 적는 일이 흔하다).
--   · 승계(`claim_match_guest`)는 확정 표시가 없어도 **이 시각이 지나면** 닫는다.
--
-- 적용 순간의 영향: 종료 + 24시간이 지났지만 최근에 스코어를 고쳐 미뤄지던 확정 전 매칭은 다음 점검에 확정된다.

-- ─── 1. 자동 확정 시각 — 경기 종료 + 24시간 ─────────────────────────────────
create or replace function public.match_auto_confirm_at(m public.matches)
returns timestamptz language sql stable set search_path = public as $$
    select public.match_end_at(m) + interval '24 hours';
$$;
revoke all on function public.match_auto_confirm_at(public.matches) from public, anon, authenticated;

-- ─── 2. 승계는 자동 확정 시각 전까지만 ───────────────────────────────────────
-- 본문은 0132와 같고 확정 가드 한 줄만 다르다(시그니처·권한 그대로).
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

    -- 같은 자리를 둘이 동시에 잡지 않게 잠그고, **잠근 뒤의 값**으로 확정을 본다.
    -- 자동 확정 시각(경기 종료 + 24시간, 0133)이 지났으면 아직 확정 표시가 없어도 닫는다 —
    -- 점검 주기(30분) 사이의 틈과, 스코어가 없어 자동 확정되지 않는 매칭까지 기한은 하나다.
    select * into v_match from public.matches where id = v_match.id for update;
    if v_match.confirmed_at is not null or public.match_auto_confirm_at(v_match) <= now() then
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

