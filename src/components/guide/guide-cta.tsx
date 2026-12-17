import { ActionButton } from '@/components/common/action-button'
import { CARD_BASE, CARD_EMPHASIS, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type GuideCtaProps = {
    /** top = 첫머리의 강조 카드(한 화면에 하나) · closing = 자주 묻는 질문 뒤의 담백한 카드 */
    place?: 'top' | 'closing'
    className?: string
}

/**
 * 가이드에서 앱으로 가는 입구(12-17 오너 결정 — 정적화로 `(main)` 헤더의 [회원가입]·[로그인]·앱 메뉴가 사라진 자리).
 *
 * 주소는 하나(`/`)로 둔다: 이 문서는 세션을 읽지 않는 정적 페이지라 로그인 상태별 버튼을 그릴 수 없다.
 * 로그인한 사람은 미들웨어가 `/`를 `/home`으로 보내고, 처음 온 사람은 랜딩에서 [회원가입]·[로그인]을 고른다 —
 * 같은 링크가 두 사람 모두에게 맞는 착지로 간다(`lib/supabase/middleware.ts`의 랜딩 분기).
 *
 * 자리는 둘이다: 첫머리(무엇을 하는 서비스인지 읽자마자)와 자주 묻는 질문 뒤(끝까지 읽은 사람이 위로 돌아가지 않게).
 * 강조 카드는 한 화면에 하나라 위만 `CARD_EMPHASIS`, 아래는 `CARD_BASE`다(`tokens.ts`).
 */
export function GuideCta({ place = 'top', className }: GuideCtaProps) {
    const closing = place === 'closing'
    return (
        <section
            aria-label="앱으로 가기"
            className={cn(
                closing ? CARD_BASE : CARD_EMPHASIS,
                'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-5 lg:p-6',
                className,
            )}
        >
            <div className="min-w-0 space-y-1">
                <h2 className={TYPO.h4}>{closing ? '가이드는 여기까지입니다' : '앱에서 바로 시작하기'}</h2>
                <p className={cn(TYPO.body2Muted, 'break-keep')}>
                    {closing
                        ? '매칭을 찾아보거나 오늘 친 경기를 기록해 보세요.'
                        : '매칭 찾기·경기 기록·통계는 로그인한 앱 안에서 이어집니다. 처음 오셨다면 시작 화면에서 가입할 수 있습니다.'}
                </p>
            </div>
            <ActionButton href="/" variant="solid" size={closing ? 'lg' : 'md'} className="w-full sm:w-auto">
                앱 시작하기
            </ActionButton>
        </section>
    )
}
