'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { FIELD_READONLY, fieldClass } from '@/components/common/field-class'
import { FormError } from '@/components/common/form-error'
import { setFriendInviteAction } from '@/lib/actions/friends'
import { TYPO } from '@/lib/design/tokens'
import { COPY_BLOCKED, copyText } from '@/lib/feedback/copy-text'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { friendJoinPath } from '@/lib/friends/invite'
import { cn } from '@/lib/utils'

// 브라우저 사정은 바뀌지 않는다 — 구독할 것이 없다. 공유 시트가 있는 손가락 기기에서만 [링크 보내기]가 선다(대진표의 링크와 같다)
const subscribe = () => () => {}
const readCanShare = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
const noShare = () => false

/**
 * 친구 화면 머리의 [초대 링크](0158) — 링크를 연 회원이 [친구 맺기]를 누르면 요청 · 승인 없이 바로 서로 친구가 된다.
 * 팝업에서 [링크 복사] · [링크 보내기](공유 시트가 있는 휴대폰) · [다시 만들기](예전 링크는 무효) · [끄기]. 꺼져 있으면 [링크 만들기]만 선다.
 * 「친구 요청 받기」 스위치와는 따로다 — 링크는 내가 건넨 초대라 스위치를 꺼 두어도 맺어진다. 닫는 손은 [끄기].
 */
export function FriendInviteDialog({ token: initial }: { token: string | null }) {
    const [open, setOpen] = useState(false)
    const [token, setToken] = useState(initial)
    // 주소의 앞머리는 브라우저에서만 안다 — 팝업을 여는 순간에 읽는다(서버가 그린 값과 어긋나지 않게)
    const [origin, setOrigin] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const canShare = useSyncExternalStore(subscribe, readCanShare, noShare)
    const link = token ? `${origin}${friendJoinPath(token)}` : ''

    function show() {
        setOrigin(window.location.origin)
        setError(null)
        setOpen(true)
    }

    function change(enabled: boolean) {
        startTransition(async () => {
            const result = await reachable(() => setFriendInviteAction(enabled))
            if (result.error) return setError(result.error)
            setError(null)
            setToken('token' in result ? result.token ?? null : null)
            notify.success(enabled ? '새 초대 링크를 만들었습니다' : '초대 링크를 껐습니다')
        })
    }

    async function copy() {
        if (await copyText(link)) notify.success('초대 링크를 복사했습니다')
        else setError(COPY_BLOCKED)
    }

    /** 공유 시트로 — 시트를 닫은 것(취소)은 아무 일도 아니고, 실패하면 복사로 돌아간다 */
    async function send() {
        try {
            await navigator.share({ title: 'ntrp.me 친구 초대', url: link })
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === 'AbortError')) await copy()
        }
    }

    return (
        <>
            <ActionButton size="md" onClick={show}>초대 링크</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title="친구 초대 링크"
                description="링크를 연 회원이 친구 맺기를 누르면 요청 · 승인 없이 바로 서로 친구가 됩니다. 믿을 수 있는 분에게만 건네 주세요."
            >
                <div className="space-y-4">
                    {token ? (
                        <>
                            <input readOnly aria-label="친구 초대 링크 주소" value={link} onFocus={(e) => e.target.select()} className={cn(fieldClass(), FIELD_READONLY)} />
                            <div className="flex flex-wrap gap-2">
                                <ActionButton size="lg" variant="solid" onClick={copy}>링크 복사</ActionButton>
                                {canShare && <ActionButton size="lg" onClick={send}>링크 보내기</ActionButton>}
                                <ActionButton size="lg" disabled={isPending} onClick={() => change(true)}>다시 만들기</ActionButton>
                                <ActionButton size="lg" variant="danger" disabled={isPending} onClick={() => change(false)}>끄기</ActionButton>
                            </div>
                            <p className={cn(TYPO.caption, 'break-keep')}>다시 만들거나 끄면 예전 링크로는 친구를 맺을 수 없습니다. 이미 맺은 친구는 그대로입니다.</p>
                        </>
                    ) : (
                        <>
                            <p className={cn(TYPO.body2, 'break-keep')}>초대 링크가 꺼져 있습니다. 링크를 만들어 단톡방이나 쪽지로 건네 보세요.</p>
                            <ActionButton size="lg" variant="solid" disabled={isPending} aria-busy={isPending} onClick={() => change(true)}>
                                {isPending ? '만드는 중...' : '링크 만들기'}
                            </ActionButton>
                        </>
                    )}
                    <FormError>{error}</FormError>
                </div>
            </AppDialog>
        </>
    )
}
