-- dev 시드 — 견본 매칭 12개 + **3달 치 기록**(90일 전 ~ 그저께, 직접 기록과 지난 매칭). **dev(테스트) DB 전용**이다(prod에 돌리지 않는다).
--
-- 쓰는 법(셋 다 dev에서):
--   1) npm run db:reset-dev             ← 전부 비우고 테스트 계정 53개를 다시 만든다(scripts/reset-dev.ts)
--   2) 이 파일을 통째로 실행             ← Supabase SQL Editor 또는 MCP execute_sql
--   3) npm run db:backfill-personal-ntrp ← 레이팅 캐시
-- 기록만 다시 넣고 싶으면 1) 대신:
--   delete from public.notifications; delete from public.game_edits; delete from public.games; delete from public.matches;
--   delete from public.reports; delete from public.posts; delete from public.conversations; delete from public.user_blocks;
--   delete from public.clubs;   -- 명단 · 가입 신청 · 초대 토큰은 cascade로 함께
--   update public.users set personal_ntrp = null;
--
-- 테이블에 직접 넣지 않고 **RPC를 회원 권한으로 부른다**(request.jwt.claims) — 화면과 같은 검증을 통과한 데이터만 들어간다.
-- 계정은 **이름**(남자NN·여자NN)으로 찾는다 — 아이디(`aaaa`…)가 바뀌어도 이 파일은 그대로다.
--
-- 눈여겨볼 계정
--   남자01(`aaaa`) · 여자01(`aaaaa`) · 관리자(`admin`) — **기록 0건**. 어떤 매칭·게임에도 넣지 않는다(빈 화면 확인용)
--   남자10(`jjjj`) — 주인공. 견본 매칭 대부분에 들어 있고 기록이 가장 많다
--   남자26(`zzzz`) · 여자26(`zzzzz`) — 3게임뿐(랭킹 기준 5게임 미달)
--   남자25(`yyyy`) — 통계 비공개(reset-dev.ts가 켠다)
--
-- 날짜는 실행한 날 기준(current_date ± n)이라 언제 돌려도 「지난 매칭 / 다가오는 매칭」이 섞여 나온다.
-- 3달 치는 난수가 아니라 번호로 계산한다 — 다시 돌려도 같은 대진·같은 스코어가 나온다.

create or replace function pg_temp.uid(p_name text) returns uuid language sql stable as $$
    select id from public.users where name = p_name and deleted_at is null and role = 'member' and name ~ '^(남자|여자)[0-9]{2}$' limit 1;
$$;

-- 그 회원으로 행동한다
create or replace function pg_temp.act(p_name text) returns void language plpgsql as $$
begin
    perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(p_name), 'role', 'authenticated')::text, true);
end;
$$;

-- 자리 하나 — 회원 이름이면 회원, 아니면 비회원(NTRP 3.0 · 오른손)
create or replace function pg_temp.pl(p_team integer, p_slot integer, p_who text) returns jsonb language sql stable as $$
    select case when pg_temp.uid(p_who) is not null
        then jsonb_build_object('team', p_team, 'slot', p_slot, 'userId', pg_temp.uid(p_who))
        else jsonb_build_object('team', p_team, 'slot', p_slot, 'name', p_who, 'ntrp', 3.0, 'hand', 'right') end;
$$;

-- 단식 한 게임 / 복식 한 게임(둘째 자리 = 백) / 예정 게임(스코어 없음)
create or replace function pg_temp.s(a text, b text, t1 integer, t2 integer) returns jsonb language sql stable as $$
    select jsonb_build_object('players', jsonb_build_array(pg_temp.pl(1, 1, a), pg_temp.pl(2, 1, b)),
                              'sets', jsonb_build_array(jsonb_build_object('t1', t1, 't2', t2)));
$$;
create or replace function pg_temp.d(a1 text, a2 text, b1 text, b2 text, t1 integer, t2 integer) returns jsonb language sql stable as $$
    select jsonb_build_object(
        'players', jsonb_build_array(pg_temp.pl(1, 1, a1), pg_temp.pl(1, 2, a2), pg_temp.pl(2, 1, b1), pg_temp.pl(2, 2, b2)),
        'sets', case when t1 is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('t1', t1, 't2', t2, 't1Ad', 2, 't2Ad', 2)) end);
$$;

-- 매칭 만들기 — 호스트로 만들고 members를 초대(즉시 참가)한다
create or replace function pg_temp.mk(
    p_host text, p_title text, p_type text, p_day integer, p_time time, p_minutes integer, p_surface text, p_court text, p_no text,
    p_fee integer, p_capacity integer, p_listed boolean, p_members text[], p_notes text default null
) returns uuid language plpgsql as $$
begin
    perform pg_temp.act(p_host);
    return public.create_match(p_title, p_type, current_date + p_day, p_time, p_minutes, p_surface, p_court, p_notes, p_listed,
        array(select pg_temp.uid(n) from unnest(p_members) n), case when p_listed then null else '1234' end, p_no, p_fee, p_capacity);
