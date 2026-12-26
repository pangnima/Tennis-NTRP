import { Suspense } from 'react'
import { redirect } from 'next/navigation'

import { FreshOnArrival } from '@/components/common/freshness'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { formatDayLongWithWeekday, todayIsoKst } from '@/lib/format'
import { HomeBody } from '@/components/home/home-body'
import { HomeBodySkeleton } from '@/components/home/home-body-skeleton'
import { HomeMenuNotice } from '@/components/home/home-menu-notice'
import { NAV_LABEL } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { withHonorific } from '@/lib/profile/nickname'
import { fetchViewerProfile } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.home }

/**
 * 홈 — 들어오면 **내 매칭이 먼저 보인다**(12-25 오너 결정): 진행 중인 매칭 · 다가오는 내 매칭 → 진입 카드 둘(게임 기록하기 · 매칭 만들기) → 나머지.
 * 예정된 매칭이 없으면 진입 카드가 맨 위다. 인사 아래의 한 줄은 메뉴 개편의 1회 안내(`HomeMenuNotice`).
 *
 * **이 페이지는 조회를 기다리지 않고 첫 글자를 보낸다**(12-17 4단계 — `docs/perf/navigation-latency.md`).
 * 인사말(`HomeGreeting`)과 본문(`HomeBody`)은 저마다 `<Suspense>` 안에서 도착하는 대로 채워진다 — 진입 카드 둘은
 * 데이터가 필요 없어 본문이 오기 전의 자리(`HomeBodySkeleton`)가 먼저 그린다. 둘이 쓰는 내 프로필 한 행은 셸과 같은 함수(`fetchViewerProfile` — 요청당 한 번)라
 * 홈이 이름·NTRP를 받으려고 따로 줄을 서지 않는다. 예전에는 첫 글자까지 게임 전부 · 내 매칭 · 최근 글 ·
 * 이 기기 알림을 다 기다렸고(순차 왕복 다섯), 그 뒤에 또 한 번(최근 게임이 붙은 매칭) 기다렸다.
 */
export default async function HomePage() {
    const user = await getViewer()
    if (!user) redirect('/login')

    return (
        <PageContainer>
            {/* 받아 둔 화면이면 보인 뒤에 뒤에서 다시 받는다(12-23 — `lib/navigation/freshness.ts`) */}
            <FreshOnArrival renderedAt={requestNow()} />
            {/* 인사말은 이름 한 행에 달려 있다 — 제목 자리만 회색으로 두고 도착하면 채운다(높이는 날짜 한 줄 + 이름 한 줄) */}
            <Suspense fallback={<div className="h-[52px] w-40 max-w-full animate-pulse rounded-md bg-muted" aria-hidden />}>
                <HomeGreeting userId={user.id} />
            </Suspense>

            <HomeMenuNotice />

            <Suspense fallback={<HomeBodySkeleton />}>
                <HomeBody userId={user.id} />
            </Suspense>
        </PageContainer>
    )
}

/**
 * 홈의 인사 — 작은 날짜 한 줄 + 「평우님」(12-26: 화면 폭을 다 쓰던 큰 물음 「…오늘은 어떤 경기를 했나요?」를 걷었다 — 홈의 주인공은 아래의 내 매칭이다).
 * 셸과 같은 프로필 한 행을 기다린다(요청당 한 번). 날짜는 한국 시각의 오늘이다.
 */
async function HomeGreeting({ userId }: { userId: string }) {
    const me = await fetchViewerProfile(userId)
    return <PageHeader compact eyebrow={formatDayLongWithWeekday(todayIsoKst())} title={withHonorific(me?.name ?? '')} />
}
