-- 20261210123032 0121_match_settlement
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-10
-- 0121 매칭 정산 — 코트비를 누가 냈는지 매칭룸에서 본다(오너 결정 12-10).
--
-- 왜: 코트비는 「1인당 약 N원」 안내뿐이라(0104) 누구에게 보내고 누가 냈는지는 서비스 밖에서 맞췄다. 이제 매칭룸에서 끝낸다.
-- 뒤집는 결정: 0104의 「안내만 한다 — 정산·입금 확인은 다루지 않는다」. 돈은 여전히 서비스 밖에서 오간다(표시만 한다).
-- 결정: ① 정산은 **호스트의 [정산 시작]** 으로 열린다 — 1인당 금액을 그때 확정하고(코트비 ÷ 지금 인원이 미리 채워진다),
--          그때부터 호스트의 정산 계좌(0120)가 **그 매칭의 참가 회원에게만** 보인다. 비회원·초대 링크에는 보이지 않는다
--       ② 계좌가 보이는 동안 = 정산 중: 마감하지 않았고 · 매칭 종료 7일 전이고 · 아직 안 낸 사람이 있을 때(`match_settlement_open`)
--       ③ **[정산 완료]는 받는 사람만** 누른다(한 손 — 기다리는 단계가 없다). 보낸 사람은 댓글로 말한다
--       ④ `match_payments`는 **행이 있으면 낸 것**(match_members 관용구) — 상태 컬럼을 늘리지 않는다.
--          낸 사람이 명단에서 빠지면 행이 남아 「환불할 사람」에 뜨고, [환불 완료]가 `refunded_at`을 찍는다
--       ⑤ 정산은 매칭 상태가 아니다(상태는 여전히 둘). 확정된 매칭에서도 한다(확정은 게임을 잠그는 것이다)
--       ⑥ 사건마다 자동 댓글 한 줄(0119 `insert_system_comment`), 알림 `match_settlement`(시작 → 참가자 / 완료·환불 → 당사자). 독촉 알림은 없다
--       ⑦ 받는 사람은 지금 호스트뿐이다. `payee_id`를 따로 두는 것은 나중에 참가자에게 넘길 자리를 위해서다

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.match_settlements (
    match_id   uuid primary key references public.matches(id) on delete cascade,
    payee_id   uuid not null references public.users(id) on delete cascade,
    amount     integer not null check (amount between 1 and 10000000),
    started_at timestamptz not null default now(),
    closed_at  timestamptz
);
comment on table public.match_settlements is '매칭 정산(0121) — 행이 있으면 정산을 시작한 매칭. amount = 1인당 금액. 쓰기는 RPC 전용.';
create index match_settlements_payee_idx on public.match_settlements (payee_id);

create table public.match_payments (
    id          uuid primary key default gen_random_uuid(),
    match_id    uuid not null references public.matches(id) on delete cascade,
    user_id     uuid references public.users(id) on delete set null,   -- null = 명단의 비회원(이름으로 찾는다)
    name        text not null check (char_length(name) between 1 and 20),
    amount      integer not null,
    paid_at     timestamptz not null default clock_timestamp(),
    refunded_at timestamptz
);
comment on table public.match_payments is '정산 완료 표시(0121) — 행이 있으면 낸 것. 명단에서 빠져도 남아 환불 대상이 된다(refunded_at). 쓰기는 RPC 전용.';
create index match_payments_match_idx on public.match_payments (match_id);
create index match_payments_user_idx on public.match_payments (user_id);
-- 한 사람에게 살아 있는(환불 전) 줄은 하나
create unique index match_payments_member_uidx on public.match_payments (match_id, user_id) where user_id is not null and refunded_at is null;
create unique index match_payments_guest_uidx on public.match_payments (match_id, name) where user_id is null and refunded_at is null;

alter table public.match_settlements enable row level security;
alter table public.match_payments enable row level security;
create policy match_settlements_select on public.match_settlements for select to authenticated using (public.is_match_member(match_id));
create policy match_payments_select on public.match_payments for select to authenticated using (public.is_match_member(match_id));
revoke all on public.match_settlements, public.match_payments from anon, authenticated;
grant select on public.match_settlements, public.match_payments to authenticated;

