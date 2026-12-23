import { Link } from '@/components/common/app-link'
import { BrandLogo } from '@/components/common/brand-logo'

const FOOTER_LINK = 'whitespace-nowrap text-caption text-muted-foreground hover:text-foreground transition-colors'

export function LandingFooter() {
    return (
        <footer className="border-t border-border bg-background">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row lg:px-6">
                <BrandLogo size="sm" />
                {/* 좁은 화면에서는 링크들이 한 줄(넘치면 다음 줄), 저작권이 그 아래 줄 — 한 줄에 다 밀어 넣으면 글자가 낱자로 꺾인다 */}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                    {/* 비로그인 방문자가 /guide에 닿는 경로 — 가이드는 (main) 안이지만 보호 라우트가 아니다 */}
                    <Link href="/guide" className={FOOTER_LINK}>사용 가이드</Link>
                    {/* 가입 없이 쓰는 공개 도구 — 검색과 단톡방에서 들어온 사람이 랜딩에서도 찾게 */}
                    <Link href="/bracket" className={FOOTER_LINK}>대진표 만들기</Link>
                    <Link href="/terms" className={FOOTER_LINK}>이용약관</Link>
                    <Link href="/privacy" className={FOOTER_LINK}>개인정보처리방침</Link>
                    {/* 랜딩은 정적 프리렌더라 빌드 시각 기준 — 연 1회 이상 배포하므로 충분하다 */}
                    <p className="basis-full text-center text-caption text-muted-foreground sm:basis-auto">
                        © {new Date().getFullYear()} ntrp.me · 테니스 매칭·경기 기록
                    </p>
                </div>
            </div>
        </footer>
    )
}
