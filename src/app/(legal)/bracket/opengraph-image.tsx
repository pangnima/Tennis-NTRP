import { ImageResponse } from 'next/og'

import { OG, loadOgFont } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'

// `/bracket`의 링크 미리보기 그림(파일 컨벤션 — 이 경로에서 사이트 기본 그림을 덮는다). 단톡방에 주소가 돌 때 보이는 얼굴이다.
// 사이트 기본 그림과 같은 벤토 한 판: 대진표 조각 타일 · 노랑 로고 타일(한가운데 — 메신저가 정사각형으로 잘라도 남는다) · 문구 타일.
// Satori 제약: grid 없음(flex만), 자식이 둘 이상인 div는 `display: 'flex'` 필수, 클래스·CSS 변수 없음(색은 `OG.*`).
// 빌드 때 한 번 그린다(요청 정보를 읽지 않는다). 이름은 실제 사람이 아니라 자리를 보이는 예시다.
export const alt = '테니스 대진표 만들기 — ntrp.me'
export const size = OG.size
export const contentType = 'image/png'

const PAD = 32
const GAP = 16
const SIDE = 300
const TILE = { display: 'flex', borderRadius: 28, overflow: 'hidden', background: OG.tile } as const
const ROUNDS = [
    { label: '1라운드', games: [['민수 · 지훈', '도윤 · 현우'], ['서연 · 유진', '하은 · 지민']] },
    { label: '2라운드', games: [['민수 · 현우', '서연 · 지민'], ['지훈 · 유진', '도윤 · 하은']] },
]
const HEADLINE = ['테니스', '대진표', '만들기']

export default async function BracketOpengraphImage() {
    const font = await loadOgFont()

    return new ImageResponse(
        (
            <div style={{ width: '100%', height: '100%', display: 'flex', gap: GAP, padding: PAD, background: OG.background, fontFamily: 'Pretendard' }}>
                <div style={{ ...TILE, width: SIDE, flexDirection: 'column', justifyContent: 'center', gap: 22, padding: 22 }}>
                    {ROUNDS.map((round) => (
                        <div key={round.label} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div style={{ display: 'flex', fontSize: 20, color: OG.brand }}>{round.label}</div>
                            {round.games.map(([left, right]) => (
                                <div key={left} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 14px', borderRadius: 14, background: OG.background, fontSize: 19, color: OG.foreground }}>
                                    <div style={{ display: 'flex' }}>{left}</div>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <div style={{ display: 'flex', color: OG.muted }}>vs</div>
                                        <div style={{ display: 'flex' }}>{right}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                <div style={{ ...TILE, flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40, background: OG.brand }}>
                    <OgSymbol size={236} color={OG.brandForeground} />
                    <OgWordmark height={62} color={OG.brandForeground} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: GAP, width: SIDE }}>
                    <div style={{ ...TILE, flex: 1, flexDirection: 'column', justifyContent: 'space-between', padding: 30 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 50, lineHeight: 1.22, letterSpacing: -1, color: OG.foreground }}>
                            {HEADLINE.map((line) => <div key={line}>{line}</div>)}
                        </div>
                        <div style={{ display: 'flex', fontSize: 26, color: OG.brand }}>가입 없이 30초</div>
                    </div>
                    <div style={{ ...TILE, flexDirection: 'column', justifyContent: 'center', gap: 6, height: 150, padding: '0 30px', fontSize: 23, color: OG.muted }}>
                        <div style={{ display: 'flex' }}>무작위 · NTRP 균형</div>
                        <div style={{ display: 'flex' }}>조별 · 교류전</div>
                    </div>
                </div>
            </div>
        ),
        {
            ...size,
            fonts: [{ name: 'Pretendard', data: font, style: 'normal', weight: 600 }],
        }
    )
}
