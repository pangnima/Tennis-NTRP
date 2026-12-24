-- 20261224110140 0151_clubs
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0151 클럽 (P8 최소 클럽 — 오너 결정 11-27 · 12-24)
--
-- 왜: 자주 함께 치는 모임을 한곳에 묶을 자리가 없다. 명단 · 공지 · 정모를 매번 단톡방과 매칭 초대로 나눠 한다.
-- 결정: ① **클럽 = 명단 + 꼬리표.** 여기서 만드는 것은 명단과 가입뿐이다(테이블 4개). 글과 매칭은 제자리(`posts` · `matches`)에
--          `club_id` 꼬리표만 단다 — 그 둘은 뒤의 마이그레이션이 더한다
--       ② 가입은 둘: **공개 클럽 = 신청 → 클럽장 · 운영진 승인**(「기다리는 단계」의 세 번째 예외 — ROADMAP 11-27) /
--          **초대 링크 = 즉시**(매칭의 초대 링크와 같다). 신청은 「행이 있으면 신청 중」 — 승인하면 명단으로 옮겨지고 거절 · 취소면 지워진다(0099 · 0144와 같은 모양)
--       ③ 역할 셋: owner 클럽장 · officer 운영진 · member 회원. 자격 확인과 잠금은 내부 `lock_club_role` 한 곳
--       ④ **막힌 상태를 만들지 않는다** — 클럽장이 나가면(탈퇴 포함) 가장 오래된 운영진 → 회원이 잇고, 마지막 한 명이 나가면 클럽이 닫힌다.
--          [클럽 닫기] 버튼은 두지 않는다(클럽장 혼자 회원들의 글을 치우는 손이 된다)
--       ⑤ 알리는 것은 넷(`club_applied` · `club_role` · `club_notice` · `club_match`). **거절 · 신청 취소 · 나가기 · 내보내기 · 운영진 해제 ·
--          초대 링크 가입은 알리지 않는다**(0144와 같은 결)
--       ⑥ 명단은 클럽 회원만 읽는다 — 찾기 목록의 인원은 `clubs.member_count`(트리거가 맞춘다)
--       ⑦ 상한: 클럽 회원 200 · 한 사람의 클럽 20 · 한 사람이 클럽장인 클럽 5
--       ⑧ **오픈 전에는 관리자만 만든다**(오너 결정 12-24 — 환경 스위치로 닫아 두고 한 번에 연다. 화면은 `NEXT_PUBLIC_CLUBS_OPEN`,
--          DB는 `create_club`의 한 줄. 오픈 릴리스에서 그 줄을 걷는다)
--
-- 테이블 4개(33 → 37) · 휴대폰 알림 24종. 더하기만 하는 변경이다(prod DB 먼저).
-- ⚠ 알림 타입 26종의 CHECK는 **0150**에 있다(지우는 문장이라 따로 뗐다) — 0150이 먼저다. 0150 없이는 가입 신청 · 승인이 알림을 넣다가 실패한다.

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.clubs (
    id           uuid primary key default gen_random_uuid(),
    name         text not null check (char_length(name) between 2 and 30 and name = btrim(name)),
    intro        text check (intro is null or (char_length(intro) between 1 and 200 and intro = btrim(intro))),
    region       text not null check (region in (
                     'seoul', 'busan', 'daegu', 'incheon', 'gwangju', 'daejeon', 'ulsan', 'sejong', 'gyeonggi',
                     'gangwon', 'chungbuk', 'chungnam', 'jeonbuk', 'jeonnam', 'gyeongbuk', 'gyeongnam', 'jeju')),
    is_listed    boolean not null default true,
    member_count integer not null default 0 check (member_count >= 0),
    hidden_at    timestamptz,
    closed_at    timestamptz,
    created_at   timestamptz not null default now(),
    updated_at   timestamptz
);
comment on table public.clubs is '클럽(0151). 공개(is_listed)면 찾기에 보이고 가입 신청을 받는다 — 비공개는 초대 링크로만. member_count는 명단의 수(트리거). closed_at = 마지막 회원이 나가 닫힘, hidden_at = 관리자 숨김. 쓰기는 RPC 전용.';
-- 이름은 열려 있는 클럽 사이에서 유일하다(찾기에서 가를 수 있게) — 닫힌 클럽의 이름은 다시 쓸 수 있다
create unique index clubs_name_uidx on public.clubs (lower(name)) where closed_at is null;
create index clubs_listed_idx on public.clubs (region, member_count desc) where closed_at is null and is_listed and hidden_at is null;

