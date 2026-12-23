'use client'

import { COPY_BLOCKED, copyText } from '@/lib/feedback/copy-text'
import { useState } from 'react'
import { Plus } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { GuestAddForm } from '@/components/matches/board/guest-add-form'
import { useActionRun } from '@/components/matches/use-action-run'
import { addMatchGuestAction, removeMatchGuestAction } from '@/lib/actions/matches'
import { notify } from '@/lib/feedback/notify'
import { guestKey, type PoolPlayer } from '@/lib/games/board'
import { withHonorific } from '@/lib/profile/nickname'
import type { MatchType } from '@/types'

/**
 * 참가자 표 바로 아래의 **[+ 비회원 추가]**(0108) — 참가자 누구나 회원이 아닌 사람을 명단에 올린다(정원에 포함).
 * 「참가자」 제목 옆은 호스트의 버튼이 이미 넷이라, 다루는 것(명단) 아래에 둔다 — 호스트와 참가자에게 같은 자리다.
 * 누르면 그 자리에 이름·NTRP·성별·주력손 줄이 열린다(보드의 [+ 비회원]과 같은 줄, 같은 문).
 */
export function MatchGuestAddButton({ matchId, matchType, guestNames }: { matchId: string; matchType: MatchType; guestNames: string[] }) {
    const [open, setOpen] = useState(false)
    const run = useActionRun()
    const taken = new Set(guestNames.map(guestKey))

    async function add(guest: PoolPlayer): Promise<string | null> {
        const failed = await run(() => addMatchGuestAction(matchId, { name: guest.name, ntrp: guest.ntrp ?? 0, gender: guest.gender, hand: guest.hand }))
        if (!failed) setOpen(false)
        return failed
    }

    if (!open) {
        return (
            <ActionButton size="sm" onClick={() => setOpen(true)}>
                <Plus className="size-3.5" aria-hidden />비회원 추가
            </ActionButton>
        )
    }
    return <GuestAddForm matchType={matchType} taken={(key) => taken.has(key)} onAdd={add} onCancel={() => setOpen(false)} />
}

/** 비회원 줄의 [빼기] — 호스트와 그 비회원을 넣은 사람. 스코어가 들어간 게임은 남고 예정 게임은 지워진다(회원 [내보내기]와 같다, 0134) */
export function MatchGuestRemoveButton({ guestId, name, disabled }: { guestId: string; name: string; disabled?: boolean }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="sm" variant="danger" tone="destructive" title={`${withHonorific(name)}을 참가자에서 뺄까요?`} confirmLabel="빼기" disabled={disabled}
            description="명단과 정원에서 빠집니다. 이 사람이 든 예정 게임(스코어 없음)은 함께 지워지고, 스코어가 들어간 게임은 그대로 남습니다."
            onConfirm={() => run(() => removeMatchGuestAction(guestId))}
        >
            빼기
        </ConfirmButton>
    )
}

/**
 * 비회원 줄의 **[링크 복사]** — 그 사람만의 초대 링크(12-15, `lib/matches/guest-link.ts`). 받은 사람은 초대 화면에서 이름을 고르지 않고
 * 「OO님으로 보고 있습니다」에서 시작한다 — 비회원이 여럿일 때 남의 이름을 고르는 실수를 줄인다.
 * **호스트에게만**(링크에 초대 토큰이 들어 있다 — 초대는 호스트만) · **가져올 수 있는 동안만**(확정 전 · 경기 종료 24시간 전) 보인다.
 * 모집 마감 중에도 보인다: 새로 들어오는 링크가 아니라 이미 명단에 있는 자리의 주인을 부르는 링크다.
 * 주소는 서버가 만들어 내려 준다(꼬리표에 이름도 비회원 id도 없다).
 */
export function MatchGuestLinkButton({ name, path }: { name: string; path: string }) {
    async function copy() {
        const copied = await copyText(`${window.location.origin}${path}`)
        if (copied) notify.success(`${withHonorific(name)} 전용 초대 링크를 복사했습니다`)
        else notify.info(COPY_BLOCKED)
    }
    return <ActionButton size="sm" aria-label={`${withHonorific(name)} 전용 초대 링크 복사`} onClick={copy}>링크 복사</ActionButton>
}
