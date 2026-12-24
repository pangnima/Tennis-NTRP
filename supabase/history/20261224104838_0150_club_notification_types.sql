-- 20261224104838 0150_club_notification_types
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0150 알림 타입 26종 — `club_applied` · `club_role` · `club_notice` · `club_match`(0151 클럽 · 뒤의 클럽 매칭 · 클럽 글)
--
-- CHECK는 고칠 수 없어 지우고 다시 건다. 지우는 문장은 도구가 확인을 받으므로 따로 뗐다(0146과 같다).
-- 받는 값이 늘기만 한다(더하기만 하는 변경 — prod DB 먼저). 클럽의 넷을 한 번에 넣는다 — 단계마다 이 문장을 되풀이하지 않게.
-- **0151보다 먼저 적용한다**(0151의 가입 신청 · 승인이 새 타입의 알림을 넣는다).

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'match_updated', 'match_ended',
    'game_recorded', 'game_updated', 'game_deleted', 'post_commented', 'message_received',
    'weekly_report', 'friend_requested', 'friend_accepted',
    'club_applied', 'club_role', 'club_notice', 'club_match']));

