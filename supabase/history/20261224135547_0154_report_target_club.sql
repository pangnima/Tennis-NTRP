-- 20261224135547 0154_report_target_club
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0154 신고 대상에 클럽 — `reports.target_kind`에 'club'(P8 4단계 오픈 준비)
--
-- CHECK는 고칠 수 없어 지우고 다시 건다. 지우는 문장은 도구가 확인을 받으므로 따로 뗐다(0146 · 0150과 같다).
-- 받는 값이 늘기만 한다(더하기만 하는 변경 — prod DB 먼저).
-- **0155보다 먼저 적용한다**(0155의 `report_content`가 새 값을 넣는다).

alter table public.reports drop constraint reports_target_kind_check;
alter table public.reports add constraint reports_target_kind_check check (target_kind in ('post', 'post_comment', 'message', 'club'));
comment on table public.reports is '신고(0128). 대상은 FK 없이 가리킨다(지워진 뒤에도 남는다) — 스냅샷이 증거. 대상은 글 · 댓글 · 쪽지 · 클럽(0154). 정책 0개 — 읽기도 관리자 RPC.';

