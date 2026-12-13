-- 20261213020514 0125_user_blocks
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-13
-- 0125 차단 — 커뮤니티·쪽지(0126·0127)가 읽는 안전판의 토대(오너 결정 12-12).
--
-- 왜: 누구나 쓰는 게시판과 쪽지를 열기 전에, 원치 않는 상대를 스스로 막을 수단이 먼저 있어야 한다(P4에서 당겨 왔다).
-- 결정: ① 차단은 **쪽지·게시판만** 막는다 — 쪽지를 주고받지 못하고 글·댓글이 서로 보이지 않는다.
--          매칭 참가·매칭룸 댓글은 그대로다(호스트는 지금처럼 거절·내보내기로 막는다)
--       ② 양방향으로 듣는다 — 내가 막았든 상대가 막았든 서로 닿지 않는다. 막힌 쪽은 누가 막았는지 읽지 못한다
--       ③ 정책식은 행마다 함수를 부르지 않는다 — `(select public.block_peer_ids())`로 쿼리당 한 번
--       ④ 글·댓글·쪽지·신고를 쓰는 RPC는 모두 `assert_can_write()`를 거친다 — 지금은 활성 회원 확인뿐이고,
--          이용 제한(쓰기 정지)을 넣게 되면 이 한 곳에 넣는다

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.user_blocks (
    blocker_id uuid not null references public.users(id) on delete cascade,
    blocked_id uuid not null references public.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    constraint user_blocks_not_self_check check (blocker_id <> blocked_id)
);
comment on table public.user_blocks is '차단(0125). 내가 막은 행만 읽는다 — 쓰기는 RPC 전용. 쪽지·게시판에만 듣는다.';
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;
create policy user_blocks_select on public.user_blocks
    for select to authenticated using (blocker_id = (select auth.uid()));
revoke all on public.user_blocks from anon, authenticated;
grant select on public.user_blocks to authenticated;

-- ─── 2. 나와 닿지 않는 사람들(양방향) — 정책식이 읽는다 ──────────────────────
-- definer라 user_blocks의 RLS를 타지 않는다(막힌 쪽의 행도 센다). 배열만 돌려주므로 누가 막았는지는 새지 않는다.
create or replace function public.block_peer_ids()
returns uuid[]
language sql stable security definer
set search_path = public
as $$
    select coalesce(array_agg(peer), '{}'::uuid[])
    from (
        select blocked_id as peer from public.user_blocks where blocker_id = (select auth.uid())
        union
        select blocker_id from public.user_blocks where blocked_id = (select auth.uid())
    ) t;
$$;
revoke all on function public.block_peer_ids() from public, anon;
grant execute on function public.block_peer_ids() to authenticated;

-- ─── 3. 쓰는 사람 확인(내부) — 글·댓글·쪽지·신고가 모두 거친다 ───────────────
create or replace function public.assert_can_write()
returns uuid
language plpgsql stable security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    return v_uid;
end;
$$;
revoke all on function public.assert_can_write() from public, anon, authenticated;

-- ─── 4. 차단하기 · 풀기 ──────────────────────────────────────────────────────
create or replace function public.set_user_block(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
begin
    if p_user_id is null or p_user_id = v_uid then raise exception 'cannot_block_self'; end if;
    if not coalesce(p_blocked, false) then
        delete from public.user_blocks where blocker_id = v_uid and blocked_id = p_user_id;
        return;
    end if;
    if not public.is_active_member(p_user_id) then raise exception 'block_target_not_found'; end if;
    perform public.throttle_hit('user_block', 30, interval '1 hour');
    insert into public.user_blocks (blocker_id, blocked_id) values (v_uid, p_user_id)
    on conflict do nothing;
end;
$$;
revoke execute on function public.set_user_block(uuid, boolean) from public, anon;
grant execute on function public.set_user_block(uuid, boolean) to authenticated;

