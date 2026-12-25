'use client'

import { useRef, useState, useTransition, type ReactNode } from 'react'

import { fieldMessageClass } from '@/components/common/field-class'
import { MemberSearchField } from '@/components/common/member-search/member-search-field'
import { FriendRow } from '@/components/friends/friend-row'
import { searchFriendCandidatesAction } from '@/lib/actions/friends'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { reachable } from '@/lib/feedback/reachable'
import { friendSearchError, friendSearchNote, type FriendCandidate } from '@/lib/friends/friend'
import { cn } from '@/lib/utils'

/**
 * 친구 화면 맨 위의 「친구 찾기」(0157) — 닉네임 · 이름으로 회원을 찾아 그 자리에서 [친구 요청]을 보낸다.
 * 조회는 [검색] 버튼이나 Enter가 부른다(타이핑 중에는 조회하지 않는다 — 회원 검색과 같다). 두 글자부터, 15명까지.
 * 이름은 서버 액션이 가려서 준다(「닉네임(김*수)」) — 본인 · 탈퇴 · 차단한 사이는 결과에 없다.
 * 결과는 이 컴포넌트의 상태라 버튼을 누른 뒤에는 같은 검색어로 다시 읽는다(서버가 다시 그려 주는 것은 아래 목록뿐이다).
 * `children` = 그 아래의 「함께 친 회원」(서버가 읽어 넘긴다).
 */
export function FriendFinder({ children }: { children?: ReactNode }) {
    const [value, setValue] = useState('')
    const [found, setFound] = useState<{ query: string; rows: FriendCandidate[] } | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    // 늦게 온 응답은 버린다 — 검색어를 바꿔 다시 눌렀는데 앞의 결과가 뒤에 도착할 수 있다
    const seq = useRef(0)

    function search(query: string) {
        const invalid = friendSearchError(query)
        if (invalid) return setError(invalid)
        const mine = ++seq.current
        startTransition(async () => {
            const result = await reachable(() => searchFriendCandidatesAction(query))
            if (mine !== seq.current) return
            if (result.error) return setError(result.error)
            setError(null)
            setFound({ query, rows: 'candidates' in result ? result.candidates ?? [] : [] })
        })
    }

    const note = found ? friendSearchNote(found.rows.length) : null
    return (
        <section aria-labelledby="friend-finder-title" className={cn(CARD_BASE, 'overflow-hidden')}>
            <div className="space-y-3 p-5">
                <h2 id="friend-finder-title" className={TYPO.h4}>친구 찾기</h2>
                <MemberSearchField value={value} onChange={setValue} onSearch={() => search(value)} loading={isPending} placeholder="닉네임 또는 이름" />
                {error
                    ? <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>
                    : note && <p role="status" className={fieldMessageClass()}>{note}</p>}
            </div>
            {found && found.rows.length > 0 && (
                <ul aria-label="검색 결과" className="divide-y divide-border border-t border-border">
                    {found.rows.map((c) => <FriendRow key={c.id} member={c} state={c.state} accepts={c.accepts} onChanged={() => search(found.query)} />)}
                </ul>
            )}
            {children}
        </section>
    )
}
