-- 20261215091500 0130_claim_match_guest
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0130 비회원 자리를 회원 계정으로 **승계**한다 — 가입·로그인 즉시, 호스트 승인 없이.
--
-- 오너 요청(12-15): 초대 링크에서 「비회원으로 참가」한 사람이 그 화면의 [가입하기]로 가입하거나 로그인하면
-- 지금은 `join_match`가 **새 자리**를 잡으려다 정원이 차 있으면 `match_full`로 끝난다(4/4 매칭이면 늘 그렇다).
-- 그 사람은 이미 그 매칭의 참가자다 — 새 자리가 아니라 **자기 자리를 회원 자리로 바꾸는** 일이다.
--   · 열쇠 = 등록한 기기가 들고 있는 비회원 id(0109 쿠키, httpOnly) + 초대 토큰. 둘 다 맞아야 그 자리다.
--   · 인원은 그대로다(비회원 행 삭제 + 회원 행 삽입) — **정원을 보지 않는다**(4/4에서도 승계된다).
--   · 그 매칭 게임의 그 이름 비회원 선수를 회원으로 잇는다 — 대진·스코어·전적·통계가 내 계정으로 넘어온다.
--     스냅샷(이름·손·NTRP)은 회원 선수를 넣을 때와 같은 규칙으로 프로필 값으로 맞춘다(0098 `insert_game_players`).
--   · 승계된 비회원 행은 지워진다 — **두 번째 승계는 `not_found`**(이미 다른 계정이 가져갔거나 빠진 자리).
--   · 이미 그 매칭의 참가자인 계정은 아무 자리도 덮지 않는다(`already_member`) — 남의 기록을 가로채지 않는다.
--   · 확정된 매칭에서도 된다: 자리 수가 그대로이고(잠금이 막는 「참가」가 아니다) 사람이 바뀌는 게 아니라
--     **이미 그 자리에 있던 사람의 이름이 제 계정으로 맞춰지는** 일이다. 초대 링크가 닫히는 때(종료 7일 뒤)까지만.
--   · 오류를 던지지 않고 상태를 돌려준다 — 로그인·가입 착지에서 부르는 문이라, 승계가 안 되면 지금처럼
--     `join_match`가 이어받아야 한다(승계 실패가 로그인을 깨뜨리면 안 된다).
--
-- 앱의 거울은 `lib/matches/claim.ts` — 가입·로그인 착지(`resolveInviteLanding`)와 초대 링크 착지 핸들러가 부른다.

create or replace function public.claim_match_guest(p_token text, p_guest_id uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_guest public.match_guests;
    v_user public.users;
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

    perform 1 from public.matches where id = v_match.id for update;   -- 같은 자리를 둘이 동시에 잡지 않게
    select * into v_guest from public.match_guests where id = p_guest_id and match_id = v_match.id;
    if not found then
        -- 이미 승계됐거나(행이 지워졌다) 빠진 자리 — 두 번째 승계는 없다
        return jsonb_build_object('status', 'not_found', 'matchId', v_match.id);
    end if;

    select * into v_user from public.users where id = v_uid;

    -- ① 자리 — 비회원 행을 지우고 회원 행을 넣는다. 인원은 그대로라 정원 검사를 하지 않는다
    delete from public.match_guests where id = v_guest.id;
    insert into public.match_members (match_id, user_id) values (v_match.id, v_uid) on conflict do nothing;
    delete from public.match_applications where match_id = v_match.id and user_id = v_uid;

    -- ② 대진·스코어 — 그 매칭 게임에 그 이름으로 서 있던 비회원 선수를 내 계정으로
    with joined as (
        update public.game_players p
        set user_id = v_uid, name = v_user.name, hand = v_user.dominant_hand,
            ntrp = coalesce(v_user.personal_ntrp, v_user.ntrp), gender = null
        from public.games g
        where g.id = p.game_id and g.match_id = v_match.id
          and p.user_id is null and p.name = v_guest.name
        returning p.game_id
    )
    select count(distinct game_id) into v_games from joined;

    -- ③ 정산 표시 — 비회원 이름으로 난 줄을 내 계정으로(한 사람에게 한 줄뿐이다 — 0122)
    update public.match_payments
    set user_id = v_uid, name = left(v_user.name, 20)
    where match_id = v_match.id and user_id is null and name = v_guest.name
      and not exists (select 1 from public.match_payments x
                      where x.match_id = v_match.id and x.user_id = v_uid);
    delete from public.match_payments
    where match_id = v_match.id and user_id is null and name = v_guest.name;

    -- ④ 호스트에게 알린다 — 참가와 같은 사건이다(회원이 들어왔으므로 `guestName`을 싣지 않는다)
    perform public.send_notifications(array[v_match.host_id], 'match_joined', v_match.id, null, v_uid);

    v_members := coalesce((select array_agg(user_id) from public.match_members where match_id = v_match.id), '{}'::uuid[]);
    return jsonb_build_object(
        'status', 'claimed', 'matchId', v_match.id, 'guestName', v_guest.name,
        'games', v_games, 'memberIds', to_jsonb(v_members));
end;
$$;
revoke execute on function public.claim_match_guest(text, uuid) from public, anon;
grant execute on function public.claim_match_guest(text, uuid) to authenticated;
