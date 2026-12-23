-- 20261223123815 0143_rackets
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0143 라켓 · 스트링 교체 주기 (12-24)
--
-- 내 라켓을 적어 두고 **스트링을 갈 때**를 본다. 기준은 둘 — 줄을 갈고 지난 날 수와 그 뒤에 친 게임 수 — 가운데 더 찬 쪽이다.
-- 게임 수는 저장하지 않는다: 주력 라켓의 것은 앱이 내 경기 기록(`get_user_games`)에서 그때그때 센다(복식 1 · 단식 2).
-- 여기 남는 것은 라켓과, 경기 기록에 없는 사용(레슨) · 교체 이력뿐이다. **본인만 읽는다**(남에게 보이는 자리가 없다).
--
--   · `rackets` — 한 사람 10자루까지. 주력은 한 자루(부분 유니크 인덱스), 첫 라켓은 저절로 주력이다.
--     교체 기준(`target_games` 5~300 · `target_days` 14~365)은 줄 종류의 권장값으로 시작해 본인이 고친다.
--   · `racket_usage_logs` — `lesson`(레슨 1회 = 2게임으로 센다) · `restring`(교체한 날 — 이력용, 기준일의 정본은 `rackets.last_strung_at`).
--   · 쓰기는 RPC만(쓰기 정책 없음). 탈퇴하면 지운다(트리거 — `users` 행은 익명화되어 남아 FK cascade가 돌지 않는다).

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.rackets (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    name text not null constraint rackets_name_check check (char_length(name) between 1 and 40),
    is_primary boolean not null default false,
    string_type text not null constraint rackets_string_type_check check (string_type in ('poly', 'hybrid', 'multi', 'gut')),
    string_name text constraint rackets_string_name_check check (char_length(string_name) between 1 and 40),
    tension text constraint rackets_tension_check check (char_length(tension) between 1 and 20),
    last_strung_at date not null,
    target_games integer not null constraint rackets_target_games_check check (target_games between 5 and 300),
    target_days integer not null constraint rackets_target_days_check check (target_days between 14 and 365),
    created_at timestamptz not null default now(),
    updated_at timestamptz
);
comment on table public.rackets is '내 라켓 · 스트링(0143). 본인만 읽는다 — 쓰기는 RPC 전용. 게임 수는 저장하지 않고 앱이 경기 기록에서 센다.';
create unique index rackets_primary_idx on public.rackets (user_id) where is_primary;
create index rackets_user_idx on public.rackets (user_id, created_at);

create table public.racket_usage_logs (
    id uuid primary key default gen_random_uuid(),
    racket_id uuid not null references public.rackets(id) on delete cascade,
    user_id uuid not null references public.users(id) on delete cascade,
    kind text not null constraint racket_usage_logs_kind_check check (kind in ('lesson', 'restring')),
    game_delta numeric(4, 1) not null default 0 constraint racket_usage_logs_delta_check check (game_delta between 0 and 20),
    occurred_on date not null,
    created_at timestamptz not null default now()
);
comment on table public.racket_usage_logs is '라켓 사용 이력(0143) — 레슨(게임 수에 더한다) · 스트링 교체. 본인만 읽는다, 쓰기는 RPC 전용.';
create index racket_usage_logs_racket_idx on public.racket_usage_logs (racket_id, occurred_on);
create index racket_usage_logs_user_idx on public.racket_usage_logs (user_id, created_at desc);

alter table public.rackets enable row level security;
alter table public.racket_usage_logs enable row level security;
create policy rackets_select on public.rackets
    for select to authenticated using (user_id = (select auth.uid()));
create policy racket_usage_logs_select on public.racket_usage_logs
    for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.rackets from anon, authenticated;
revoke all on public.racket_usage_logs from anon, authenticated;
grant select on public.rackets to authenticated;
grant select on public.racket_usage_logs to authenticated;

-- ─── 2. 내부 — 내 라켓 잠그기 · 오늘(KST) ────────────────────────────────────
create or replace function public.lock_my_racket(p_racket_id uuid)
returns public.rackets
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_racket public.rackets;
begin
    select * into v_racket from public.rackets where id = p_racket_id and user_id = v_uid for update;
    if not found then raise exception 'racket_not_found'; end if;   -- 없는 것과 남의 것을 가르지 않는다
    return v_racket;
end;
$$;
revoke execute on function public.lock_my_racket(uuid) from public, anon, authenticated;

-- ─── 3. 라켓 추가 · 수정 ─────────────────────────────────────────────────────
create or replace function public.save_racket(
    p_racket_id uuid, p_name text, p_string_type text, p_string_name text, p_tension text,
    p_last_strung_at date, p_target_games integer, p_target_days integer)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_name text := btrim(coalesce(p_name, ''));
    v_string_name text := nullif(btrim(coalesce(p_string_name, '')), '');
    v_tension text := nullif(btrim(coalesce(p_tension, '')), '');
    v_today date := (now() at time zone 'Asia/Seoul')::date;
    v_id uuid;
