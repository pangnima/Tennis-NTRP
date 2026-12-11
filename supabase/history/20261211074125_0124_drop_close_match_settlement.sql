-- 20261211074125 0124_drop_close_match_settlement
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-11
-- 0124 정산 마감 함수 삭제 — 쓰는 곳이 없는 잔재
--
-- 왜: 12-10에 정산의 마감 버튼을 뺐다(정산은 전원 완료 · 매칭 종료 7일 뒤 저절로 닫힌다 — `match_settlement_open`).
-- 앱은 그날부터 `close_match_settlement`를 부르지 않고(dev·main 모두), DB 안의 다른 함수도 부르지 않는다.
-- 마감 행(`closed_at`)은 dev·prod 모두 0건이다.
--
-- 지우는 변경이지만 앱이 이미 부르지 않으므로 순서가 걸리지 않는다(앱 먼저 → DB의 「앱 먼저」가 끝난 상태).
-- 그대로 두는 것: `match_settlements.closed_at` 컬럼과 그것을 읽는 `match_settlement_open`·`start_match_settlement`
-- (옛 마감 행을 다시 여는 갈래) · 자동 댓글 사건 `settlement_closed`의 문구(앱 `systemCommentText` — 옛 줄이 있으면 읽힌다).

drop function if exists public.close_match_settlement(uuid);