create table public.club_members (
    club_id   uuid not null references public.clubs(id) on delete cascade,
    user_id   uuid not null references public.users(id) on delete cascade,
    role      text not null default 'member' check (role in ('owner', 'officer', 'member')),
    joined_at timestamptz not null default clock_timestamp(),
    primary key (club_id, user_id)
);
comment on table public.club_members is '클럽 명단(0151). 행이 있으면 클럽 회원 — 상태 컬럼 없음, 나가면 행 삭제. owner 클럽장(클럽당 하나) · officer 운영진 · member 회원. 같은 클럽 회원만 읽는다. 쓰기는 RPC 전용.';
create unique index club_members_owner_uidx on public.club_members (club_id) where role = 'owner';
create index club_members_user_idx on public.club_members (user_id);

create table public.club_applications (
    club_id    uuid not null references public.clubs(id) on delete cascade,
    user_id    uuid not null references public.users(id) on delete cascade,
    note       text check (note is null or (char_length(note) between 1 and 100 and note = btrim(note))),
    created_at timestamptz not null default now(),
    primary key (club_id, user_id)
);
comment on table public.club_applications is '공개 클럽 가입 신청(0151). 행이 있으면 신청 중 — 승인하면 club_members로 옮겨지고 거절 · 취소면 지워진다. 본인과 그 클럽의 클럽장 · 운영진만 읽는다. 쓰기는 RPC 전용.';
create index club_applications_user_idx on public.club_applications (user_id);

create table public.club_secrets (
    club_id      uuid primary key references public.clubs(id) on delete cascade,
    invite_token text unique default replace(gen_random_uuid()::text, '-', '')
);
comment on table public.club_secrets is '클럽 초대 링크의 토큰(0151). null = 꺼짐, 다시 만들면 옛 링크는 무효. 정책 0개 — RPC 전용.';

-- ─── 2. 가시성 도우미 — 정책식이 읽는다 ──────────────────────────────────────
-- definer라 club_members의 RLS를 타지 않는다(정책이 자기 자신을 읽는 재귀를 피한다). 정책에서는 `(select …)`로 한 번만 부른다(0125 `block_peer_ids`와 같다)
create or replace function public.my_club_ids()
returns uuid[]
language sql stable security definer
set search_path = public
as $$
    select coalesce(array_agg(cm.club_id), '{}'::uuid[])
    from public.club_members cm where cm.user_id = (select auth.uid());
$$;
revoke all on function public.my_club_ids() from public, anon;
grant execute on function public.my_club_ids() to authenticated;

create or replace function public.is_club_officer(p_club_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1 from public.club_members cm
        where cm.club_id = p_club_id and cm.user_id = (select auth.uid()) and cm.role in ('owner', 'officer'));
$$;
revoke all on function public.is_club_officer(uuid) from public, anon;
grant execute on function public.is_club_officer(uuid) to authenticated;

-- ─── 3. RLS ──────────────────────────────────────────────────────────────────
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_applications enable row level security;
alter table public.club_secrets enable row level security;

-- 닫힌 클럽은 누구에게도 없다. 공개 클럽은 로그인 회원 전원에게(숨긴 것 제외), 내 클럽은 비공개 · 숨김이어도 보인다
create policy clubs_select on public.clubs
    for select to authenticated using (
        closed_at is null
        and ((is_listed and hidden_at is null) or id = any ((select public.my_club_ids())::uuid[])));
create policy club_members_select on public.club_members
    for select to authenticated using (club_id = any ((select public.my_club_ids())::uuid[]));
create policy club_applications_select on public.club_applications
    for select to authenticated using (user_id = (select auth.uid()) or public.is_club_officer(club_id));

revoke all on public.clubs, public.club_members, public.club_applications, public.club_secrets from anon, authenticated;
grant select on public.clubs, public.club_members, public.club_applications to authenticated;

