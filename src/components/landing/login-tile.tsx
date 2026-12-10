import { BrowserSocialLoginButtons } from '@/components/auth/browser-social-login-buttons'
import { LoginForm } from '@/components/auth/login-form'
import { BentoTile } from '@/components/landing/bento-tile'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 로그인 타일 — `ntrp.me`를 친 회원이 화면을 옮기지 않고 바로 들어가게(오너 요청 12-10). 폼은 `/login`과 **같은 것**이다
 * (`LoginForm` — 아이디·비밀번호 → [로그인] → 찾기 → 소셜 → [회원가입]). 성공하면 홈으로 간다.
 * `/login` 화면은 그대로 있다 — 보호 화면에서 튕겨 온 사람(`?next=`)과 오류·안내 문구의 자리다.
 * 면은 카드(`card` + 테두리)다 — 회색 타일 위에서는 칸 테두리가 3:1을 겨우 넘고 테두리 버튼이 타일보다 어둡게 꺼진다.
 * `id="login"` — 다른 자리에서 이 타일로 바로 올 수 있게. 등장 모션이 없다(첫 화면의 입구).
 */
export function LoginTile({ className }: { className?: string }) {
    return (
        <BentoTile surface="card" id="login" role="region" aria-labelledby="login-title" className={cn('flex flex-col p-5 lg:p-8', className)}>
            <div className="mx-auto w-full max-w-sm lg:my-auto">
                <h2 id="login-title" className={TYPO.h3}>로그인</h2>
                <div className="mt-5">
                    <LoginForm social={<BrowserSocialLoginButtons />} />
                </div>
            </div>
        </BentoTile>
    )
}
