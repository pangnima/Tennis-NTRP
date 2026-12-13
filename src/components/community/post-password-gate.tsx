'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { Lock } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { unlockPostAction } from '@/lib/actions/community'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { MATCH_PASSWORD_MAX } from '@/lib/matches/password'
import { cn } from '@/lib/utils'

/**
 * 잠긴 비밀글의 입구 — 비밀번호가 맞으면 내용과 댓글이 열리고, 한 번 열면 계속 열려 있다(글쓴이가 비밀번호를 바꾸기 전까지).
 * 틀리면 그 자리에서 알려 주고, 10분에 10번을 넘기면 잠시 막힌다(DB 시도 제한). `ask` = 글쓴이에게 쪽지로 묻는 링크 자리.
 */
export function PostPasswordGate({ postId, ask }: { postId: string; ask?: ReactNode }) {
    const run = useActionRun()
    const [value, setValue] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    return (
        <div className={cn(CARD_BASE, 'space-y-3 p-5')}>
            <p className={cn(TYPO.h4, 'flex items-center gap-2')}><Lock className="size-4" aria-hidden />비밀글입니다</p>
            <p className={cn(TYPO.body2Muted, 'break-keep')}>비밀번호를 넣으면 내용과 댓글이 보입니다. 비밀번호는 글쓴이에게 받으세요.</p>
            <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(e) => { e.preventDefault(); startTransition(async () => setError(await run(() => unlockPostAction(postId, value)))) }}
            >
                <input
                    type="password" aria-label="글 비밀번호" placeholder="비밀번호" autoComplete="off" maxLength={MATCH_PASSWORD_MAX}
                    value={value} onChange={(e) => { setValue(e.target.value); setError(null) }} className={fieldClass({ className: 'max-w-xs flex-1' })}
                />
                <ActionButton type="submit" size="lg" variant="solid" disabled={isPending || !value}>{isPending ? '확인 중...' : '열기'}</ActionButton>
            </form>
            {error && <p role="alert" className={cn(TYPO.body2, 'text-destructive break-keep')}>{error}</p>}
            {ask}
        </div>
    )
}
