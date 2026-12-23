'use client'

import Image from 'next/image'
import { useState } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { useShareImage } from '@/components/games/use-share-image'
import { Switch } from '@/components/ui/switch'
import { copyText } from '@/lib/feedback/copy-text'
import { notify } from '@/lib/feedback/notify'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    /** 묶음의 게임 하나 — 카드 주소 `/games/share/<gameId>`의 열쇠 */
    gameId: string
    /** 공유 문구(서버가 만든 세 줄 — `sessionShareText`) */
    text: string
    /** 받는 파일 이름 — 「ntrp-2026-12-19.png」 */
    fileName: string
    /** 읽어 주는 이름 — 「12.19 (토) 14:00~16:00」 */
    label: string
    className?: string
}

/**
 * 경기 결과 묶음의 **[공유]**(12-23) — 누르면 카드(1080×1350)를 미리 보이고 공유 · 저장 · 문구 복사를 고른다.
 * `/games`에서만 켠다(`GameSessionBlock`의 `share`). 묶음 머리 안의 버튼이라 머리의 접기 토글과 겹치지 않는다(`closest('a, button')`).
 * 본문은 열려 있을 때만 세운다 — 닫으면 받아 둔 그림과 오류가 함께 사라진다.
 */
export function GameSessionShare({ gameId, text, fileName, label, className }: Props) {
    const [open, setOpen] = useState(false)
    return (
        <>
            <ActionButton size="sm" aria-label={`${label} 경기 결과 공유`} onClick={() => setOpen(true)} className={className}>공유</ActionButton>
            {open && <ShareSessionDialog gameId={gameId} text={text} fileName={fileName} onClose={() => setOpen(false)} />}
        </>
    )
}

function ShareSessionDialog({ gameId, text, fileName, onClose }: Pick<Props, 'gameId' | 'text' | 'fileName'> & { onClose: () => void }) {
    // [이름 표시] — 켜면(기본) 게임마다 「나 · 파트너 vs 상대」가 닉네임으로 들어간다. 끄면 점수만(공개된 곳에 올릴 때)
    const [names, setNames] = useState(true)
    const { loaded, failed, canShare } = useShareImage(`/games/share/${gameId}${names ? '' : '?names=0'}`, fileName)
    const [error, setError] = useState<string | null>(null)

    function save() {
        if (!loaded) return
        const link = document.createElement('a')
        link.href = loaded.url
        link.download = fileName
        link.click()
    }

    async function share() {
        if (!loaded) return
        try {
            await navigator.share({ files: [loaded.file], text })
        } catch (e) {
            // 공유 시트를 그냥 닫은 것은 오류가 아니다
            if (!(e instanceof DOMException && e.name === 'AbortError')) setError('공유하지 못했습니다. [이미지 저장]으로 받아 보내 주세요.')
        }
    }

    async function copy() {
        // 앱 안 브라우저가 새 복사 방식을 막으면 옛 방식으로 한 번 더 해 본다(`copyText`)
        if (await copyText(text)) notify.success('공유 문구를 복사했습니다')
        else setError('문구를 복사하지 못했습니다.')
    }

    return (
        <AppDialog
            open onOpenChange={(next) => { if (!next) onClose() }} title="경기 결과 공유"
            description={names ? '함께 친 사람은 닉네임만 들어갑니다. 공개된 곳에 올릴 때는 이름 표시를 꺼 주세요.' : '내 전적과 스코어만 담긴 카드입니다. 함께 친 사람의 이름은 들어가지 않습니다.'}
            footer={
                <FormActions
                    submitLabel={canShare ? '공유하기' : '이미지 저장'} onSubmit={canShare ? share : save} disabled={!loaded}
                    onCancel={onClose} cancelLabel="닫기"
                />
            }
        >
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="share-names" className={TYPO.body2Strong}>이름 표시</label>
                <Switch id="share-names" checked={names} onCheckedChange={(checked) => setNames(checked === true)} />
            </div>
            <div className="relative aspect-4/5 w-full overflow-hidden rounded-lg border border-border bg-muted">
                {loaded
                    ? <Image src={loaded.url} alt="경기 결과 공유 카드 미리보기" fill unoptimized sizes="384px" className="object-contain" />
                    : <p className={cn(TYPO.body2Muted, 'absolute inset-0 flex items-center justify-center px-4 text-center break-keep')}>
                        {failed ? '카드를 만들지 못했습니다. 문구 복사는 쓸 수 있습니다.' : '카드를 만드는 중...'}
                    </p>}
            </div>
            <div className="flex flex-wrap gap-2">
                {canShare && <ActionButton size="lg" onClick={save}>이미지 저장</ActionButton>}
                <ActionButton size="lg" onClick={copy}>문구 복사</ActionButton>
            </div>
            {/* 안드로이드 카카오톡은 그림을 넘기면 문구를 버린다 — 둘 다 올리는 길을 한 줄로 */}
            <p className={cn(TYPO.caption, 'break-keep')}>이미지와 문구를 같이 올리려면 문구를 먼저 복사한 뒤 공유하세요.</p>
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </AppDialog>
    )
}
