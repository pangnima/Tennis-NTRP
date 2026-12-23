import { Link } from '@/components/common/app-link'

import { BrandLogo } from '@/components/common/brand-logo'

/**
 * 약관·개인정보처리방침·사용 가이드·대진표 작성기의 얇은 틀(12-01, 가이드는 12-17 · 대진표 작성기 `/bracket`은 12-24에 합류) — 로고와 본문뿐이다. **`(main)` 밖에 둔다**:
 * 그 레이아웃의 프로필 완성 게이트가 소셜 가입자를 완성 화면으로 돌려보내, 동의 체크박스의 약관 링크를 눌러도 약관을
 * 읽을 수 없었다. 쿠키(세션)를 읽지 않아 네 화면 모두 **정적 프리렌더 · CDN 캐시**가 된다 — 가이드가 콜드 스타트
 * 2.44초를 물던 자리다(`docs/perf/navigation-latency.md`).
 * 라우트 그룹이라 주소(`/terms`·`/privacy`·`/guide`·`/bracket`)는 그대로다 — 구글 동의 화면에 등록한 두 주소가 바뀌지 않는다.
 * 로고는 랜딩으로 가고, 로그인한 사람은 미들웨어가 `/`를 홈으로 보낸다.
 * 인쇄할 때는 스크롤 그릇을 푼다(`print:` — 풀지 않으면 화면 높이만큼만 찍힌다. 약관 · 가이드 · 대진표 모두).
 */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="relative h-dvh overflow-y-auto bg-background text-foreground print:h-auto print:overflow-visible">
            <header className="border-b border-border px-4 py-4 md:px-6">
                <Link href="/" className="inline-flex text-foreground" aria-label="ntrp.me 홈">
                    <BrandLogo size="md" />
                </Link>
            </header>
            <main className="p-4 md:p-6">{children}</main>
        </div>
    )
}