-- ─── 2. 알림 타입 추가 ───────────────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'game_recorded', 'game_updated', 'game_deleted'));

-- ─── 3. 아직 안 낸 사람 수 · 정산 중인가(내부) ───────────────────────────────
-- 낼 사람 = 명단(회원 + 비회원)에서 받는 사람을 뺀 것. 낸 사람 = 살아 있는 줄이 있는 사람.
-- 환불받은 사람이 명단에 그대로 있으면 낼 사람이 아니다(불참) — 환불 뒤에 **다시 들어온** 사람은 다시 낸다.
-- 앱의 거울: lib/matches/settlement.ts `summarizeSettlement`
create or replace function public.match_settlement_dues(p_match_id uuid)
returns integer
language sql stable security definer
set search_path = public
as $$
    select count(*)::integer
    from (
        select mm.user_id as uid, null::text as gname, mm.joined_at as joined
        from public.match_members mm
        where mm.match_id = p_match_id
          and mm.user_id <> (select s.payee_id from public.match_settlements s where s.match_id = p_match_id)
        union all
        select null, g.name, g.created_at from public.match_guests g where g.match_id = p_match_id
    ) r
    where not exists (
        select 1 from public.match_payments p
        where p.match_id = p_match_id
          and ((r.uid is not null and p.user_id = r.uid) or (r.uid is null and p.user_id is null and p.name = r.gname))
          and (p.refunded_at is null or p.refunded_at >= r.joined));
$$;
revoke all on function public.match_settlement_dues(uuid) from public, anon, authenticated;

create or replace function public.match_settlement_open(p_match_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1 from public.match_settlements s join public.matches m on m.id = s.match_id
        where s.match_id = p_match_id and s.closed_at is null
          and public.match_end_at(m) + interval '7 days' > now())
        and public.match_settlement_dues(p_match_id) > 0;
$$;
revoke all on function public.match_settlement_open(uuid) from public, anon, authenticated;

-- ─── 4. 받는 계좌 — 참가 회원 ∧ 정산 중일 때만 ───────────────────────────────
-- 화면에 평소 그리는 힌트(은행·예금주·끝 4자리). 조건이 안 맞으면 0행
create or replace function public.get_match_payout_hint(p_match_id uuid)
returns table (bank text, holder text, last4 text)
language sql stable security definer
set search_path = public
as $$
    select a.bank, a.holder, a.account_last4
    from public.match_settlements s
    join public.user_payout_accounts a on a.user_id = s.payee_id
    where s.match_id = p_match_id
      and public.is_match_member(p_match_id)
      and public.match_settlement_open(p_match_id);
$$;
revoke execute on function public.get_match_payout_hint(uuid) from public, anon;
grant execute on function public.get_match_payout_hint(uuid) to authenticated;

-- 전체 계좌번호 — [계좌 복사]를 누를 때만 부른다. 긁어 가지 못하게 시도 제한
create or replace function public.get_match_payout_account(p_match_id uuid)
returns table (bank text, account_number text, holder text)
language plpgsql volatile security definer
set search_path = public
as $$
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    if not public.is_match_member(p_match_id) then raise exception 'not_match_member'; end if;
    perform public.throttle_hit('payout_account', 30, interval '10 minutes');
    if not public.match_settlement_open(p_match_id) then return; end if;
    return query
        select a.bank, extensions.pgp_sym_decrypt(a.account_number_enc, public.payout_account_key()), a.holder
        from public.match_settlements s
        join public.user_payout_accounts a on a.user_id = s.payee_id
        where s.match_id = p_match_id;
end;
$$;
revoke execute on function public.get_match_payout_account(uuid) from public, anon;
grant execute on function public.get_match_payout_account(uuid) to authenticated;

