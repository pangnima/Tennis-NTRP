/**
 * 테니스공 — 하단 탭 가운데의 **볼트 원 위에 얹는 솔기 두 줄**(12-15 · 색은 12-25 — 선은 부모의 글자색, 공에서는 코트 그린 `brand-line`).
 *
 * 공은 원(`bg-brand`)이 이미 그린다. 이 그림은 그 위의 실밥만 그리므로 **면을 칠하지 않는다**.
 * 실밥은 공보다 조금 작은 원(반지름 9)의 호 두 개를 좌우에 세운 것 — 위아래 끝이 트여 있고 가운데가 바깥으로
 * 부푸는 모양이 공의 앞면이다(안쪽으로 부풀리면 렌즈·야구공으로 읽힌다. 위아래 끝을 극까지 붙이면 마름모가 된다).
 * 그래서 이 그림은 **공과 같은 크기(`size-12`)로 그린다**. `strokeWidth` 1.3은 그 48px에서 약 2.6px —
 * 옆 탭의 lucide 아이콘(20px · 2)과 나란히 서도 굵기가 튀지 않는다.
 */
export function TennisBallMark({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.3}
            strokeLinecap="round"
            aria-hidden
            className={className}
        >
            <path d="M6.21 5.11C1.93 8.7 1.93 15.3 6.21 18.89" />
            <path d="M17.79 5.11C22.07 8.7 22.07 15.3 17.79 18.89" />
        </svg>
    )
}
