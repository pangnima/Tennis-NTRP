import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { PostForm } from '@/components/community/post-form'
import { clubWritableCategories, writableCategories } from '@/lib/community/categories'
import { fetchPostClubContext, fetchPostMatchOptions } from '@/lib/community/form'
import type { PostInput } from '@/lib/community/post'
import { fetchPost } from '@/lib/queries/community'
import { fetchUserById } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '글 수정' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

type Props = { params: Promise<{ id: string }> }

/**
 * 글 고치기 — 글쓴이만(숨긴 글은 못 고친다). 아니면 그 글로 돌려보낸다.
 * 클럽 글(0153)은 말머리가 「일반 │ 공지」뿐이다 — 공지는 클럽장 · 운영진만 고르고, 이미 공지인 글은 그 칸을 그대로 보인다(자격의 정본은 DB).
 */
export default async function EditPostPage({ params }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const { id } = await params
    const post = await fetchPost(user.id, id)
    if (!post || !post.mine || post.hidden || post.body == null) redirect(`/community/${id}`)

    const [me, matchOptions, club] = await Promise.all([
        fetchUserById(user.id), post.club ? [] : fetchPostMatchOptions(user.id), post.club ? fetchPostClubContext(post.club.id, user.id) : null,
    ])
    if (post.club && !club) redirect(`/community/${id}`)
    const categories = club ? clubWritableCategories(club.officer || post.category === 'notice') : writableCategories(me?.role === 'admin')
    const initial: PostInput = {
        category: post.category, title: post.title, body: post.body, matchId: post.matchId, secret: post.isSecret, password: '',
    }
    // 이미 붙인 매칭이 확정돼 후보에서 빠졌어도 그대로 둘 수 있다(DB도 바꾸지 않은 붙임은 다시 검사하지 않는다)
    const options = post.matchId && !matchOptions.some((o) => o.value === post.matchId)
        ? [{ value: post.matchId, label: '지금 붙인 매칭' }, ...matchOptions]
        : matchOptions
    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="글 수정" />
            <div className={FORM_WIDTH}>
                <PostForm
                    categories={categories} matchOptions={options} initial={initial}
                    edit={{ postId: post.id, wasSecret: post.isSecret }} viewerId={user.id} images={post.images}
                    club={club ? { id: club.id, name: club.name } : undefined}
                />
            </div>
        </PageContainer>
    )
}