-- ─── 4. 회원 수 — 명단이 바뀌면 트리거가 맞춘다(찾기 목록이 명단을 읽지 않고 인원을 말한다) ──
create or replace function public.sync_club_member_count()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    if tg_op = 'INSERT' then
        update public.clubs set member_count = member_count + 1 where id = new.club_id;
    elsif tg_op = 'DELETE' then
        update public.clubs set member_count = greatest(member_count - 1, 0) where id = old.club_id;
    end if;
    return null;
end;
$$;
revoke execute on function public.sync_club_member_count() from public, anon, authenticated;
create trigger club_members_count
    after insert or delete on public.club_members
    for each row execute function public.sync_club_member_count();

-- ─── 5. 휴대폰 알림 24종 — 알림 타입 CHECK(26종)는 0150이 갈아 끼웠다 ───────
create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted',
        'match_updated', 'match_ended', 'match_confirmed',
        'game_recorded', 'game_updated', 'game_deleted',
        'weekly_report', 'friend_requested', 'friend_accepted',
        'club_applied', 'club_role', 'club_notice', 'club_match');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

-- ─── 6. 내부 도우미 ──────────────────────────────────────────────────────────
-- 입력 검사 — 만들기와 고치기가 함께 쓴다(이름 · 소개는 다듬은 값을 받는다)
create or replace function public.assert_club_input(p_name text, p_intro text, p_region text)
returns void
language plpgsql immutable
set search_path = public
as $$
begin
    if p_name is null or char_length(p_name) not between 2 and 30 then raise exception 'invalid_club_name'; end if;
    if p_intro is not null and char_length(p_intro) > 200 then raise exception 'invalid_club_intro'; end if;
    if p_region is null or p_region not in (
        'seoul', 'busan', 'daegu', 'incheon', 'gwangju', 'daejeon', 'ulsan', 'sejong', 'gyeonggi',
        'gangwon', 'chungbuk', 'chungnam', 'jeonbuk', 'jeonnam', 'gyeongbuk', 'gyeongnam', 'jeju') then
        raise exception 'invalid_club_region';
    end if;
end;
$$;
revoke all on function public.assert_club_input(text, text, text) from public, anon, authenticated;

-- 자격 확인 + 잠금 — 클럽을 잠그고 내 역할을 돌려준다. p_min = 'member' | 'officer' | 'owner'.
-- 없는 클럽 · 닫힌 클럽 · 내가 회원이 아닌 클럽은 한 코드다(비공개 클럽이 있는지 드러나지 않게)
create or replace function public.lock_club_role(p_club_id uuid, p_min text)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_role text;
begin
    perform 1 from public.clubs c where c.id = p_club_id and c.closed_at is null for update;
    if not found then raise exception 'club_not_found'; end if;
    select cm.role into v_role from public.club_members cm where cm.club_id = p_club_id and cm.user_id = v_uid;
    if v_role is null then raise exception 'club_not_found'; end if;
    if (p_min = 'owner' and v_role <> 'owner') or (p_min = 'officer' and v_role = 'member') then
        raise exception 'club_forbidden';
    end if;
    return v_role;
end;
$$;
revoke all on function public.lock_club_role(uuid, text) from public, anon, authenticated;

-- 알림 스냅샷 — 클럽이 닫히거나 이름이 바뀌어도 문구가 선다
create or replace function public.club_payload(p_club_id uuid)
returns jsonb
language sql stable security definer
set search_path = public
as $$
    select jsonb_build_object('clubId', c.id, 'clubName', c.name) from public.clubs c where c.id = p_club_id;
$$;
revoke all on function public.club_payload(uuid) from public, anon, authenticated;

-- 한 사람의 클럽 수 상한(20) — 가입 · 승인 · 만들기가 함께 본다
create or replace function public.assert_club_room(p_user_id uuid)
returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
    if (select count(*) from public.club_members cm where cm.user_id = p_user_id) >= 20 then
        raise exception 'club_limit';
    end if;
end;
$$;
revoke all on function public.assert_club_room(uuid) from public, anon, authenticated;

