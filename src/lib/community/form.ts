import 'server-only'

import type { PostMatchOption } from '@/components/community/post-match-field'
import { isClubMember, isClubOfficer } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import type { PostClub } from '@/lib/community/post'
import { formatDayWithWeekday } from '@/lib/format'
import { displayMatchTitle } from '@/lib/matches/title'
import { fetchClub, fetchClubStanding } from '@/lib/queries/clubs'
import { fetchMyOpenHostedMatches } from '@/lib/queries/matches'

/** 글쓰기·수정 폼의 「매칭 붙이기」 후보 — 내가 호스트인 확정 전 매칭, 「12.20(일) 19:00 · 방 제목」 */
export async function fetchPostMatchOptions(viewerId: string): Promise<PostMatchOption[]> {
    const matches = await fetchMyOpenHostedMatches(viewerId)
    return matches.map((m) => ({
        value: m.id,
        label: [formatDayWithWeekday(m.playedAt), m.playedTime, displayMatchTitle(m)].filter(Boolean).join(' · '),
    }))
}

/** 클럽 글쓰기 · 수정의 자리(0153) — 그 클럽과, 내가 공지를 쓸 수 있는지(클럽장 · 운영진) */
export type PostClubContext = PostClub & { officer: boolean }

/**
 * 글쓰기 · 수정 폼이 읽는 클럽 — **내가 그 클럽의 회원일 때만** 온다(아니면 null: 스위치가 꺼졌다 · 없는 클럽 · 클럽 밖 회원).
 * 폼의 말머리(「일반 │ 공지」)와 저장 뒤 돌아갈 곳이 이 값을 읽는다. 자격의 정본은 DB(`create_club_post` · `update_post`)다.
 */
export async function fetchPostClubContext(clubId: string, viewerId: string): Promise<PostClubContext | null> {
    if (!CLUBS_OPEN) return null
    const [club, standing] = await Promise.all([fetchClub(clubId), fetchClubStanding(clubId, viewerId)])
    if (!club || !isClubMember(standing)) return null
    return { id: club.id, name: club.name, officer: isClubOfficer(standing) }
}
