'use client'

import { COPY_BLOCKED, copyText } from '@/lib/feedback/copy-text'
import dynamic from 'next/dynamic'
import { useState, useSyncExternalStore } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { fieldMessageClass } from '@/components/common/field-class'
import { Notice } from '@/components/common/notice'
import { detectInAppBrowser, kakaoTalkExternalUrl } from '@/lib/auth/in-app-browser'
import { encodeShare } from '@/lib/bracket/codec'
import { bracketShareText, bracketTitle } from '@/lib/bracket/share-text'
import { shareUrl } from '@/lib/bracket/store'
import type { BracketResult, BracketSetup } from '@/lib/bracket/types'
import { NOTICE_LINK } from '@/lib/design/tokens'
import { notify } from '@/lib/feedback/notify'

/**
 * 이미지 팝업은 **누를 때 받는다** — 캔버스 그리기 · QR(`qrcode`) · 로고 도형이 딸려 와 첫 화면에 실으면
 * 대진표를 보기만 하는 사람(링크로 온 대부분)이 쓰지 않는 코드를 받는다. 받는 동안은 아무것도 그리지 않는다(곧 팝업이 선다).
 */
const BracketCardDialog = dynamic(() => import('@/components/bracket/bracket-card-dialog').then((m) => m.BracketCardDialog), { ssr: false })

// 브라우저 사정은 바뀌지 않는다 — 구독할 것이 없다. 서버 그림과 첫 그림은 null(안내 없음)
const subscribe = () => () => {}
const readInApp = () => detectInAppBrowser(navigator.userAgent)
const onServer = () => null
/** 공유 시트가 있는 손가락 기기 — [링크 복사]가 [링크 보내기]가 된다(복사 → 카톡 열기 → 붙여넣기 세 손을 한 손으로) */
const readCanShare = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
const noShare = () => false

/**
 * 내보내기 셋 — [문구 복사](글자 대진표) · [이미지 저장](팝업에서 미리 보고 공유 · 저장) · [링크 복사](명단과 대진표가 담긴 주소 —
 * 공유 시트가 있는 휴대폰에서는 [링크 보내기]: 시트에서 카카오톡을 바로 고른다).
 * 링크는 누를 때만 만든다(주소창에 늘 싣지 않는다 — 명단이 방문 기록에 남지 않게).
 * **앱 안 브라우저**(카카오톡 등)는 파일 저장 · 공유가 막히는 일이 잦다 — 같은 대진표를 다른 브라우저로 여는 길을 한 줄로 둔다.
 */
export function BracketShareBar({ setup, result }: { setup: BracketSetup; result: Pick<BracketResult, 'rounds'> }) {
    const [cardOpen, setCardOpen] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const inApp = useSyncExternalStore(subscribe, readInApp, onServer)
    const canShare = useSyncExternalStore(subscribe, readCanShare, noShare)

    /** 링크 — 공유 시트가 있으면 시트로, 없거나 실패하면 복사. 시트를 닫은 것(취소)은 아무 일도 아니다 */
    async function sendLink() {
        const url = shareUrl(encodeShare(setup, result))
        if (!canShare) return copy(url, '링크를 복사했습니다')
        try {
            await navigator.share({ title: bracketTitle(setup), url })
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === 'AbortError')) await copy(url, '링크를 복사했습니다')
        }
    }

    async function copy(text: string, done: string) {
        // 앱 안 브라우저가 새 방식을 막으면 옛 방식으로 한 번 더 해 본다(`copyText`)
        const copied = await copyText(text)
        setError(copied ? null : COPY_BLOCKED)
        if (copied) notify.success(done)
    }

    return (
        <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2 sm:flex">
                <ActionButton size="lg" className="px-2 sm:px-4" onClick={() => copy(bracketShareText(setup, result), '대진표 문구를 복사했습니다')}>문구 복사</ActionButton>
                <ActionButton size="lg" className="px-2 sm:px-4" onClick={() => setCardOpen(true)}>이미지 저장</ActionButton>
                <ActionButton size="lg" className="px-2 sm:px-4" onClick={sendLink}>{canShare ? '링크 보내기' : '링크 복사'}</ActionButton>
            </div>
            {inApp && (
                <Notice variant="inline" tone="muted">
                    {inApp === 'kakaotalk' ? '카카오톡 안에서는 ' : '앱 안 브라우저에서는 '}이미지 저장이 안 될 수 있습니다.{' '}
                    {inApp === 'kakaotalk'
                        ? <a href={kakaoTalkExternalUrl(shareUrl(encodeShare(setup, result)))} className={NOTICE_LINK}>다른 브라우저로 열기</a>
                        : '링크를 복사해 크롬이나 사파리에서 열어 주세요.'}
                </Notice>
            )}
            {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
            {cardOpen && <BracketCardDialog setup={setup} result={result} onClose={() => setCardOpen(false)} />}
        </div>
    )
}
