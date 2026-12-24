import { afterEach, describe, expect, it, vi } from 'vitest'

/** 스위치는 빌드 상수다 — 값을 바꾼 뒤 모듈을 새로 읽어 두 본문을 견준다 */
async function load(open: boolean) {
    vi.resetModules()
    vi.stubEnv('NEXT_PUBLIC_CLUBS_OPEN', open ? '1' : '')
    const [{ TERMS_SECTIONS }, { PRIVACY_SECTIONS }] = await Promise.all([import('./terms'), import('./privacy')])
    const text = (sections: typeof TERMS_SECTIONS) => sections.flatMap((s) => [s.title, ...(s.paragraphs ?? []), ...(s.items ?? [])]).join('\n')
    return { terms: text(TERMS_SECTIONS), privacy: text(PRIVACY_SECTIONS), count: TERMS_SECTIONS.length + PRIVACY_SECTIONS.length }
}

afterEach(() => { vi.unstubAllEnvs() })

describe('약관 · 방침의 클럽 조항', () => {
    it('클럽이 닫힌 배포(운영)의 본문은 클럽을 말하지 않는다 — 없는 기능을 약관이 먼저 말하지 않게', async () => {
        const closed = await load(false)
        expect(closed.terms).not.toContain('클럽')
        expect(closed.privacy).not.toContain('클럽')
    })

    it('클럽이 열린 배포에서는 약관 · 방침 모두 클럽을 말한다 — 조의 수는 그대로(항목만 는다)', async () => {
        const [closed, open] = [await load(false), await load(true)]
        expect(open.count).toBe(closed.count)
        expect(open.terms).toContain('클럽장이 클럽을 나가면')
        expect(open.privacy).toContain('그 클럽의 회원에게만 보입니다')
        // 클럽 밖 사람을 「비회원」이라 부르지 않고(그 말은 계정 없는 선수다) 물러난 말을 쓰지 않는다
        for (const line of [...open.terms.split('\n'), ...open.privacy.split('\n')].filter((l) => l.includes('클럽'))) expect(line).not.toMatch(/방장|강퇴/)
    })
})
