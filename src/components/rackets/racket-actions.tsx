'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { RestringButton } from '@/components/rackets/restring-button'
import { addRacketLessonAction, deleteRacketAction, setPrimaryRacketAction } from '@/lib/actions/rackets'
import { TYPO } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'
import type { Racket } from '@/lib/rackets/racket'
import { LESSON_GAMES } from '@/lib/rackets/string-health'
import { cn } from '@/lib/utils'

/**
 * 라켓 카드의 버튼 줄 — [+ 레슨 1회] · [교체 완료] · [주력 지정](주력이 아닐 때) · [수정] · [삭제].
 * 화면이 그대로인 성공이라 토스트로 알린다. 잘못 누른 레슨은 아래 「이력」에서 지운다(토스트에는 버튼을 두지 않는다).
 */
export function RacketActions({ racket, today }: { racket: Racket; today: string }) {
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const run = (action: () => Promise<{ error: string | null }>, done: string) => {
        setError(null)
        startTransition(async () => {
            const result = await reachable(() => action())
            if (result.error) return setError(result.error)
            notify.success(done)
        })
    }

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <ActionButton size="sm" variant="solid" disabled={pending} onClick={() => run(() => addRacketLessonAction(racket.id), `레슨 1회(+${LESSON_GAMES}게임)를 더했습니다`)}>+ 레슨 1회</ActionButton>
                <RestringButton racketId={racket.id} racketName={racket.name} today={today} />
                {!racket.primary && (
                    <ActionButton size="sm" disabled={pending} onClick={() => run(() => setPrimaryRacketAction(racket.id), '주력 라켓을 바꿨습니다')}>주력 지정</ActionButton>
                )}
                <span className="ml-auto flex items-center gap-2">
                    <ActionButton size="sm" variant="ghost" href={`/profile/rackets/${racket.id}/edit`} aria-label={`${racket.name} 수정`}>수정</ActionButton>
                    <ConfirmButton
                        size="sm" variant="ghost" tone="destructive" ariaLabel={`${racket.name} 삭제`}
                        title="라켓을 지울까요?" description="이 라켓의 레슨 · 교체 이력도 함께 지워집니다. 되돌릴 수 없습니다." confirmLabel="삭제"
                        onConfirm={async () => (await deleteRacketAction(racket.id)).error}
                    >
                        삭제
                    </ConfirmButton>
                </span>
            </div>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive')}>{error}</p>}
        </div>
    )
}
