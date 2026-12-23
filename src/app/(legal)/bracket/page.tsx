import type { Metadata } from 'next'

import { BracketAbout } from '@/components/bracket/bracket-about'
import { BracketApp } from '@/components/bracket/bracket-app'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { BRACKET_DESCRIPTION, bracketJsonLd } from '@/lib/bracket/about'
import { DEFAULT_SITE_URL } from '@/lib/site-url'

const TITLE = '테니스 대진표 만들기'

/** 공개 페이지 — 정본 주소를 스스로 갖는다(root layout은 canonical을 두지 않는다). 링크 미리보기 그림은 옆의 `opengraph-image.tsx` */
export const metadata: Metadata = {
    title: TITLE,
    description: BRACKET_DESCRIPTION,
    alternates: { canonical: '/bracket' },
    openGraph: { siteName: 'ntrp.me', title: `${TITLE} · ntrp.me`, description: BRACKET_DESCRIPTION, url: '/bracket', locale: 'ko_KR', type: 'website' },
    twitter: { card: 'summary_large_image', title: `${TITLE} · ntrp.me`, description: BRACKET_DESCRIPTION },
}

/**
 * 공개 대진표 작성기 — **로그인 없이** 명단을 넣어 대진표를 만들고 문구 · 이미지 · 링크로 내보낸다.
 *
 * 약관 · 방침 · 가이드와 같은 `(legal)` 틀(로고 + 본문)에 둔다: 쿠키를 읽지 않아 **정적 프리렌더 · CDN 캐시**가 되고, 프록시 matcher 밖이라
 * 세션 확인을 거치지 않는다(`src/proxy.ts`). 서버가 하는 일은 이 껍데기와 아래의 정적 설명뿐이다 — 대진 계산 · 저장(이 기기) · 그림은
 * 전부 브라우저에서 돈다(`BracketApp`). DB와 닿지 않고 명단은 서버로 오지 않는다. 대진은 매칭 보드와 같은 엔진이 짠다(`lib/bracket/build.ts`).
 */
export default function BracketPage() {
    return (
        <PageContainer>
            {/* 종이에는 대진표만 — 화면의 제목 · 안내 · 설정은 싣지 않는다(`print:hidden`, 인쇄 동안 밝은 테마는 `BracketApp`) */}
            <div className="print:hidden">
                <PageHeader title={TITLE} description="가입 없이 명단만 넣으면 됩니다. 만든 대진표는 문구 · 이미지 · 링크로 단톡방에 보낼 수 있습니다." />
            </div>
            <BracketApp />
            <BracketAbout />
            {/* 검색용 구조화 데이터 — 글자는 화면의 문답과 같은 출처다(`bracketJsonLd`). 우리가 만든 정적 글자만 싣는다 */}
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: bracketJsonLd(DEFAULT_SITE_URL) }} />
        </PageContainer>
    )
}
