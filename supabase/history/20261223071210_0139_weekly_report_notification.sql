-- 20261223071210 0139_weekly_report_notification
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0139 주간 리포트 알림 (활성화 기능 2단계, 12-23)
--
-- 월요일 아침에 「지난주 4게임 3승 1패 · NTRP +0.04」를 알린다 — 앱의 예약 라우트(`/api/weekly-report`, Vercel Cron)가
-- service_role로 `send_notifications`를 부른다. 테이블은 늘지 않는다. 더하기만 하는 변경이다.
--
--   · 알림 타입 20종 — `weekly_report`를 더한다(매칭 · 게임 · 보낸 사람이 없는 알림: 재료는 payload의 숫자뿐이다).
--   · 휴대폰 알림 대상 18종 — `is_push_type`에 더한다. 한 건 단위 조건(`is_push_notification`, 0137)은 손대지 않는다:
--     매칭이 없는 알림이라 이미 「울린다」로 떨어진다.
--   · `send_notifications`는 public · anon · authenticated에서 거둬 둔 함수라(0096) service_role에게 따로 준다.
--     주마다 한 번은 `dedupe_key = 'weekly_report:<그 주 월요일>'`이 지킨다(같은 주를 다시 돌려도 더 쌓이지 않는다).

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'match_updated', 'match_ended',
    'game_recorded', 'game_updated', 'game_deleted', 'post_commented', 'message_received',
    'weekly_report']));

create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted',
        'match_updated', 'match_ended', 'match_confirmed',
        'game_recorded', 'game_updated', 'game_deleted',
        'weekly_report');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

grant execute on function public.send_notifications(uuid[], text, uuid, uuid, uuid, jsonb, text) to service_role;

