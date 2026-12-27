import { redirect } from 'next/navigation'

import { ActionButton } from '@/components/common/action-button'
import { DeletedBadge } from '@/components/common/deleted-badge'
import { EmptyState } from '@/components/common/empty-state'
import { MemberAvatarLink, MemberName } from '@/components/common/member-identity'
import { PageContainer } from '@/components/common/page-container'
import { ReportButton } from '@/components/common/report-button'
import { SessionEnded } from '@/components/common/session-ended'
import { MessageBubble } from '@/components/messages/message-bubble'
import { MessageForm } from '@/components/messages/message-form'
import { ThreadReadMarker } from '@/components/messages/thread-read-marker'
import { ThreadScrollToEnd } from '@/components/messages/thread-scroll'
import { BlockButton } from '@/components/profile/block-button'
import { parseShown } from '@/lib/community/post'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { fetchMessageDraft } from '@/lib/messages/context'
import { MESSAGES_PAGE } from '@/lib/messages/message'
import { MESSAGES_PATH, NAV_LABEL } from '@/lib/nav-items'
import { fetchIsBlockedByMe } from '@/lib/queries/blocks'
import { fetchConversation, fetchMessagePeer } from '@/lib/queries/messages'
import { fetchUserById } from '@/lib/queries/users'
import { getVerifiedViewer, getViewer } from '@/lib/auth/viewer'
import { cn } from '@/lib/utils'

export const metadata = { title: NAV_LABEL.messages }

type Props = { params: Promise<{ userId: string }>; searchParams: Promise<{ post?: string; match?: string; n?: string }> }

const WIDTH = 'mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 max-md:min-h-0'

/** 입력 칸 자리의 안내 — 보낼 수 없는 이유를 미리 말한다(차단당했는지는 말하지 않는다 — 보내 보면 같은 한마디로 거절된다) */
function closedReason(peer: { deleted: boolean; messageOpen: boolean }, blocked: boolean, myOpen: boolean): string | null {
    if (peer.deleted) return '탈퇴한 회원에게는 쪽지를 보낼 수 없어요.'
    if (blocked) return '차단한 회원이에요. 차단을 풀면 쪽지를 보낼 수 있어요.'
    if (!myOpen) return '「쪽지 받기」를 꺼 두어 쪽지를 보낼 수 없어요. 내 정보에서 켤 수 있어요.'
    return peer.messageOpen ? null : '쪽지를 받지 않는 회원이에요.'
}

/**
 * 한 상대와의 쪽지 — 머리(상대 — 아바타는 통계로, 이름은 메뉴 · [차단]) → 오래된 순 쪽지 → 맨 아래 입력. 실시간이 아니다(새로 그릴 때 읽는다).
 * 열면 읽음이 된다(`ThreadReadMarker`). `?post=`·`?match=`로 넘어오면 입력 칸에 초안이 채워진다.
 *
 * **모바일은 입력 칸이 하단 탭 바로 위에 붙는다**(12-15) — 긴 대화에서 답장하려고 끝까지 내리지 않는다.
 * 대화가 짧아도 입력 칸은 화면 아래에 선다(`min-h-full` + `mt-auto`). 열면 맨 아래에서 시작한다
 * (`ThreadScrollToEnd` — 최신 쪽지가 보이는 자리). 넓은 화면은 예전처럼 입력 칸이 대화 끝에 있다가, 길면 함께 흐른다.
 */
