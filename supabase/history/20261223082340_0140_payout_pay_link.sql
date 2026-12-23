-- 20261223082340 0140_payout_pay_link
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0140 정산 송금 링크 (12-24)
--
-- 정산 계좌에 **토스 · 카카오페이 받기 링크**(선택)를 함께 적어 둔다. 참가자가 [토스로 보내기]를 누르면 앱이 열린다.
-- 결제 연동이 아니다 — 돈은 여전히 서비스 밖에서 오가고, [정산 완료]는 받는 사람이 누른다.
--
-- **더하기만 한다** — 기존 함수(`set_my_payout_account` · `get_my_payout_account` · `get_match_payout_hint`)는 손대지 않고
-- 링크만 다루는 함수를 따로 둔다. 옛 앱이 계좌를 다시 저장해도 링크는 그대로 남는다(그 함수는 이 칸을 건드리지 않는다).
--
--   · 계좌는 그대로 필수, 링크는 선택(계좌 없이 링크만 두는 길은 열지 않는다 — [정산 시작]의 조건이 계좌다).
--   · 링크가 보이는 조건은 계좌번호와 같다: **그 매칭의 참가 회원 ∧ 정산 중** + 같은 시도 제한.
--     화면에 평소 실리는 것은 「어느 서비스인가」뿐이다(`get_match_pay_provider`) — 주소는 누를 때만 받는다(`get_match_pay_link`).
--   · 허용 주소는 받기 링크 둘뿐이다(`toss.me` · `qr.kakaopay.com`, https). 앱 `validatePayLink`의 거울 — 다른 주소는 저장되지 않는다
--     (이 값으로 사람을 다른 사이트로 넘기므로 열린 넘기기가 되지 않게 DB가 마지막으로 막는다).

-- ─── 1. 칸 ───────────────────────────────────────────────────────────────────
alter table public.user_payout_accounts
    add column pay_link text
    constraint user_payout_accounts_pay_link_check check (
        pay_link is null
        or (char_length(pay_link) <= 200 and pay_link ~ '^https://(toss\.me|qr\.kakaopay\.com)/[^[:space:][:cntrl:]]+$'));

-- 주소 → 서비스 이름. 모르는 주소는 null(지금은 CHECK가 둘만 들인다)
create or replace function public.pay_link_provider(p_link text)
returns text
language sql immutable
set search_path = public
as $$
    select case
        when p_link like 'https://toss.me/%' then 'toss'
        when p_link like 'https://qr.kakaopay.com/%' then 'kakaopay'
    end;
$$;
revoke all on function public.pay_link_provider(text) from public, anon, authenticated;

-- ─── 2. 내 송금 링크 — 읽기 · 저장(null · 빈 글 = 지우기) ─────────────────────
create or replace function public.get_my_pay_link()
returns text
language sql stable security definer
set search_path = public
as $$
    select a.pay_link from public.user_payout_accounts a where a.user_id = (select auth.uid());
$$;
revoke execute on function public.get_my_pay_link() from public, anon;
grant execute on function public.get_my_pay_link() to authenticated;

create or replace function public.set_my_pay_link(p_pay_link text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_link text := nullif(btrim(coalesce(p_pay_link, '')), '');
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if v_link is not null and (char_length(v_link) > 200 or v_link !~ '^https://(toss\.me|qr\.kakaopay\.com)/[^[:space:][:cntrl:]]+$') then
        raise exception 'invalid_pay_link';
    end if;
    update public.user_payout_accounts set pay_link = v_link, updated_at = now() where user_id = v_uid;
    if not found then raise exception 'payout_account_required'; end if;
end;
$$;
revoke execute on function public.set_my_pay_link(text) from public, anon;
grant execute on function public.set_my_pay_link(text) to authenticated;

-- ─── 3. 받는 사람의 링크가 어느 서비스인가 — 참가 회원 ∧ 정산 중일 때만(아니면 null) ──
create or replace function public.get_match_pay_provider(p_match_id uuid)
returns text
language sql stable security definer
set search_path = public
as $$
    select public.pay_link_provider(a.pay_link)
    from public.match_settlements s
    join public.user_payout_accounts a on a.user_id = s.payee_id
    where s.match_id = p_match_id
      and public.is_match_member(p_match_id)
      and public.match_settlement_open(p_match_id);
$$;
revoke execute on function public.get_match_pay_provider(uuid) from public, anon;
grant execute on function public.get_match_pay_provider(uuid) to authenticated;

-- ─── 4. 송금 링크 — [토스로 보내기]를 누를 때만. 조건 · 시도 제한은 계좌번호와 같다 ──
create or replace function public.get_match_pay_link(p_match_id uuid)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    if not public.is_match_member(p_match_id) then raise exception 'not_match_member'; end if;
    perform public.throttle_hit('payout_account', 30, interval '10 minutes');
    if not public.match_settlement_open(p_match_id) then return null; end if;
    return (
        select a.pay_link
        from public.match_settlements s
        join public.user_payout_accounts a on a.user_id = s.payee_id
        where s.match_id = p_match_id);
end;
$$;
revoke execute on function public.get_match_pay_link(uuid) from public, anon;
grant execute on function public.get_match_pay_link(uuid) to authenticated;

