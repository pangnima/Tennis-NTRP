import { Header } from '@/components/common/header'
import { fetchHasUnreadMessages } from '@/lib/queries/messages'
import { fetchNotificationInbox } from '@/lib/queries/notifications'

type UserDisplay = { id: string; name: string; nickname: string; role: string; profileImage?: string | null }

/**
 * 셸 헤더의 **「일어난 일」 두 조회**만 기다리는 조각(12-17 2차 — 셸 스트리밍).
 *
 * 예전에는 `(main)/layout.tsx`가 이 둘을 헤더 신원(이름·사진)과 한 `Promise.all`에 묶어 첫 진입에서 함께 기다렸다.
 * 그동안 화면에는 아무것도 없었다(하얀 화면) — 알림 세는 일은 다음 화면을 그리는 일과 무관한데도 그 앞을 막았다.
 * 이제 신원만 먼저 읽고(게이트·아바타에 꼭 필요하다) 이 조각은 `<Suspense>` 안에서 도착하는 대로 채운다.
 *
 * 도착 전에는 종이 없다(`Header`가 `inbox` 없이 그려진다 — 쪽지 아이콘의 점도 꺼진 채). 알림이 몇 건인지는
 * 100~300ms 뒤 채워지고, 그 사이 사람은 이미 화면을 보고 누를 수 있다 — 기다리게 하는 것보다 낫다.
 */
export async function ShellHeader({ userId, userDisplay }: { userId: string; userDisplay: UserDisplay | null }) {
    const [inbox, unreadMessages] = await Promise.all([fetchNotificationInbox(userId), fetchHasUnreadMessages()])
    return <Header userDisplay={userDisplay} userId={userId} inbox={inbox} unreadMessages={unreadMessages} />
}
