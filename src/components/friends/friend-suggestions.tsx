'use client'

import { useState } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { FriendRow } from '@/components/friends/friend-row'
import { TYPO } from '@/lib/design/tokens'
import { FRIEND_SUGGEST_SHOWN, type FriendCandidate } from '@/lib/friends/friend'
import { cn } from '@/lib/utils'

/**
 * 「함께 친 회원」(0157) — 최근에 나와 같은 게임에 있던 회원 가운데 아직 친구가 아닌 사람. 검색하지 않고 바로 [친구 요청]을 보낸다.
 * 처음에는 다섯 명, 나머지는 [더 보기]. 요청을 보내면 서버가 화면을 다시 그려 그 줄이 빠진다(오가는 요청은 추천에 없다).
 * 한 명도 없으면 아무것도 그리지 않는다(빈 안내를 두지 않는다 — 위의 검색이 그대로 있다).
 */
export function FriendSuggestions({ members }: { members: FriendCandidate[] }) {
    const [all, setAll] = useState(false)
    if (members.length === 0) return null
    const shown = all ? members : members.slice(0, FRIEND_SUGGEST_SHOWN)
    const more = members.length - shown.length
    return (
        <div className="border-t border-border">
            <h3 id="friend-suggestions-title" className={cn(TYPO.label, 'px-5 pt-4 pb-1')}>함께 친 회원</h3>
            <ul aria-labelledby="friend-suggestions-title" className="divide-y divide-border">
                {shown.map((c) => <FriendRow key={c.id} member={c} state={c.state} accepts={c.accepts} note={c.note} />)}
            </ul>
            {more > 0 && (
                <div className="border-t border-border px-5 py-2">
                    <ActionButton size="sm" variant="ghost" onClick={() => setAll(true)}>더 보기 {more}명</ActionButton>
                </div>
            )}
        </div>
    )
}
