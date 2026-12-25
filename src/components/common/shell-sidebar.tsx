import { Sidebar } from '@/components/common/sidebar'
import { fetchHasUnreadMessages } from '@/lib/queries/messages'

/**
 * 사이드바의 **「쪽지」 줄 점**만 기다리는 조각(12-25) — `ShellHeader` · `ShellTabBar`와 같은 방식이다.
 *
 * 메뉴 다섯 칸은 조회 없이 그릴 수 있다 — 안 읽은 쪽지가 있는지만 이 조회에 달려 있다. 그래서 사이드바는 먼저 서고
 * (`<Suspense fallback={<Sidebar … />}>` — 점 없는 평소 모습) 값이 도착하면 점이 켜진다.
 * 헤더의 아바타 점과 같은 조회다(`fetchHasUnreadMessages` — `cache()`로 요청당 한 번).
 */
export async function ShellSidebar({ userId }: { userId: string }) {
    const unreadMessages = await fetchHasUnreadMessages()
    return <Sidebar userId={userId} unreadMessages={unreadMessages} />
}
