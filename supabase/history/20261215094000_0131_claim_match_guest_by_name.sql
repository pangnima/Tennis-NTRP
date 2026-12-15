-- 20261215094000 0131_claim_match_guest_by_name
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0131 승계의 열쇠를 하나 더 — **이름만 고른 기기**(0109 `invite_me` 쿠키)도 자기 자리를 가져온다.
--
-- 0130은 등록한 기기(비회원 id 쿠키)만 승계했다. 그런데 실제로는 참가자가 대신 이름을 올려 두는 일이 많다
-- (호스트가 [+ 비회원]으로 「게스트A」를 명단에 넣고, 그 사람은 나중에 링크를 받아 가입한다). 그 사람에게는
-- 비회원 id 쿠키가 없다 — 초대 화면에서 「이미 참가했나요? 내 이름을 누르세요」로 자기 이름을 고른 것이 전부다.
--
-- 그래서 승계는 두 갈래다(둘 다 초대 토큰이 있어야 하고, 자리 수는 그대로다):
--   · p_guest_id   — 등록한 기기의 비회원 id(0109). **먼저 본다**(같은 기기면 이쪽이 확실하다)
--   · p_guest_name — 이 기기에서 고른 이름(0109 `invite_me`). 이름은 비밀이 아니므로 링크를 가진 사람이 고를 수 있다 —
--     그래서 화면이 가입·로그인 **직전에** 「「게스트A」 이름으로 남긴 대진·스코어가 내 계정으로 이어집니다」로 말하고,
--     승계된 자리는 지워져 두 번은 안 되며, 잘못됐으면 호스트가 [내보내기]로 되돌린다(그 뒤 다시 비회원으로 올린다).
--
-- 0130의 (text, uuid) 함수는 지운다 — 기본값이 있는 3인자 함수와 함께 두면 이름·인자로 부를 때 어느 쪽인지 갈리지 않는다.

drop function if exists public.claim_match_guest(text, uuid);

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

    perform 1 from public.matches where id = v_match.id for update;   -- 같은 자리를 둘이 동시에 잡지 않게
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
revoke execute on function public.claim_match_guest(text, uuid, text) from public, anon;
grant execute on function public.claim_match_guest(text, uuid, text) to authenticated;
