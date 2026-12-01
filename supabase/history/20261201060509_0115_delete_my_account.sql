-- 0115_delete_my_account
--
-- 회원 탈퇴를 RPC 하나로(12-01). 그전에는 서버 액션이 `users`를 직접 UPDATE(익명화)하고 끝이었다:
--   · 로그인 시스템(auth.users)에 이메일·이름·닉네임·휴대폰·아이디가 그대로 남았다(가입 때 넣은 raw_user_meta_data).
--   · 같은 이메일·같은 소셜 계정으로 다시 가입할 수 없었다(오너 결정 12-01: **다시 가입할 수 있다** — 새 계정, 기록은 안 이어진다).
--   · 호스트가 탈퇴해도 그 매칭이 주인 없이 남아 신청을 받았다.
--
-- 순서가 중요하다: 내 행 잠금 → 내가 연 매칭 정리 → 참가만 한 매칭에서 나가기 → 익명화(알림이 실명으로 나간 뒤) → 로그인 계정 삭제.
-- 매칭 정리는 기존 RPC를 그대로 부른다 — `auth.uid()`는 요청의 JWT를 읽으므로 이 함수 안에서 불러도 호출자가 그대로다.

-- ─── 1. 탈퇴 ─────────────────────────────────────────────────────────────────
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
            -- 스코어가 있다 — 입구만 닫는다. 확정은 자동 확정(종료 7일 뒤)이 한다:
            -- 여기서 확정하면 풀 수 있는 사람(호스트)이 사라져 스코어 오타를 아무도 못 고친다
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

-- ─── 2. 보호 칸 트리거 — 탈퇴 행의 personal_ntrp는 언제나 null ───────────────
-- 탈퇴한 사람이 뛴 게임을 남이 고치면 레이팅 재계산(service_role)이 탈퇴 행을 다시 채웠다. 쓰는 곳(서버 재계산·백필 스크립트)을
-- 각각 고치지 않고 여기 한 곳에서 막는다 — 역할 검사보다 앞이라 service_role에도 적용된다. 나머지는 0111 그대로.
create or replace function public.guard_user_protected_columns()
returns trigger language plpgsql set search_path = public as $$
begin
    if old.deleted_at is not null then new.personal_ntrp := null; end if;
    if current_user not in ('authenticated', 'anon') then return new; end if;
    if new.role is distinct from old.role then raise exception 'protected_column'; end if;
    -- 탈퇴는 한 방향이다 — 찍힌 시각을 지우거나 바꿀 수 없다
    if old.deleted_at is not null and new.deleted_at is distinct from old.deleted_at then
        raise exception 'protected_column';
    end if;
    -- 이메일은 로그인 계정(auth)의 거울이다 — 탈퇴 익명화로 바꾸는 것만 허용
    if new.email is distinct from old.email and new.deleted_at is null then
        raise exception 'protected_column';
    end if;
    if new.personal_ntrp is distinct from old.personal_ntrp
       and not (new.personal_ntrp is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    if new.ntrp is distinct from old.ntrp
       and (old.ntrp is not null or new.ntrp is null or new.ntrp < 1.0 or new.ntrp > 7.0) then
        raise exception 'protected_column';
    end if;
    if new.login_id is distinct from old.login_id and old.login_id is not null
       and not (new.login_id is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    return new;
end;
$$;
revoke all on function public.guard_user_protected_columns() from public, anon, authenticated;

-- ─── 3. 탈퇴한 행은 고칠 수 없다 ─────────────────────────────────────────────
-- 만료 전 토큰(최대 1시간)으로 익명화된 행에 이름을 다시 쓸 수 있었다. `using`만 조인다 — `with check`까지 조이면
-- 익명화 UPDATE 자신(새 행의 deleted_at이 찬다)이 막힌다(이 마이그레이션이 먼저 들어간 동안의 옛 탈퇴 액션 포함).
drop policy users_update on public.users;
create policy users_update on public.users
    for update to authenticated
    using (id = (select auth.uid()) and deleted_at is null)
    with check (id = (select auth.uid()));
