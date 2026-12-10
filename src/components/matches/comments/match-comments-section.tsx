import { ActionButton } from '@/components/common/action-button'
import { MatchCommentForm } from '@/components/matches/comments/match-comment-form'
import { MatchCommentRow } from '@/components/matches/comments/match-comment-row'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import type { MatchComment } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'

type Props = {
    matchId: string
    comments: MatchComment[]
    total: number
    viewerId: string
    isHost: boolean
    /** 매칭 종료 30일 뒤 — 읽기만 */
    closed: boolean
    /** 더 있으면 [이전 댓글 더 보기]가 갈 주소(`?c=`) */
    moreHref: string | null
}

/**
 * 매칭 상세의 「댓글」(0119) — **참가 회원만** 보고 쓴다(페이지가 참가자일 때만 그린다). 실시간이 아니라 새로 그릴 때 읽는다.
 * 한 장의 목록: [이전 댓글 더 보기] → 오래된 순 댓글(자동 댓글 포함) → 맨 아래 입력. 지우는 손은 작성자와 호스트.
 */
export function MatchCommentsSection({ matchId, comments, total, viewerId, isHost, closed, moreHref }: Props) {
    return (
        <section id="comments" className="scroll-mt-4 space-y-3">
            <h2 className={TYPO.h3}>댓글 {total}</h2>
            <div className={LIST_CARD}>
                {moreHref && (
                    <div className="flex justify-center p-2">
                        <ActionButton href={moreHref} scroll={false} size="sm" variant="ghost">이전 댓글 더 보기 · 남은 {total - comments.length}개</ActionButton>
                    </div>
                )}
                {comments.length > 0 && (
                    <ul className="divide-y divide-border">
                        {comments.map((c) => (
                            <MatchCommentRow key={c.id} comment={c} canDelete={c.kind === 'user' && (isHost || c.author?.id === viewerId)} />
                        ))}
                    </ul>
                )}
                {comments.length === 0 && closed && <p className={cn(TYPO.body2Muted, 'p-4')}>댓글이 없습니다.</p>}
                {closed
                    ? comments.length > 0 && <p className={cn(TYPO.caption, 'p-4 break-keep')}>매칭이 끝나고 30일이 지나 댓글이 닫혔습니다.</p>
                    : <MatchCommentForm matchId={matchId} />}
            </div>
        </section>
    )
}
