/**
 * 매칭을 읽는 칸 — **메모(`notes`)를 뺀 전부**(0163 · 0164, 오너 결정 12-27).
 *
 * 매칭의 행은 로그인 회원 누구나 읽는다(비공개 매칭도 목록에 자물쇠로 선다 — 0099). 그런데 메모는 호스트가 참가자에게 남기는
 * 글이라 **볼 수 있는 사람**(참가자 · 공개 매칭 · 그 클럽의 회원 — DB `can_see_match`)에게만 간다. 그래서 `matches.notes`에는
 * select 권한이 없고(0164 — `users` 0110 · `club_members` 0159와 같은 컬럼 권한), 메모는 RPC `get_match_notes`로만 읽는다
 * (`lib/queries/matches.ts`의 `fetchMatchById` · `fetchMatchesByIds`가 붙여 준다).
 *
 * ⚠ `select('*')`는 권한 오류가 난다(린트가 막는다). **매칭에 칸을 더하면** 마이그레이션에 `grant select (새 칸) on public.matches to authenticated`를
 * 함께 적고 여기에도 더한다 — `columns.test.ts`가 생성 타입의 칸과 대조하고, `db-rules.test.ts`가 마이그레이션을 본다.
 */
export const MATCH_BASE_COLUMNS =
    'id, host_id, title, match_type, played_at, played_time, duration_minutes, surface, court_name, court_no, court_fee, capacity, is_listed, confirmed_at, closed_at, club_id, club_only, created_at'

/** 컬럼 권한으로 닫힌 칸 — 테이블에서 읽지 않는다 */
export const MATCH_PRIVATE_COLUMNS = ['notes'] as const

/** `get_match_notes`가 한 번에 받는 매칭 수(DB의 상한과 같다) */
export const MATCH_NOTES_BATCH = 200
