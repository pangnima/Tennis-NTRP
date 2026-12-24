'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { AppDialog } from '@/components/common/app-dialog'
import { FIELD_READONLY, fieldClass } from '@/components/common/field-class'
import { FormError } from '@/components/common/form-error'
import { setClubInviteAction } from '@/lib/actions/clubs'
import { clubJoinPath } from '@/lib/clubs/club'
import { TYPO } from '@/lib/design/tokens'
import { COPY_BLOCKED, copyText } from '@/lib/feedback/copy-text'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { cn } from '@/lib/utils'

/**
 * [초대 링크] — 클럽장 · 운영진만. 링크를 받은 회원은 신청 · 승인 없이 바로 클럽 회원이 된다(그래서 건네는 손을 가린다).
 * 팝업에서 [링크 복사] · [다시 만들기](예전 링크는 무효) · [끄기]. 꺼져 있으면 [링크 만들기]만 선다.
 * 토큰은 서버가 자격을 보고 준 값이다(`get_club_invite_token`) — 다시 만들면 그 자리에서 새 값으로 바뀐다.
 */
export function ClubInviteDialog({ clubId, token: initial }: { clubId: string; token: string | null }) {
    const [open, setOpen] = useState(false)
    const [token, setToken] = useState(initial)
    // 주소의 앞머리는 브라우저에서만 안다 — 팝업을 여는 순간에 읽는다(서버가 그린 값과 어긋나지 않게)
    const [origin, setOrigin] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const link = token ? `${origin}${clubJoinPath(token)}` : ''

    function show() {
        setOrigin(window.location.origin)
        setError(null)
        setOpen(true)
    }

    function change(enabled: boolean) {
        startTransition(async () => {
            const result = await reachable(() => setClubInviteAction(clubId, enabled))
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

    return (
        <>
            <ActionButton size="md" onClick={show}>초대 링크</ActionButton>
            <AppDialog
                open={open} onOpenChange={setOpen} title="초대 링크"
                description="링크를 받은 회원은 신청 · 승인 없이 바로 클럽 회원이 됩니다. 믿을 수 있는 분에게만 건네 주세요."
            >
                <div className="space-y-4">
                    {token ? (
                        <>
                            <input readOnly aria-label="초대 링크 주소" value={link} onFocus={(e) => e.target.select()} className={cn(fieldClass(), FIELD_READONLY)} />
                            <div className="flex flex-wrap gap-2">
                                <ActionButton size="lg" variant="solid" onClick={copy}>링크 복사</ActionButton>
                                <ActionButton size="lg" disabled={isPending} onClick={() => change(true)}>다시 만들기</ActionButton>
                                <ActionButton size="lg" variant="danger" disabled={isPending} onClick={() => change(false)}>끄기</ActionButton>
                            </div>
                            <p className={cn(TYPO.caption, 'break-keep')}>다시 만들거나 끄면 예전 링크로는 들어올 수 없습니다.</p>
                        </>
                    ) : (
                        <>
                            <p className={cn(TYPO.body2, 'break-keep')}>초대 링크가 꺼져 있습니다. 링크를 만들면 받은 회원이 바로 들어옵니다.</p>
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
