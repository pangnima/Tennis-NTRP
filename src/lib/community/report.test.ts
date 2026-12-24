import { describe, expect, it } from 'vitest'

import { parseReportStatus, REPORT_KIND_LABEL, REPORT_KINDS, REPORT_NOTE_MAX, REPORT_REASONS, REPORT_REASON_LABEL, reportActions, reportAuthorLine, reportOpenLink, validateReport } from './report'

describe('신고', () => {
    it('사유 다섯(DB CHECK와 같다) — 전부 이름이 있다', () => {
        expect(REPORT_REASONS).toEqual(['spam', 'abuse', 'sexual', 'privacy', 'etc'])
        for (const r of REPORT_REASONS) expect(REPORT_REASON_LABEL[r]).not.toBe('')
    })

    it('사유는 필수, 내용은 300자까지', () => {
        expect(validateReport('spam', '')).toBeNull()
        expect(validateReport('', '')).not.toBeNull()
        expect(validateReport('nope', '')).not.toBeNull()
        expect(validateReport('etc', 'a'.repeat(REPORT_NOTE_MAX + 1))).not.toBeNull()
    })

    it('상태마다 할 수 있는 일', () => {
        expect(reportActions('open')).toEqual(['hide', 'dismiss'])
        expect(reportActions('hidden')).toEqual(['restore'])
        expect(reportActions('dismissed')).toEqual(['hide'])
    })

    it('모르는 `?status=`는 새 신고', () => {
        expect(parseReportStatus('hidden')).toBe('hidden')
        expect(parseReportStatus('x')).toBe('open')
    })

    it('대상 넷(DB CHECK와 같다, 0154) — 전부 이름이 있다', () => {
        expect(REPORT_KINDS).toEqual(['post', 'post_comment', 'message', 'club'])
        for (const k of REPORT_KINDS) expect(REPORT_KIND_LABEL[k]).not.toBe('')
    })

    it('스냅샷 위의 한 줄 — 클럽은 「클럽장」, 클럽 글 · 댓글은 어느 클럽의 것인지', () => {
        expect(reportAuthorLine('post', { authorNickname: '닉', authorName: '홍길동' })).toBe('쓴 사람 닉 · 홍길동')
        expect(reportAuthorLine('message', {})).toBe('쓴 사람 알 수 없음')
        expect(reportAuthorLine('club', { authorNickname: '닉', authorName: '홍길동' })).toBe('클럽장 닉 · 홍길동')
        expect(reportAuthorLine('post_comment', { clubName: '새벽 클럽', authorNickname: '닉' })).toBe('클럽 「새벽 클럽」 · 쓴 사람 닉')
    })

    it('[열기] 링크 — 클럽은 클럽 화면, 게시판 글은 그 글, 클럽 글 · 쪽지는 없다', () => {
        expect(reportOpenLink('club', { clubId: 'c1' })).toEqual({ href: '/clubs/c1', label: '클럽 열기' })
        expect(reportOpenLink('post', { postId: 'p1' })).toEqual({ href: '/community/p1', label: '글 열기' })
        expect(reportOpenLink('post_comment', { postId: 'p1' })).toEqual({ href: '/community/p1', label: '글 열기' })
        expect(reportOpenLink('post', { postId: 'p1', clubId: 'c1', clubName: '새벽 클럽' })).toBeNull()
        expect(reportOpenLink('message', {})).toBeNull()
    })
})
