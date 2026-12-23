import { ActionButton } from '@/components/common/action-button'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 작성기에서 서비스로 가는 입구 — 대진표는 여기서 끝나고 **스코어 · 전적 · NTRP는 매칭에서** 이어진다.
 * `/matches/new`는 로그인해야 열린다: 로그인하지 않은 사람은 프록시가 로그인 화면으로 보내고, 로그인 · 가입 뒤 그 화면으로 돌아온다(`next`).
 * 지금은 명단이 넘어가지 않는다(2차 후보) — 그래서 「이 명단으로」라고 말하지 않는다. 프리패치는 끈다(로그인 화면으로 가는 요청만 늘어난다).
 */
export function BracketCta() {
    return (
        <section aria-labelledby="bracket-cta-title" className={cn(CARD_BASE, 'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4 sm:p-5 print:hidden')}>
            <div className="min-w-0 space-y-1">
                <h2 id="bracket-cta-title" className={TYPO.h4}>스코어까지 남기려면</h2>
                <p className={cn(TYPO.body2Muted, 'break-keep')}>
                    ntrp.me에서 매칭을 만들면 참가자를 초대해 같은 방식의 자동 대진표로 치고, 스코어를 적어 전적 · 통계 · NTRP 변화까지 볼 수 있습니다.
                </p>
            </div>
            <ActionButton href="/matches/new" prefetch={false} variant="solid" size="lg" className="w-full sm:w-auto">
                매칭 만들고 스코어 기록하기
            </ActionButton>
        </section>
    )
}
