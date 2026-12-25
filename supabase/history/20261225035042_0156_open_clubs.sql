-- 20261225035042 0156_open_clubs
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-25
-- 0156 클럽 오픈 — `create_club`의 관리자 줄을 걷는다(P8 오픈, 오너 결정 12-25)
--
-- 왜: 0151은 오픈 전까지 클럽 만들기를 관리자에게만 열어 두었다(운영 DB에 클럽이 생기지 않게).
--     여는 날 그 한 줄을 걷는다 — 화면의 스위치(`NEXT_PUBLIC_CLUBS_OPEN`)와 따로 닫아 둔 DB 쪽 문이다.
-- 바뀌는 것은 0151의 정의에서 `clubs_not_open` 한 줄뿐이다. 입력 검증 · 상한(내 클럽 20 · 내가 클럽장 5) ·
-- 이름 중복 · 하루 3번 제한 · 실행 권한은 그대로이고, 요청 키 겉 함수 `create_club_once`는 손대지 않는다.
-- ⚠ 이 마이그레이션이 prod에 들어가면 **스위치가 꺼진 배포에서도 RPC로는 클럽을 만들 수 있다** — 스위치를 켜는 릴리스와 함께 낸다.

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
