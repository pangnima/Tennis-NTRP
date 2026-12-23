import QRCode from 'qrcode'

/** QR의 여백(quiet zone) — 규격은 네 칸. 밝은 상자의 안쪽 여백이 그 자리다 */
const QUIET = 4

/**
 * QR 한 장을 SVG path 하나로(12-24 — 공유 카드 오른쪽 아래). **밖으로 요청을 보내지 않는다** — 칸의 배열은 `qrcode`가 그 자리에서 만든다.
 * 칸마다 `<rect>`를 두면 요소가 수백 개가 되므로 가로로 이어진 칸을 한 줄씩 path에 잇는다.
 * 순수 모듈이다 — 서버의 Satori(`lib/og/qr.tsx`)와 브라우저의 캔버스(`lib/bracket/card-paint.ts`, `Path2D`)가 함께 읽는다.
 * `qr.tsx`는 `lib/og/brand.ts`(node:fs)를 물고 있어 브라우저가 import할 수 없으므로 여기로 뗐다.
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