-- 명단에서 한 사람을 뺀다 — 클럽장이면 먼저 잇는 사람을 세우고, 마지막 한 명이었으면 클럽을 닫는다.
-- 나가기 · 탈퇴가 함께 쓴다(내보내기는 클럽장을 뺄 수 없어 쓰지 않는다). 부르는 쪽이 클럽 행을 잠근다.
-- 잇는 순서: 가장 오래된 운영진 → 가장 오래된 회원. 이어받은 사람에게만 알린다(누가 나갔는지는 말하지 않는다)
create or replace function public.drop_club_member(p_club_id uuid, p_user_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text;
    v_next uuid;
begin
    select cm.role into v_role from public.club_members cm where cm.club_id = p_club_id and cm.user_id = p_user_id;
    if v_role is null then return; end if;
    delete from public.club_members where club_id = p_club_id and user_id = p_user_id;

    if v_role = 'owner' then
        select cm.user_id into v_next from public.club_members cm
        where cm.club_id = p_club_id
        order by (cm.role = 'officer') desc, cm.joined_at, cm.user_id
        limit 1;
        if v_next is not null then
            update public.club_members set role = 'owner' where club_id = p_club_id and user_id = v_next;
            perform public.send_notifications(array[v_next], 'club_role', null, null, null,
                public.club_payload(p_club_id) || jsonb_build_object('role', 'owner'));
        end if;
    end if;

    if not exists (select 1 from public.club_members cm where cm.club_id = p_club_id) then
        update public.clubs set closed_at = now() where id = p_club_id;
        delete from public.club_applications where club_id = p_club_id;
        update public.club_secrets set invite_token = null where club_id = p_club_id;
    end if;
end;
$$;
revoke all on function public.drop_club_member(uuid, uuid) from public, anon, authenticated;

-- ─── 7. 클럽 만들기 · 고치기 ─────────────────────────────────────────────────
create or replace function public.create_club(p_name text, p_intro text, p_region text, p_listed boolean)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_name text := btrim(coalesce(p_name, ''));
    v_intro text := nullif(btrim(coalesce(p_intro, '')), '');
    v_id uuid;
begin
    -- 오픈 전(오너 결정 12-24) — 관리자만 만든다. 오픈 릴리스에서 이 한 줄을 걷는다
    if not public.is_admin() then raise exception 'clubs_not_open'; end if;
    perform public.assert_club_input(v_name, v_intro, p_region);
    perform public.assert_club_room(v_uid);
    if (select count(*) from public.club_members cm where cm.user_id = v_uid and cm.role = 'owner') >= 5 then
        raise exception 'club_owner_limit';
    end if;
    if exists (select 1 from public.clubs c where lower(c.name) = lower(v_name) and c.closed_at is null) then
        raise exception 'club_name_taken';
    end if;
    perform public.throttle_hit('club_create', 3, interval '1 day');

    insert into public.clubs (name, intro, region, is_listed)
    values (v_name, v_intro, p_region, coalesce(p_listed, true))
    returning id into v_id;
    insert into public.club_secrets (club_id) values (v_id);
    insert into public.club_members (club_id, user_id, role) values (v_id, v_uid, 'owner');
    return v_id;
exception
    -- 같은 이름을 둘이 동시에 만들면 뒤의 것이 유니크 인덱스에 걸린다
    when unique_violation then raise exception 'club_name_taken';
end;
$$;
revoke execute on function public.create_club(text, text, text, boolean) from public, anon;
grant execute on function public.create_club(text, text, text, boolean) to authenticated;

-- 요청 키가 붙은 겉(0148과 같다) — 응답만 끊긴 만들기를 다시 눌러도 「이미 쓰는 이름」이 아니라 처음 만든 클럽이 돌아온다
create or replace function public.create_club_once(p_request_key text, p_name text, p_intro text, p_region text, p_listed boolean)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.create_club(p_name, p_intro, p_region, p_listed);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.create_club_once(text, text, text, text, boolean) from public, anon;
grant execute on function public.create_club_once(text, text, text, text, boolean) to authenticated;

-- 고치기 — 클럽장만. 비공개로 바꾸면 기다리던 신청은 지운다(받을 문이 닫혔다 — 알리지 않는다)
create or replace function public.update_club(p_club_id uuid, p_name text, p_intro text, p_region text, p_listed boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'owner');
    v_name text := btrim(coalesce(p_name, ''));
    v_intro text := nullif(btrim(coalesce(p_intro, '')), '');
    v_listed boolean := coalesce(p_listed, true);
begin
    perform public.assert_club_input(v_name, v_intro, p_region);
    if exists (select 1 from public.clubs c where lower(c.name) = lower(v_name) and c.closed_at is null and c.id <> p_club_id) then
        raise exception 'club_name_taken';
    end if;
    update public.clubs
    set name = v_name, intro = v_intro, region = p_region, is_listed = v_listed, updated_at = now()
    where id = p_club_id;
    if not v_listed then
        delete from public.club_applications where club_id = p_club_id;
    end if;
exception
    when unique_violation then raise exception 'club_name_taken';
end;
$$;
revoke execute on function public.update_club(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.update_club(uuid, text, text, text, boolean) to authenticated;

-- ─── 8. 가입 신청 → 승인 · 거절 ──────────────────────────────────────────────
-- 비공개 · 숨긴 · 닫힌 클럽은 「없는 클럽」 하나로 답한다. 이미 회원이거나 이미 신청했으면 조용히 통과
create or replace function public.apply_club(p_club_id uuid, p_note text default null)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_club public.clubs;
    v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
    select * into v_club from public.clubs c
    where c.id = p_club_id and c.closed_at is null and c.hidden_at is null and c.is_listed;
    if not found then raise exception 'club_not_found'; end if;
    if exists (select 1 from public.club_members cm where cm.club_id = p_club_id and cm.user_id = v_uid) then return; end if;
    if exists (select 1 from public.club_applications a where a.club_id = p_club_id and a.user_id = v_uid) then return; end if;
    if v_note is not null and char_length(v_note) > 100 then raise exception 'invalid_club_note'; end if;
    if v_club.member_count >= 200 then raise exception 'club_full'; end if;
    perform public.assert_club_room(v_uid);
    perform public.throttle_hit('club_apply', 20, interval '1 day');

    insert into public.club_applications (club_id, user_id, note) values (p_club_id, v_uid, v_note);
    -- 클럽장 · 운영진에게. 같은 사람의 신청 알림은 하루 1건 — 취소하고 다시 신청하는 것으로 알림을 쌓지 못한다
    perform public.send_notifications(
        array(select cm.user_id from public.club_members cm where cm.club_id = p_club_id and cm.role in ('owner', 'officer')),
        'club_applied', null, null, v_uid, public.club_payload(p_club_id),
        'club_applied:' || p_club_id::text || ':' || v_uid::text || ':' || to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDD'));
end;
$$;
revoke execute on function public.apply_club(uuid, text) from public, anon;
grant execute on function public.apply_club(uuid, text) to authenticated;

create or replace function public.cancel_club_application(p_club_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    delete from public.club_applications where club_id = p_club_id and user_id = v_uid;
end;
$$;
revoke execute on function public.cancel_club_application(uuid) from public, anon;
grant execute on function public.cancel_club_application(uuid) to authenticated;

-- 승인 · 거절 — 클럽장 · 운영진. 거절은 신청만 지운다(알리지 않는다). 정원이 차면 승인이 막히고 신청은 남는다
create or replace function public.decide_club_application(p_club_id uuid, p_user_id uuid, p_approve boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'officer');
begin
    if not exists (select 1 from public.club_applications a where a.club_id = p_club_id and a.user_id = p_user_id) then
        raise exception 'club_application_not_found';
    end if;
    if coalesce(p_approve, false) then
        if (select c.member_count from public.clubs c where c.id = p_club_id) >= 200 then raise exception 'club_full'; end if;
        -- 신청한 뒤 다른 클럽에 들어가 상한에 닿았을 수 있다 — 승인하는 사람에게는 그 사람의 사정으로 말한다
        if (select count(*) from public.club_members cm where cm.user_id = p_user_id) >= 20 then
            raise exception 'club_applicant_limit';
        end if;
        insert into public.club_members (club_id, user_id) values (p_club_id, p_user_id) on conflict do nothing;
        perform public.send_notifications(array[p_user_id], 'club_role', null, null, auth.uid(),
            public.club_payload(p_club_id) || jsonb_build_object('role', 'member'));
    end if;
    delete from public.club_applications where club_id = p_club_id and user_id = p_user_id;
end;
$$;
revoke execute on function public.decide_club_application(uuid, uuid, boolean) from public, anon;
grant execute on function public.decide_club_application(uuid, uuid, boolean) to authenticated;

-- ─── 9. 초대 링크 — 즉시 가입 ────────────────────────────────────────────────
-- 링크는 클럽장 · 운영진이 건넨다(그들의 뜻이다) — 공개 여부와 상관없이 바로 들어온다. 이미 회원이면 조용히 통과.
-- 관리자가 숨긴 클럽은 링크로도 새 회원을 받지 않는다(숨긴 이름 · 소개가 초대 카드로 돌지 않게 — 아래 `get_invited_club`도 같다)
create or replace function public.join_club(p_token text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_club public.clubs;
begin
    select c.* into v_club from public.club_secrets s join public.clubs c on c.id = s.club_id
    where s.invite_token = p_token and c.closed_at is null and c.hidden_at is null
    for update of c;
    if not found then raise exception 'invalid_club_invite'; end if;
    if exists (select 1 from public.club_members cm where cm.club_id = v_club.id and cm.user_id = v_uid) then
        return v_club.id;
    end if;
    if v_club.member_count >= 200 then raise exception 'club_full'; end if;
    perform public.assert_club_room(v_uid);
    perform public.throttle_hit('club_join', 20, interval '1 day');

    insert into public.club_members (club_id, user_id) values (v_club.id, v_uid) on conflict do nothing;
    delete from public.club_applications where club_id = v_club.id and user_id = v_uid;
    return v_club.id;
end;
$$;
revoke execute on function public.join_club(text) from public, anon;
grant execute on function public.join_club(text) to authenticated;

-- 초대 링크로 읽는 클럽 — **비로그인도**(열쇠는 32자 토큰). 이름 · 소개 · 지역 · 인원뿐이고 회원 이름은 싣지 않는다.
-- 클럽 id와 「이미 회원」은 로그인한 사람에게만 준다. 없는 · 꺼진 링크 · 닫힌 · 숨긴 클럽은 null
create or replace function public.get_invited_club(p_token text)
returns jsonb
language sql stable security definer
set search_path = public
as $$
    select jsonb_strip_nulls(jsonb_build_object(
        'id', case when (select auth.uid()) is not null then c.id end,
        'name', c.name, 'intro', c.intro, 'region', c.region,
        'memberCount', c.member_count, 'full', c.member_count >= 200,
        'joined', exists (select 1 from public.club_members cm where cm.club_id = c.id and cm.user_id = (select auth.uid()))))
    from public.club_secrets s join public.clubs c on c.id = s.club_id
    where s.invite_token = p_token and c.closed_at is null and c.hidden_at is null;
$$;
revoke execute on function public.get_invited_club(text) from public;
grant execute on function public.get_invited_club(text) to anon, authenticated;

-- 초대 링크 읽기 — 클럽장 · 운영진만. 꺼져 있으면 null
create or replace function public.get_club_invite_token(p_club_id uuid)
returns text
language plpgsql stable security definer
set search_path = public
as $$
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    if not public.is_club_officer(p_club_id) then raise exception 'club_forbidden'; end if;
    return (select s.invite_token from public.club_secrets s where s.club_id = p_club_id);
end;
$$;
revoke execute on function public.get_club_invite_token(uuid) from public, anon;
grant execute on function public.get_club_invite_token(uuid) to authenticated;

-- 초대 링크 다시 만들기(p_enabled = true — 옛 링크는 무효) · 끄기(false). 지금의 토큰을 돌려준다
create or replace function public.set_club_invite(p_club_id uuid, p_enabled boolean)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'officer');
    v_token text;
begin
    perform public.throttle_hit('club_manage', 60, interval '1 hour');
    update public.club_secrets
    set invite_token = case when coalesce(p_enabled, false) then replace(gen_random_uuid()::text, '-', '') end
    where club_id = p_club_id
    returning invite_token into v_token;
    return v_token;
end;
$$;
revoke execute on function public.set_club_invite(uuid, boolean) from public, anon;
grant execute on function public.set_club_invite(uuid, boolean) to authenticated;

-- ─── 10. 나가기 · 내보내기 · 역할 ────────────────────────────────────────────
-- 나가기 — 누구나. 클럽장이면 잇는 사람이 서고, 마지막 한 명이면 클럽이 닫힌다(`drop_club_member`)
create or replace function public.leave_club(p_club_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    perform 1 from public.clubs c where c.id = p_club_id for update;
    perform public.drop_club_member(p_club_id, v_uid);
end;
$$;
revoke execute on function public.leave_club(uuid) from public, anon;
grant execute on function public.leave_club(uuid) to authenticated;

-- 내보내기 — 운영진은 회원을, 클럽장은 운영진까지. 클럽장과 나 자신은 내보낼 수 없다. 알리지 않는다
create or replace function public.remove_club_member(p_club_id uuid, p_user_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'officer');
    v_target text;
begin
    select cm.role into v_target from public.club_members cm where cm.club_id = p_club_id and cm.user_id = p_user_id;
    if v_target is null then return; end if;   -- 이미 없으면 조용히 통과
    if p_user_id = auth.uid() or v_target = 'owner' or (v_target = 'officer' and v_role <> 'owner') then
        raise exception 'club_forbidden';
    end if;
    perform public.throttle_hit('club_manage', 60, interval '1 hour');
    delete from public.club_members where club_id = p_club_id and user_id = p_user_id;
end;
$$;
revoke execute on function public.remove_club_member(uuid, uuid) from public, anon;
grant execute on function public.remove_club_member(uuid, uuid) to authenticated;

-- 역할 바꾸기 — 클럽장만. 'officer' 운영진 지정 · 'member' 운영진 해제 · 'owner' 클럽장 넘기기(나는 운영진으로 남는다).
-- 지정과 넘기기만 알린다(해제는 알리지 않는다). 넘기기는 받는 사람의 클럽장 상한(5)을 본다
create or replace function public.set_club_role(p_club_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'owner');
    v_uid uuid := auth.uid();
    v_target text;
begin
    if p_role is null or p_role not in ('owner', 'officer', 'member') then raise exception 'invalid_club_role'; end if;
    if p_user_id = v_uid then raise exception 'club_forbidden'; end if;
    select cm.role into v_target from public.club_members cm where cm.club_id = p_club_id and cm.user_id = p_user_id;
    if v_target is null then raise exception 'club_member_not_found'; end if;
    if v_target = p_role then return; end if;
    perform public.throttle_hit('club_manage', 60, interval '1 hour');

    if p_role = 'owner' then
        if (select count(*) from public.club_members cm where cm.user_id = p_user_id and cm.role = 'owner') >= 5 then
            raise exception 'club_owner_limit';
        end if;
        -- 클럽장은 클럽당 하나(부분 유니크) — 나를 먼저 내린다
        update public.club_members set role = 'officer' where club_id = p_club_id and user_id = v_uid;
        update public.club_members set role = 'owner' where club_id = p_club_id and user_id = p_user_id;
    else
        update public.club_members set role = p_role where club_id = p_club_id and user_id = p_user_id;
    end if;
    if p_role in ('owner', 'officer') then
        perform public.send_notifications(array[p_user_id], 'club_role', null, null, v_uid,
            public.club_payload(p_club_id) || jsonb_build_object('role', p_role));
    end if;
end;
$$;
revoke execute on function public.set_club_role(uuid, uuid, text) from public, anon;
grant execute on function public.set_club_role(uuid, uuid, text) to authenticated;

-- ─── 11. 탈퇴하면 명단에서 뺀다 — `users` 행은 익명화되어 남아 cascade가 돌지 않는다 ──
-- 클럽장이었으면 잇는 사람이 서고, 혼자였으면 클럽이 닫힌다. 글 · 댓글은 남는다(작성자만 「탈퇴한 회원」)
create or replace function public.purge_clubs_on_withdrawal()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
    v_club uuid;
begin
    for v_club in select cm.club_id from public.club_members cm where cm.user_id = new.id loop
        perform 1 from public.clubs c where c.id = v_club for update;
        perform public.drop_club_member(v_club, new.id);
    end loop;
    delete from public.club_applications where user_id = new.id;
    return null;
end;
$$;
revoke execute on function public.purge_clubs_on_withdrawal() from public, anon, authenticated;
create trigger users_purge_clubs
    after update of deleted_at on public.users
    for each row when (old.deleted_at is null and new.deleted_at is not null)
    execute function public.purge_clubs_on_withdrawal();

