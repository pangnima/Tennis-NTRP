import 'server-only'

import { cache } from 'react'

/**
 * **이 요청이 그려진 시각**(서버) — 한 요청 안에서는 누가 불러도 같은 값이다(`cache`).
 *
 * 셸(`FreshnessRoot`)과 탭 뿌리 페이지(`FreshOnArrival`)가 같은 값을 받아야 「같은 요청에서 그려진 화면」을 알아볼 수 있다
 * (값이 다르면 방금 받은 화면을 낡았다고 보고 다시 받기를 되풀이한다 — `lib/navigation/freshness.ts`).
 * 미리 받아 둔 화면은 그 요청의 시각을 그대로 들고 있어, 누른 순간에 얼마나 오래된 값인지가 드러난다.
 */
export const requestNow = cache((): number => Date.now())
