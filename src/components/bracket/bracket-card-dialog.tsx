'use client'

import Image from 'next/image'
import { useState } from 'react'

import { useBracketCard } from '@/components/bracket/use-bracket-card'
import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { bracketShareText, bracketTitle } from '@/lib/bracket/share-text'
import type { BracketResult, BracketSetup } from '@/lib/bracket/types'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = { setup: BracketSetup; result: Pick<BracketResult, 'rounds'>; onClose: () => void }

/**
 * 대진표 이미지(1080×1350) — 미리 보고 [공유하기](휴대폰) 또는 [이미지 저장]. 게임이 많으면 **여러 장**이다
 * (글자를 줄이지 않고 라운드 경계에서 넘긴다 — `card-layout.ts`). 공유는 모든 장을 한 번에 넘기고, 저장은 보고 있는 장을 받는다.
 * 그림은 이 브라우저가 그린다(`card-paint.ts`) — 명단이 서버로 가지 않는다.
 */
export function BracketCardDialog({ setup, result, onClose }: Props) {
    const { pages, failed, canShare } = useBracketCard(setup, result, 'ntrp-bracket')
    const [index, setIndex] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const page = pages?.[Math.min(index, pages.length - 1)]
    const many = (pages?.length ?? 0) > 1

    function save() {
        if (!page) return
        const link = document.createElement('a')
        link.href = page.url
        link.download = page.file.name
        link.click()
    }

    async function share() {
        if (!pages) return
        try {
            await navigator.share({ files: pages.map((item) => item.file), text: bracketShareText(setup, result) })
        } catch (e) {
            // 공유 시트를 그냥 닫은 것은 오류가 아니다
            if (!(e instanceof DOMException && e.name === 'AbortError')) setError('공유하지 못했습니다. [이미지 저장]으로 받아 보내 주세요.')
        }
    }

    return (
        <AppDialog
            open onOpenChange={(next) => { if (!next) onClose() }} title="대진표 이미지"
            description={many ? `게임이 많아 ${pages?.length}장으로 나눴습니다. 저장은 보고 있는 장을 받습니다.` : '단톡방에 올리기 좋은 세로 이미지입니다.'}
            footer={
                <FormActions
                    submitLabel={canShare ? '공유하기' : '이미지 저장'} onSubmit={canShare ? share : save} disabled={!page}
                    onCancel={onClose} cancelLabel="닫기"
                />
            }
        >
            {/* 한 덩어리로 묶는다 — 팝업의 grid는 높이가 묶여 있어(85vh) `overflow-hidden`인 그림 상자를 줄 높이보다 눌러 버튼 줄과 겹쳤다(360×740) */}
            <div className="grid gap-4">
                <div className="relative aspect-4/5 w-full overflow-hidden rounded-lg border border-border bg-muted">
                    {page
                        ? <Image src={page.url} alt={`${bracketTitle(setup)} 대진표 이미지 미리보기`} fill unoptimized sizes="384px" className="object-contain" />
                        : <p className={cn(TYPO.body2Muted, 'absolute inset-0 flex items-center justify-center px-4 text-center break-keep')}>
                            {failed ? '이미지를 만들지 못했습니다. [문구 복사]는 쓸 수 있습니다.' : '이미지를 만드는 중...'}
                        </p>}
                </div>
                {(many || canShare) && (
                    <div className="flex items-center gap-2">
                        {many && (
                            <>
                                <ActionButton size="lg" aria-label="이전 장" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>이전</ActionButton>
                                <span aria-live="polite" className={cn(TYPO.body2, 'tabular-nums whitespace-nowrap')}>{index + 1} / {pages?.length}</span>
                                <ActionButton size="lg" aria-label="다음 장" disabled={index >= (pages?.length ?? 1) - 1} onClick={() => setIndex((i) => i + 1)}>다음</ActionButton>
                            </>
                        )}
                        {canShare && <ActionButton size="lg" className="ml-auto" onClick={save}>이미지 저장</ActionButton>}
                    </div>
                )}
                {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
            </div>
        </AppDialog>
    )
}