end;
$$;

-- 직접 기록 — 기록자로 게임 여러 줄을 한 번에
create or replace function pg_temp.rec(
    p_by text, p_type text, p_day integer, p_time time, p_minutes integer, p_surface text, p_court text, p_no text, p_games jsonb, p_notes text default null
) returns jsonb language plpgsql as $$
begin
    perform pg_temp.act(p_by);
    return public.record_game(p_type, current_date + p_day, p_time, p_minutes, p_surface, p_court, p_no, p_notes, p_games);
end;
$$;

-- ── 3달 치 생성용 ──
-- 요일 이름 — 제목에 요일을 적는 견본은 날짜가 상대일(current_date ± n)이라 요일을 함께 계산한다.
-- 적어 두면 실행한 날에 따라 「일요일」이 수요일에 붙는다(12-14 QA: 「혼복 12.16 (수) … · 일요일 아침 혼복」).
create or replace function pg_temp.weekday(p_day integer) returns text language sql stable as $$
    select (array['일', '월', '화', '수', '목', '금', '토'])[extract(dow from current_date + p_day)::integer + 1];
$$;

-- 자가선언 NTRP(없으면 3.0)
create or replace function pg_temp.ntrp(p_name text) returns numeric language sql stable as $$
    select coalesce((select ntrp from public.users where id = pg_temp.uid(p_name)), 3.0);
$$;
-- 스코어 — 번호(seed)로 정한다. NTRP 합이 높은 쪽이 더 자주 이긴다(차이 1.0 이상 80% · 0.5 이상 70% · 비슷하면 반반)
create or replace function pg_temp.score(p_a numeric, p_b numeric, p_seed integer) returns integer[] language plpgsql immutable as $$
declare
    pairs integer[] := array[6,4, 6,3, 7,5, 6,2, 7,6, 6,1];
    i integer := (p_seed % 6) * 2 + 1;
    upset integer := case when abs(p_a - p_b) >= 1 then 2 when abs(p_a - p_b) >= 0.5 then 3 else 5 end;
    t1_wins boolean := (p_a >= p_b) = (((p_seed * 7 + 3) % 10) >= upset);
begin
    return case when t1_wins then array[pairs[i], pairs[i + 1]] else array[pairs[i + 1], pairs[i]] end;
end;
$$;
create or replace function pg_temp.gs(a text, b text, p_seed integer) returns jsonb language plpgsql stable as $$
declare sc integer[] := pg_temp.score(pg_temp.ntrp(a), pg_temp.ntrp(b), p_seed);
begin
    return pg_temp.s(a, b, sc[1], sc[2]);
end;
$$;
create or replace function pg_temp.gd(a1 text, a2 text, b1 text, b2 text, p_seed integer) returns jsonb language plpgsql stable as $$
declare sc integer[] := pg_temp.score(pg_temp.ntrp(a1) + pg_temp.ntrp(a2), pg_temp.ntrp(b1) + pg_temp.ntrp(b2), p_seed);
begin
    return pg_temp.d(a1, a2, b1, b2, sc[1], sc[2]);
end;
$$;

do $seed$
declare
    m uuid;
    v jsonb;
    -- 3달 치
    men text[] := array(select '남자' || lpad(i::text, 2, '0') from generate_series(2, 25) i);     -- 24명(01은 빈 계정, 26은 3게임만)
    women text[] := array(select '여자' || lpad(i::text, 2, '0') from generate_series(2, 25) i);
    courts text[] := array['양재 시민의숲', '올림픽공원', '목동 실내코트', '장충 테니스장', '반포 종합운동장', '서남물재생센터'];
    surfaces text[] := array['hard', 'clay', 'grass'];
    times time[] := array['07:00', '10:00', '14:00', '19:00', '20:00']::time[];
    titles text[] := array['저녁 정기전', '아침 모임', '가볍게 한 게임', '동네 클럽 연습', '몸풀기 게임'];
    pool text[];
    k integer := 0;
    cs integer := 0; cm integer := 0; cw integer := 0; cx integer := 0;
    i0 integer;
    a text; b text; c text; e text;
    games jsonb; mtype text; others text[]; cap integer;
