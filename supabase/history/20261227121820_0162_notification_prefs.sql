-- 20261227121820 0162_notification_prefs
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-27
-- 0162 받을 알림 — 휴대폰 알림을 묶음마다 끈다 (12-27)
--
-- 왜: 휴대폰 알림(0129)은 기기마다 켜고 끄는 스위치 하나뿐이었다 — 「쪽지는 받고 댓글은 끄고 싶다」를 할 수 없어 통째로 끄게 된다.
-- 결정(오너 12-27):
--   ① **끌 수 있는 것은 선택 알림 여섯 묶음뿐** — 댓글(`comments`) · 쪽지(`messages`) · 경기 기록(`games`) · 주간 리포트(`report`) ·
--      친구(`friends`) · 클럽 소식(`clubs`). 매칭 진행 알림(신청 · 승인 · 변경 · 내일 매칭 · 경기 종료 · 정산 · 삭제 · 확정 …)과
--      클럽 가입 신청 · 내 자격 변경은 **늘 온다** — 놓치면 일정이 어긋나거나 기록이 틀린 채 확정된다.
--      클럽 묶음은 0159의 클럽별 [알림 끄기]와 같은 범위(새 공지 · 새 매칭)다.
--   ② **끄는 것은 휴대폰 알림뿐** — 알림 목록에는 그대로 쌓인다(알림을 넣는 함수는 건드리지 않는다). 걸러내는 곳은 푸시 작업을
--      고르는 `get_push_jobs` 하나다. 주간 리포트만은 앱(`weekly-send.ts`)이 받는 사람에서 빼 목록에도 쌓지 않는다
--      (「휴대폰 알림을 켠 회원에게만 쌓는다」가 그 알림의 규칙이다 — 0139).
--   ③ 설정은 **계정마다 하나**(기기마다가 아니다 — 기기의 켜고 끄기는 `push_subscriptions`가 맡는다).
--   ④ 저장은 `users`의 배열 칸 하나 — 끈 묶음의 키만 담는다(기본 = 빈 배열 = 전부 받는다). CHECK가 여섯 키만 받는다.
--      jsonb + 캐스팅으로 두지 않는다: 값 하나가 틀리면 `get_push_jobs`가 예외로 죽어 같은 묶음의 푸시가 함께 사라진다.
--   ⑤ **끈 사실은 본인만 안다** — 이 칸에는 select 권한을 주지 않는다(0110: users는 컬럼 권한. 0159의 클럽 알림 끄기와 같다).
--      내 값은 `get_my_push_muted_groups`로 읽는다.
--   ⑥ 타입 → 묶음의 표는 `notification_push_group` 하나 — 앱 `lib/notifications/prefs.ts`가 그 거울이다(테스트가 글자를 대조한다).
--
-- 더하기만 하는 변경이다(prod DB 먼저 — 옛 앱은 이 칸과 함수를 모른다. `get_push_jobs`는 모양 그대로다).

-- ─── 1. 칸 ─────────────────────────────────────────────────────────────────
alter table public.users
    add column push_muted_groups text[] not null default '{}';

alter table public.users
    add constraint users_push_muted_groups_check
    check (push_muted_groups <@ array['comments', 'messages', 'games', 'report', 'friends', 'clubs']::text[]);

comment on column public.users.push_muted_groups is
    '휴대폰 알림을 끈 묶음의 키(0162) — 빈 배열 = 전부 받는다. 본인만 읽는다(select 권한 없음 — get_my_push_muted_groups)';

-- ─── 2. 타입 → 묶음 ─────────────────────────────────────────────────────────
-- 여섯 묶음 밖의 타입은 null — 끌 수 없는 알림이다. 앱 `PUSH_GROUPS`의 거울.
create or replace function public.notification_push_group(p_type text)
returns text
language sql immutable
set search_path = public
as $$
    select case
        when p_type in ('match_commented', 'post_commented') then 'comments'
        when p_type in ('message_received') then 'messages'
        when p_type in ('game_recorded', 'game_updated', 'game_deleted') then 'games'
        when p_type in ('weekly_report') then 'report'
        when p_type in ('friend_requested', 'friend_accepted') then 'friends'
        when p_type in ('club_notice', 'club_match') then 'clubs'
    end;
$$;

revoke all on function public.notification_push_group(text) from public, anon, authenticated;

-- ─── 3. 내 설정 읽기 · 바꾸기 ───────────────────────────────────────────────
create or replace function public.get_my_push_muted_groups()
returns text[]
language sql stable security definer
set search_path = public
as $$
    select coalesce((select u.push_muted_groups from public.users u where u.id = auth.uid()), '{}'::text[]);
$$;

revoke execute on function public.get_my_push_muted_groups() from public, anon;
grant execute on function public.get_my_push_muted_groups() to authenticated;

-- 한 묶음씩 더하고 뺀다 — 배열을 통째로 받으면 두 기기의 저장이 서로를 덮는다. 돌려주는 것은 바뀐 뒤의 배열.
create or replace function public.set_push_group_muted(p_group text, p_muted boolean)
returns text[]
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_groups text[];
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if p_group is null
       or not (array[p_group] <@ array['comments', 'messages', 'games', 'report', 'friends', 'clubs']::text[]) then
        raise exception 'invalid_push_group';
    end if;

    update public.users u
       set push_muted_groups = case
               when coalesce(p_muted, false) and not (p_group = any (u.push_muted_groups)) then u.push_muted_groups || p_group
               when coalesce(p_muted, false) then u.push_muted_groups
               else array_remove(u.push_muted_groups, p_group)
           end
     where u.id = v_uid and u.deleted_at is null
    returning u.push_muted_groups into v_groups;
    if not found then raise exception 'not_authenticated'; end if;
    return v_groups;
end;
$$;

revoke execute on function public.set_push_group_muted(text, boolean) from public, anon;
grant execute on function public.set_push_group_muted(text, boolean) to authenticated;

-- ─── 4. 푸시 작업 고르기 — 끈 묶음의 알림은 뺀다 ────────────────────────────
-- 0137의 정의 + 마지막 조건 하나. 모양 · 권한(service_role 전용)은 그대로다.
create or replace function public.get_push_jobs(p_ids uuid[])
returns table (
    notification_id uuid, user_id uuid, type text, payload jsonb,
    match_id uuid, game_id uuid, actor_user_id uuid, created_at timestamptz,
    subscriptions jsonb
)
language sql stable security definer
set search_path = public
as $$
    select n.id, n.user_id, n.type, n.payload, n.match_id, n.game_id, n.actor_user_id, n.created_at,
           s.subs
    from public.notifications n
    cross join lateral (
        select jsonb_agg(jsonb_build_object('endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth)
                         order by ps.updated_at desc) as subs
        from public.push_subscriptions ps
        where ps.user_id = n.user_id
    ) s
    where n.id = any (p_ids[1:500])
      and n.read_at is null
      and public.is_push_notification(n.type, n.match_id, n.payload)
      and public.is_active_member(n.user_id)
      and s.subs is not null
      and not exists (
          select 1 from public.users u
          where u.id = n.user_id
            and public.notification_push_group(n.type) = any (u.push_muted_groups))
    order by n.created_at;
$$;

revoke all on function public.get_push_jobs(uuid[]) from public, anon, authenticated;
grant execute on function public.get_push_jobs(uuid[]) to service_role;
