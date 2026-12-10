-- 20261210122537 0120_payout_accounts
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-10
-- 0120 정산 계좌 — 코트비를 받을 계좌를 내 정보에 한 번 적어 둔다(오너 결정 12-10).
--
-- 왜: 정산 받을 사람이 매칭마다 계좌를 다시 적지 않게. 계좌번호는 개인정보라 **저장만으로는 어디에도 보이지 않는다** —
-- 호스트가 그 매칭의 정산을 시작했을 때(0121), 그 매칭의 참가 회원에게만, 정산 중에만 보인다.
-- 결정: ① 별도 테이블 · **정책 0개**(match_secrets 관용구) — 읽기도 RPC로만. `users` 컬럼으로 두면 본인이 검증 없이 직접 고친다
--       ② 계좌번호는 **암호화해 저장**한다(pgcrypto 대칭 암호화, 키는 Supabase Vault — 덤프·백업에 평문이 남지 않는다).
--          키는 이 마이그레이션이 환경마다 새로 만든다(dev·prod가 서로 다른 키 — 히스토리에 키 값이 실리지 않는다)
--       ③ 화면의 힌트(「****1234」)용으로 끝 4자리만 평문으로 둔다
--       ④ 선택 항목이다 — 가입·프로필 완성 폼에서는 받지 않는다. 탈퇴하면 지운다(users 행이 남아 cascade가 돌지 않는다)

-- ─── 1. 암호화 키(Vault) ─────────────────────────────────────────────────────
do $$
begin
    if not exists (select 1 from vault.secrets where name = 'payout_account_key') then
        perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'payout_account_key',
                                    '정산 계좌번호 암호화 키(0120) — 바꾸면 저장된 계좌를 읽을 수 없다');
    end if;
end $$;

create or replace function public.payout_account_key()
returns text
language plpgsql stable security definer
set search_path = public
as $$
declare
    v_key text;
begin
    select decrypted_secret into v_key from vault.decrypted_secrets where name = 'payout_account_key';
    if v_key is null then raise exception 'payout_key_missing'; end if;
    return v_key;
end;
$$;
revoke all on function public.payout_account_key() from public, anon, authenticated;

-- ─── 2. 테이블 ───────────────────────────────────────────────────────────────
create table public.user_payout_accounts (
    user_id            uuid primary key references public.users(id) on delete cascade,
    bank               text not null check (char_length(bank) between 1 and 20 and bank = btrim(bank)),
    account_number_enc bytea not null,
    account_last4      text not null check (account_last4 ~ '^[0-9]{4}$'),
    holder             text not null check (char_length(holder) between 1 and 20 and holder = btrim(holder)),
    updated_at         timestamptz not null default now()
);
comment on table public.user_payout_accounts is '정산 계좌(0120). 정책 0개 — 읽기·쓰기 모두 RPC. 계좌번호는 암호화(account_number_enc), 끝 4자리만 평문.';
alter table public.user_payout_accounts enable row level security;
revoke all on public.user_payout_accounts from anon, authenticated;

-- ─── 3. 내 계좌 — 읽기 · 저장 · 삭제 ─────────────────────────────────────────
create or replace function public.get_my_payout_account()
returns table (bank text, account_number text, holder text, updated_at timestamptz)
language sql stable security definer
set search_path = public
as $$
    select a.bank, extensions.pgp_sym_decrypt(a.account_number_enc, public.payout_account_key()), a.holder, a.updated_at
    from public.user_payout_accounts a
    where a.user_id = (select auth.uid());
$$;
revoke execute on function public.get_my_payout_account() from public, anon;
grant execute on function public.get_my_payout_account() to authenticated;

-- 계좌번호는 숫자만 남겨 저장한다(하이픈·공백은 적는 사람마다 다르다) — 7~16자리
create or replace function public.set_my_payout_account(p_bank text, p_account_number text, p_holder text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_bank text := btrim(coalesce(p_bank, ''));
    v_number text := regexp_replace(coalesce(p_account_number, ''), '[^0-9]', '', 'g');
    v_holder text := btrim(coalesce(p_holder, ''));
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    if char_length(v_bank) not between 1 and 20 then raise exception 'invalid_payout_bank'; end if;
    if coalesce(p_account_number, '') ~ '[^0-9 -]' or char_length(v_number) not between 7 and 16 then
        raise exception 'invalid_payout_number';
    end if;
    if char_length(v_holder) not between 1 and 20 then raise exception 'invalid_payout_holder'; end if;

    insert into public.user_payout_accounts (user_id, bank, account_number_enc, account_last4, holder, updated_at)
    values (v_uid, v_bank, extensions.pgp_sym_encrypt(v_number, public.payout_account_key()), right(v_number, 4), v_holder, now())
    on conflict (user_id) do update
        set bank = excluded.bank, account_number_enc = excluded.account_number_enc,
            account_last4 = excluded.account_last4, holder = excluded.holder, updated_at = now();
end;
$$;
revoke execute on function public.set_my_payout_account(text, text, text) from public, anon;
grant execute on function public.set_my_payout_account(text, text, text) to authenticated;

create or replace function public.delete_my_payout_account()
returns void
language sql volatile security definer
set search_path = public
as $$
    delete from public.user_payout_accounts where user_id = (select auth.uid());
$$;
revoke execute on function public.delete_my_payout_account() from public, anon;
grant execute on function public.delete_my_payout_account() to authenticated;

-- ─── 4. 탈퇴 — 계좌를 지운다(본문은 0115와 같고 ③ 앞에 한 줄) ─────────────────
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    r record;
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
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
