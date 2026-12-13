-- 20261213021232 0127_messages
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-13
-- 0127 쪽지 — 회원끼리 주고받는 1:1 메시지(오너 결정 12-12, ROADMAP P6의 비실시간판).
--
-- 왜: 비공개 매칭의 비밀번호를 호스트에게 물어볼 길이 없다. 게시판 글쓴이에게 따로 말할 길도 없다.
-- 결정: ① **상대별로 묶인 쪽지** — 한 사람과 주고받은 것이 한 줄기다. 실시간이 아니다(새 쪽지는 알림으로 안다)
--       ② 모양은 ROADMAP P4의 「대화 모델 하나」 가운데 `direct`만 먼저 — `conversations` · `messages` · `conversation_reads`.
--          참가자 사본 테이블은 두지 않는다: 1:1의 참가자는 `user_low`·`user_high` 두 칸이고,
--          매칭 대화(P5)의 참가자는 `match_members`에서 나온다. P5는 `kind`의 CHECK와 `is_conversation_member()`에 갈래를 더한다
--       ③ 보낼 수 없는 사유(탈퇴 · 차단(양방향) · 상대가 받지 않음)는 **오류 키 하나**로 답한다 — 갈라 말하면 차단 사실이 드러난다
--       ④ 도배 방지: 10분 30통 · 하루에 새 상대 10명 · **답장을 받기 전에는 3통까지**
--       ⑤ 「쪽지 받지 않음」(`users.message_policy = 'none'`)이면 보내기도 막는다 — 답을 못 받는 쪽지가 생기지 않게
--       ⑥ 쪽지에 클라이언트가 넣는 부가 정보(jsonb)는 싣지 않는다 — 가짜 제목·링크를 실을 수 있다. 맥락은 본문의 글자로만 간다
--       ⑦ 지우기는 없다(신고의 증거가 남는다). 원치 않는 상대는 차단한다
--       ⑧ 알림 `message_received` — 대화마다 **안 읽은 알림 1건**. 대화를 열면 그 알림도 읽음이 된다

-- ─── 1. 받는 쪽 설정 ─────────────────────────────────────────────────────────
alter table public.users
    add column message_policy text not null default 'all'
    constraint users_message_policy_check check (message_policy in ('all', 'none'));
comment on column public.users.message_policy is
    '쪽지 받기(0127) — all 모두 · none 받지 않음(보내기도 막힌다). 「함께 친 사람만」은 P6에서 CHECK를 넓힌다';
grant select (message_policy) on public.users to authenticated;

-- ─── 2. 테이블 ───────────────────────────────────────────────────────────────
create table public.conversations (
    id              uuid primary key default gen_random_uuid(),
    kind            text not null default 'direct' check (kind in ('direct')),
    user_low        uuid not null references public.users(id) on delete cascade,
    user_high       uuid not null references public.users(id) on delete cascade,
    last_message_at timestamptz,
    created_at      timestamptz not null default now(),
    constraint conversations_pair_order_check check (user_low < user_high),
    constraint conversations_pair_key unique (user_low, user_high)
);
comment on table public.conversations is '대화(0127). 지금은 1:1 쪽지(direct)뿐 — 두 사람은 user_low < user_high로 한 행. 쓰기는 RPC 전용.';
create index conversations_high_idx on public.conversations (user_high);

create table public.messages (
    id              uuid primary key default gen_random_uuid(),
    conversation_id uuid not null references public.conversations(id) on delete cascade,
    sender_id       uuid references public.users(id) on delete set null,
    body            text not null check (char_length(body) between 1 and 1000 and body = btrim(body)),
    hidden_at       timestamptz,
    created_at      timestamptz not null default clock_timestamp()
);
comment on table public.messages is '쪽지(0127). 그 대화의 두 사람만 읽는다 — 쓰기는 RPC 전용. 지우기는 없다.';
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create table public.conversation_reads (
    conversation_id uuid not null references public.conversations(id) on delete cascade,
    user_id         uuid not null references public.users(id) on delete cascade,
    last_read_at    timestamptz not null,
    primary key (conversation_id, user_id)
);
comment on table public.conversation_reads is '대화마다 내가 어디까지 읽었나(0127). 본인 행만 읽는다 — 쓰기는 RPC 전용.';

