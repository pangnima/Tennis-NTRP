'use client'

import { useMemo, useRef, useSyncExternalStore } from 'react'

import { BracketCta } from '@/components/bracket/bracket-cta'
import { BracketOptions } from '@/components/bracket/bracket-options'
import { BracketResult } from '@/components/bracket/bracket-result'
import { BracketRoster } from '@/components/bracket/bracket-roster'
import { ActionButton } from '@/components/common/action-button'
import { Notice } from '@/components/common/notice'
import { buildBracket } from '@/lib/bracket/build'
import { withSideDefaults } from '@/lib/bracket/edit'
import { clearHash, getDraft, getServerDraft, subscribeDraft } from '@/lib/bracket/store'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 작성 화면 — 넓으면 「설정 · 명단 │ 대진표」 두 단, 좁으면 위에서 아래로.
 * **상태는 설정 하나**(`BracketSetup` — 이 기기의 로컬 저장)이고 대진표는 그 설정에서 매번 계산한다. 저장해 둔 결과가 없으니
 * 명단을 고친 뒤의 「낡은 대진표」도 없다. [대진표 만들기]는 좁은 화면에서 결과가 있는 곳으로 데려갈 뿐이다.
 */
export function BracketEditor({ broken }: { broken: boolean }) {
    const setup = useSyncExternalStore(subscribeDraft, getDraft, getServerDraft)
    // 조 · 팀 이름을 지우는 동안에도 대진표 · 경고에는 기본 이름이 선다 — 칸(`BracketRoster`)만 적은 그대로 본다
    const shown = useMemo(() => withSideDefaults(setup), [setup])
    const result = useMemo(() => buildBracket(shown), [shown])
    const resultRef = useRef<HTMLDivElement>(null)

    return (
        <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] xl:items-start xl:gap-6 xl:space-y-0 print:block">
            {/* 인쇄에는 대진표만 싣는다 — 설정 · 명단 · 유도 카드는 화면의 것이다 */}
            <div className="space-y-5 print:hidden">
                {broken && (
                    <Notice tone="spot" title="링크의 대진표를 읽지 못했습니다">
                        링크가 잘렸을 수 있습니다. 보낸 분께 링크를 다시 받아 주세요. 아래에서 새 대진표를 만들 수 있습니다.
                        {/* 주소에 남은 꼬리를 걷는다 — 두지 않으면 새로 고쳐도 이 안내가 계속 선다 */}
                        <ActionButton size="sm" className="mt-2" onClick={clearHash}>닫기</ActionButton>
                    </Notice>
                )}
                <BracketOptions setup={shown} result={result} />
                <BracketRoster setup={setup} />
                <ActionButton
                    size="lg" variant="solid" className="w-full xl:hidden"
                    onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                    대진표 만들기
                </ActionButton>
                <p className={cn(TYPO.caption, 'break-keep')}>
                    명단은 이 기기에만 저장되고 서버로 보내지 않습니다. 링크를 만들면 명단이 링크에 담깁니다.
                </p>
            </div>
            <div ref={resultRef} className="scroll-mt-4 space-y-5">
                <BracketResult setup={shown} result={result} editable />
                <BracketCta setup={shown} result={result} />
            </div>
        </div>
    )
}
