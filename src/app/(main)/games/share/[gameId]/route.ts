import { createElement } from 'react'
import { ImageResponse } from 'next/og'

import { getViewer } from '@/lib/auth/viewer'
import { groupGamesIntoSessions, sessionKey } from '@/lib/games/list'
import { findSeat, toPersonalMatches } from '@/lib/games/perspective'
import { sessionRatingMove, sessionShareCard } from '@/lib/games/share-text'
import { loadOgFont } from '@/lib/og/brand'
import { SESSION_CARD_SIZE, SessionCard, type SessionCardRating } from '@/lib/og/session-card'
import { fetchGameById, fetchUserGames } from '@/lib/queries/games'
import { fetchMatchesByIds, fetchMatchHeadcounts } from '@/lib/queries/matches'
import { fetchViewerProfile } from '@/lib/queries/users'
import { formatNtrp } from '@/lib/rating/display'
import { replayPersonalRatings } from '@/lib/rating/personal-rating'

/**
 * 경기 결과 **공유 카드**(12-23) — 묶음 하나를 1080×1350 PNG로. `/games`의 묶음 머리 [공유] 팝업이 미리보기 · 공유 · 저장에 쓴다.
 * 주소의 `gameId`는 그 묶음의 게임 아무거나 하나다(묶음은 저장되는 것이 아니라 읽을 때 만든다 — 키를 주소에 싣지 않는다).
 *
 * **본인 전용 그림이다.** 로그인한 회원이 **자기가 뛴 게임**의 묶음만 받는다 — 남의 게임 · 없는 게임 · 스코어 없는 예정 게임은 404.
 * 그래서 `Cache-Control: private, no-store`(공개 캐시 · CDN에 남기지 않는다. 카톡 크롤러가 읽는 OG 이미지가 아니다).
 * 읽기만 하므로 로그인 확인은 화면과 같은 `getViewer()`다(`/games`는 보호 경로라 비로그인은 프록시가 먼저 `/login`으로 보낸다).
 * 카드의 글자는 내 관점의 점수 · 전적 + (기본) 게임마다의 대진이다 — 이름은 나도 남도 **닉네임만** 그리고(내 닉네임이 없으면 「나」) `?names=0`이면 그리지 않는다
 * (`lib/games/share-text.ts`). 오른쪽 아래 QR은 언제나 `https://ntrp.me` — 매칭 주소 · 초대 토큰을 싣지 않는다.
 */
export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }
const gone = () => new Response('Not Found', { status: 404, headers: PRIVATE })

export async function GET(request: Request, { params }: { params: Promise<{ gameId: string }> }) {
    const viewer = await getViewer()
    if (!viewer) return new Response('Unauthorized', { status: 401, headers: PRIVATE })

    const { gameId } = await params
    // 대진의 이름(닉네임) — 기본은 켬, `?names=0`이면 점수만(팝업의 [이름 표시])
    const names = new URL(request.url).searchParams.get('names') !== '0'
    const game = await fetchGameById(gameId, viewer.id)
    // RLS는 「볼 수 있는 게임」까지 준다(같은 매칭의 남의 게임) — 공유는 내가 뛴 게임만
    if (!game || !findSeat(game, viewer.id)) return gone()

    const [all, me, matches, headcounts, font] = await Promise.all([
        fetchUserGames(viewer.id, viewer.id),
        fetchViewerProfile(viewer.id),
        fetchMatchesByIds(game.matchId ? [game.matchId] : []),
        fetchMatchHeadcounts(game.matchId ? [game.matchId] : []),
        loadOgFont(),
    ])
    // 이 게임과 같은 자리의 게임만 묶는다 — 전적 전체(`all`)는 스코어가 있는 내 게임뿐이라 예정 게임이면 묶음이 없다
    const key = sessionKey(game)
    const hosted = new Set([...matches.values()].filter((m) => m.hostId === viewer.id).map((m) => m.id))
    const session = groupGamesIntoSessions(all.filter((g) => sessionKey(g) === key), matches, hosted, headcounts)[0]
    if (!session) return gone()

    // NTRP 줄 — 홈 · 통계와 같은 식으로 그 자리에서 다시 계산한다(캐시를 읽으면 화면과 숫자가 갈릴 수 있다)
    const move = sessionRatingMove(session, replayPersonalRatings(toPersonalMatches(all, viewer.id), me?.ntrp ?? null, () => undefined).history)
    const shown = move && formatNtrp(Math.abs(move.delta), 2)
    const rating: SessionCardRating | null = move && shown
        ? { after: formatNtrp(move.after, 2), delta: shown, direction: shown === formatNtrp(0, 2) ? 'same' : move.delta > 0 ? 'up' : 'down' }
        : null

    return new ImageResponse(createElement(SessionCard, { card: sessionShareCard(session, viewer.id, { names, myName: me?.nickname }), rating }), {
        ...SESSION_CARD_SIZE,
        fonts: [{ name: 'Pretendard', data: font, style: 'normal', weight: 600 }],
        headers: PRIVATE,
    })
}
