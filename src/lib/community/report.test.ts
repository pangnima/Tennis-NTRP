import { describe, expect, it } from 'vitest'

import { parseReportStatus, REPORT_NOTE_MAX, REPORT_REASONS, REPORT_REASON_LABEL, reportActions, validateReport } from './report'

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
})
