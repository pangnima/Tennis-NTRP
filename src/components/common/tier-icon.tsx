import { tierIconSrc, TIER_LABELS, type RatingTier } from '@/lib/rating/tier'

type Props = {
    /** 티어 — 칸에서 얻는다(`tierOfRung`). 단계(1·2·3)는 아이콘이 아니라 별(`TierStars`)과 글자로 말한다 */
    tier: RatingTier
    /** 아이콘 높이(px). 엠블럼이 세로로 길어 height 기준, 폭은 비율 유지. 미지정 시 className의 h-*로 반응형 제어 가능. */
    size?: number
    className?: string
}

// 계급 엠블럼 아이콘. 정적 SVG(public/tiers/{tier}.svg)를 <img>로 서빙해 그라디언트 ID 충돌을 피한다.
export function TierIcon({ tier: t, size, className }: Props) {
    // size 지정 시 인라인 height(고정). 미지정 시 className의 h-*로 반응형 높이를 받도록 인라인 height 생략.
    const fallbackSize = size ?? (className ? undefined : 16)
    return (
        // 정적 SVG + 그라디언트 ID 격리 목적. next/image는 SVG 최적화 이점이 없어 <img> 사용.
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={tierIconSrc(t)}
            alt={TIER_LABELS[t]}
            height={fallbackSize}
            style={fallbackSize !== undefined ? { height: fallbackSize, width: 'auto' } : { width: 'auto' }}
            className={className}
            draggable={false}
        />
    )
}
