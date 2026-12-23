'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import { deleteRacketLogAction } from '@/lib/actions/rackets'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import { formatShortDate } from '@/lib/format'
import type { RacketLog } from '@/lib/rackets/racket'
import { cn } from '@/lib/utils'

/**
 * 「이력」 — 최근 10건(레슨 · 스트링 교체). 잘못 누른 레슨은 여기서 [삭제]로 되돌린다.
 * 교체 이력은 지우지 않는다 — 기준일을 고치려면 라켓의 [수정]에서 「줄을 간 날」을 바꾼다.
 */
export function RacketLogList({ logs }: { logs: RacketLog[] }) {
    if (logs.length === 0) return null
    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>이력</h2>
            <ul className={LIST_CARD}>
                {logs.map((log) => (
                    <li key={log.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                        <time dateTime={log.occurredOn} className={cn(TYPO.body2Muted, 'w-16 shrink-0 tabular-nums')}>{formatShortDate(log.occurredOn)}</time>
                        <p className={cn(TYPO.body2, 'min-w-0 flex-1 break-keep wrap-anywhere')}>
                            {log.kind === 'lesson' ? `레슨 1회 (+${log.gameDelta}게임)` : '스트링 교체'}
                            <span className="text-muted-foreground"> · {log.racketName}</span>
                        </p>
                        {log.kind === 'lesson' && (
                            <ConfirmButton
                                size="xs" variant="ghost" tone="destructive" ariaLabel={`${formatShortDate(log.occurredOn)} 레슨 삭제`}
                                title="레슨 기록을 지울까요?" description={`더했던 ${log.gameDelta}게임이 빠집니다.`} confirmLabel="삭제"
                                onConfirm={async () => (await deleteRacketLogAction(log.id)).error}
                            >
                                삭제
                            </ConfirmButton>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}