-- ─── 3. 이 대화의 사람인가 — P5에서 매칭 대화 갈래를 더한다 ──────────────────
create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1 from public.conversations c
        where c.id = p_conversation_id
          and (c.user_low = (select auth.uid()) or c.user_high = (select auth.uid()))
    );
$$;
revoke all on function public.is_conversation_member(uuid) from public, anon;
grant execute on function public.is_conversation_member(uuid) to authenticated;

-- ─── 4. RLS ──────────────────────────────────────────────────────────────────
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_reads enable row level security;

create policy conversations_select on public.conversations
    for select to authenticated using (user_low = (select auth.uid()) or user_high = (select auth.uid()));
-- 숨긴 쪽지(0128)는 보낸 사람에게만 보인다
create policy messages_select on public.messages
    for select to authenticated using (
        public.is_conversation_member(conversation_id)
        and (hidden_at is null or sender_id = (select auth.uid())));
create policy conversation_reads_select on public.conversation_reads
    for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.conversations, public.messages, public.conversation_reads from anon, authenticated;
grant select on public.conversations, public.messages, public.conversation_reads to authenticated;

-- ─── 5. 알림 타입 추가(16 → 17) ──────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'game_recorded', 'game_updated', 'game_deleted',
    'post_commented', 'message_received'));

