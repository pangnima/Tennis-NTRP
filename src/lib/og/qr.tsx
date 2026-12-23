import { OG } from '@/lib/og/brand'
import { qrPath } from '@/lib/og/qr-path'

/** 밝은 상자 위의 어두운 QR — 다크 카드에서도 카메라가 읽게 색을 뒤집지 않는다(색은 `OG`의 글자색 · 배경색 그대로). 칸의 배열은 `qr-path.ts` */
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
