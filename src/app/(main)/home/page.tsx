import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { CalendarPlus, PlusCircle } from 'lucide-react'

import { FreshOnArrival } from '@/components/common/freshness'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { HomeBody } from '@/components/home/home-body'
import { HomeBodySkeleton } from '@/components/home/home-body-skeleton'
import { HomeEntryCard } from '@/components/home/home-entry-card'
import { MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'
import { requestNow } from '@/lib/navigation/request-now'
import { withHonorific } from '@/lib/profile/nickname'
import { fetchViewerProfile } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: NAV_LABEL.home }

/**
 * 홈 — 들어오면 **할 수 있는 일**이 먼저 보인다: 게임 기록하기 · 매칭 만들기(같은 무게의 진입 카드 둘).
 *
 * **이 페이지는 조회를 기다리지 않고 첫 글자를 보낸다**(12-17 4단계 — `docs/perf/navigation-latency.md`).
 * 진입 카드 둘은 데이터가 필요 없고, 인사말(`HomeGreeting`)과 본문(`HomeBody`)은 저마다 `<Suspense>` 안에서
 * 도착하는 대로 채워진다. 둘이 쓰는 내 프로필 한 행은 셸과 같은 함수(`fetchViewerProfile` — 요청당 한 번)라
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
            {/* 인사말은 이름 한 행에 달려 있다 — 제목 자리만 회색으로 두고 도착하면 채운다(높이는 h1 그대로) */}
            <Suspense fallback={<div className="h-[34px] w-72 max-w-full animate-pulse rounded-md bg-muted" aria-hidden />}>
                <HomeGreeting userId={user.id} />
            </Suspense>

            <div className="grid grid-cols-2 gap-3">
                <HomeEntryCard href={RECORD_PATH} icon={PlusCircle} tone="record" title={NAV_LABEL.record} description="이미 친 경기의 스코어를 적습니다" short="친 점수 바로 입력" />
                <HomeEntryCard href={MATCH_NEW_PATH} icon={CalendarPlus} tone="match" title={NAV_LABEL.newMatch} description="일정을 잡고 함께 칠 사람을 모읍니다" short="코트·인원 모집" />
            </div>

            <Suspense fallback={<HomeBodySkeleton />}>
                <HomeBody userId={user.id} />
            </Suspense>
        </PageContainer>
    )
}

/** 「평우님, 오늘은 어떤 경기를 했나요?」 — 셸과 같은 프로필 한 행을 기다린다(요청당 한 번) */
async function HomeGreeting({ userId }: { userId: string }) {
    const me = await fetchViewerProfile(userId)
    return <PageHeader title={`${withHonorific(me?.name ?? '')}, 오늘은 어떤 경기를 했나요?`} />
}
