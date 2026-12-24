-- 20261224002025 0146_friend_notification_types
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0146 알림 타입 22종 — `friend_requested` · `friend_accepted`(0144 친구)
--
-- 0144에서 뗀 두 문장이다: CHECK는 고칠 수 없어 지우고 다시 건다. 지우는 문장은 도구가 확인을 받으므로 따로 뗐다(12-24).
-- 받는 값이 늘기만 한다(더하기만 하는 변경 — prod DB 먼저). **0144와 함께 적용한다.**

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'match_updated', 'match_ended',
    'game_recorded', 'game_updated', 'game_deleted', 'post_commented', 'message_received',
    'weekly_report', 'friend_requested', 'friend_accepted']));

