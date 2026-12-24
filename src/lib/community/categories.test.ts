import { describe, expect, it } from 'vitest'

import {
    canLinkMatch, categoryTabs, CLUB_POST_CATEGORIES, clubWritableCategories, communityHref, parseCategory, POST_CATEGORIES, POST_CATEGORY_HINT,
    POST_CATEGORY_LABEL, POST_CATEGORY_TAB, postCategoryHint, postCategoryLabel, writableCategories,
} from './categories'

describe('말머리', () => {
    it('다섯 — 자유 · 대타 구함 · 인원 모집 · 건의·요청 · 공지(DB CHECK와 같다)', () => {
        expect(POST_CATEGORIES).toEqual(['free', 'sub', 'recruit', 'request', 'notice'])
        expect(POST_CATEGORIES.map((c) => POST_CATEGORY_LABEL[c])).toEqual(['자유', '대타 구함', '인원 모집', '건의·요청', '공지'])
    })

    it('탭 이름은 두 글자 — 여섯 칸이 좁은 화면 한 줄에 선다', () => {
        for (const c of POST_CATEGORIES) expect(POST_CATEGORY_TAB[c]).toHaveLength(2)
    })

    it('공지는 관리자만 고른다', () => {
        expect(writableCategories(false)).not.toContain('notice')
        expect(writableCategories(true)).toContain('notice')
    })

    it('매칭은 대타 구함 · 인원 모집에만 붙는다', () => {
        expect(POST_CATEGORIES.filter(canLinkMatch)).toEqual(['sub', 'recruit'])
    })

    it('모르는 `?cat=`은 전체', () => {
        expect(parseCategory('sub')).toBe('sub')
        expect(parseCategory('nope')).toBeNull()
        expect(parseCategory(undefined)).toBeNull()
    })
})

describe('클럽 글의 말머리(0153)', () => {
    it('둘뿐 — 일반 · 공지. 공지는 클럽장 · 운영진만 고른다', () => {
        expect(CLUB_POST_CATEGORIES).toEqual(['free', 'notice'])
        expect(clubWritableCategories(false)).toEqual(['free'])
        expect(clubWritableCategories(true)).toEqual(['free', 'notice'])
    })

    it('클럽 안에서는 「자유」가 아니라 「일반」 — 게시판의 이름은 그대로다', () => {
        expect(postCategoryLabel('free', true)).toBe('일반')
        expect(postCategoryLabel('notice', true)).toBe('공지')
        for (const c of POST_CATEGORIES) expect(postCategoryLabel(c, false)).toBe(POST_CATEGORY_LABEL[c])
    })

    it('안내는 누가 읽는지를 말한다 — 게시판의 안내와 다르다', () => {
        expect(postCategoryHint('free', true)).toContain('클럽 회원만')
        expect(postCategoryHint('notice', true)).toContain('알림')
        for (const c of POST_CATEGORIES) expect(postCategoryHint(c, false)).toBe(POST_CATEGORY_HINT[c])
    })
})

describe('목록의 주소', () => {
    it('기본값은 주소에 싣지 않는다', () => {
        expect(communityHref()).toBe('/community')
        expect(communityHref({ category: null, q: '', shown: 20 }, 20)).toBe('/community')
    })

    it('말머리 · 검색어 · 더 보기', () => {
        expect(communityHref({ category: 'sub', q: '토요일', shown: 40 }, 20)).toBe(`/community?cat=sub&q=${encodeURIComponent('토요일')}&n=40`)
    })

    it('탭을 바꿔도 검색어는 남고 더 보기는 처음부터', () => {
        const tabs = categoryTabs('대타')
        expect(tabs.map((t) => t.key)).toEqual(['all', ...POST_CATEGORIES])
        expect(tabs[0].href).toBe(`/community?q=${encodeURIComponent('대타')}`)
        expect(tabs.every((t) => !t.href.includes('n='))).toBe(true)
    })
})
