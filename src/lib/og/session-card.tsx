import type { ShareCard, ShareOutcome } from '@/lib/games/share-text'
import { SHARE_BRAND_LINE } from '@/lib/games/share-text'
import { OG } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'

/**
 * 경기 결과 공유 카드(12-23) — **1080×1350**(세로 4:5, 사진 앱·메신저·인스타그램 피드에 그대로 올라가는 비율).
 * 초대 링크 OG 카드와 같은 다크 톤·노랑 포인트·같은 정적 폰트다. 글자는 `sessionShareCard`가 만든 값을 놓기만 한다.
 *
 * ⚠ 서비스 밖으로 나가는 그림이다 — **남의 이름 · 연락처 · 초대 토큰은 그리지 않는다**(점수와 전적만).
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

function GameLine({ no, score, outcome, outcomeLabel, wide }: ShareCard['rows'][number] & { wide: boolean }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: wide ? '100%' : 456, height: 88, padding: '0 28px', borderRadius: 20, background: OG.tile }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 20 }}>
                <div style={{ display: 'flex', fontSize: 26, color: OG.muted }}>{`${no}게임`}</div>
                <div style={{ display: 'flex', fontSize: 46, color: OG.foreground }}>{score}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 52, borderRadius: 14, fontSize: 28, ...OUTCOME_TONE[outcome] }}>
                {outcomeLabel}
            </div>
        </div>
    )
}

export function SessionCard({ card, rating }: { card: ShareCard; rating: SessionCardRating | null }) {
    // 네 줄까지는 한 단(넓은 줄), 넘으면 두 단 × 네 줄
    const wide = card.rows.length <= 4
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

            <div style={{ display: 'flex', fontSize: 28, color: OG.muted }}>{SHARE_BRAND_LINE}</div>
        </div>
    )
}
