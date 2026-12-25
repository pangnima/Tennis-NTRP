import { PageContainer } from '@/components/common/page-container'

const LIST_ROWS = [0, 1, 2, 3, 4, 5]

/**
 * 본문 스켈레톤 — 다음 화면의 데이터를 기다리는 동안 본문이 비어 보이지 않게 한다.
 * `(main)/loading.tsx`(화면 사이 이동 · 첫 진입의 본문)와 `ShellSkeleton`(셸이 서기 전의 빈 틀)이 **같은 그림**을 쓴다 —
 * 빈 틀 → 셸 → 본문으로 넘어가는 동안 본문 자리가 흔들리지 않는다.
 *
 * 모양은 이 그룹 화면들의 공통 골격(제목 + 한 줄 설명 → 거르는 탭 → 한 줄에 하나인 목록)을 그대로 따른다.
 * 실제 화면이 오면 통째로 바뀌므로 애니메이션은 한 겹(`animate-pulse`)만 두고, 색은 토큰(`bg-muted`·`border-border`)만 쓴다.
 * 화면 낭독기는 `role="status"` 한 줄만 읽는다 — 회색 상자는 읽을 것이 아니다.
 */
export function PageSkeleton() {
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
                    <div className="h-9 w-64 max-w-full rounded-md bg-muted" />
                    <div className="h-9 w-28 rounded-md bg-muted" />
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
