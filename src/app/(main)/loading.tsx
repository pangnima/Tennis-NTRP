import { PageContainer } from '@/components/common/page-container'

/**
 * `(main)` 로딩 스켈레톤 — 클라이언트 내비게이션에서 다음 화면의 데이터를 기다리는 동안 본문이 비어 보이지 않게 한다.
 *
 * 모양은 이 그룹 화면들의 공통 골격(제목 + 한 줄 설명 → 거르는 탭 → 한 줄에 하나인 목록)을 그대로 따른다.
 * 실제 화면이 오면 통째로 바뀌므로 애니메이션은 한 겹(`animate-pulse`)만 두고, 색은 토큰(`bg-muted`·`border-border`)만 쓴다.
 *
 * ⚠ **첫 진입에도 보인다**(12-17 2차 — 셸 스트리밍): `(main)/layout.tsx`가 이제 서명 검증(`getViewer`)과 프로필 한 행만
 * 기다리고 헤더의 종·쪽지 점과 하단 탭의 「진행 중」은 `<Suspense>`로 넘긴다 — 셸과 이 스켈레톤이 먼저 나가고
 * 본문이 뒤따라온다(예전에는 레이아웃의 다섯 조회가 끝날 때까지 아무것도 안 보였다).
 * 같은 셸 안에서 화면끼리 옮겨 다닐 때(레이아웃을 다시 그리지 않는다)도 이 스켈레톤의 자리다.
 *
 * 화면 낭독기는 `role="status"` 한 줄만 읽는다 — 회색 상자는 읽을 것이 아니다.
 */
const LIST_ROWS = [0, 1, 2, 3, 4, 5]

export default function MainLoading() {
    return (
        <PageContainer>
            <p role="status" className="sr-only">불러오는 중입니다</p>
            <div className="animate-pulse space-y-6">
                {/* 제목 · 설명 */}
                <div className="space-y-2">
                    <div className="h-7 w-44 max-w-full rounded-md bg-muted" />
                    <div className="h-4 w-80 max-w-full rounded-md bg-muted" />
                </div>

                {/* 거르는 축(탭) · 새로 만들기 버튼 */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="h-9 w-64 max-w-full rounded-lg bg-muted" />
                    <div className="h-9 w-28 rounded-lg bg-muted" />
                </div>

                {/* 한 줄에 하나인 목록 — 넓은 자리의 표와 좁은 자리의 카드가 같은 골격을 쓴다 */}
                <div className="overflow-hidden rounded-xl border border-border">
                    {LIST_ROWS.map((row) => (
                        <div
                            key={row}
                            className="flex items-center gap-3 border-b border-border-subtle p-4 last:border-b-0"
                        >
                            <div className="size-9 shrink-0 rounded-full bg-muted" />
                            <div className="min-w-0 flex-1 space-y-2">
                                <div className="h-4 w-2/5 rounded-md bg-muted" />
                                <div className="h-3 w-3/5 rounded-md bg-muted" />
                            </div>
                            <div className="hidden h-4 w-16 shrink-0 rounded-md bg-muted sm:block" />
                            <div className="hidden h-4 w-12 shrink-0 rounded-md bg-muted sm:block" />
                        </div>
                    ))}
                </div>
            </div>
        </PageContainer>
    )
}
