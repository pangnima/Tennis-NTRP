import { Link } from '@/components/common/app-link'

import { CARD_BASE, CARD_HOVER, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Tone = 'record' | 'match'

/** 색은 아이콘 원에만 — 두 카드는 크기·모양이 같고, 무엇을 하는 길인지는 제목과 설명이 말한다 */
const ICON_TONE: Record<Tone, string> = {
    record: 'bg-spot-solid text-spot-foreground',
    match: 'bg-primary text-primary-foreground',
}

type Props = {
    href: string
    icon: React.ElementType
    title: string
    /** 언제 쓰는 길인지 한 줄 — 두 길(이미 친 경기 / 사람 모으기)의 차이를 홈이 말한다 */
    description: string
    tone: Tone
}

/**
 * 홈의 진입 카드 — 게임을 남기는 두 길을 **같은 무게**로 놓는다. 버튼(`ActionButton`)이 아니라 카드 링크다:
 * 한쪽만 채움 버튼이면 다른 쪽이 아래 카드들과 같은 모양이 되어 누르는 것으로 읽히지 않았다(12-01).
 *
 * **좁은 화면은 한 줄**(12-23 오너 요청 — 아이콘 + 제목만, 설명은 640px부터): 두 카드가 첫 화면의 세로를 크게 차지해
 * 달력 · 매칭이 밀려 내려갔다. 설명은 읽어 주는 이름으로 남는다(`sr-only`).
 */
export function HomeEntryCard({ href, icon: Icon, title, description, tone }: Props) {
    return (
        <Link href={href} className={cn(CARD_BASE, CARD_HOVER, 'flex items-center gap-1.5 px-2.5 py-3 sm:gap-4 sm:p-5')}>
            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full sm:size-10', ICON_TONE[tone])}>
                <Icon className="size-4 sm:size-5" aria-hidden />
            </span>
            <span className="min-w-0">
                <span className={cn(TYPO.h4, 'block whitespace-nowrap')}>{title}</span>
                <span className={cn(TYPO.body2Muted, 'mt-0.5 block break-keep max-sm:sr-only')}>{description}</span>
            </span>
        </Link>
    )
}