begin
    if pg_temp.uid('남자10') is null then raise exception 'seed: 테스트 계정이 없다 — 먼저 npm run db:reset-dev(dev에서만)'; end if;
    if exists (select 1 from public.games) or exists (select 1 from public.matches) then
        raise exception 'seed: 먼저 비운다(파일 머리의 안내)';
    end if;

    -- ═══ 3달 치 기록 — 90일 전부터 그저께까지 ════════════════════════════════════
    -- 하루에 한두 자리. 종목 넷을 돌아가며, 선수는 남자02~25·여자02~25를 순서대로 돈다(모두 들어간다).
    -- 다섯 자리에 하나는 지난 매칭(호스트가 만들고 게임을 적는다 — 8일 넘은 것은 호스트가 확정), 나머지는 직접 기록.
    for dday in -90 .. -2 loop
        for sidx in 0 .. (abs(dday) % 2) loop
            k := k + 1;
            if k % 4 = 0 then            -- 단식 — 남자·여자 번갈아
                cs := cs + 1;
                pool := case when cs % 2 = 1 then men else women end;
                i0 := ((cs / 2) * 7) % 24;
                a := pool[i0 + 1]; b := pool[((i0 + 1 + (cs % 11)) % 24) + 1];
                mtype := 'singles'; others := array[b]; cap := 2;
                games := jsonb_build_array(pg_temp.gs(a, b, k * 31 + 1), pg_temp.gs(a, b, k * 31 + 2));
            elsif k % 4 = 3 then         -- 혼복
                cx := cx + 1;
                a := men[((cx * 7) % 24) + 1]; c := men[((cx * 7 + 9) % 24) + 1];
                b := women[((cx * 5 + 3) % 24) + 1]; e := women[((cx * 5 + 14) % 24) + 1];
                mtype := 'mixed_doubles'; others := array[b, c, e]; cap := 4;
                games := jsonb_build_array(pg_temp.gd(a, b, c, e, k * 31 + 1), pg_temp.gd(a, e, c, b, k * 31 + 2));
            else                         -- 남복 · 여복 — 파트너를 바꿔 가며 3게임
                if k % 4 = 1 then cm := cm + 1; pool := men; i0 := (cm * 7) % 24; mtype := 'men_doubles';
                else cw := cw + 1; pool := women; i0 := (cw * 7) % 24; mtype := 'women_doubles'; end if;
                a := pool[i0 + 1]; b := pool[((i0 + 7) % 24) + 1]; c := pool[((i0 + 13) % 24) + 1]; e := pool[((i0 + 18) % 24) + 1];
                others := array[b, c, e]; cap := 4;
                games := jsonb_build_array(pg_temp.gd(a, b, c, e, k * 31 + 1), pg_temp.gd(a, c, b, e, k * 31 + 2), pg_temp.gd(a, e, b, c, k * 31 + 3));
            end if;

            if k % 5 = 0 then
                m := pg_temp.mk(a, titles[(k / 5) % 5 + 1], mtype, dday, times[k % 5 + 1], 120, surfaces[k % 3 + 1], courts[k % 6 + 1],
                                ((k % 4) + 1)::text, 20000 + (k % 3) * 10000, cap, true, others);
                perform public.save_match_games(m, games);
                if dday <= -8 then perform public.set_match_confirmed(m, true); end if;
            else
                perform pg_temp.rec(a, mtype, dday, times[k % 5 + 1], 120, surfaces[k % 3 + 1], courts[k % 6 + 1], ((k % 4) + 1)::text, games);
            end if;
        end loop;
    end loop;

    -- 남자26 · 여자26 — 3게임뿐(랭킹 기준 5게임에 못 미치는 계정)
    perform pg_temp.rec('남자26', 'singles', -21, '18:00', 90, 'hard', '올림픽공원', '2', jsonb_build_array(
        pg_temp.gs('남자26', '남자25', 901), pg_temp.gs('남자26', '남자24', 902), pg_temp.gs('남자26', '남자25', 903)));
    perform pg_temp.rec('여자26', 'singles', -45, '11:00', 90, 'clay', '장충 테니스장', '1', jsonb_build_array(
        pg_temp.gs('여자26', '여자25', 911), pg_temp.gs('여자26', '여자24', 912), pg_temp.gs('여자26', '여자25', 913)));

    -- ═══ 견본 — 지난 매칭(게임이 있다) ══════════════════════════════════════════
    -- M1 그저께 남복 4명 · 4게임(파트너를 바꿔 가며) + 수정 기록(스코어 수정 1 · 삭제 1)
    m := pg_temp.mk('남자10', pg_temp.weekday(-2) || '요일 저녁 남복 — 게임 돌려 가며 쳐요', 'men_doubles', -2, '20:00', 120, 'hard', '양재 시민의숲', '3', 40000, 4, true,
                    array['남자02', '남자03', '남자04'], '주차 가능 · 공은 호스트가 가져갑니다');
    v := public.save_match_games(m, jsonb_build_array(
        pg_temp.d('남자10', '남자02', '남자03', '남자04', 6, 4), pg_temp.d('남자10', '남자03', '남자02', '남자04', 6, 3),
        pg_temp.d('남자10', '남자04', '남자02', '남자03', 4, 6), pg_temp.d('남자10', '남자02', '남자03', '남자04', 7, 5),
        pg_temp.d('남자02', '남자03', '남자04', '남자10', 6, 1)));
    perform pg_temp.act('남자02');   -- 2게임 스코어를 고친다(6:3 → 6:2)
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.d('남자10', '남자03', '남자02', '남자04', 6, 2) || jsonb_build_object('id', v->'rows'->1->>'id', 'version', v->'rows'->1->>'version')));
    perform pg_temp.act('남자03');   -- 잘못 들어간 5번째 게임을 지운다
    perform public.save_match_games(m, '[]'::jsonb, array[(v->'rows'->4->>'id')::uuid]);

    -- M2 닷새 전 혼복 6명 · 5게임
    m := pg_temp.mk('여자05', pg_temp.weekday(-5) || '요일 혼복 로테이션 (NTRP 3.0 이상)', 'mixed_doubles', -5, '10:00', 180, 'hard', '올림픽공원', '1', 60000, 6, true,
                    array['남자10', '남자06', '여자07', '남자09', '여자09']);
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.d('남자10', '여자05', '남자06', '여자07', 6, 2), pg_temp.d('남자09', '여자09', '남자10', '여자07', 5, 7),
        pg_temp.d('남자06', '여자05', '남자09', '여자09', 6, 4), pg_temp.d('남자10', '여자09', '남자06', '여자05', 3, 6),
        pg_temp.d('남자09', '여자07', '남자10', '여자05', 4, 6)));

    -- M3 아흐레 전 단식 3명(비공개) · 3게임 — 아래 예약 작업이 자동 확정한다
    m := pg_temp.mk('남자13', pg_temp.weekday(-9) || '요일 저녁 단식 돌리기', 'singles', -9, '19:00', 120, 'hard', '목동 실내코트', null, null, 3, false, array['남자10', '남자12']);
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.s('남자13', '남자10', 6, 3), pg_temp.s('남자10', '남자12', 6, 4), pg_temp.s('남자13', '남자12', 7, 6)));

    -- M4 어제 여복 4명(무료 코트) · 3게임
    m := pg_temp.mk('여자04', '여복 가볍게 3게임', 'women_doubles', -1, '09:00', 90, 'clay', '장충 테니스장', '2', 0, 4, true, array['여자06', '여자10', '여자11']);
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.d('여자04', '여자06', '여자10', '여자11', 6, 2), pg_temp.d('여자04', '여자10', '여자06', '여자11', 3, 6),
        pg_temp.d('여자04', '여자11', '여자06', '여자10', 6, 5)));

    -- M5 12일 전 남복 6명(비회원 포함) · 6게임 → 호스트가 최종 확정
    m := pg_temp.mk('남자02', '남복 6명 풀리그', 'men_doubles', -12, '14:00', 180, 'grass', '반포 종합운동장', '2', 30000, 8, true,
                    array['남자10', '남자03', '남자05', '남자08', '남자11']);
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.d('남자02', '남자10', '남자03', '남자05', 6, 3), pg_temp.d('남자08', '남자11', '남자02', '남자03', 2, 6),
        pg_temp.d('남자10', '남자05', '남자08', '남자11', 6, 4), pg_temp.d('남자02', '김민수', '남자10', '남자08', 5, 7),
        pg_temp.d('남자03', '남자11', '남자05', '김민수', 6, 1), pg_temp.d('남자10', '남자03', '남자02', '남자11', 4, 6)));
    -- 게임에 나온 비회원은 명단에도 선다(0108 — 정원에 포함, 7/8명)
    perform public.add_match_guest(m, '김민수', 3.0, 'male', 'right');
    perform public.set_match_confirmed(m, true);

    -- ═══ 견본 — 다가오는 매칭 ═════════════════════════════════════════════════
    -- M6 내일 아침 남복 — 2/4명, 신청 대기 2명
    m := pg_temp.mk('남자10', '내일 아침 남복 2명 구합니다', 'men_doubles', 1, '07:00', 120, 'hard', '올공', null, 20000, 4, true, array['남자05']);
    perform pg_temp.act('남자07'); perform public.apply_match(m);
    perform pg_temp.act('남자08'); perform public.apply_match(m);

    -- M7 모레 혼복(비공개, 정원 4 꽉 참, 비용 미정, 긴 제목) + 예정 대진 2게임
    m := pg_temp.mk('남자10', pg_temp.weekday(2) || '요일 오후 혼복 — 초보 환영, 끝나고 같이 식사해요 (비공개 모임)', 'mixed_doubles', 2, '14:00', 120, 'clay', '양시숲', null, null, 4, false,
                    array['여자05', '남자04', '여자07'], '비밀번호는 단톡방에 있습니다');
    perform public.save_match_games(m, jsonb_build_array(
        pg_temp.d('남자10', '여자05', '남자04', '여자07', null, null), pg_temp.d('남자10', '여자07', '남자04', '여자05', null, null)));

    -- M8 사흘 뒤 단식(정원 2 꽉 참 — 남자10 참가 중)
    perform pg_temp.mk('남자19', '단식 한 판 하실 분', 'singles', 3, '07:00', 60, 'hard', '서남물재생센터', '5', 15000, 2, true, array['남자10']);

    -- M9 나흘 뒤 여복 — 호스트가 모집 마감
    m := pg_temp.mk('여자09', '여복 정기 모임', 'women_doubles', 4, '19:00', 120, 'hard', '목동', '4', 40000, 4, true, array['여자12']);
    perform public.set_match_closed(m, true);

    -- M10 닷새 뒤 남복 — 남자10이 신청 중
    m := pg_temp.mk('남자06', '남복 8명 2코트', 'men_doubles', 5, '18:00', 180, 'hard', '올림픽', '3, 4', 50000, 8, true, array['남자07', '남자08']);
    perform pg_temp.act('남자10'); perform public.apply_match(m);

    -- M11 일주일 뒤 혼복(무료) — 누구나 신청할 수 있다. 명단에 비회원 둘(0108): 참가자가 넣은 사람 + 초대 링크로 스스로 등록한 사람 → 5/6명
    m := pg_temp.mk('여자15', pg_temp.weekday(7) || '요일 아침 혼복', 'mixed_doubles', 7, '08:00', 120, 'grass', '서남물', null, 0, 6, true, array['남자14', '여자16']);
    perform pg_temp.act('여자16'); perform public.add_match_guest(m, '박서연', 2.5, 'female', 'right');
    perform set_config('request.jwt.claims', '', true);   -- 비로그인(초대 링크)
    perform public.join_match_as_guest((select invite_token from public.match_secrets where match_id = m), '정하늘', 3.0, 'male', 'left');

    -- M12 내일 남복(비공개) — 남자10은 참가하지 않았다(자물쇠 · 「-/4명」)
    perform pg_temp.mk('남자02', '회사 동호회 연습', 'men_doubles', 1, '20:00', 120, 'grass', '반포 종합운동장', '1', 30000, 4, false, array['남자03']);

    -- ═══ 견본 — 남자10의 직접 기록(매칭 없이) ═══════════════════════════════════
    -- R1 어제 단식 — 셋이 번갈아(비회원 포함). 남자10이 뛰지 않은 게임도 함께 적는다 + 스코어 수정 기록
    v := pg_temp.rec('남자10', 'singles', -1, '16:00', 120, 'hard', '목동 실내코트', '2', jsonb_build_array(
        pg_temp.s('남자10', '남자12', 6, 3), pg_temp.s('남자12', '최유진', 4, 6), pg_temp.s('남자10', '최유진', 6, 4)));
    perform pg_temp.act('남자12');
    perform public.update_game((v->'gameIds'->>0)::uuid, '[{"t1": 6, "t2": 4}]'::jsonb, null, current_date - 1, '16:00', 'hard', '목동 실내코트', 120, '2');

    -- R2 사흘 전 남복 — 파트너를 바꿔 가며 4게임(비회원 포함)
    perform pg_temp.rec('남자10', 'men_doubles', -3, '21:00', 120, 'hard', '양재 시민의숲', '1', jsonb_build_array(
        pg_temp.d('남자10', '남자02', '남자03', '남자04', 6, 2), pg_temp.d('남자10', '남자03', '남자02', '남자04', 5, 7),
        pg_temp.d('남자10', '남자04', '남자02', '남자03', 6, 4), pg_temp.d('남자10', '이준호', '남자02', '남자03', 3, 6)), '서브가 잘 들어간 날');
    -- R3 보름 전 혼복 2게임 → 기록한 사람이 확정
    v := pg_temp.rec('남자10', 'mixed_doubles', -15, '11:00', 120, 'hard', '올림픽공원', '3', jsonb_build_array(
        pg_temp.d('남자10', '여자17', '남자03', '여자03', 7, 5), pg_temp.d('남자10', '여자03', '남자03', '여자17', 6, 0)));
    perform public.set_game_locked((v->'gameIds'->>0)::uuid, true);
    perform public.set_game_locked((v->'gameIds'->>1)::uuid, true);
    -- R4 20일 전 단식 — 코트명·종료 시각 없이
    perform pg_temp.rec('남자10', 'singles', -20, '21:00', null, 'other', null, null, jsonb_build_array(pg_temp.s('남자10', '여자12', 4, 6)));
    -- R5 40일 전 남복 — 비회원 상대
    perform pg_temp.rec('남자10', 'men_doubles', -40, '21:00', 120, 'clay', '양재 시민의숲', null, jsonb_build_array(
        pg_temp.d('남자08', '남자10', '남자17', '관리인 아저씨', 0, 6), pg_temp.d('남자08', '남자10', '남자17', '관리인 아저씨', 3, 6)));

    -- ── 커뮤니티 · 쪽지(0125~0128) ─────────────────────────────────────────
    -- 공지 1 · 글 8(말머리 넷) · 비밀글 1(비밀번호 1234) · 매칭을 붙인 글 2(공개 · 비공개) · 댓글 · 쪽지 대화 2.
    -- 글쓰기는 10분에 5건까지라 쓰는 사람을 나눈다. 남자01·여자01은 글도 쪽지도 없다(빈 화면 확인용)
    declare
        v_admin uuid := (select id from public.users where role = 'admin' and deleted_at is null limit 1);
        v_pub record;
        v_priv record;
        v_post uuid;
    begin
        perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
        perform public.create_post('notice', '커뮤니티가 열렸습니다', E'대타를 구하고, 함께 칠 사람을 모으고, 바라는 점을 적는 곳입니다.\n서로 존중하며 이용해 주세요. 불쾌한 글은 [신고]로 알려 주시면 운영자가 확인합니다.');

        perform pg_temp.act('남자10');
        v_post := public.create_post('free', '양재 시민의숲 클레이 상태 어떤가요?', E'지난주에 비가 많이 왔는데 요즘 코트 상태 아시는 분 계신가요?\n주말에 예약하려고 합니다.');
        perform public.create_post('request', '경기 결과에서 상대별로 모아 보고 싶어요', '같은 상대와 친 게임만 모아 보는 거르기가 있으면 좋겠습니다.');
        perform public.create_post('free', '혼복 파트너 구합니다 (비밀글)', E'자세한 일정은 아는 분들께만 공유합니다.\n비밀번호는 쪽지로 물어봐 주세요.', null, '1234');
        perform pg_temp.act('여자03');
        perform public.add_post_comment(v_post, '어제 쳤는데 물기 다 빠졌어요. 3번 코트가 제일 좋았습니다.');
        perform pg_temp.act('남자05');
        perform public.add_post_comment(v_post, '주말 오전은 예약이 금방 차니 서두르세요!');

        perform pg_temp.act('여자03');
        perform public.create_post('free', '초보 여복 라켓 추천 부탁드려요', E'NTRP 2.5 정도인데 지금 쓰는 라켓이 좀 무겁게 느껴집니다.\n280g대 추천해 주실 만한 모델 있을까요?');
        perform public.create_post('request', '매칭 알림을 하루 전 말고 3시간 전에도 받고 싶어요', '당일에 한 번 더 알려 주면 좋겠습니다.');
        perform pg_temp.act('남자05');
        perform public.create_post('sub', '주말 오전 남복 대타 한 분', E'한 분이 갑자기 빠지셨습니다. NTRP 3.0 안팎이면 좋겠습니다.\n쪽지 주세요.');
        perform pg_temp.act('여자12');
        perform public.create_post('recruit', '평일 저녁 단식 연습 상대 구해요', E'화·목 저녁 8시 이후, 목동 근처에서 꾸준히 치실 분 찾습니다.');

        -- 매칭을 붙인 글 — 그 매칭의 호스트가 쓴다(공개 하나 · 비공개 하나, 아직 시작하지 않은 미확정 매칭)
        select m.id, m.host_id into v_pub from public.matches m
         where m.confirmed_at is null and m.closed_at is null and m.is_listed and m.played_at > current_date order by m.played_at limit 1;
        select m.id, m.host_id into v_priv from public.matches m
         where m.confirmed_at is null and m.closed_at is null and not m.is_listed and m.played_at > current_date order by m.played_at limit 1;
        if v_pub.id is not null then
            perform set_config('request.jwt.claims', json_build_object('sub', v_pub.host_id, 'role', 'authenticated')::text, true);
            perform public.create_post('recruit', '같이 치실 분 모집합니다 — 아래 매칭으로 신청해 주세요', '자리가 남았습니다. 글 아래 매칭에서 바로 참가를 신청하시면 됩니다.', v_pub.id);
        end if;
        if v_priv.id is not null then
            perform set_config('request.jwt.claims', json_build_object('sub', v_priv.host_id, 'role', 'authenticated')::text, true);
            perform public.create_post('sub', '비공개 매칭 대타 구합니다 — 비밀번호는 쪽지로', '아는 분들끼리 치는 모임인데 한 자리가 비었습니다. 쪽지 주시면 비밀번호 알려 드릴게요.', v_priv.id);
        end if;

        -- 쪽지 — 대화 둘: 답장이 오간 대화(남자10 ↔ 여자03) · 안 읽은 쪽지가 있는 대화(남자05 → 남자10)
        perform pg_temp.act('여자03');
        perform public.send_message(pg_temp.uid('남자10'), '안녕하세요! 혼복 파트너 글 보고 연락드립니다. 비밀번호 알려 주실 수 있을까요?');
        perform pg_temp.act('남자10');
        perform public.mark_conversation_read(pg_temp.uid('여자03'));
        perform public.send_message(pg_temp.uid('여자03'), '안녕하세요. 비밀번호는 1234입니다. 그날 뵙겠습니다!');
        perform pg_temp.act('남자05');
        perform public.send_message(pg_temp.uid('남자10'), '모레 오후 대타 가능하신가요? 양시숲 2시입니다.');
    end;

    -- ── 클럽(0151~0153) ────────────────────────────────────────────────────
    -- 견본 클럽 둘: 공개 「양재 새벽 테니스」(클럽장 남자10 · 운영진 여자03 · 회원 넷 · 가입 신청 둘 · 클럽 매칭 둘 · 공지 1 · 글 1 + 댓글)
    --              비공개 「분당 주말 랠리」(클럽장 여자10 · 회원 셋(남자10 포함) · 「클럽 회원만」 매칭 1 · 공지 1).
    -- 클럽장이 바로 만들고(0156부터 회원 누구나 만든다) 초대 링크로 회원을 들인다.
    declare
        v_club uuid;
        v_token text;
        v_post uuid;
        v_name text;
    begin
        -- 공개 클럽
        perform pg_temp.act('남자10');
        v_club := public.create_club('양재 새벽 테니스', '평일 새벽 6시, 양재 시민의숲에서 칩니다. NTRP 2.5~3.5 환영합니다.', 'seoul', true);
        v_token := public.set_club_invite(v_club, true);
        foreach v_name in array array['여자03', '남자05', '남자07', '여자05', '남자12'] loop
            perform pg_temp.act(v_name); perform public.join_club(v_token);
        end loop;
        perform pg_temp.act('남자10'); perform public.set_club_role(v_club, pg_temp.uid('여자03'), 'officer');
        perform pg_temp.act('남자08'); perform public.apply_club(v_club, '주말 아침에 주로 칩니다. 잘 부탁드립니다!');
        perform pg_temp.act('여자08'); perform public.apply_club(v_club);
        -- 클럽 매칭 둘 — 「클럽 회원만」(클럽 회원은 [참가]로 바로) · 「전체 공개」(보통 공개 매칭)
        perform pg_temp.act('남자10');
        perform public.create_club_match(v_club, true, '새벽 정모 — 클럽 회원만', 'men_doubles', current_date + 3, '06:00', 120, 'hard', '양재시민의숲', null,
            array[pg_temp.uid('남자05')], '2', 24000, 8);
        perform pg_temp.act('여자03');
        perform public.create_club_match(v_club, false, '토요일 혼복 — 게스트 환영', 'mixed_doubles', current_date + 6, '09:00', 120, 'hard', '양재시민의숲', '클럽 밖 분도 신청해 주세요.',
            '{}', null, null, 6);
        -- 클럽 글 — 공지(클럽장) · 일반 글(회원) + 댓글
        perform pg_temp.act('남자10');
        perform public.create_club_post(v_club, 'notice', '이번 달 정모는 매주 수요일 새벽 6시입니다', '코트는 양재시민의숲 2번입니다. 참석하실 분은 매칭 탭의 「새벽 정모」에 참가해 주세요. 볼은 클럽에서 준비합니다.');
        perform pg_temp.act('남자05');
        v_post := public.create_club_post(v_club, 'free', '수요일에 차 같이 타고 가실 분', '강남역에서 5시 30분에 출발합니다. 두 자리 남았어요.');
        perform pg_temp.act('여자05'); perform public.add_post_comment(v_post, '저 한 자리 부탁드립니다!');

        -- 정기 모임(0160) — 매주 수요일 새벽 6시의 틀. 매칭 탭 맨 위 한 줄과 [이번 주 매칭 만들기]를 본다(매칭은 저절로 생기지 않는다)
        perform pg_temp.act('남자10');
        perform public.save_club_recurring(v_club, 3, '06:00', 120, 'men_doubles', 'hard', '양재시민의숲', '2', 8, 24000, '수요 새벽 정모', '볼은 클럽에서 준비합니다.');

        -- 비공개 클럽 — 찾기에 없다(초대 링크로만). 남자10은 여기서는 회원이다
        perform pg_temp.act('여자10');
        v_club := public.create_club('분당 주말 랠리', '아는 사람끼리 주말에 치는 모임입니다.', 'gyeonggi', false);
        v_token := public.set_club_invite(v_club, true);
        foreach v_name in array array['남자10', '여자12', '남자15'] loop
            perform pg_temp.act(v_name); perform public.join_club(v_token);
        end loop;
        perform pg_temp.act('여자10');
        perform public.create_club_match(v_club, true, '일요일 오후 혼복', 'mixed_doubles', current_date + 4, '14:00', 120, 'hard', '분당 수내', null,
            array[pg_temp.uid('남자15')], null, null, 4);
        perform public.create_club_post(v_club, 'notice', '다음 달부터 일요일 오후 2시로 옮깁니다', '코트 예약이 바뀌어 시간을 옮깁니다. 어려우신 분은 댓글로 알려 주세요.');
    end;

    -- 친구 · 친구 그룹(0144 · 0158) — 주인공 남자10의 친구 셋(요청 → 맺기)과 그룹 「화요 모임」(둘). 친구 탭의 그룹 칩 · 매칭 초대의 「친구 그룹」 칩을 본다
    declare
        v_group uuid;
        v_name text;
    begin
        foreach v_name in array array['남자05', '남자07', '여자03'] loop
            perform pg_temp.act('남자10'); perform public.request_friend(pg_temp.uid(v_name));
            perform pg_temp.act(v_name); perform public.respond_friend_request(p_user_id => pg_temp.uid('남자10'), p_accept => true);
        end loop;
        perform pg_temp.act('남자10');
        v_group := public.create_friend_group('화요 모임');
        perform public.set_friend_groups(pg_temp.uid('남자05'), array[v_group]);
        perform public.set_friend_groups(pg_temp.uid('남자07'), array[v_group]);
    end;

    -- 예약 작업을 한 번 돌린다 — 오래된 매칭은 확정, 8일 넘은 직접 기록은 잠금(평소에는 30분마다 돈다)
    perform set_config('request.jwt.claims', '', true);
    perform public.run_match_jobs();

    -- 시드가 만든 알림은 지운다(테스트 계정의 종이 가득 차지 않게)
    delete from public.notifications;
