import { PageSkeleton } from '@/components/common/page-skeleton'
import { cn } from '@/lib/utils'

/**
 * 셸의 **빈 틀** — `(main)/layout.tsx`가 내 프로필 한 행을 기다리는 동안 먼저 나가는 그림(12-23).
 *
 * 예전에는 그 한 행이 올 때까지 서버가 첫 글자를 보내지 않았다. 따뜻할 때는 0.03초지만 쉬었다 온 첫 요청은 0.7~0.8초라
 * (식은 DB — 운영 로그 12-22), 그동안 브라우저는 CSS·스크립트·글꼴을 받기 시작하지도 못했다.
 *
 * **메뉴가 없는 중립 틀이다** — 사이드바·헤더·하단 탭의 자리(크기와 선)만 있고 누를 것이 없다. 프로필 완성 게이트가
 * 이 틀 뒤에서 판정되므로, 소셜 가입자에게 진짜 셸(메뉴)이 보였다가 온보딩으로 통째로 바뀌는 일은 없다.
 * 치수는 진짜 셸의 거울이다: 사이드바 `w-60`(서버가 그리는 기본값) · 헤더 `min-h-14` + 노치 여백 · 하단 탭 56px + 홈 인디케이터 여백.
 * 하단 탭 자리는 로그인한 사람에게만 둔다(초대 화면을 여는 비로그인에게는 탭이 없다).
 */
export function ShellSkeleton({ signedIn }: { signedIn: boolean }) {
    return (
        <div className="fixed inset-0 flex overflow-hidden bg-background">
            <div className="hidden w-60 shrink-0 border-r border-border-subtle bg-card md:block" />
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex min-h-14 shrink-0 items-center border-b border-border-subtle bg-card pt-[env(safe-area-inset-top)]">
                    {/* 헤더에서 가장 큰 것의 높이(모바일 로고 44px · PC 버튼 36px) — 노치 여백이 있을 때 진짜 헤더와 같은 높이가 된다 */}
                    <div className="h-11 md:h-9" />
                </div>
                <div className={cn('relative min-h-0 flex-1 overflow-hidden p-4 md:p-6', signedIn && 'pb-12')}>
                    <PageSkeleton />
                </div>
                {signedIn && (
                    <div className="box-content h-14 shrink-0 border-t border-border-subtle bg-card pb-[env(safe-area-inset-bottom)] md:hidden" />
                )}
            </div>
        </div>
    )
}
