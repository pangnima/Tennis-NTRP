/** 본문이 도착하기 전의 자리 — 제목·진입 카드는 이미 나가 있고, 그 아래 숫자·목록 자리만 회색으로 둔다 */
export function HomeBodySkeleton() {
    return (
        <div className="animate-pulse space-y-8" aria-hidden>
            <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => <div key={i} className="h-[62px] rounded-xl bg-muted sm:h-[72px]" />)}
            </div>
            <div className="space-y-3">
                <div className="h-5 w-32 rounded-md bg-muted" />
                <div className="h-16 rounded-xl bg-muted" />
                <div className="h-16 rounded-xl bg-muted" />
            </div>
            <div className="h-28 rounded-xl bg-muted" />
        </div>
    )
}
