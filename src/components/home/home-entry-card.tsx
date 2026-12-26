import { Link } from '@/components/common/app-link'

import { CARD_BASE, CARD_HOVER, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Tone = 'record' | 'match'

/**
 * 아이콘 원은 둘 다 **은은한 그린 틴트**(12-26) — 볼트 원과 채움 그린 원이 나란히 서면 두 강조색이 부딪혔다.
 * 두 카드는 크기 · 모양 · 색이 같고, 무엇을 하는 길인지는 아이콘과 제목 · 설명이 말한다. 볼트는 로고 · 기록 공 같은 작은 시그니처에만 남는다.
 */
const ICON_TONE: Record<Tone, string> = {
    record: 'bg-primary/10 text-primary',
    match: 'bg-primary/10 text-primary',
}

type Props = {
    href: string
    icon: React.ElementType
    title: string
    /** 언제 쓰는 길인지 한 줄 — 두 길(이미 친 경기 / 사람 모으기)의 차이를 홈이 말한다 */
    description: string
    /** 좁은 화면(640px 미만)의 한 줄 — 카드 반 폭에 서는 짧은 말. 넓은 화면은 `description` */
    short: string
    tone: Tone
}

/**
 * 홈의 진입 카드 — 게임을 남기는 두 길을 **같은 무게**로 놓는다. 버튼(`ActionButton`)이 아니라 카드 링크다:
 * 한쪽만 채움 버튼이면 다른 쪽이 아래 카드들과 같은 모양이 되어 누르는 것으로 읽히지 않았다(12-01).
 *
 * **좁은 화면은 제목 + 짧은 한 줄**(12-24 오너 요청): 12-23에 설명을 통째로 숨겼더니(아이콘 + 제목만) 카드가 작고 무슨 길인지
 * 읽히지 않았다. 설명 전체를 되살리면 두 줄로 접혀 다시 세로를 차지하므로, 좁은 화면에는 짧은 말(`short`)을 **한 줄**로만 둔다.
 */
export function HomeEntryCard({ href, icon: Icon, title, description, short, tone }: Props) {
    return (
        <Link href={href} className={cn(CARD_BASE, CARD_HOVER, 'flex items-center gap-2.5 px-3 py-3.5 sm:gap-4 sm:p-5')}>
            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full sm:size-10', ICON_TONE[tone])}>
                <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
                <span className={cn(TYPO.h4, 'block whitespace-nowrap')}>{title}</span>
                <span className={cn(TYPO.caption, 'mt-0.5 block truncate sm:hidden')}>{short}</span>
                <span className={cn(TYPO.body2Muted, 'mt-0.5 block break-keep max-sm:hidden')}>{description}</span>
            </span>
        </Link>
    )
}
