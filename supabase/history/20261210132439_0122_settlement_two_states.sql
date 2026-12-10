-- 20261210132439 0122_settlement_two_states
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-10
-- 0122 정산을 두 상태로 — 「미정산 ↔ 정산 완료」. 환불을 없애고, 정산 완료된 사람은 명단에서 빠지지 않는다
--
-- 오너 결정(12-10): 줄의 [환불 완료]가 「정산 n/m명」의 분모를 흔들었다(환불받은 사람은 낼 사람에서 빠졌다).
--   · 정산 완료 줄에는 [취소]만 — 상태는 둘.
--   · 정산 완료된 사람은 나가기·내보내기·빼기가 막힌다(`payment_settled`). 빠져야 하면 받는 사람이 [취소]한 뒤에.
--   → 「낸 뒤 명단에서 빠진 사람」이 생기지 않으므로 환불(`refunded_at`·`refund_match_payment`)이 필요 없다.
-- 적용 시점에 dev·prod 모두 match_payments 0행 — 옮길 데이터가 없다.

-- ─── 1. 환불 걷어내기 ───────────────────────────────────────────────────────
drop function public.refund_match_payment(uuid);
drop index public.match_payments_member_uidx;
drop index public.match_payments_guest_uidx;
delete from public.match_payments where refunded_at is not null;   -- 0행이어야 한다(안전판)
alter table public.match_payments drop column refunded_at;
-- 한 사람에게 줄은 하나
create unique index match_payments_member_uidx on public.match_payments (match_id, user_id) where user_id is not null;
create unique index match_payments_guest_uidx on public.match_payments (match_id, name) where user_id is null;
comment on table public.match_payments is '정산 완료 표시(0121·0122) — 행이 있으면 낸 것. 낸 사람은 명단에서 빠지지 않는다(payment_settled). 쓰기는 RPC 전용.';

-- ─── 2. 아직 안 낸 사람 수 — 줄이 있으면 낸 것 ────────────────────────────────
-- 앱의 거울: lib/matches/settlement.ts `summarizeSettlement`
create or replace function public.match_settlement_dues(p_match_id uuid)
returns integer
language sql stable security definer
set search_path = public
as $$
    select count(*)::integer
    from (
        select mm.user_id as uid, null::text as gname
        from public.match_members mm
        where mm.match_id = p_match_id
          and mm.user_id <> (select s.payee_id from public.match_settlements s where s.match_id = p_match_id)
        union all
        select null, g.name from public.match_guests g where g.match_id = p_match_id
    ) r
    where not exists (
        select 1 from public.match_payments p
        where p.match_id = p_match_id
          and ((r.uid is not null and p.user_id = r.uid) or (r.uid is null and p.user_id is null and p.name = r.gname)));
$$;
revoke all on function public.match_settlement_dues(uuid) from public, anon, authenticated;