-- ─── 6. 쪽지 보내기 — 대화가 없으면 만든다 ───────────────────────────────────
-- 시도 제한은 검사를 모두 통과한 뒤에 센다(뒤에서 raise하면 같은 트랜잭션의 횟수도 되돌아간다).
create or replace function public.send_message(p_to uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_body text := btrim(coalesce(p_body, ''));
    v_low uuid;
    v_high uuid;
    v_conv uuid;
    v_key text;
    v_id uuid;
begin
    if p_to is null or p_to = v_uid then raise exception 'cannot_message_self'; end if;
    if char_length(v_body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
    if (select u.message_policy from public.users u where u.id = v_uid) = 'none' then
        raise exception 'message_disabled_self';
    end if;
    -- 탈퇴 · 차단(양방향) · 받지 않음 — 사유를 가르지 않는다
    if not public.is_active_member(p_to)
       or p_to = any (public.block_peer_ids())
       or (select u.message_policy from public.users u where u.id = p_to) = 'none' then
        raise exception 'message_not_allowed';
    end if;

    v_low := least(v_uid, p_to);
    v_high := greatest(v_uid, p_to);
    select id into v_conv from public.conversations where user_low = v_low and user_high = v_high for update;

    if v_conv is null then
        perform public.throttle_hit('message_new_thread', 10, interval '1 day');
        insert into public.conversations (user_low, user_high) values (v_low, v_high)
        on conflict (user_low, user_high) do nothing
        returning id into v_conv;
        if v_conv is null then
            select id into v_conv from public.conversations where user_low = v_low and user_high = v_high for update;
        end if;
    elsif not exists (select 1 from public.messages m where m.conversation_id = v_conv and m.sender_id = p_to)
          and (select count(*) from public.messages m where m.conversation_id = v_conv and m.sender_id = v_uid) >= 3 then
        -- 상대가 한 번도 답하지 않았다 — 세 통까지만
        raise exception 'message_awaiting_reply';
    end if;
    perform public.throttle_hit('message_send', 30, interval '10 minutes');

    insert into public.messages (conversation_id, sender_id, body) values (v_conv, v_uid, v_body) returning id into v_id;
    update public.conversations set last_message_at = now() where id = v_conv;
    insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (v_conv, v_uid, clock_timestamp())
    on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;

    -- 대화마다 안 읽은 알림 1건. 쪽지는 함께 친 적 없는 사람도 보내므로 actorName은 실명 대신 닉네임으로 덮는다
    v_key := 'message_received:' || v_conv;
    delete from public.notifications where dedupe_key = v_key and user_id = p_to and read_at is not null;
    perform public.send_notifications(
        array[p_to], 'message_received', null, null, v_uid,
        jsonb_strip_nulls(jsonb_build_object(
            'actorName', (select coalesce(nullif(btrim(u.nickname), ''), u.name) from public.users u where u.id = v_uid))),
        v_key);
    return v_id;
end;
$$;
revoke execute on function public.send_message(uuid, text) from public, anon;
grant execute on function public.send_message(uuid, text) to authenticated;

-- ─── 7. 읽음 — 그 상대와의 대화를 지금까지 읽었다. 그 대화의 알림도 함께 읽음이 된다 ──
create or replace function public.mark_conversation_read(p_peer uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_conv uuid;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if p_peer is null or p_peer = v_uid then return; end if;
    select id into v_conv from public.conversations
    where user_low = least(v_uid, p_peer) and user_high = greatest(v_uid, p_peer);
    if v_conv is null then return; end if;

    insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (v_conv, v_uid, clock_timestamp())
    on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;
    update public.notifications set read_at = now()
    where user_id = v_uid and dedupe_key = 'message_received:' || v_conv and read_at is null;
end;
$$;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ─── 8. 쪽지함 — 상대마다 한 줄(마지막 쪽지 · 안 읽음) ───────────────────────
-- 내가 차단한 상대는 목록에서 뺀다. 상대가 나를 막은 대화는 그대로 보인다(막힌 사실을 드러내지 않는다).
create or replace function public.get_message_threads(p_limit integer default 50)
returns table (
    peer_id uuid, peer_name text, peer_nickname text, peer_image text, peer_deleted boolean,
    last_body text, last_at timestamptz, last_mine boolean, unread boolean
)
language sql stable security definer
set search_path = public
as $$
    select
        u.id, u.name, u.nickname, u.profile_image, u.deleted_at is not null,
        lm.body, lm.created_at, lm.sender_id = (select auth.uid()),
        exists (
            select 1 from public.messages m
            where m.conversation_id = c.id and m.hidden_at is null
              and m.sender_id is distinct from (select auth.uid())
              and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz))
    from public.conversations c
    join public.users u on u.id = case when c.user_low = (select auth.uid()) then c.user_high else c.user_low end
    left join public.conversation_reads r on r.conversation_id = c.id and r.user_id = (select auth.uid())
    join lateral (
        select m.body, m.created_at, m.sender_id from public.messages m
        where m.conversation_id = c.id and (m.hidden_at is null or m.sender_id = (select auth.uid()))
        order by m.created_at desc limit 1
    ) lm on true
    where (c.user_low = (select auth.uid()) or c.user_high = (select auth.uid()))
      and not exists (select 1 from public.user_blocks b where b.blocker_id = (select auth.uid()) and b.blocked_id = u.id)
    order by lm.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;
revoke execute on function public.get_message_threads(integer) from public, anon;
grant execute on function public.get_message_threads(integer) to authenticated;

-- ─── 9. 안 읽은 쪽지가 있는가 — 헤더의 점 ────────────────────────────────────
create or replace function public.has_unread_messages()
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.conversations c
        join public.messages m on m.conversation_id = c.id
        left join public.conversation_reads r on r.conversation_id = c.id and r.user_id = (select auth.uid())
        where (c.user_low = (select auth.uid()) or c.user_high = (select auth.uid()))
          and m.hidden_at is null
          and m.sender_id is distinct from (select auth.uid())
          and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)
          and not exists (select 1 from public.user_blocks b
                          where b.blocker_id = (select auth.uid()) and b.blocked_id = m.sender_id)
    );
$$;
revoke execute on function public.has_unread_messages() from public, anon;
grant execute on function public.has_unread_messages() to authenticated;

