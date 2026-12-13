import 'server-only'

import type { PostMatchOption } from '@/components/community/post-match-field'
import { formatDayWithWeekday } from '@/lib/format'
import { displayMatchTitle } from '@/lib/matches/title'
import { fetchMyOpenHostedMatches } from '@/lib/queries/matches'

/** 글쓰기·수정 폼의 「매칭 붙이기」 후보 — 내가 호스트인 확정 전 매칭, 「12.20(일) 19:00 · 방 제목」 */
export async function fetchPostMatchOptions(viewerId: string): Promise<PostMatchOption[]> {
    const matches = await fetchMyOpenHostedMatches(viewerId)
    return matches.map((m) => ({
        value: m.id,
        label: [formatDayWithWeekday(m.playedAt), m.playedTime, displayMatchTitle(m)].filter(Boolean).join(' · '),
    }))
}
