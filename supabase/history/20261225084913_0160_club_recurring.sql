-- 20261225084913 0160_club_recurring
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-25
-- 0160 클럽 정기 모임 — 템플릿 한 벌(오너 결정 12-25)
--
-- 「매주 화요일 20시, 같은 코트」처럼 되풀이되는 클럽 매칭의 **틀**을 한 번 적어 둔다.
-- 매칭을 저절로 만들지 않는다(크론 없음) — 클럽장 · 운영진이 클럽 화면의 [이번 주 매칭 만들기]를 누르면
-- 이 틀의 값이 채워진 매칭 만들기 폼이 열리고, 만드는 문은 그대로 `create_club_match`다.
-- 그래서 새 상태 · 새 알림이 없다: 틀은 폼의 기본값일 뿐이다.
--
-- 지금은 클럽당 하나다(유니크 인덱스 `club_recurring_templates_club_key`). 주 2~3회 모이는 클럽을 위해
-- 나중에 넓힐 때는 이 인덱스만 걷는다 — 그래서 PK는 `club_id`가 아니라 `id`다.

create table public.club_recurring_templates (
    id uuid primary key default gen_random_uuid(),
    club_id uuid not null references public.clubs(id) on delete cascade,
    weekday smallint not null,            -- 0 = 일요일 … 6 = 토요일(자바스크립트 `getDay()`와 같다)
    start_time time not null,
    duration_minutes integer not null default 120,
    match_type text not null,
    surface text not null,
    court_name text not null,
    court_no text,
    capacity integer not null,
    court_fee integer,
    title text not null,
    notes text,
    updated_by uuid references public.users(id) on delete set null,
    updated_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    constraint club_recurring_weekday_check check (weekday between 0 and 6),
    constraint club_recurring_duration_check check (duration_minutes between 30 and 720),
    constraint club_recurring_match_type_check check (match_type in ('singles', 'men_doubles', 'women_doubles', 'mixed_doubles')),
    constraint club_recurring_surface_check check (surface in ('hard', 'clay', 'grass', 'other')),
    constraint club_recurring_court_name_check check (char_length(court_name) between 1 and 40),
    constraint club_recurring_court_no_check check (court_no is null or char_length(court_no) between 1 and 10),
    constraint club_recurring_capacity_check check (capacity between 2 and 50),
    constraint club_recurring_court_fee_check check (court_fee is null or court_fee between 0 and 10000000),
    constraint club_recurring_title_check check (char_length(title) between 1 and 40),
    constraint club_recurring_notes_check check (notes is null or char_length(notes) <= 500)
);
comment on table public.club_recurring_templates is '클럽 정기 모임의 틀(0160). 클럽당 하나 — 매칭 만들기 폼의 기본값일 뿐이고 매칭을 저절로 만들지 않는다. 클럽 회원이 읽고, 쓰기는 RPC 전용(클럽장 · 운영진).';
create unique index club_recurring_templates_club_key on public.club_recurring_templates (club_id);

alter table public.club_recurring_templates enable row level security;
revoke all on public.club_recurring_templates from anon, authenticated;
grant select on public.club_recurring_templates to authenticated;

-- 읽기 = 그 클럽의 회원(매칭 탭의 한 줄 「매주 화 20:00 · …」). 클럽 밖 회원에게는 행째 없다
create policy club_recurring_templates_select on public.club_recurring_templates
    for select to authenticated
    using (club_id = any ((select public.my_club_ids())::uuid[]));

-- 저장(만들기 · 고치기) — 클럽장 · 운영진. 검사는 매칭 만들기(`create_match`)와 같은 코드로 말한다
create or replace function public.save_club_recurring(
    p_club_id uuid, p_weekday integer, p_start_time time, p_duration_minutes integer, p_match_type text, p_surface text,
    p_court_name text, p_court_no text, p_capacity integer, p_court_fee integer, p_title text, p_notes text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'officer');   -- 클럽 회원이 아니면 `club_not_found`, 회원이면 `club_forbidden`
    v_uid uuid := auth.uid();
    v_title text := public.normalize_match_title(p_title);        -- 1~40자가 아니면 `invalid_title`
    v_court text := public.canonical_court_name(p_court_name);    -- 같은 코트의 대표 철자로
    v_no text := nullif(btrim(p_court_no), '');
    v_notes text := nullif(btrim(p_notes), '');
    v_id uuid;
begin
    perform public.assert_can_write();
    perform public.throttle_hit('club_recurring', 30, interval '1 hour');
    if p_weekday is null or p_weekday < 0 or p_weekday > 6 then raise exception 'invalid_recurring_weekday'; end if;
    if p_start_time is null then raise exception 'invalid_recurring_time'; end if;
    if p_duration_minutes is null or p_duration_minutes < 30 or p_duration_minutes > 720 then raise exception 'invalid_recurring_duration'; end if;
    if p_match_type is null or p_match_type not in ('singles', 'men_doubles', 'women_doubles', 'mixed_doubles') then raise exception 'invalid_match_type'; end if;
    if p_surface is null or p_surface not in ('hard', 'clay', 'grass', 'other') then raise exception 'invalid_surface'; end if;
    if v_court is null or char_length(v_court) > 40 then raise exception 'invalid_court'; end if;
    if v_no is not null and char_length(v_no) > 10 then raise exception 'invalid_court_no'; end if;
    if p_capacity is null or p_capacity < 2 or p_capacity > 50 then raise exception 'invalid_capacity'; end if;
    if p_court_fee is not null and (p_court_fee < 0 or p_court_fee > 10000000) then raise exception 'invalid_court_fee'; end if;
    if v_notes is not null and char_length(v_notes) > 500 then raise exception 'invalid_notes'; end if;

    insert into public.club_recurring_templates as t
        (club_id, weekday, start_time, duration_minutes, match_type, surface, court_name, court_no, capacity, court_fee, title, notes, updated_by)
    values (p_club_id, p_weekday, p_start_time, p_duration_minutes, p_match_type, p_surface, v_court, v_no, p_capacity, p_court_fee, v_title, v_notes, v_uid)
    on conflict (club_id) do update set
        weekday = excluded.weekday, start_time = excluded.start_time, duration_minutes = excluded.duration_minutes,
        match_type = excluded.match_type, surface = excluded.surface, court_name = excluded.court_name, court_no = excluded.court_no,
        capacity = excluded.capacity, court_fee = excluded.court_fee, title = excluded.title, notes = excluded.notes,
        updated_by = excluded.updated_by, updated_at = now()
    returning t.id into v_id;
    return v_id;
end;
$$;
revoke execute on function public.save_club_recurring(uuid, integer, time, integer, text, text, text, text, integer, integer, text, text) from public, anon;
grant execute on function public.save_club_recurring(uuid, integer, time, integer, text, text, text, text, integer, integer, text, text) to authenticated;

-- 지우기 — 클럽장 · 운영진. 없으면 아무 일도 없다. 이미 만든 매칭은 그대로다(틀은 기본값일 뿐이다)
create or replace function public.delete_club_recurring(p_club_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'officer');
begin
    perform public.throttle_hit('club_recurring', 30, interval '1 hour');
    delete from public.club_recurring_templates where club_id = p_club_id;
end;
$$;
revoke execute on function public.delete_club_recurring(uuid) from public, anon;
grant execute on function public.delete_club_recurring(uuid) to authenticated;

