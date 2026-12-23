import type { ShareCard, ShareOutcome } from '@/lib/games/share-text'
import { SHARE_CTA, SHARE_HOST, SHARE_URL, SHARE_WIDE_ROWS } from '@/lib/games/share-text'
import { OG } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'
import { OgQr } from '@/lib/og/qr'

/**
 * 경기 결과 공유 카드(12-23) — **1080×1350**(세로 4:5, 사진 앱·메신저·인스타그램 피드에 그대로 올라가는 비율).
 * 초대 링크 OG 카드와 같은 다크 톤·노랑 포인트·같은 정적 폰트다. 글자는 `sessionShareCard`가 만든 값을 놓기만 한다.
 *
 * ⚠ 서비스 밖으로 나가는 그림이다 — **실명 · 연락처 · 초대 토큰은 그리지 않는다**. 대진의 이름은 닉네임뿐이고([이름 표시]를 켰을 때만,
 * 12-24) 끄면 점수와 전적만이다. 오른쪽 아래 QR은 언제나 `https://ntrp.me`다(매칭 주소 · 초대 링크가 아니다).
 * Satori 제약: grid 없음(flex만), 자식이 둘 이상인 div는 `display: 'flex'`, 클래스·CSS 변수 없음(색은 `OG.*` — 새 키를 더하지 않는다).
 * 승은 노랑 채움, 패·무는 회색 타일(승·패 색 토큰은 `OG`에 없다 — 강조는 하나로 충분하다). 오르내림 화살표는 글꼴에 기대지 않고 도형으로 그린다.
 */
export const SESSION_CARD_SIZE = { width: 1080, height: 1350 } as const

const PAD = 72
const OUTCOME_TONE: Record<ShareOutcome, { background: string; color: string }> = {
    win: { background: OG.spot, color: OG.spotForeground },
    loss: { background: OG.background, color: OG.muted },
    draw: { background: OG.background, color: OG.muted },
}

export type SessionCardRating = { after: string; delta: string; direction: 'up' | 'down' | 'same' }

function Triangle({ up }: { up: boolean }) {
    return (
        <svg width={22} height={20} viewBox="0 0 22 20">
            <path d={up ? 'M11 1 L21 19 L1 19 Z' : 'M1 1 L21 1 L11 19 Z'} fill={up ? OG.spot : OG.muted} />
        </svg>
    )
}

const LINEUP = { display: 'block', lineHeight: 1.3, color: OG.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

/**
 * 게임 한 줄 — 점수 줄 + (이름을 켰으면) 대진. 넓은 줄은 한 줄(「나 · 파트너 vs 상대1 · 상대2」), 두 단의 좁은 줄은 두 줄(내 팀 / vs 상대 팀).
 * 이름은 글자 수로 이미 잘랐고(`SHARE_NAME_MAX`), 그래도 넘치면 말줄임이 받는다.
 */
function GameLine({ no, score, outcome, outcomeLabel, lineup, wide }: ShareCard['rows'][number] & { wide: boolean }) {
    const width = wide ? 936 : 456
    return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, width, height: lineup ? (wide ? 112 : 132) : 88, padding: '0 28px', borderRadius: 20, background: OG.tile }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 20 }}>
                    <div style={{ display: 'flex', fontSize: 26, color: OG.muted }}>{`${no}게임`}</div>
                    <div style={{ display: 'flex', fontSize: lineup ? 40 : 46, color: OG.foreground }}>{score}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 60, height: lineup ? 44 : 52, borderRadius: 14, fontSize: 28, ...OUTCOME_TONE[outcome] }}>
                    {outcomeLabel}
                </div>
            </div>
            {lineup && wide && <div style={{ ...LINEUP, width: width - 56, fontSize: 26 }}>{`${lineup.mine} vs ${lineup.opp}`}</div>}
            {lineup && !wide && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ ...LINEUP, width: width - 56, fontSize: 20 }}>{lineup.mine}</div>
                    <div style={{ ...LINEUP, width: width - 56, fontSize: 20 }}>{`vs ${lineup.opp}`}</div>
                </div>
            )}
        </div>
    )
}

export function SessionCard({ card, rating }: { card: ShareCard; rating: SessionCardRating | null }) {
    // 네 줄까지는 한 단(넓은 줄), 넘으면 두 단 × 네 줄
    const wide = card.rows.length <= SHARE_WIDE_ROWS
    return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: PAD, background: OG.background, color: OG.foreground, fontFamily: 'Pretendard' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <OgSymbol size={52} color={OG.spot} />
                    <OgWordmark height={30} color={OG.foreground} />
                </div>
                <div style={{ display: 'flex', padding: '10px 26px', borderRadius: 999, fontSize: 28, background: OG.tile, color: OG.foreground }}>{card.typeLabel}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', fontSize: 56, lineHeight: 1.24, letterSpacing: -1.2 }}>{card.title}</div>
                <div style={{ display: 'flex', fontSize: 36 }}>{card.when}</div>
                {card.place && <div style={{ display: 'flex', fontSize: 30, color: OG.muted }}>{card.place}</div>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', fontSize: 92, lineHeight: 1.1, letterSpacing: -2, color: OG.spot }}>{card.tally}</div>
                {rating && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 34 }}>
                        <div style={{ display: 'flex', color: OG.muted }}>NTRP</div>
                        <div style={{ display: 'flex' }}>{rating.after}</div>
                        {rating.direction === 'same'
                            ? <div style={{ display: 'flex', color: OG.muted }}>그대로</div>
                            : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Triangle up={rating.direction === 'up'} />
                                    <div style={{ display: 'flex', color: rating.direction === 'up' ? OG.spot : OG.muted }}>{rating.delta}</div>
                                </div>
                            )}
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between' }}>
                    {card.rows.map((row) => <GameLine key={row.no} {...row} wide={wide} />)}
                </div>
                {card.more > 0 && <div style={{ display: 'flex', fontSize: 28, color: OG.muted }}>{`외 ${card.more}게임`}</div>}
            </div>

            {/* 이미지만 올려도 들어올 길이 있게 — 주소 글자 + QR(12-24). 주소는 언제나 서비스 첫 화면이다 */}
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', fontSize: 26, color: OG.muted }}>{SHARE_CTA}</div>
                    <div style={{ display: 'flex', fontSize: 40, color: OG.foreground }}>{SHARE_HOST}</div>
                </div>
                <OgQr value={SHARE_URL} size={132} />
            </div>
        </div>
    )
}
