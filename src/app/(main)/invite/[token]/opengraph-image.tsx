import { ImageResponse } from 'next/og'

import {
    INVITE_SHARE_FALLBACK, INVITE_SHARE_STATE_LABEL, INVITE_SHARE_STATE_TONE, inviteShareHeadline, inviteShareLines, inviteShareState,
    inviteTitleBlock, type InviteShareState,
} from '@/lib/matches/invite-share'
import { OG, loadOgFont } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'
import { fetchInvitedMatch } from '@/lib/queries/invite'
import type { InviteView } from '@/lib/matches/invite'

/**
 * 초대 링크의 공유 이미지(12-18) — 카톡·메신저에 링크를 붙였을 때 뜨는 1200×630 카드.
 * 루트 `src/app/opengraph-image.tsx`와 같은 다크 톤·노랑 포인트·같은 정적 폰트(Pretendard SemiBold)를 쓴다.
 *
 * 카톡 썸네일(약 400px 폭)에서도 읽히게 **큰 글자·적은 정보**만 둔다: 상태 배지 · 방 제목 · 일시 · 코트 · 종목과 인원.
 * ⚠ 회원 실명·비밀번호·비공개 참가자 목록은 그리지 않는다 — 로그인하지 않은 사람의 메신저에 남는 그림이다.
 * 공개 정적 경로라 프록시(matcher) 밖이고, 글자·색의 규칙은 `lib/matches/invite-share.ts`의 순수 함수가 정한다.
 * Satori 제약: grid 없음(flex만), 자식이 둘 이상인 div는 `display: 'flex'` 필수, 클래스·CSS 변수 없음(색은 `OG.*`).
 */
export const alt = 'ntrp.me — 테니스 매칭 초대'
export const size = OG.size
export const contentType = 'image/png'

const PAD = 64
const BADGE_TONE = {
    spot: { background: OG.brand, color: OG.brandForeground },
    neutral: { background: OG.tile, color: OG.foreground },
} as const

/** 위 줄 — 로고(공 + 워드마크)와 상태 배지. 「누가 · 아직 받나」가 한 줄에 선다 */
function TopRow({ state }: { state?: InviteShareState }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <OgSymbol size={48} color={OG.brand} />
                <OgWordmark height={28} color={OG.foreground} />
            </div>
            {state && (
                <div style={{ display: 'flex', padding: '10px 26px', borderRadius: 999, fontSize: 28, ...BADGE_TONE[INVITE_SHARE_STATE_TONE[state]] }}>
                    {INVITE_SHARE_STATE_LABEL[state]}
                </div>
            )}
        </div>
    )
}

/** 아래 줄 — 어디로 가는 링크인지 한 번 더 */
function Foot({ children }: { children: string }) {
    return <div style={{ display: 'flex', fontSize: 26, color: OG.muted }}>{children}</div>
}

function MatchCard({ view }: { view: InviteView }) {
    const title = inviteTitleBlock(inviteShareHeadline(view))
    const lines = inviteShareLines(view)
    return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: PAD, background: OG.background, fontFamily: 'Pretendard' }}>
            <TopRow state={inviteShareState(view)} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
                <div style={{ display: 'flex', flexDirection: 'column', fontSize: title.fontSize, lineHeight: 1.24, letterSpacing: -1.5, color: OG.foreground }}>
                    {title.lines.map((line) => <div key={line} style={{ display: 'flex' }}>{line}</div>)}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', fontSize: 38, color: OG.foreground }}>{lines.when}</div>
                    <div style={{ display: 'flex', fontSize: 30, color: OG.muted }}>{`${lines.place} · ${lines.meta}`}</div>
                </div>
            </div>
            <Foot>초대 링크를 열면 참가자와 대진을 볼 수 있습니다</Foot>
        </div>
    )
}

function FallbackCard() {
    return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: PAD, background: OG.background, fontFamily: 'Pretendard' }}>
            <TopRow />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <div style={{ display: 'flex', fontSize: 66, lineHeight: 1.24, letterSpacing: -1.5, color: OG.foreground }}>테니스 매칭에 초대받았습니다</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 30, lineHeight: 1.5, color: OG.muted }}>
                    {INVITE_SHARE_FALLBACK.reasonLines.map((line) => <div key={line} style={{ display: 'flex' }}>{line}</div>)}
                </div>
            </div>
            <Foot>ntrp.me — 테니스 매칭 · 경기 기록</Foot>
        </div>
    )
}

export default async function InviteOpengraphImage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params
    const [view, font] = await Promise.all([fetchInvitedMatch(token), loadOgFont()])
    return new ImageResponse(view ? <MatchCard view={view} /> : <FallbackCard />, {
        ...size,
        fonts: [{ name: 'Pretendard', data: font, style: 'normal', weight: 600 }],
    })
}
