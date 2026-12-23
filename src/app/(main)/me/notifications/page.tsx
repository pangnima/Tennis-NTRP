import { redirect } from 'next/navigation'
import { getViewer } from '@/lib/auth/viewer'
import { fetchNotificationInbox, fetchNotificationList, LIST_LIMIT } from '@/lib/queries/notifications'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { NotificationList } from '@/components/notifications/notification-list'
import { MarkAllReadButton } from '@/components/notifications/mark-all-read-button'
import { PushOffNotice } from '@/components/notifications/push-off-notice'
import { readPushDevice } from '@/lib/notifications/push-device'

export const metadata = { title: '알림' }

/**
 * 알림 전체 목록(Week 71) — 헤더 종 아이콘의 [전체 보기] 착지. 최근 50건.
 * 사이드바 메뉴에는 두지 않는다 — 진입점은 종 하나면 충분하고, "할 일"은 여전히 「참여 중인 매칭」이 맡는다.
 */
export default async function NotificationsPage() {
    const user = await getViewer()
    if (!user) redirect('/login?next=/me/notifications')

    // 안 읽은 수는 **전체**에서 센다(헤더의 종과 같은 수) — 이 목록 50건 안에서만 세면 그 밖에 남은 알림은 [모두 읽음]이 꺼져 지울 길이 없었다
    const [notifications, pushDevice, { unreadCount }] = await Promise.all([fetchNotificationList(user.id), readPushDevice(user.id), fetchNotificationInbox(user.id)])

    return (
        <PageContainer>
            <PageHeader
                title="알림"
                description={`최근 ${LIST_LIMIT}건까지 보입니다. 읽은 알림은 30일 뒤 정리됩니다`}
                actions={<MarkAllReadButton unreadCount={unreadCount} />}
            />
            <PushOffNotice deviceOn={pushDevice !== null} />
            <NotificationList notifications={notifications} />
        </PageContainer>
    )
}
