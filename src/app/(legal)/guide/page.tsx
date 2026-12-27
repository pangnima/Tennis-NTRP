import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { GuideCta } from '@/components/guide/guide-cta'
import { GuideFaq } from '@/components/guide/guide-faq'
import { GuideFlowSection } from '@/components/guide/guide-flow-section'
import { GuideHashScroll } from '@/components/guide/guide-hash-scroll'
import { GuideToc } from '@/components/guide/guide-toc'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { GUIDE_OVERVIEW, guideFaq, guideFlows } from '@/lib/guide/content'

/** 공개 페이지 — 정본 주소를 스스로 갖는다(12-16 — root layout은 canonical을 두지 않는다, 랜딩과 같은 규칙) */
// 검색 결과의 설명 줄 — 전에는 사이트 공통 설명이 그대로 실려 가이드와 랜딩이 같은 글자로 보였다(12-24).
// `openGraph`는 여기서 다시 적지 않는다: 화면이 적으면 root의 것을 통째로 갈아 **미리보기 그림(og:image)이 빠진다**(실측)
export const metadata = {
    title: '사용 가이드',
    description: '매칭 만들기 · 초대 링크로 참가하기 · 게임 기록 · 통계와 랭킹까지, ntrp.me를 쓰는 순서를 화면과 함께 안내합니다.',
    alternates: { canonical: '/guide' },
}

/** 휴대폰 알림(웹 푸시)을 켤 수 있는 배포인가 — 공개 키는 빌드 때 박힌다. 없으면(출시 전 운영) 그 절과 질문을 가린다 */
const PUSH = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY)

const FAQ = { id: 'faq', title: '자주 묻는 질문' }
// 「클럽」 절과 질문은 클럽이 열린 배포에서만(`CLUBS_OPEN` — 빌드 때 박힌다)
const SECTIONS = [GUIDE_OVERVIEW, ...guideFlows({ push: PUSH, clubs: CLUBS_OPEN })]
const TOC = [...SECTIONS.map(({ id, title }) => ({ id, title })), FAQ]

/**
 * 사용 가이드 — 보호 라우트가 아니라 비로그인도 열린다(랜딩·푸터·앱 메뉴가 링크).
 *
 * **12-17에 `(main)`에서 `(legal)`로 옮겼다.** `(main)` 레이아웃은 세션 쿠키를 읽어 어느 화면이든 요청마다 서버가
 * 그렸고(미들웨어 + 함수), 비로그인도 읽는 이 문서 한 장이 그 값을 치렀다 — 콜드 스타트 2.44초 · 따뜻한 0.51초
 * (`docs/perf/navigation-latency.md` §2). 문구가 정적인 문서라 쿠키 없는 이 그룹에서 **정적 프리렌더 + CDN 캐시**가 된다.
 * 주소는 `/guide` 그대로이고(라우트 그룹은 주소에 없다) 약관·방침과 같은 얇은 틀(로고 + 본문)을 쓴다 — 뒤로가기는
 * 보던 화면으로 그대로 돌아간다.
 *
 * 문구는 전부 `lib/guide/content.ts`에서 온다. 순서는 하려는 일의 순서다(12-10): 한눈에 → 메뉴 찾기(12-27) → 매칭으로 치기 → 초대받았을 때 →
 * 이미 친 경기 기록하기 → 기록 수정과 확정 → NTRP 조정 방식 → 경기 결과·통계·랭킹 → 커뮤니티와 쪽지 → 알림과 앱 설치(12-15) →
 * 자주 묻는 질문. 넓은 화면은 왼쪽에 목차가 따라온다. `#절`로 열면 그 절로 스크롤한다(`GuideHashScroll`).
 */
export default function GuidePage() {
    return (
        <PageContainer>
            <GuideHashScroll />
            <PageHeader title="사용 가이드" description="하려는 일의 순서대로 적었습니다. 화면에서 누를 버튼 이름은 굵은 글자로 표시했습니다" />
            <GuideCta />
            <div className="space-y-6 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10 lg:space-y-0">
                <div className="lg:sticky lg:top-0 lg:self-start">
                    <GuideToc items={TOC} />
                </div>
                <div className="min-w-0 space-y-6">
                    {SECTIONS.map((flow) => <GuideFlowSection key={flow.id} flow={flow} />)}
                    <GuideFaq id={FAQ.id} title={FAQ.title} items={guideFaq({ push: PUSH, clubs: CLUBS_OPEN })} />
                    <GuideCta place="closing" />
                </div>
            </div>
        </PageContainer>
    )
}