end;
$seed$;

select (select count(*) from public.matches) as matches,
       (select count(*) from public.matches where confirmed_at is not null) as confirmed_matches,
       (select count(*) from public.games where match_id is not null) as match_games,
       (select count(*) from public.games where match_id is null) as direct_games,
       (select count(*) from public.game_edits) as edits,
       (select count(*) from public.match_applications) as applications,
       (select count(*) from public.posts) as posts,
       (select count(*) from public.post_comments) as post_comments,
       (select count(*) from public.messages) as messages,
       (select count(*) from public.clubs where closed_at is null) as clubs,
       (select count(*) from public.club_members) as club_members,
       (select count(*) from public.matches where club_id is not null) as club_matches,
       (select count(*) from public.posts where club_id is not null) as club_posts,
       (select min(played_at) || ' ~ ' || max(played_at) from public.games where jsonb_array_length(sets) > 0) as game_range,
       (select string_agg(mon || ' ' || n, ' · ' order by mon) from (
            select to_char(played_at, 'YYYY-MM') as mon, count(*) as n from public.games where jsonb_array_length(sets) > 0 group by 1) t) as games_by_month,
       -- 0이어야 한다 — 빈 계정(남자01·여자01·관리자)
       (select count(*) from public.game_players gp join public.users u on u.id = gp.user_id where u.login_id in ('aaaa', 'aaaaa', 'admin')) as empty_account_games,
       -- 나머지 50명의 게임 수 — 최소가 1 이상이어야 한다(남자26·여자26은 3)
       (select min(n) || ' ~ ' || max(n) from (
            select (select count(*) from public.game_players gp join public.games g on g.id = gp.game_id
                    where gp.user_id = u.id and jsonb_array_length(g.sets) > 0) as n
            from public.users u where u.role = 'member' and u.login_id not in ('aaaa', 'aaaaa')) t) as games_per_member;
