import { PageSkeleton } from '@/components/common/page-skeleton'

/**
 * `(main)` 로딩 스켈레톤 — 클라이언트 내비게이션에서 다음 화면의 데이터를 기다리는 동안 본문이 비어 보이지 않게 한다.
 * 그림은 `PageSkeleton` 하나다(셸이 서기 전의 빈 틀 `ShellSkeleton`도 같은 그림을 쓴다 — 12-23).
 *
 * ⚠ **첫 진입에도 보인다**(12-17 2차 — 셸 스트리밍): `(main)/layout.tsx`는 헤더의 종·쪽지 점과 하단 탭의 「진행 중」을
 * `<Suspense>`로 넘긴다 — 셸과 이 스켈레톤이 먼저 나가고 본문이 뒤따라온다(예전에는 레이아웃의 다섯 조회가 끝날 때까지 아무것도 안 보였다).
 * 같은 셸 안에서 화면끼리 옮겨 다닐 때(레이아웃을 다시 그리지 않는다)도 이 스켈레톤의 자리다.
 */
export default function MainLoading() {
    return <PageSkeleton />
}
