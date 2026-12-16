import type { Metadata } from 'next'

import { BrandTile } from '@/components/landing/brand-tile'
import { CtaTile, GuideTile, StatementTile } from '@/components/landing/closing-tiles'
import { FlowTile } from '@/components/landing/flow-tile'
import { HeroTile } from '@/components/landing/hero-tile'
import { LandingFooter } from '@/components/landing/landing-footer'
import { LandingNav } from '@/components/landing/landing-nav'
import { LoginTile } from '@/components/landing/login-tile'
import { PhotoTile } from '@/components/landing/photo-tile'
import { MatchProofTile, RecordProofTile } from '@/components/landing/proof-tiles'
import { RatingTile } from '@/components/landing/rating-tile'

/** 공개 페이지 — 정본 주소를 스스로 갖는다(12-16 — root layout은 canonical을 두지 않는다, 가이드·약관·방침과 같은 규칙) */
export const metadata: Metadata = { alternates: { canonical: '/' } }

/**
 * 랜딩 — 비로그인 방문자 전용(로그인 상태는 미들웨어가 홈으로 보낸다). **벤토 한 판**(12-10): 어두운 바탕 위에
 * 둥근 회색 타일을 놓고, 색은 사진 셋과 노랑 로고 타일 하나가 낸다. 제품은 캡처가 아니라 실제 컴포넌트다.
 * 첫 줄 오른쪽이 **로그인 타일**이다 — `ntrp.me`를 친 회원이 화면을 옮기지 않고 들어간다. 정적 페이지 그대로다.
 * 루트에 `dark`를 걸어 방문자가 /guide에서 라이트로 바꿨더라도 이 톤이 유지된다(인증 화면의 `(auth)/layout.tsx`와 같은 스코프 기법).
 *
 * 자리는 그리드가 정한다(좁은 화면 2열 · lg부터 12열). **DOM 순서 = 좁은 화면의 순서 = 키보드 순서**이고,
 * 넓은 화면도 자동 배치만으로 맞는다(`order`·`grid-flow-dense`로 눈에 보이는 순서를 바꾸지 않는다).
 *   1줄    히어로(7, xl 8) │ 로그인(5, xl 4)
 *   2줄    로고(3) │ 사진(4) │ 매칭(5)
 *   3줄    기록(5) │ 통계(3) │ 문장(4)
 *   4~5줄  흐름(7 × 2줄) │ 마지막 유도(5) / 사용 가이드(5)
 * 등장 모션은 둘째 줄의 타일 셋뿐이다(첫 줄은 처음부터 보인다).
 */
export default function LandingPage() {
    return (
        <div className="dark min-h-screen overflow-x-clip [color-scheme:dark] bg-background text-foreground selection:bg-spot-solid selection:text-spot-foreground">
            <LandingNav />
            <main className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 pb-10 lg:grid-cols-12 lg:gap-4 lg:px-6 lg:pb-16">
                <HeroTile className="col-span-2 lg:col-span-7 xl:col-span-8" />
                <LoginTile className="col-span-2 lg:col-span-5 xl:col-span-4" />
                <BrandTile enter={1} className="aspect-square sm:aspect-video lg:col-span-3 lg:aspect-auto" />
                <PhotoTile slot="grass" enter={2} className="aspect-square sm:aspect-video lg:col-span-4 lg:aspect-auto" />
                <MatchProofTile enter={3} className="col-span-2 lg:col-span-5" />
                <RecordProofTile className="col-span-2 lg:col-span-5" />
                <RatingTile className="col-span-2 lg:col-span-3" />
                <StatementTile className="col-span-2 lg:col-span-4" />
                <FlowTile className="col-span-2 lg:col-span-7 lg:row-span-2" />
                <CtaTile className="col-span-2 lg:col-span-5" />
                <GuideTile className="col-span-2 lg:col-span-5" />
            </main>
            <LandingFooter />
        </div>
    )
}
