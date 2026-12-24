/**
 * 커뮤니티 글(0126) — 타입 · 길이 규칙 · 입력 검사. DB `create_post`·`update_post`의 거울.
 * 글은 둘로 나뉘어 저장된다: 목록에 보이는 부분(제목까지)과 본문. **비밀글**은 비밀번호를 맞히기 전까지 본문이 오지 않는다(`body === null`).
 */
import { canLinkMatch, type PostCategory } from '@/lib/community/categories'
import type { PostImage } from '@/lib/community/post-images'
import { validateMatchPassword } from '@/lib/matches/password'

export const POST_TITLE_MAX = 60
export const POST_BODY_MAX = 4000
/** 목록이 처음 그리는 글 수 — [더 보기]가 이만큼씩 늘린다(`?n=`) */
export const POSTS_PAGE = 20
export const POSTS_SHOWN_MAX = 1000
/** 「전체」 탭 맨 위에 고정하는 공지 수 — 지난 공지는 「공지」 탭에 있다 */
export const PINNED_NOTICES = 3
/** 검색어 길이 — 넘치면 자른다 */
export const POST_QUERY_MAX = 40

/** 글·댓글의 쓴 사람 — `label`은 서버가 가린 「닉네임(김*수)」다(함께 친 적 없는 사람에게 보이는 자리) */
export type PostAuthor = {
    id: string; label: string; nickname: string; profileImage?: string; deleted: boolean
    /** 쪽지를 받는 회원인가 — 아니면 [쪽지]·「쪽지 보내기」를 그리지 않는다(탈퇴한 회원도 false) */
    messageOpen: boolean
}

/** 클럽 글의 꼬리표(0153) — 그 클럽 회원에게만 오는 글이라 이름도 함께 온다 */
export type PostClub = { id: string; name: string }

export type PostListItem = {
    id: string
    category: PostCategory
    /** 클럽 글이면 그 클럽 — null = 커뮤니티 게시판의 글 */
    club: PostClub | null
    title: string
    isSecret: boolean
    /** 연결한 매칭 — 목록에는 「매칭」 칩만 선다 */
    matchId: string | null
    commentCount: number
    /** 붙인 사진 수(0142) — 목록에는 사진 아이콘만 선다 */
    imageCount: number
    /** 운영자가 숨긴 글 — 글쓴이에게만 온다 */
    hidden: boolean
    /** 탈퇴로 행이 정리된 경우는 없다(익명화되어 남는다) — null은 드문 방어값 */
    author: PostAuthor | null
    mine: boolean
    createdAt: string
    updatedAt: string | null
}

/** 글 한 건 — `body === null`이면 잠긴 비밀글(제목까지만 보인다) */
/** `images` — 붙인 사진(서명 주소). 잠긴 비밀글은 본문처럼 오지 않는다 */
export type PostDetail = PostListItem & { body: string | null; images: PostImage[] }

/** `parentId` — null = 원댓글, 값 = 그 원댓글의 답글(한 단계뿐, 0141) */
export type PostComment = { id: string; body: string; hidden: boolean; author: PostAuthor | null; createdAt: string; parentId: string | null }

export type PostInput = {
    category: PostCategory
    title: string
    body: string
    matchId: string | null
    secret: boolean
    /** 비밀글의 비밀번호 — 수정에서 비밀글을 그대로 둘 때는 비우면 지금 것을 쓴다 */
    password: string
}

/** 틀리면 이유, 맞으면 null. `passwordOptional` = 이미 비밀글인 글을 고칠 때 */
export function validatePost(input: PostInput, passwordOptional = false): string | null {
    const title = input.title.trim()
    const body = input.body.trim()
    if (title.length === 0) return '제목을 적어 주세요.'
    if (title.length > POST_TITLE_MAX) return `제목은 ${POST_TITLE_MAX}자까지 적을 수 있습니다.`
    if (body.length === 0) return '내용을 적어 주세요.'
    if (body.length > POST_BODY_MAX) return `내용은 ${POST_BODY_MAX.toLocaleString('ko-KR')}자까지 적을 수 있습니다.`
    if (input.matchId && !canLinkMatch(input.category)) return '매칭은 「대타 구함」·「인원 모집」 글에만 붙일 수 있습니다.'
    if (input.category === 'notice' && input.secret) return '공지는 비밀글로 쓸 수 없습니다.'
    if (!input.secret || (passwordOptional && !input.password)) return null
    return validateMatchPassword(input.password)
}

/** 주소의 `?n=` — 한 쪽~상한 사이로 자른다 */
export function parseShown(raw: string | undefined | null, page = POSTS_PAGE, max = POSTS_SHOWN_MAX): number {
    const n = Number(raw)
    if (!Number.isInteger(n) || n < page) return page
    return Math.min(n, max)
}

/** 주소의 `?q=` — 앞뒤 공백을 떼고 길이를 자른다 */
export function parseQuery(raw: string | string[] | undefined | null): string {
    // 같은 키가 두 번 오면(`?q=a&q=b`) 배열이다 — 글자가 아니면 검색어 없음
    return (typeof raw === 'string' ? raw : '').trim().slice(0, POST_QUERY_MAX)
}

/** `ilike` 패턴 — 검색어 안의 `%`·`_`·`\`는 글자 그대로 찾는다 */
export function titlePattern(q: string): string {
    return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}