-- ─── 5. 정산 시작(금액 변경 · 다시 열기도 같은 문) · 마감 ─────────────────────
create or replace function public.start_match_settlement(p_match_id uuid, p_amount integer)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_prev public.match_settlements;
    v_others uuid[];
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id <> v_uid then raise exception 'not_host'; end if;
    if p_amount is null or p_amount not between 1 and 10000000 then raise exception 'invalid_settlement_amount'; end if;
    if not exists (select 1 from public.user_payout_accounts where user_id = v_uid) then
        raise exception 'payout_account_required';
    end if;

    select * into v_prev from public.match_settlements where match_id = p_match_id;
    if not found then
        insert into public.match_settlements (match_id, payee_id, amount) values (p_match_id, v_uid, p_amount);
    else
        update public.match_settlements set amount = p_amount, closed_at = null where match_id = p_match_id;
        -- 열려 있던 정산의 금액만 바꿨다 — 같은 금액이면 아무 일도 없다
        if v_prev.closed_at is null then
            if v_prev.amount <> p_amount then
                perform public.insert_system_comment(p_match_id, 'settlement_amount_changed', v_uid, jsonb_build_object('amount', p_amount));
            end if;
            return;
        end if;
    end if;

    perform public.insert_system_comment(p_match_id, 'settlement_started', v_uid, jsonb_build_object('amount', p_amount));
    select coalesce(array_agg(user_id), '{}'::uuid[]) into v_others
    from public.match_members where match_id = p_match_id and user_id <> v_uid;
    perform public.send_notifications(v_others, 'match_settlement', p_match_id, null, v_uid,
                                      jsonb_build_object('event', 'started', 'amount', p_amount));
end;
$$;
revoke execute on function public.start_match_settlement(uuid, integer) from public, anon;
grant execute on function public.start_match_settlement(uuid, integer) to authenticated;

create or replace function public.close_match_settlement(p_match_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_settlement public.match_settlements;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_settlement from public.match_settlements where match_id = p_match_id for update;
    if not found then raise exception 'settlement_not_started'; end if;
    if v_settlement.payee_id <> v_uid then raise exception 'not_payee'; end if;
    if v_settlement.closed_at is not null then return; end if;
    update public.match_settlements set closed_at = now() where match_id = p_match_id;
    perform public.insert_system_comment(p_match_id, 'settlement_closed', v_uid);
end;
$$;
revoke execute on function public.close_match_settlement(uuid) from public, anon;
grant execute on function public.close_match_settlement(uuid) to authenticated;

-- ─── 6. 정산 완료 표시 · 취소 — 받는 사람만 ──────────────────────────────────
-- 대상은 회원(p_user_id) 또는 명단의 비회원(p_guest_name) 중 하나. 마감한 뒤에도 표시는 고칠 수 있다(늦게 낸 사람)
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
        where match_id = p_match_id and refunded_at is null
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

-- ─── 7. 환불 완료 — 받는 사람만. 낸 줄에 환불 시각을 찍는다 ───────────────────
create or replace function public.refund_match_payment(p_payment_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_payment public.match_payments;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_payment from public.match_payments where id = p_payment_id for update;
    if not found then raise exception 'payment_not_found'; end if;
    if not exists (select 1 from public.match_settlements s where s.match_id = v_payment.match_id and s.payee_id = v_uid) then
        raise exception 'not_payee';
    end if;
    if v_payment.refunded_at is not null then return; end if;
    update public.match_payments set refunded_at = clock_timestamp() where id = p_payment_id;
    perform public.insert_system_comment(v_payment.match_id, 'payment_refunded', v_uid, jsonb_build_object('name', v_payment.name));
    -- 명단에서 빠진 사람은 댓글을 읽지 못한다 — 알림이 유일한 통지다
    if v_payment.user_id is not null then
        perform public.send_notifications(array[v_payment.user_id], 'match_settlement', v_payment.match_id, null, v_uid,
                                          jsonb_build_object('event', 'refunded', 'amount', v_payment.amount));
    end if;
end;
$$;
revoke execute on function public.refund_match_payment(uuid) from public, anon;
grant execute on function public.refund_match_payment(uuid) to authenticated;
