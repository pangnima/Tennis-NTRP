import { redirect } from 'next/navigation'

import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { PostForm } from '@/components/community/post-form'
import { parseCategory, writableCategories } from '@/lib/community/categories'
import { fetchPostMatchOptions } from '@/lib/community/form'
import type { PostInput } from '@/lib/community/post'
import { fetchUserById } from '@/lib/queries/users'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: '글쓰기' }

const FORM_WIDTH = 'mx-auto w-full max-w-2xl'

type Props = { searchParams: Promise<{ cat?: string }> }

/** 글쓰기 — 전체 화면 한 장. `?cat=`으로 말머리를 미리 고른다(공지는 관리자만) */
export default async function NewPostPage({ searchParams }: Props) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const [me, matchOptions, params] = await Promise.all([fetchUserById(user.id), fetchPostMatchOptions(user.id), searchParams])
    const categories = writableCategories(me?.role === 'admin')
    const asked = parseCategory(params.cat)
    const initial: PostInput = {
        category: asked && categories.includes(asked) ? asked : 'free',
        title: '', body: '', matchId: null, secret: false, password: '',
    }
    return (
        <PageContainer>
            <PageHeader className={FORM_WIDTH} title="글쓰기" description="회원 누구나 읽습니다. 연락처 같은 개인정보는 적지 마세요" />
            <div className={FORM_WIDTH}>
                <PostForm categories={categories} matchOptions={matchOptions} initial={initial} />
            </div>
        </PageContainer>
    )
}
