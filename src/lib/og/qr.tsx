import QRCode from 'qrcode'

import { OG } from '@/lib/og/brand'

/** QR의 여백(quiet zone) — 규격은 네 칸. 밝은 상자의 안쪽 여백이 그 자리다 */
const QUIET = 4

/**
 * QR 한 장을 SVG path 하나로(12-24 — 공유 카드 오른쪽 아래). **밖으로 요청을 보내지 않는다** — 칸의 배열은 `qrcode`가 그 자리에서 만들고
 * 그리는 것은 Satori다(캔버스 없음). 칸마다 `<rect>`를 두면 요소가 수백 개가 되므로 가로로 이어진 칸을 한 줄씩 path에 잇는다.
 */
export function qrPath(text: string): { size: number; d: string } {
    const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules
    let d = ''
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            if (!data[y * size + x]) continue
            let run = 1
            while (x + run < size && data[y * size + x + run]) run += 1
            d += `M${x + QUIET} ${y + QUIET}h${run}v1h-${run}z`
            x += run
        }
    }
    return { size: size + QUIET * 2, d }
}

/** 밝은 상자 위의 어두운 QR — 다크 카드에서도 카메라가 읽게 색을 뒤집지 않는다(색은 `OG`의 글자색 · 배경색 그대로) */
export function OgQr({ value, size }: { value: string; size: number }) {
    const qr = qrPath(value)
    return (
        <div style={{ display: 'flex', width: size, height: size, borderRadius: 16, overflow: 'hidden', background: OG.foreground }}>
            <svg width={size} height={size} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges">
                <path d={qr.d} fill={OG.background} />
            </svg>
        </div>
    )
}
