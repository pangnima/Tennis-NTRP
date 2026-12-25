import type { ShareCard, ShareOutcome } from '@/lib/games/share-text'
import { SHARE_CTA, SHARE_HOST, SHARE_INTRO, SHARE_URL, SHARE_WIDE_ROWS } from '@/lib/games/share-text'
import { OG } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'
import { OgQr } from '@/lib/og/qr'

/**
 * 경기 결과 공유 카드(12-23) — **1080×1350**(세로 4:5, 사진 앱·메신저·인스타그램 피드에 그대로 올라가는 비율).
 * 초대 링크 OG 카드와 같은 다크 톤·노랑 포인트·같은 정적 폰트다. 글자는 `sessionShareCard`가 만든 값을 놓기만 한다.
 *
 * ⚠ 서비스 밖으로 나가는 그림이다 — **실명 · 연락처 · 초대 토큰은 그리지 않는다**. 대진의 이름은 닉네임뿐이고([이름 표시]를 켰을 때만,
 * 12-24) 끄면 점수와 전적만이다. 오른쪽 아래 QR은 언제나 `https://ntrp.me`다(매칭 주소 · 초대 링크가 아니다).
 * 12-24 실기기 뒤: 종목 배지와 **아래 홍보 띠**(주소 · 소개 한 줄 · 「나도 기록해 보기」 · QR 160px)를 키웠다 — 단톡방 · 스토리에 올라간 그림이 곧 안내다.
 * **세로 예산**(안쪽 1350 − 144 = 1206px): 머리 78 · 제목 묶음 163~236 · 전적 130~147 · 게임 줄 458~550 · 홍보 띠 192~216. 네 줄까지(한 단)는
 * 큰 글자, 다섯 줄부터(두 단)는 `DENSE` 치수로 줄인다 — 가장 찬 경우(8게임 + 이름 + 「외 N게임」)에도 덩어리 사이가 20px 넘게 남는다.
 * Satori 제약: grid 없음(flex만), 자식이 둘 이상인 div는 `display: 'flex'`, 클래스·CSS 변수 없음(색은 `OG.*` — 새 키를 더하지 않는다).
 * 승은 노랑 채움, 패·무는 회색 타일(승·패 색 토큰은 `OG`에 없다 — 강조는 하나로 충분하다). 오르내림 화살표는 글꼴에 기대지 않고 도형으로 그린다.
 */
export const SESSION_CARD_SIZE = { width: 1080, height: 1350 } as const

const PAD = 72
const OUTCOME_TONE: Record<ShareOutcome, { background: string; color: string }> = {
    win: { background: OG.brand, color: OG.brandForeground },
    loss: { background: OG.background, color: OG.muted },
    draw: { background: OG.background, color: OG.muted },
}

/** 덩어리의 치수 — 한 단(네 줄까지) / 두 단(다섯 줄부터). 두 단은 줄이 여덟이라 위아래 글자를 한 단계 줄인다 */
const ROOMY = { title: 52, tally: 84, rowNamed: 104, rowGap: 14, qr: 160, bandPad: 28, host: 46, cta: 34, intro: 24 } as const
const DENSE = { title: 48, tally: 72, rowNamed: 116, rowGap: 12, qr: 148, bandPad: 22, host: 40, cta: 30, intro: 22 } as const

export type SessionCardRating = { after: string; delta: string; direction: 'up' | 'down' | 'same' }

function Triangle({ up }: { up: boolean }) {
    return (
        <svg width={22} height={20} viewBox="0 0 22 20">
            <path d={up ? 'M11 1 L21 19 L1 19 Z' : 'M1 1 L21 1 L11 19 Z'} fill={up ? OG.brand : OG.muted} />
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
    const named = (wide ? ROOMY : DENSE).rowNamed
    return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, width, height: lineup ? named : 88, padding: '0 28px', borderRadius: 20, background: OG.tile }}>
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
    const d = wide ? ROOMY : DENSE
    return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: PAD, background: OG.background, color: OG.foreground, fontFamily: 'Pretendard' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <OgSymbol size={52} color={OG.brand} />
                    <OgWordmark height={30} color={OG.foreground} />
                </div>
                <div style={{ display: 'flex', padding: '12px 32px', borderRadius: 999, fontSize: 40, border: `3px solid ${OG.brand}`, background: OG.tile, color: OG.brand }}>{card.typeLabel}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', fontSize: d.title, lineHeight: 1.24, letterSpacing: -1.2 }}>{card.title}</div>
                <div style={{ display: 'flex', fontSize: 36 }}>{card.when}</div>
                {card.place && <div style={{ display: 'flex', fontSize: 30, color: OG.muted }}>{card.place}</div>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', fontSize: d.tally, lineHeight: 1.1, letterSpacing: -2, color: OG.brand }}>{card.tally}</div>
                {rating && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 34 }}>
                        <div style={{ display: 'flex', color: OG.muted }}>NTRP</div>
                        <div style={{ display: 'flex' }}>{rating.after}</div>
                        {rating.direction === 'same'
                            ? <div style={{ display: 'flex', color: OG.muted }}>그대로</div>
                            : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Triangle up={rating.direction === 'up'} />
                                    <div style={{ display: 'flex', color: rating.direction === 'up' ? OG.brand : OG.muted }}>{rating.delta}</div>
                                </div>
                            )}
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: d.rowGap, justifyContent: 'space-between' }}>
                    {card.rows.map((row) => <GameLine key={row.no} {...row} wide={wide} />)}
                </div>
                {card.more > 0 && <div style={{ display: 'flex', fontSize: 28, color: OG.muted }}>{`외 ${card.more}게임`}</div>}
            </div>

            {/* 홍보 띠 — 그림만 올려도 무엇을 하는 곳이고 어디로 들어오는지 보이게(12-24). 주소 · QR은 언제나 서비스 첫 화면이다 */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: `${d.bandPad}px 32px`, borderRadius: 28, background: OG.tile }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ display: 'flex', fontSize: d.host, lineHeight: 1.15, letterSpacing: -0.5, color: OG.foreground }}>{SHARE_HOST}</div>
                    <div style={{ display: 'flex', fontSize: d.intro, lineHeight: 1.2, color: OG.muted }}>{SHARE_INTRO}</div>
                    <div style={{ display: 'flex', marginTop: 4, padding: '8px 26px', borderRadius: 999, fontSize: d.cta, lineHeight: 1.2, background: OG.brand, color: OG.brandForeground }}>{SHARE_CTA}</div>
                </div>
                <OgQr value={SHARE_URL} size={d.qr} />
            </div>
        </div>
    )
}
