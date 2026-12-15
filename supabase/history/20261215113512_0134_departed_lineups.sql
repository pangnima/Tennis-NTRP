-- 20261215113512 0134_departed_lineups
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0134 빠진 사람이 든 **예정 게임**은 함께 지운다(오너 결정 12-15 밤).
--
-- 원칙: 경기를 한 시점에 남아 있는 사람만 기록이 남는다. 지금까지는 [나가기]·[내보내기]·비회원 [빼기]·비회원 본인 [참가 취소]를
-- 해도 게임에 이름이 남았다(0096·0112 — 이미 기록된 경기는 그 사람의 전적이다). 스코어가 들어간 게임은 「친 경기」라 그대로 두지만,
-- 스코어 없이 대진만 짜 둔 **예정 게임**은 빠진 사람이 칠 수 없는 게임이다.
--
-- 빈 자리를 둘 수 없다 — 게임 한 줄은 단식 2명·복식 4명이 다 차야 저장된다(`insert_game_players`). 그래서 그 사람이 든 예정 게임은
-- **게임째** 지우고, 남은 사람의 대진은 자동 대진표로 다시 짠다. 시각과 상관없다(경기 시작 전·후 같다 — 오너 결정).
--   · 예정 게임은 전적·레이팅·수정 기록과 관계가 없다 — 알림·수정 기록·레이팅 재계산을 하지 않는다.
--   · 다른 사람이 열어 둔 보드에서 지워진 게임을 저장하면 `game_not_found`(「이미 삭제된 경기입니다.」)로 끝난다.
--   · 이미 남아 있는 옛 예정 게임은 정리하지 않는다.
-- 네 함수의 본문은 이전 정의와 같고, 명단에서 지운 직후 `drop_departed_lineups` 한 줄만 더한다(시그니처·권한 그대로).

-- ─── 1. 빠진 사람이 든 예정 게임 지우기(내부 전용) ───────────────────────────
-- 회원은 user_id로, 비회원은 명단의 이름으로 찾는다(게임의 비회원 선수 = user_id 없음 + 이름 스냅샷, 매칭 안에서 이름이 유일하다)
create or replace function public.drop_departed_lineups(p_match_id uuid, p_user_id uuid, p_guest_name text)
returns void language sql volatile security definer set search_path = public as $$
    delete from public.games g
    where g.match_id = p_match_id
      and jsonb_array_length(g.sets) = 0
      and exists (
          select 1 from public.game_players gp
          where gp.game_id = g.id
            and ((p_user_id is not null and gp.user_id = p_user_id)
              or (p_guest_name is not null and gp.user_id is null and gp.name = p_guest_name)));
$$;
revoke all on function public.drop_departed_lineups(uuid, uuid, text) from public, anon, authenticated;

-- ─── 2. [나가기] ────────────────────────────────────────────────────────────
create or replace function public.leave_match(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id = v_uid then raise exception 'host_cannot_leave'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    perform public.assert_payment_not_settled(p_match_id, v_uid, null);
    delete from public.match_members where match_id = p_match_id and user_id = v_uid;
    if found then
        perform public.drop_departed_lineups(p_match_id, v_uid, null);
        perform public.send_notifications(array[v_match.host_id], 'match_left', p_match_id, null, v_uid);
    end if;
end;
$$;

-- ─── 3. 호스트의 [내보내기] ─────────────────────────────────────────────────
create or replace function public.remove_match_member(p_match_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id <> v_uid then raise exception 'not_host'; end if;
    if p_user_id = v_uid then raise exception 'host_cannot_leave'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    perform public.assert_payment_not_settled(p_match_id, p_user_id, null);
    delete from public.match_members where match_id = p_match_id and user_id = p_user_id;
    if found then
        perform public.drop_departed_lineups(p_match_id, p_user_id, null);
        perform public.send_notifications(array[p_user_id], 'match_removed', p_match_id, null, v_uid);
    end if;
end;
$$;

-- ─── 4. 비회원 [빼기] ──────────────────────────────────────────────────────
create or replace function public.remove_match_guest(p_guest_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_guest public.match_guests;
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_guest from public.match_guests where id = p_guest_id;
    if not found then return; end if;   -- 이미 빠졌으면 조용히 통과
    select * into v_match from public.matches where id = v_guest.match_id for update;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    if v_match.host_id <> v_uid and (v_guest.added_by is distinct from v_uid or not public.is_match_member(v_match.id)) then
        raise exception 'not_guest_owner';
    end if;
    perform public.assert_payment_not_settled(v_match.id, null, v_guest.name);
    delete from public.match_guests where id = p_guest_id;
    perform public.drop_departed_lineups(v_match.id, null, v_guest.name);
end;
$$;

-- ─── 5. 초대 링크로 등록한 비회원의 본인 [참가 취소] ────────────────────────
create or replace function public.leave_match_as_guest(p_token text, p_guest_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
    v_match public.matches;
    v_guest public.match_guests;
begin
    select m.* into v_match from public.match_secrets s join public.matches m on m.id = s.match_id where s.invite_token = p_token;
    if not found then raise exception 'invalid_invite_token'; end if;
    select * into v_guest from public.match_guests where id = p_guest_id and match_id = v_match.id;
    if not found then return; end if;   -- 이미 빠졌으면 조용히 통과
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    if v_guest.added_by is not null then raise exception 'not_guest_owner'; end if;
    perform public.assert_payment_not_settled(v_match.id, null, v_guest.name);
    delete from public.match_guests where id = v_guest.id;
    perform public.drop_departed_lineups(v_match.id, null, v_guest.name);
    perform public.send_notifications(array[v_match.host_id], 'match_left', v_match.id, null, null,
                                      jsonb_build_object('guestName', v_guest.name));
end;
$$;