-- ─── 3. 정산 완료 표시 · 취소 — 받는 사람만(환불 조건만 뺐다) ─────────────────
create or replace function public.set_match_payment(p_match_id uuid, p_user_id uuid, p_guest_name text, p_paid boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_settlement public.match_settlements;
    v_guest text := nullif(btrim(coalesce(p_guest_name, '')), '');
    v_name text;
    v_count integer;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_settlement from public.match_settlements where match_id = p_match_id for update;
    if not found then raise exception 'settlement_not_started'; end if;
    if v_settlement.payee_id <> v_uid then raise exception 'not_payee'; end if;
    if (p_user_id is null) = (v_guest is null) then raise exception 'payer_not_found'; end if;

    if not coalesce(p_paid, false) then
        delete from public.match_payments
        where match_id = p_match_id
          and ((p_user_id is not null and user_id = p_user_id) or (p_user_id is null and user_id is null and name = v_guest))
        returning name into v_name;
        if v_name is not null then
            perform public.insert_system_comment(p_match_id, 'payment_unpaid', v_uid, jsonb_build_object('name', v_name));
        end if;
        return;
    end if;

    -- 낼 사람은 지금 명단에 있는 사람(받는 사람 제외)
    if p_user_id is not null then
        if p_user_id = v_settlement.payee_id then raise exception 'payer_not_found'; end if;
        select u.name into v_name from public.match_members mm join public.users u on u.id = mm.user_id
        where mm.match_id = p_match_id and mm.user_id = p_user_id;
    else
        select g.name into v_name from public.match_guests g where g.match_id = p_match_id and g.name = v_guest;
    end if;
    if v_name is null then raise exception 'payer_not_found'; end if;

    insert into public.match_payments (match_id, user_id, name, amount)
    values (p_match_id, p_user_id, left(v_name, 20), v_settlement.amount)
    on conflict do nothing;
    get diagnostics v_count = row_count;
    if v_count = 0 then return; end if;   -- 이미 표시됨

    perform public.insert_system_comment(p_match_id, 'payment_paid', v_uid, jsonb_build_object('name', v_name));
    if p_user_id is not null then
        perform public.send_notifications(array[p_user_id], 'match_settlement', p_match_id, null, v_uid,
                                          jsonb_build_object('event', 'paid', 'amount', v_settlement.amount));
    end if;
end;
$$;
revoke execute on function public.set_match_payment(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.set_match_payment(uuid, uuid, text, boolean) to authenticated;

-- ─── 4. 명단 고정 — 정산 완료된 사람은 빠지지 않는다(내부) ────────────────────
-- 앱의 거울: 참가자 줄의 [나가기]·[내보내기]·[빼기] 비활성(`SettlementLine.status === 'paid'`)
create or replace function public.assert_payment_not_settled(p_match_id uuid, p_user_id uuid, p_guest_name text)
returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
    if exists (
        select 1 from public.match_payments p
        where p.match_id = p_match_id
          and ((p_user_id is not null and p.user_id = p_user_id) or (p_user_id is null and p.user_id is null and p.name = p_guest_name))
    ) then
        raise exception 'payment_settled';
    end if;
end;
$$;
revoke all on function public.assert_payment_not_settled(uuid, uuid, text) from public, anon, authenticated;

-- 아래 넷은 지금 정의 그대로 + 삭제 직전의 가드 한 줄
create or replace function public.leave_match(p_match_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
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
        perform public.send_notifications(array[v_match.host_id], 'match_left', p_match_id, null, v_uid);
    end if;
end;
$$;

create or replace function public.remove_match_member(p_match_id uuid, p_user_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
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
        perform public.send_notifications(array[p_user_id], 'match_removed', p_match_id, null, v_uid);
    end if;
end;
$$;

create or replace function public.remove_match_guest(p_guest_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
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
end;
$$;

create or replace function public.leave_match_as_guest(p_token text, p_guest_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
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
    perform public.send_notifications(array[v_match.host_id], 'match_left', v_match.id, null, null,
                                      jsonb_build_object('guestName', v_guest.name));
end;
$$;

-- ─── 5. 탈퇴 — 막지 않는다. 내 정산 표시를 지우고 나간다 ──────────────────────
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    r record;
    v_paid_name text;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;

    -- 내 행을 잠근다 — 두 번 눌러도 한 번만. 이미 탈퇴했으면 조용히 끝낸다
    perform 1 from public.users where id = v_uid and deleted_at is null for update;
    if not found then return; end if;

    -- ① 내가 연 미확정 매칭. **잠근 뒤에** 스코어 유무를 본다(보드 저장도 매칭 행을 잠근다 — 먼저 보면 엇갈린다)
    for r in
        select id from public.matches
        where host_id = v_uid and confirmed_at is null
        order by id
        for update
    loop
        if exists (select 1 from public.games where match_id = r.id and jsonb_array_length(sets) > 0) then
            -- 스코어가 있다 — 입구만 닫는다. 확정은 자동 확정(0118)이 한다
            perform public.set_match_closed(r.id, true);
        else
            perform public.delete_match(r.id);
        end if;
    end loop;

    -- ② 참가만 한 미확정 · 시작 전 매칭에서 나간다(시작한 매칭의 명단은 기록이라 남긴다)
    for r in
        select m.id
        from public.match_members mm
        join public.matches m on m.id = mm.match_id
        where mm.user_id = v_uid and m.host_id <> v_uid
          and m.confirmed_at is null and public.match_start_at(m) > now()
    loop
        -- 정산 완료된 사람은 나갈 수 없다(0122) — 탈퇴는 막지 않는다: 내 표시를 먼저 지우고(댓글 한 줄) 나간다
        delete from public.match_payments where match_id = r.id and user_id = v_uid returning name into v_paid_name;
        if found then
            perform public.insert_system_comment(r.id, 'payment_unpaid', v_uid, jsonb_build_object('name', v_paid_name));
        end if;
        perform public.leave_match(r.id);
    end loop;
    delete from public.match_applications where user_id = v_uid;

    -- 정산 계좌(0120) — users 행은 익명화되어 남으므로 cascade가 돌지 않는다. 직접 지운다
    delete from public.user_payout_accounts where user_id = v_uid;

    -- ③ 익명화 — 위 알림이 실명으로 나간 뒤에. `ntrp`는 남긴다(온보딩 게이트의 술어가 `ntrp is null`이다, 0084)
    update public.users set
        name = '탈퇴한 회원', nickname = '탈퇴한 회원',
        email = 'deleted+' || v_uid::text || '@deleted.local',
        login_id = null, phone = null, profile_image = null, gender = null, dominant_hand = null,
        tennis_start_date = null, racket_brand = null, racket_model = null,
        personal_ntrp = null, stats_hidden = true, deleted_at = now()
    where id = v_uid;

    -- ④ 로그인 계정 삭제 — identity·세션이 함께 지워진다(cascade). public.users.id는 auth.users를 참조하지 않아(0010)
    --    익명화된 행과 경기 기록은 남는다. 같은 이메일·같은 소셜 계정은 새 계정으로 다시 가입할 수 있다
    delete from auth.users where id = v_uid;
end;
$$;
