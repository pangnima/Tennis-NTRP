import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { GuideFaq } from '@/components/guide/guide-faq'
import { GuideFlowSection } from '@/components/guide/guide-flow-section'
import { GuideToc } from '@/components/guide/guide-toc'
import { AUTH_MAIL_ENABLED } from '@/lib/auth/auth-mail-mode'
import { GUIDE_FLOWS, GUIDE_OVERVIEW, guideFaq } from '@/lib/guide/content'

export const metadata = { title: '사용 가이드' }

const FAQ = { id: 'faq', title: '자주 묻는 것' }
const SECTIONS = [GUIDE_OVERVIEW, ...GUIDE_FLOWS]
const TOC = [...SECTIONS.map(({ id, title }) => ({ id, title })), FAQ]

/**
 * 사용 가이드 — (main) 안이지만 보호 라우트가 아니라 비로그인도 열린다(랜딩·푸터가 링크).
 * 문구는 전부 `lib/guide/content.ts`에서 온다. 순서는 하려는 일의 순서다(12-10): 한눈에 → 매칭으로 치기 → 초대받았을 때 →
 * 매칭 없이 기록하기 → 고치기와 잠금 → 기록이 돌아오는 것 → 자주 묻는 것. 넓은 화면은 왼쪽에 목차가 따라온다.
 */
export default function GuidePage() {
    return (
        <PageContainer className="max-w-5xl">
            <PageHeader title="사용 가이드" description="하려는 일의 순서대로 적었습니다. 화면에서 누를 버튼 이름은 테두리 이름표로 표시했습니다." />
            <div className="space-y-6 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10 lg:space-y-0">
                <div className="lg:sticky lg:top-0 lg:self-start">
                    <GuideToc items={TOC} />
                </div>
                <div className="min-w-0 space-y-6">
                    {SECTIONS.map((flow) => <GuideFlowSection key={flow.id} flow={flow} />)}
                    <GuideFaq id={FAQ.id} title={FAQ.title} items={guideFaq(AUTH_MAIL_ENABLED)} />
                </div>
            </div>
        </PageContainer>
    )
}