export default async function MessageThreadPage({ params, searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const [{ userId: peerId }, query] = await Promise.all([params, searchParams])
    if (peerId === user.id) redirect(MESSAGES_PATH)
    // 쪽지는 Auth 서버에 한 번 더 묻는다 — 끊긴 기기가 토큰 만료까지 읽지 못하게(`getVerifiedViewer`)
    if (!(await getVerifiedViewer())) return <SessionEnded next={`${MESSAGES_PATH}/${peerId}`} />
    const shown = parseShown(query.n, MESSAGES_PAGE, 1000)
    // 「쪽지로 묻기」의 맥락(`?post=` · `?match=`) — [이전 쪽지 더 보기]에도 그대로 싣는다. 빠지면 초안이 비고 적던 글이 사라진다(12-24)
    const context = new URLSearchParams(Object.entries({ post: query.post, match: query.match }).filter((e): e is [string, string] => typeof e[1] === 'string'))
    const [peer, me, blocked, { messages, total, unread }, draft] = await Promise.all([
        fetchMessagePeer(peerId), fetchUserById(user.id), fetchIsBlockedByMe(peerId),
        fetchConversation(user.id, peerId, shown), fetchMessageDraft(peerId, { postId: query.post, matchId: query.match }),
    ])
    const back = <ActionButton href={MESSAGES_PATH} size="sm" variant="ghost">← {NAV_LABEL.messages}</ActionButton>

    if (!peer) {
        return <PageContainer><EmptyState size="md" title="없는 회원이에요" actions={<ActionButton href={MESSAGES_PATH} size="md" variant="outline">{NAV_LABEL.messages}함으로</ActionButton>} /></PageContainer>
    }

    const closed = closedReason(peer, blocked, me?.messageOpen ?? true)
    const lastReceived = [...messages].reverse().find((m) => !m.mine)

    return (
        <PageContainer className="max-md:flex max-md:min-h-full max-md:flex-col">
            <div className={WIDTH}>
                <div>{back}</div>
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <MemberAvatarLink member={peer} size="md" />
                        {/* 이름 메뉴는 「차단하기」 하나 — 이미 이 대화 안이라 「쪽지 보내기」가 없다. 차단한 상대는 글자만(푸는 손은 옆의 버튼) */}
                        <h1 className="flex min-w-0">
                            <MemberName member={peer} mine={false} messageHref={null} plain={blocked} className={TYPO.h3} />
                        </h1>
                        {peer.deleted && <DeletedBadge />}
                    </div>
                    {!peer.deleted && <BlockButton userId={peer.id} name={peer.label} blocked={blocked} />}
                </header>

                {total > messages.length && (
                    <div className="flex justify-center">
                        <ActionButton href={`/messages/${peer.id}?${new URLSearchParams([['n', String(shown + MESSAGES_PAGE)], ...context])}`} scroll={false} size="sm" variant="ghost">이전 쪽지 더 보기 · 남은 {total - messages.length}통</ActionButton>
                    </div>
                )}
                {/* 모바일은 대화 칸이 남는 높이를 먹어 입력 칸을 화면 아래로 밀어낸다 */}
                <div className="max-md:flex-1">
                    {messages.length === 0
                        ? <p className={cn(TYPO.body2Muted, 'py-6 text-center break-keep')}>아직 주고받은 쪽지가 없어요.</p>
                        : (
                            <ul className="space-y-3">
                                {messages.map((m) => (
                                    <MessageBubble key={m.id} message={m} actions={!m.mine && <ReportButton kind="message" targetId={m.id} />} />
                                ))}
                            </ul>
                        )}
                </div>

                {/*
                  * 입력 칸 — 모바일은 하단 탭 바로 위에 붙어 있다(대화가 길어도 답장 자리가 늘 손 닿는 곳에).
                  * `mt-auto` = 짧은 대화에서도 화면 아래.
                  * `-bottom-7` + `pb-7` = 셸 아래 여백(pb-7)까지 내려와 하단 탭에 닿는다 — 그 틈으로 쪽지가 비치지 않고,
                  * 하단 탭 가운데 솟은 테니스공(16px + ring 4px)은 입력 칸의 아래 여백(28px) 안에 선다. `-mb-7` = 끝까지 내렸을 때의 자리도 같게.
                  */}
                <div className="max-md:sticky max-md:-bottom-7 max-md:mt-auto max-md:-mx-4 max-md:border-t max-md:border-border-subtle max-md:bg-background max-md:px-4 max-md:pt-3 max-md:pb-7 max-md:-mb-7">
                    {closed
                        ? <p className={cn(CARD_BASE, TYPO.body2Muted, 'p-4 break-keep')}>{closed}</p>
                        : <MessageForm key={context.toString()} toUserId={peer.id} draft={draft} />}
                </div>
                <ThreadScrollToEnd lastId={messages.at(-1)?.id ?? null} />
            </div>
            {/* 읽을 것이 있을 때만 — 없으면 액션도 다시 그리기도 돌지 않는다(12-17 3단계) */}
            {unread && lastReceived && <ThreadReadMarker peerId={peer.id} latest={lastReceived.createdAt} />}
        </PageContainer>
    )
}
