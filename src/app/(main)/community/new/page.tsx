import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { PostForm } from '@/components/community/post-form'
import { clubHref } from '@/lib/clubs/club'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import { clubWritableCategories, parseCategory, writableCategories } from '@/lib/community/categories'
import { fetchPostClubContext, fetchPostMatchOptions } from '@/lib/community/form'
import type { PostInput } from '@/lib/community/post'
import { fetchUserById } from '@/lib/queries/users'
import { getViewer } from '@/lib/auth/viewer'

export const metadata = { title: '글쓰기' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

type Props = { searchParams: Promise<{ cat?: string; club?: string }> }

/**
 * 글쓰기 — 전체 화면 한 장. `?cat=`으로 말머리를 미리 고른다(공지는 관리자만).
 * `?club=<id>` — 클럽의 글 탭 [글쓰기]로 온 길이다(0153). 내가 그 클럽의 회원일 때만 클럽 글 폼이 선다(말머리 「일반 │ 공지」 — 공지는 클럽장 · 운영진만,
 * 공개 범위 · 매칭 붙이기 없음). 회원이 아니면 그 클럽 화면으로 보낸다. 스위치가 꺼진 배포에서는 꼬리를 읽지 않는다.
 */
export default async function NewPostPage({ searchParams }: Props) {
    const user = await getViewer()
    if (!user) redirect('/login')

    const params = await searchParams
    const clubId = CLUBS_OPEN && typeof params.club === 'string' && params.club ? params.club : null
    const [me, matchOptions, club] = await Promise.all([
        fetchUserById(user.id), clubId ? [] : fetchPostMatchOptions(user.id), clubId ? fetchPostClubContext(clubId, user.id) : null,
    ])
    if (clubId && !club) redirect(clubHref(clubId))

    const categories = club ? clubWritableCategories(club.officer) : writableCategories(me?.role === 'admin')
    const asked = parseCategory(params.cat)
    const initial: PostInput = {
        category: asked && categories.includes(asked) ? asked : 'free',
        title: '', body: '', matchId: null, secret: false, password: '',
    }
    return (
        <PageContainer>
            <PageHeader
                className={FORM_WIDTH} title={club ? '클럽 글쓰기' : '글쓰기'}
                description={club
                    ? `${club.name}의 글입니다. 클럽 회원만 읽습니다. 연락처 같은 개인정보는 적지 마세요`
                    : '회원 누구나 읽습니다. 연락처 같은 개인정보는 적지 마세요'}
            />
            <div className={FORM_WIDTH}>
                <PostForm
                    categories={categories} matchOptions={matchOptions} initial={initial} viewerId={user.id}
                    club={club ? { id: club.id, name: club.name } : undefined}
                />
            </div>
        </PageContainer>
    )
}
