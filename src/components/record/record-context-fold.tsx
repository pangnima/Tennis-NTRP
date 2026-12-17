import type { ReactNode } from 'react'
import { Link } from '@/components/common/app-link'
import { ChevronRight } from 'lucide-react'

import { CARD_BASE, FORM_TWO_COL, TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { NAV_LABEL, RECORD_NEW_PATH } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type Props = {
    /** 지금까지 이 자리에 적은 게임 수 */
    count: number
    /** 이 자리의 값 한 줄 — 「12.14 (월) 14:00~16:00 · 양재시민의숲 3번 코트 · 남복 · 참가자 4명」 */
    summary: string
    /** 접어 둔 두 카드(「경기 정보」 · 「누구와」) */
    children: ReactNode
    className?: string
}

/**
 * 이어 적기의 **접힌 자리 정보** — 오늘 적던 자리(같은 날짜·시각·코트·종목)에 게임을 더 적을 때, 이미 아는 두 카드를 한 줄로 접는다.
 * 코트에서 여는 화면이라 한 장에 **요약 → 게임 줄 → [경기 저장]**이 들어와야 한다. 누르면 두 카드가 그대로 펼쳐져 고칠 수 있다
 * (참가자가 늘었을 때). 네이티브 `<details>`라 접혀 있어도 폼의 값은 그대로다(값은 훅의 state가 든다).
 * 다른 자리의 경기는 아래 「새 기록」 링크로 — 빈 폼(`RECORD_NEW_PATH`, 하단 탭 기록 시트의 「개인 기록 등록」과 같은 곳).
 */
export function RecordContextFold({ count, summary, children, className }: Props) {
    return (
        <div className={cn('space-y-2', className)}>
            <details className="group">
                <summary className={cn(CARD_BASE, 'flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden')}>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden />
                    <span className="min-w-0 flex-1 space-y-1">
                        <span className={cn(TYPO.label, 'block')}>이어 적는 자리 · 지금까지 <span className="tabular-nums">{count}게임</span></span>
                        <span className={cn(TYPO.body2, 'block break-keep wrap-anywhere')}>{summary}</span>
                    </span>
                    <span className={cn(TYPO.caption, 'shrink-0')}>
                        <span className="group-open:hidden">고치기</span>
                        <span className="hidden group-open:inline">접기</span>
                    </span>
                </summary>
                <div className={cn(FORM_TWO_COL, 'mt-5')}>{children}</div>
            </details>
            <p className={cn(TYPO.body2Muted, 'px-1 break-keep')}>
                다른 자리에서 친 경기라면 <Link href={RECORD_NEW_PATH} className={TEXT_LINK}>{NAV_LABEL.newRecord}</Link>으로 적습니다.
            </p>
        </div>
    )
}
