import { describe, expect, it } from 'vitest'

import { parseQuery, parseShown, POST_BODY_MAX, POST_TITLE_MAX, POSTS_PAGE, titlePattern, validatePost, type PostInput } from './post'

const base: PostInput = { category: 'free', title: '제목', body: '내용', matchId: null, secret: false, password: '' }

describe('글 입력 검사 — DB create_post · update_post의 거울', () => {
    it('제목 1~60자 · 내용 1~4,000자', () => {
        expect(validatePost(base)).toBeNull()
        expect(validatePost({ ...base, title: '  ' })).toContain('제목')
        expect(validatePost({ ...base, title: 'a'.repeat(POST_TITLE_MAX + 1) })).toContain('제목')
        expect(validatePost({ ...base, body: '' })).toContain('내용')
        expect(validatePost({ ...base, body: 'a'.repeat(POST_BODY_MAX + 1) })).toContain('내용')
    })

    it('매칭은 대타 구함 · 인원 모집에만', () => {
        expect(validatePost({ ...base, matchId: 'm1' })).toContain('매칭')
        expect(validatePost({ ...base, category: 'sub', matchId: 'm1' })).toBeNull()
        expect(validatePost({ ...base, category: 'recruit', matchId: 'm1' })).toBeNull()
    })

    it('비밀글은 비밀번호 4~20자 — 공지는 비밀글이 될 수 없다', () => {
        expect(validatePost({ ...base, secret: true, password: '' })).not.toBeNull()
        expect(validatePost({ ...base, secret: true, password: '123' })).not.toBeNull()
        expect(validatePost({ ...base, secret: true, password: '1234' })).toBeNull()
        expect(validatePost({ ...base, category: 'notice', secret: true, password: '1234' })).toContain('공지')
    })

    it('이미 비밀글이면 비밀번호를 비워 둘 수 있다(지금 것을 그대로) — 적었으면 검사한다', () => {
        expect(validatePost({ ...base, secret: true, password: '' }, true)).toBeNull()
        expect(validatePost({ ...base, secret: true, password: '12' }, true)).not.toBeNull()
    })
})

describe('목록의 주소 값', () => {
    it('`?n=`은 한 쪽~상한 사이', () => {
        expect(parseShown(undefined)).toBe(POSTS_PAGE)
        expect(parseShown('abc')).toBe(POSTS_PAGE)
        expect(parseShown('5')).toBe(POSTS_PAGE)
        expect(parseShown('40')).toBe(40)
        expect(parseShown('999999')).toBe(1000)
    })

    it('`?q=`은 공백을 떼고 40자로 자른다', () => {
        expect(parseQuery('  대타  ')).toBe('대타')
        expect(parseQuery('a'.repeat(100))).toHaveLength(40)
        expect(parseQuery(undefined)).toBe('')
    })

    it('검색어의 %·_·\\는 글자 그대로 찾는다', () => {
        expect(titlePattern('대타')).toBe('%대타%')
        expect(titlePattern('50%_a\\')).toBe('%50\\%\\_a\\\\%')
    })
})

describe('parseQuery — 글자가 아닌 값(12-24)', () => {
    it('같은 키가 두 번 와 배열이면 검색어 없음', () => {
        expect(parseQuery(['a', 'b'])).toBe('')
        expect(parseQuery(' 대타 ')).toBe('대타')
    })
})
