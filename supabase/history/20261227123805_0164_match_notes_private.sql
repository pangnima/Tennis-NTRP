-- 20261227123805 0164_match_notes_private
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-27
-- 0164 매칭 메모는 볼 수 있는 사람만 — 칸을 닫는다 (12-27)
--
-- 왜: 0163의 뒤쪽 절반이다. 매칭의 행은 로그인 회원 누구나 읽지만(0099 — 비공개 매칭도 자물쇠로 선다) 메모는 호스트가
--     참가자에게 남기는 글이다. 지금까지는 `select notes from matches`가 어느 회원에게나 통했다.
-- 무엇을: `matches`의 select를 **칸마다** 다시 준다 — `notes`만 뺀다(`users` 0110 · `club_members` 0159와 같은 방식).
--     행 정책(`matches_select`)은 그대로다. 메모를 읽는 문은 0163의 `get_match_notes` 하나(볼 수 있는 매칭의 것만).
--   · 테이블 권한을 걷으면 `select *`가 권한 오류(42501)가 된다 — 앱은 `lib/matches/columns.ts`의 칸 목록으로 읽는다.
--   · service_role · security definer 함수는 그대로 읽는다(권한은 `authenticated`에게서만 걷는다).
--   · 다른 테이블의 정책식이 읽는 칸(`match_applications_select`의 `id` · `host_id`)과 임베드(`games`의 `matches(confirmed_at)`)는 열려 있다.
--
-- ⚠ **좁히는 변경이다 — 앱이 먼저 나간 뒤에 적용한다**(`docs/setup-and-release.md` 6.2). 옛 앱은 매칭을 `select *`로 읽는다:
--     이 파일이 먼저 들어가면 떠 있는 옛 앱에서 매칭 목록 · 상세가 비어 보인다.
-- ⚠ **이 뒤로 `matches`에 칸을 더하면** 같은 마이그레이션에 `grant select (새 칸) on public.matches to authenticated`를 적는다
--     (칸 권한은 새 칸에 저절로 붙지 않는다 — 지킴이 `db-rules.test.ts` · 앱의 칸 목록 `columns.test.ts`).

revoke select on public.matches from anon, authenticated;

grant select (
    id, host_id, title, match_type, played_at, played_time, duration_minutes, surface, court_name, court_no,
    court_fee, capacity, is_listed, confirmed_at, closed_at, club_id, club_only, created_at
) on public.matches to authenticated;
