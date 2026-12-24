'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldMessageClass } from '@/components/common/field-class'
import { BRACKET_IMPORT_PATH, handoffBlockers } from '@/lib/bracket/handoff'
import { saveHandoff } from '@/lib/bracket/handoff-store'
import type { BracketResult, BracketSetup } from '@/lib/bracket/types'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { MATCH_NEW_PATH } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

const STORAGE_BLOCKED = '이 브라우저가 저장을 막고 있어 대진표를 넘기지 못했습니다. 사생활 보호 모드를 끄거나 다른 브라우저에서 열어 주세요.'

/**
 * 작성기에서 서비스로 가는 입구 — 대진표는 여기서 끝나고 **스코어 · 전적 · NTRP는 매칭에서** 이어진다.
 * 대진표가 있으면 **[이 대진표로 매칭 만들기]**: 지금의 명단과 대진을 이 기기의 저장소에 잠깐 두고(`lib/bracket/handoff.ts` — 30분)
 * 매칭 만들기로 간다. 그 화면은 로그인해야 열린다 — 로그인하지 않은 사람은 프록시가 로그인 화면으로 보내고, 로그인 · 가입 뒤 같은 주소로
 * 돌아온다(`next`). 이 화면은 정적이라 로그인 여부를 모른다 — 그래서 가는 길이 하나다.
 * 넘길 수 없는 명단(빈 이름 · 같은 이름)은 고칠 수 있는 여기서 먼저 말한다. 대진표가 아직 없으면 예전처럼 매칭 만들기로 가는 링크만 선다.
 */
export function BracketCta({ setup, result }: { setup: BracketSetup; result: Pick<BracketResult, 'rounds'> }) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const ready = result.rounds.length > 0

    function carry() {
        const blockers = handoffBlockers(setup, result)
        if (blockers.length > 0) return setError(blockers.join(' '))
        if (!saveHandoff(setup, result)) return setError(STORAGE_BLOCKED)
        setError(null)
        startTransition(() => router.push(BRACKET_IMPORT_PATH))
    }

    return (
        <section aria-labelledby="bracket-cta-title" className={cn(CARD_BASE, 'space-y-2 p-4 sm:p-5 print:hidden')}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="min-w-0 space-y-1">
                    <h2 id="bracket-cta-title" className={TYPO.h4}>스코어까지 남기려면</h2>
                    <p className={cn(TYPO.body2Muted, 'break-keep')}>
                        {ready
                            ? '로그인하면 지금 짠 명단과 대진을 그대로 매칭으로 가져옵니다. 매칭에서 스코어를 적으면 전적 · 통계 · NTRP 변화까지 볼 수 있습니다.'
                            : 'ntrp.me에서 매칭을 만들면 참가자를 초대해 같은 방식의 자동 대진표로 치고, 스코어를 적어 전적 · 통계 · NTRP 변화까지 볼 수 있습니다.'}
                    </p>
                </div>
                {ready ? (
                    <ActionButton variant="solid" size="lg" className="w-full sm:w-auto" onClick={carry} disabled={isPending}>
                        {isPending ? '넘기는 중...' : '이 대진표로 매칭 만들기'}
                    </ActionButton>
                ) : (
                    // 프리패치는 끈다(로그인 화면으로 가는 요청만 늘어난다)
                    <ActionButton href={MATCH_NEW_PATH} prefetch={false} variant="solid" size="lg" className="w-full sm:w-auto">
                        매칭 만들고 스코어 기록하기
                    </ActionButton>
                )}
            </div>
            {ready && <p className={cn(TYPO.caption, 'break-keep')}>명단은 매칭을 만들 때에만 서버에 저장됩니다.</p>}
            {error && <p role="alert" className={cn(fieldMessageClass('destructive'), 'break-keep wrap-anywhere')}>{error}</p>}
        </section>
    )
}
