import { DeletedBadge } from '@/components/common/deleted-badge'
import { EventIcon } from '@/components/common/event-icon'
import { ProfileLink } from '@/components/common/profile-link'
import { UserAvatar } from '@/components/common/user-avatar'
import { MatchCommentDeleteButton } from '@/components/matches/comments/match-comment-delete-button'
import { TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import { commentStamp, systemCommentText, systemCommentVisual, type MatchComment } from '@/lib/matches/comments'
import { cn } from '@/lib/utils'

/** 작성 시각 — 넓은 화면은 언제나 정확한 시각(「12.10 21:32」), 좁은 화면은 짧게(하루 안은 「3시간 전」) */
function Stamp({ iso }: { iso: string }) {
    return (
        <time dateTime={iso} className={cn(TYPO.caption, 'shrink-0 tabular-nums')}>
            <span className="md:hidden">{commentStamp(iso)}</span>
            <span className="hidden md:inline">{editStamp(iso)}</span>
        </time>
    )
}

/**
 * 댓글 한 줄 — 사람이 쓴 글은 아바타·이름·시각 + 본문, 자동 댓글(정산 사건)은 아바타 자리에 **사건 아이콘** + 보조 글자 한 줄
 * (「정산 완료」 = 체크·민트 ↔ 「정산 완료 취소」 = 되돌리기·노랑 — 알림의 정산 그림과 같다).
 * 본문은 사용자가 적은 글이라 `break-keep` + `wrap-anywhere`(공백 없는 긴 글이 화면을 가로로 넘기지 않게).
 */
export function MatchCommentRow({ comment, canDelete }: { comment: MatchComment; canDelete: boolean }) {
    if (comment.kind === 'system') {
        const text = systemCommentText(comment.event, comment.payload)
        const visual = systemCommentVisual(comment.event)
        if (!text || !visual) return null
        return (
            <li className="flex items-start gap-2.5 bg-muted/40 px-4 py-2.5">
                {/* 아바타 자리(md 32px)의 가운데 — 문구가 사람 댓글의 이름·본문과 같은 x에서 시작한다 */}
                <span className="flex w-8 shrink-0 justify-center">
                    <EventIcon icon={visual.icon} tone={visual.tone} size="sm" />
                </span>
                <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                    <p className={cn(TYPO.body2Muted, 'break-keep')}>{text}</p>
                    <Stamp iso={comment.createdAt} />
                </div>
            </li>
        )
    }
    const author = comment.author
    const name = author?.name ?? '알 수 없음'
    return (
        <li className="flex items-start gap-2.5 px-4 py-3">
            <UserAvatar name={name} nickname={author?.nickname} image={author?.profileImage} userId={author?.id} size="md" />
            <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                    {author && !author.deleted
                        ? <ProfileLink userId={author.id} className={cn(TYPO.body2Strong, 'truncate hover:underline')}>{name}</ProfileLink>
                        : <span className={cn(TYPO.body2Strong, 'truncate')}>{name}</span>}
                    {author?.deleted && <DeletedBadge />}
                    <Stamp iso={comment.createdAt} />
                    {canDelete && <span className="ml-auto shrink-0"><MatchCommentDeleteButton commentId={comment.id} authorName={name} /></span>}
                </div>
                <p className={cn(TYPO.body2, 'whitespace-pre-line break-keep wrap-anywhere')}>{comment.body}</p>
            </div>
        </li>
    )
}
