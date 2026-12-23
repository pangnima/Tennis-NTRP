import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { AdminHideButton } from '@/components/admin/admin-hide-button'
import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { ReportButton } from '@/components/common/report-button'
import { PostCommentsSection } from '@/components/community/comments/post-comments-section'
import { PostActions } from '@/components/community/post-actions'
import { PostHeadline } from '@/components/community/post-headline'
import { PostImages } from '@/components/community/post-images'
import { PostMatchCard } from '@/components/community/post-match-card'
import { PostPasswordGate } from '@/components/community/post-password-gate'
import { AskByMessage } from '@/components/messages/ask-by-message'
import { TYPO } from '@/lib/design/tokens'
import { COMMENTS_PAGE } from '@/lib/matches/comments'
import { messageHref } from '@/lib/messages/message'
import { NAV_LABEL } from '@/lib/nav-items'
import { fetchPost, fetchPostComments } from '@/lib/queries/community'
import { fetchMatchListItem } from '@/lib/queries/matches'
import { fetchUserById } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: NAV_LABEL.community }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ c?: string }> }

const ARTICLE_WIDTH = 'mx-auto w-full max-w-3xl space-y-6'

/**
 * 글 한 건 — 머리(말머리 · 제목 · 글쓴이) → 내용 → 사진(0142) → 붙인 매칭 → 댓글.
 * 없는 글 · 숨긴 글 · 차단으로 안 보이는 글은 가르지 않고 「없는 글입니다」 하나다. 잠긴 비밀글은 머리까지만 보이고 비밀번호 칸이 선다.
 */
export default async function PostPage({ params, searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const [{ id }, { c }] = await Promise.all([params, searchParams])
    const [post, me] = await Promise.all([fetchPost(user.id, id), fetchUserById(user.id)])
    const back = <ActionButton href="/community" size="sm" variant="ghost">← {NAV_LABEL.community}</ActionButton>

    if (!post) {
        return (
            <PageContainer>
                <EmptyState size="md" title="없는 글입니다" description="삭제됐거나 볼 수 없는 글입니다" actions={<ActionButton href="/community" size="md" variant="outline">{NAV_LABEL.community}로</ActionButton>} />
            </PageContainer>
        )
    }

    const isAdmin = me?.role === 'admin'
    const locked = post.body == null
    // 글쓴이에게 [쪽지]·「쪽지로 묻기」 — 내 글이 아니고 글쓴이가 쪽지를 받을 때만(눌러 들어가서야 못 보낸다는 걸 알게 하지 않는다)
    const author = post.author
    const canMessage = author != null && author.messageOpen && !post.mine
    const shown = Math.max(COMMENTS_PAGE, Math.min(Number(c) || COMMENTS_PAGE, 1000))
    const [{ comments, total, remaining }, match] = await Promise.all([
        locked ? Promise.resolve({ comments: [], total: 0, remaining: 0 }) : fetchPostComments(post.id, shown, user.id),
        !locked && post.matchId ? fetchMatchListItem(user.id, post.matchId) : Promise.resolve(null),
    ])

    return (
        <PageContainer>
            <article className={ARTICLE_WIDTH}>
                <div>{back}</div>
                <PostHeadline
                    post={post}
                    actions={(
                        <>
                            {canMessage && <ActionButton href={messageHref(author.id, { postId: post.id })} size="sm" variant="outline">쪽지</ActionButton>}
                            {!post.mine && <ReportButton kind="post" targetId={post.id} size="sm" />}
                            {isAdmin && !post.hidden && <AdminHideButton kind="post" targetId={post.id} after="/community" />}
                            <PostActions postId={post.id} canEdit={post.mine && !post.hidden && !locked} canDelete={post.mine || isAdmin} />
                        </>
                    )}
                />
                {locked
                    ? <PostPasswordGate postId={post.id} ask={canMessage && <AskByMessage userId={author.id} who="글쓴이" context={{ postId: post.id }} />} />
                    : <p className={cn(TYPO.body, 'whitespace-pre-line break-keep wrap-anywhere')}>{post.body}</p>}
                {!locked && <PostImages images={post.images} />}
                {match && (
                    <PostMatchCard
                        match={match}
                        ask={!match.isListed && !match.joined && canMessage && <AskByMessage userId={author.id} who="호스트" context={{ matchId: match.id }} />}
                    />
                )}
                {!locked && (
                    <PostCommentsSection
                        postId={post.id} postAuthorId={post.author?.id ?? null} comments={comments} total={total}
                        viewerId={user.id} isAdmin={isAdmin} closed={post.hidden}
                        remaining={remaining}
                        moreHref={remaining > 0 ? `/community/${post.id}?c=${shown + COMMENTS_PAGE}#comments` : null}
                    />
                )}
            </article>
        </PageContainer>
    )
}
