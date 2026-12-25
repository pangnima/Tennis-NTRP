import { cn } from '@/lib/utils'

/**
 * **안 읽은 것이 있다는 점** — 숫자가 아니다(몇 통인지보다 왔는지가 먼저다. 수는 쪽지함이 말한다).
 * 헤더 아바타 · 내 허브의 쪽지 타일 · 사이드바의 쪽지 줄 · 쪽지함의 줄이 같은 점을 쓴다. 자리(위치)는 쓰는 쪽이 정한다.
 * 뜻은 점이 아니라 옆의 글자(`sr-only` 또는 `aria-label`)가 말한다 — 그래서 `aria-hidden`.
 */
export function UnreadDot({ className }: { className?: string }) {
    return <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full bg-spot-solid ring-2 ring-card', className)} />
}
