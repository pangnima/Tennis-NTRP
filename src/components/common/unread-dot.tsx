import { cn } from '@/lib/utils'

/**
 * **안 읽은 것이 있다는 점** — 숫자가 아니다(몇 통인지보다 왔는지가 먼저다. 수는 쪽지함이 말한다).
 * 헤더 아바타 · 내 허브의 쪽지 타일 · 사이드바의 쪽지 줄 · 쪽지함의 줄이 같은 점을 쓴다. 자리(위치)는 쓰는 쪽이 정한다.
 * **볼트 면 + 코트 그린 테두리**(작은 테니스공) — 흰 카드 위에서 볼트만으로는 흐려 테두리가 윤곽을 잡는다.
 * 뜻은 점이 아니라 옆의 글자(`sr-only` 또는 `aria-label`)가 말한다 — 그래서 `aria-hidden`.
 */
export function UnreadDot({ className }: { className?: string }) {
    return <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full border-[1.5px] border-brand-line bg-brand ring-2 ring-card', className)} />
}
