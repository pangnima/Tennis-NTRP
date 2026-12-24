'use client'

import { useSyncExternalStore } from 'react'

import { BracketCta } from '@/components/bracket/bracket-cta'
import { BracketResult } from '@/components/bracket/bracket-result'
import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { Notice } from '@/components/common/notice'
import { clearHash, getDraft, getServerDraft, setDraft, subscribeDraft } from '@/lib/bracket/store'
import type { BracketResult as Result, BracketSetup } from '@/lib/bracket/types'

/**
 * 링크로 받은 대진표 — **보기 전용**이다. 링크에 담긴 게임 목록을 그대로 그린다(엔진을 다시 돌리지 않는다 — 엔진을 고친 뒤에도
 * 옛 링크가 같은 대진표를 보여 준다). 받은 사람이 하는 일은 셋: 내 게임 찾기(이름 칩) · 다시 내보내기 · 이 명단으로 새로 짜기.
 * [이 명단으로 수정하기]는 이 기기에서 만들던 대진표를 덮어쓴다 — 명단이 있으면 한 번 묻는다.
 */
export function BracketSharedView({ setup, result }: { setup: BracketSetup; result: Result }) {
    const mine = useSyncExternalStore(subscribeDraft, getDraft, getServerDraft)

    function edit() {
        setDraft(() => setup)
        clearHash()
    }

    return (
        <div className="mx-auto max-w-3xl space-y-5">
            <Notice tone="primary" title="공유받은 대진표입니다" className="print:hidden">보기 전용입니다 — 만든 사람이 보낸 대진 그대로입니다.</Notice>
            <BracketResult setup={setup} result={result} />
            <div className="flex flex-wrap gap-2 print:hidden">
                {mine.players.length > 0 ? (
                    <ConfirmButton
                        size="lg" title="만들던 대진표를 덮어쓸까요?" confirmLabel="이 명단으로 수정하기"
                        description={`이 기기에서 만들던 명단 ${mine.players.length}명이 이 대진표의 명단으로 바뀝니다.`}
                        onConfirm={async () => {
                            edit()
                            return null
                        }}
                    >
                        이 명단으로 수정하기
                    </ConfirmButton>
                ) : (
                    <ActionButton size="lg" onClick={edit}>이 명단으로 수정하기</ActionButton>
                )}
                {/* 링크만 걷는다 — 이 기기에서 만들던 것이 있으면 그 대진표가, 없으면 빈 화면이 열린다 */}
                <ActionButton size="lg" onClick={clearHash}>{mine.players.length > 0 ? '내 대진표로 돌아가기' : '새 대진표 만들기'}</ActionButton>
            </div>
            {/* 받은 대진표도 그대로 매칭으로 가져간다 — 링크에 담긴 대진이지 이 기기의 엔진을 다시 돌린 것이 아니다 */}
            <BracketCta setup={setup} result={result} />
        </div>
    )
}
