/**
 * 커뮤니티의 말머리(0126) — DB `posts.category` CHECK와 1:1.
 * 다섯: 자유 · 대타 구함 · 인원 모집 · 건의·요청 + 공지(관리자만). 화면의 말은 이 표 하나에서 읽는다.
 */
export const POST_CATEGORIES = ['free', 'sub', 'recruit', 'request', 'notice'] as const
export type PostCategory = (typeof POST_CATEGORIES)[number]

export const POST_CATEGORY_LABEL: Record<PostCategory, string> = {
    free: '자유',
    sub: '대타 구함',
    recruit: '인원 모집',
    request: '건의·요청',
    notice: '공지',
}

/** 탭의 짧은 이름 — 여섯 칸이 좁은 화면(390px) 한 줄에 들어가야 한다 */
export const POST_CATEGORY_TAB: Record<PostCategory, string> = {
    free: '자유',
    sub: '대타',
    recruit: '모집',
    request: '건의',
    notice: '공지',
}

/** 글쓰기 폼의 한 줄 안내 — 말머리가 무엇을 적는 곳인지 */
export const POST_CATEGORY_HINT: Record<PostCategory, string> = {
    free: '테니스 이야기를 자유롭게 적습니다.',
    sub: '빠지는 자리를 채울 사람을 구합니다. 내 매칭을 붙이면 글에서 바로 참가할 수 있습니다.',
    recruit: '함께 칠 사람을 모읍니다. 내 매칭을 붙이면 글에서 바로 참가할 수 있습니다.',
    request: '서비스에 바라는 점, 고쳐 줬으면 하는 점을 적습니다.',
    notice: '운영자가 알리는 글입니다. 목록 맨 위에 고정됩니다.',
}

/**
 * 클럽 글의 말머리(0153) — 둘뿐이다: 일반(DB `free`) · 공지(`notice`, 클럽장 · 운영진만). DB `posts_club_plain_check`의 거울.
 * 값은 게시판과 같아도 클럽 안에서는 「자유」가 아니라 **「일반」**이라 부른다 — 이름은 `postCategoryLabel` 하나에서 읽는다.
 */
export const CLUB_POST_CATEGORIES = ['free', 'notice'] as const satisfies ReadonlyArray<PostCategory>

const CLUB_POST_CATEGORY_HINT: Record<(typeof CLUB_POST_CATEGORIES)[number], string> = {
    free: '클럽 회원만 읽습니다. 클럽 밖 회원에게는 보이지 않습니다.',
    notice: '클럽 회원 모두에게 알림이 갑니다. 클럽의 글 탭 맨 위에 고정됩니다.',
}

/** 클럽 글쓰기에서 고를 수 있는 말머리 — 공지는 클럽장 · 운영진에게만 보인다 */
export function clubWritableCategories(canNotice: boolean): PostCategory[] {
    return CLUB_POST_CATEGORIES.filter((c) => c !== 'notice' || canNotice)
}

/** 말머리의 이름 — 클럽 글의 `free`만 「일반」이고 나머지는 게시판과 같다 */
export function postCategoryLabel(category: PostCategory, inClub: boolean): string {
    return inClub && category === 'free' ? '일반' : POST_CATEGORY_LABEL[category]
}

/** 글쓰기 폼의 한 줄 안내 — 클럽 글은 누가 읽는지를 말한다 */
export function postCategoryHint(category: PostCategory, inClub: boolean): string {
    return inClub && (category === 'free' || category === 'notice') ? CLUB_POST_CATEGORY_HINT[category] : POST_CATEGORY_HINT[category]
}

/** 매칭을 붙일 수 있는 말머리 — DB `posts_match_category_check`의 거울 */
export const MATCH_LINK_CATEGORIES: ReadonlyArray<PostCategory> = ['sub', 'recruit']

export function canLinkMatch(category: PostCategory): boolean {
    return MATCH_LINK_CATEGORIES.includes(category)
}

/** 주소의 `?cat=` — 모르는 값은 null(= 전체) */
export function parseCategory(raw: string | undefined | null): PostCategory | null {
    return POST_CATEGORIES.find((c) => c === raw) ?? null
}

/** 글쓰기에서 고를 수 있는 말머리 — 공지는 관리자에게만 보인다 */
export function writableCategories(isAdmin: boolean): PostCategory[] {
    return POST_CATEGORIES.filter((c) => c !== 'notice' || isAdmin)
}

export type CommunityFilter = { category: PostCategory | null; q: string; shown: number }

/** 목록의 주소 — 기본값(전체 · 검색 없음 · 첫 쪽)은 주소에 싣지 않는다 */
export function communityHref(filter: Partial<CommunityFilter> = {}, pageSize = 0): string {
    const params = new URLSearchParams()
    if (filter.category) params.set('cat', filter.category)
    if (filter.q) params.set('q', filter.q)
    if (filter.shown && filter.shown > pageSize) params.set('n', String(filter.shown))
    const query = params.toString()
    return query ? `/community?${query}` : '/community'
}

/** 말머리 탭 — 「전체」 + 다섯. 탭을 바꾸면 검색어는 지킨다(더 보기는 처음부터) */
export function categoryTabs(q: string): { key: string; label: string; href: string }[] {
    return [
        { key: 'all', label: '전체', href: communityHref({ q }) },
        ...POST_CATEGORIES.map((c) => ({ key: c, label: POST_CATEGORY_TAB[c], href: communityHref({ category: c, q }) })),
    ]
}
