/**
 * 테니스공 — 하단 탭 가운데의 **노란 원 위에 얹는 솔기 두 줄**(12-15).
 *
 * 공은 원(`bg-spot-solid`)이 이미 그린다. 이 그림은 그 위의 실밥만 그리므로 **면을 칠하지 않는다**.
 * 좌우 두 줄이 위아래에서 모여 **거의 공의 가장자리까지 부푸는** 모양이 공의 앞면이다
 * (안쪽으로 부풀리면 야구공·렌즈처럼 읽힌다 — `viewBox`의 원(반지름 12)을 공 테두리로 보고 실밥을 11.2·1.5까지 붙였다).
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
            <path d="M11.2 2.2C-1.5 7.5 -1.5 16.5 11.2 21.8" />
            <path d="M12.8 2.2C25.5 7.5 25.5 16.5 12.8 21.8" />
        </svg>
    )
}
