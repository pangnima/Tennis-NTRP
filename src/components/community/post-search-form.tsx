import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import type { PostCategory } from '@/lib/community/categories'
import { POST_QUERY_MAX } from '@/lib/community/post'

/**
 * 제목 검색 — 주소가 상태다(`?q=`). 자바스크립트 없이 도는 GET 폼이라 말머리(`cat`)는 숨은 칸으로 함께 보낸다.
 * 탭 줄의 오른쪽 자리(`LinkTabs`의 `trailing`)에 선다.
 */
export function PostSearchForm({ category, q }: { category: PostCategory | null; q: string }) {
    return (
        <form action="/community" role="search" className="flex items-center gap-2">
            {category && <input type="hidden" name="cat" value={category} />}
            <label htmlFor="post-search" className="sr-only">제목 검색</label>
            <input
                id="post-search" name="q" type="search" defaultValue={q} maxLength={POST_QUERY_MAX} placeholder="제목 검색"
                className={fieldClass({ size: 'md', className: 'w-40 sm:w-52' })}
            />
            <ActionButton type="submit" size="md" variant="outline">검색</ActionButton>
        </form>
    )
}
