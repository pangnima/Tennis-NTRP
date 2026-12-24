import { rungLabel, tierIconSrc } from '@/lib/rating/tier'

type Props = {
    /** 지키고 있는 칸 — 엠블럼은 칸마다 한 장이다(방패 = 티어, 방패 아래 별 = 단계) */
    rung: number
    /** 아이콘 높이(px). 엠블럼이 세로로 길어 height 기준, 폭은 비율 유지. 미지정 시 className의 h-*로 반응형 제어 가능. */
    size?: number
    className?: string
    /**
     * 보일 때 받는다(`loading="lazy"`) — 랜딩처럼 **미리 받아지는 화면**의 그림에 켠다. 끄면 React가 이 그림의 preload 힌트를 내보내고,
     * 그 화면을 프리패치한 다른 화면(`/login` · `/bracket`의 로고 링크)이 쓰지도 않을 그림을 미리 받아 콘솔 경고가 났다(12-24).
     */
    lazy?: boolean
}

// 티어 엠블럼. 정적 SVG(public/tiers/{tier}-{단계}.svg)를 <img>로 서빙해 그라디언트 ID 충돌을 피한다.
// 작은 자리(16px)에서는 방패 아래 별이 읽히지 않는다 — 단계는 옆의 글자(「골드 2」)나 `TierStars`가 말한다.
export function TierIcon({ rung, size, className, lazy }: Props) {
    // size 지정 시 인라인 height(고정). 미지정 시 className의 h-*로 반응형 높이를 받도록 인라인 height 생략.
    const fallbackSize = size ?? (className ? undefined : 16)
    return (
        // 정적 SVG + 그라디언트 ID 격리 목적. next/image는 SVG 최적화 이점이 없어 <img> 사용.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={tierIconSrc(rung)}
            alt={rungLabel(rung)}
            height={fallbackSize}
            loading={lazy ? 'lazy' : undefined}
            style={fallbackSize !== undefined ? { height: fallbackSize, width: 'auto' } : { width: 'auto' }}
            className={className}
            draggable={false}
        />
    )
}
