import { ImageResponse } from 'next/og'

import { OG, loadOgFont, loadOgPhoto } from '@/lib/og/brand'
import { OgSymbol, OgWordmark } from '@/lib/og/logo'

// 사이트 전역 기본 OG 이미지 (파일 컨벤션 — 모든 라우트에 자동 적용, 하위에서 재정의 가능).
// 랜딩과 같은 벤토 한 판(12-10): 어두운 바탕 위에 사진 타일 · 노랑 로고 타일 · 문구 타일 + 사진 타일.
// 로고 타일이 한가운데다 — 메신저가 미리보기를 정사각형으로 잘라도 로고는 남는다.
// Satori 제약: grid 없음(flex만), 자식이 둘 이상인 div는 `display: 'flex'` 필수, 클래스·CSS 변수 없음(색은 `OG.*`).
// 사진은 타일 크기로 미리 잘라 둔 판이다(`loadOgPhoto`).
export const alt = 'ntrp.me — 테니스 매칭·경기 기록'
export const size = OG.size
export const contentType = 'image/png'

const PAD = 32
const GAP = 16
const SIDE = 300
const INNER_HEIGHT = OG.size.height - PAD * 2
const PHOTO_HEIGHT = 250
const TILE = { display: 'flex', borderRadius: 28, overflow: 'hidden', background: OG.tile } as const
const HEADLINE = ['오늘 경기한', '기록,', '전적으로', '남기세요']

export default async function OpengraphImage() {
    const [font, clay, grass] = await Promise.all([loadOgFont(), loadOgPhoto('og-clay'), loadOgPhoto('og-grass')])

    return new ImageResponse(
        (
            <div style={{ width: '100%', height: '100%', display: 'flex', gap: GAP, padding: PAD, background: OG.background, fontFamily: 'Pretendard' }}>
                <div style={{ ...TILE, width: SIDE }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- Satori(next/og)는 next/image를 그리지 못한다 */}
                    <img src={clay} alt="" width={SIDE} height={INNER_HEIGHT} style={{ objectFit: 'cover' }} />
                </div>

                <div style={{ ...TILE, flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40, background: OG.spot }}>
                    <OgSymbol size={236} color={OG.spotForeground} />
                    <OgWordmark height={62} color={OG.spotForeground} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: GAP, width: SIDE }}>
                    <div style={{ ...TILE, flex: 1, flexDirection: 'column', justifyContent: 'space-between', padding: 30 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 38, lineHeight: 1.26, letterSpacing: -1, color: OG.foreground }}>
                            {HEADLINE.map((line) => <div key={line}>{line}</div>)}
                        </div>
                        <div style={{ display: 'flex', fontSize: 24, color: OG.spot }}>매칭 · 기록 · 통계</div>
                    </div>
                    <div style={{ ...TILE, height: PHOTO_HEIGHT }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- 위와 같다 */}
                        <img src={grass} alt="" width={SIDE} height={PHOTO_HEIGHT} style={{ objectFit: 'cover' }} />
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