begin
    if char_length(v_name) not between 1 and 40 then raise exception 'invalid_racket_name'; end if;
    if p_string_type is null or p_string_type not in ('poly', 'hybrid', 'multi', 'gut') then raise exception 'invalid_string_type'; end if;
    if char_length(coalesce(v_string_name, '')) > 40 or char_length(coalesce(v_tension, '')) > 20 then raise exception 'invalid_racket_string'; end if;
    if p_last_strung_at is null or p_last_strung_at > v_today or p_last_strung_at < v_today - 3650 then raise exception 'invalid_strung_date'; end if;
    if p_target_games is null or p_target_games not between 5 and 300
        or p_target_days is null or p_target_days not between 14 and 365 then
        raise exception 'invalid_racket_target';
    end if;

    if p_racket_id is null then
        perform pg_advisory_xact_lock(hashtext('rackets:' || v_uid::text));
        if (select count(*) from public.rackets where user_id = v_uid) >= 10 then raise exception 'racket_limit'; end if;
        insert into public.rackets (user_id, name, is_primary, string_type, string_name, tension, last_strung_at, target_games, target_days)
        values (v_uid, v_name, not exists (select 1 from public.rackets where user_id = v_uid),
                p_string_type, v_string_name, v_tension, p_last_strung_at, p_target_games, p_target_days)
        returning id into v_id;
        return v_id;
    end if;

    perform public.lock_my_racket(p_racket_id);
    update public.rackets
    set name = v_name, string_type = p_string_type, string_name = v_string_name, tension = v_tension,
        last_strung_at = p_last_strung_at, target_games = p_target_games, target_days = p_target_days, updated_at = now()
    where id = p_racket_id;
    return p_racket_id;
end;
$$;
revoke execute on function public.save_racket(uuid, text, text, text, text, date, integer, integer) from public, anon;
grant execute on function public.save_racket(uuid, text, text, text, text, date, integer, integer) to authenticated;

-- ─── 4. 주력 지정 — 한 자루만(먼저 내리고 올린다) ────────────────────────────
create or replace function public.set_primary_racket(p_racket_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_racket public.rackets := public.lock_my_racket(p_racket_id);
begin
    if v_racket.is_primary then return; end if;
    update public.rackets set is_primary = false where user_id = v_racket.user_id and is_primary;
    update public.rackets set is_primary = true, updated_at = now() where id = p_racket_id;
end;
$$;
revoke execute on function public.set_primary_racket(uuid) from public, anon;
grant execute on function public.set_primary_racket(uuid) to authenticated;

-- ─── 5. 교체 완료 — 기준일을 옮기고 이력에 남긴다 ────────────────────────────
create or replace function public.mark_racket_restrung(p_racket_id uuid, p_date date)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_racket public.rackets := public.lock_my_racket(p_racket_id);
    v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
    if p_date is null or p_date > v_today or p_date < v_today - 3650 then raise exception 'invalid_strung_date'; end if;
    update public.rackets set last_strung_at = p_date, updated_at = now() where id = p_racket_id;
    insert into public.racket_usage_logs (racket_id, user_id, kind, game_delta, occurred_on)
    values (p_racket_id, v_racket.user_id, 'restring', 0, p_date);
end;
$$;
revoke execute on function public.mark_racket_restrung(uuid, date) from public, anon;
grant execute on function public.mark_racket_restrung(uuid, date) to authenticated;

-- ─── 6. 레슨 1회 — 경기 기록에 없는 사용. 2게임으로 센다(오늘 날짜) ──────────
create or replace function public.add_racket_lesson(p_racket_id uuid)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_racket public.rackets := public.lock_my_racket(p_racket_id);
    v_id uuid;
begin
    perform public.throttle_hit('racket_lesson', 20, interval '1 hour');
    insert into public.racket_usage_logs (racket_id, user_id, kind, game_delta, occurred_on)
    values (p_racket_id, v_racket.user_id, 'lesson', 2.0, (now() at time zone 'Asia/Seoul')::date)
    returning id into v_id;
    return v_id;
end;
$$;
revoke execute on function public.add_racket_lesson(uuid) from public, anon;
grant execute on function public.add_racket_lesson(uuid) to authenticated;

-- ─── 7. 이력 지우기 — 잘못 누른 레슨만(교체 이력은 기준일과 함께 남는다) ─────
create or replace function public.delete_racket_log(p_log_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_log public.racket_usage_logs;
begin
    select * into v_log from public.racket_usage_logs where id = p_log_id and user_id = v_uid for update;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    if v_log.kind <> 'lesson' then raise exception 'racket_log_not_deletable'; end if;
    delete from public.racket_usage_logs where id = p_log_id;
end;
$$;
revoke execute on function public.delete_racket_log(uuid) from public, anon;
grant execute on function public.delete_racket_log(uuid) to authenticated;

-- ─── 8. 라켓 지우기 — 주력을 지우면 가장 먼저 적은 라켓이 주력을 잇는다 ──────
create or replace function public.delete_racket(p_racket_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_racket public.rackets := public.lock_my_racket(p_racket_id);
begin
    delete from public.rackets where id = p_racket_id;
    if v_racket.is_primary then
        update public.rackets set is_primary = true
        where id = (select r.id from public.rackets r where r.user_id = v_racket.user_id order by r.created_at limit 1);
    end if;
end;
$$;
revoke execute on function public.delete_racket(uuid) from public, anon;
grant execute on function public.delete_racket(uuid) to authenticated;

-- ─── 9. 탈퇴하면 지운다 — `users` 행은 익명화되어 남는다 ─────────────────────
create or replace function public.purge_rackets_on_withdrawal()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    delete from public.rackets where user_id = new.id;
    return null;
end;
$$;
revoke execute on function public.purge_rackets_on_withdrawal() from public, anon, authenticated;
create trigger users_purge_rackets
    after update of deleted_at on public.users
    for each row when (old.deleted_at is null and new.deleted_at is not null)
    execute function public.purge_rackets_on_withdrawal();
