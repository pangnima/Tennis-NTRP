import { describe, expect, it } from 'vitest'

import { readRepo } from '@/lib/design/testing/repo-files'
import { NAV_LABEL } from '@/lib/nav-items'

import { CLUBS_GUIDE_ID, GUIDE_FLOWS, GUIDE_OVERVIEW, MENU_GUIDE_ID, MENU_GUIDE_WORDS, PUSH_GUIDE_ID, guideFaq, guideFlows, menuFlow, splitGuideText } from './content'

/** 그려지는 절 전부 — 소개 · 메뉴 찾기(클럽이 열린 판) · 나머지 */
const ALL_FLOWS = [GUIDE_OVERVIEW, menuFlow(true), ...GUIDE_FLOWS]
const flowText = (f: { title: string; summary: string; steps: { title: string; body: string }[] }) => [f.title, f.summary, ...f.steps.flatMap((s) => [s.title, s.body])]

const ALL_TEXT = [
    ...ALL_FLOWS.flatMap(flowText),
    ...guideFaq({ push: true, clubs: true }).flatMap((f) => [f.q, f.a]),
]

/** 바로가기가 가리킬 수 있는 화면 — 로그인 뒤의 실제 주소 + 로그인 없이 열리는 대진표 작성기(`/bracket`) */
const KNOWN_PATHS = new Set(['/matches', '/matches/new', '/record', '/games', '/profile', '/profile/settings', '/ranking', '/community', '/messages', '/bracket', '/clubs'])

describe('사용 가이드 문구', () => {
    it('절 id가 겹치지 않는다(목차 앵커)', () => {
        const ids = ALL_FLOWS.map((f) => f.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('바로가기는 알려진 화면만 가리킨다', () => {
        for (const link of GUIDE_FLOWS.flatMap((f) => f.links ?? [])) expect(KNOWN_PATHS, link.href).toContain(link.href)
    })

    it('버튼 이름의 대괄호는 짝이 맞는다', () => {
        for (const text of ALL_TEXT) expect((text.match(/\[/g) ?? []).length, text).toBe((text.match(/\]/g) ?? []).length)
    })

    it('옛 규칙의 문구가 돌아오지 않는다', () => {
        const joined = ALL_TEXT.join('\n')
        expect(joined).not.toContain('경기일로부터 7일')
        // 0118 — 확정은 되돌릴 수 없다(초대 링크가 닫히는 7일은 별개 규칙)
        expect(joined).not.toMatch(/7일 뒤에 잠|\[확정 취소\]/)
        // 0133 — 매칭의 자동 확정은 경기 종료 + 24시간 고정이다. 「고치면 다시 24시간」은 매칭에는 없는 규칙이 됐다
        expect(joined).not.toMatch(/다시 24시간을 셉니다/)
        expect(joined).toContain('고쳐도 늦춰지지 않으며')
        // 0134 — 빠진 사람이 든 예정 게임은 지워진다(스코어 있는 게임만 남는다). 0135 — 경기가 끝나면 확정 시각을 알림으로
        expect(joined).toContain('예정 게임(스코어 없음)은 함께 지워지니')
        expect(joined).toContain('경기가 끝나면 알림으로도 알려 드립니다')
        // 12-15 — 자동 대진표의 포/백(같은 짝 다시 = 반대 · 혼복 4명 = 같은 짝 두 게임, 여자 포 먼저)
        expect(joined).toContain('같은 짝을 다시 만나면 포·백을 바꿔 줍니다')
        expect(joined).toContain('같은 짝으로 두 게임(여자 포 → 남자 포)')
        expect(joined).not.toMatch(/\[⇄\]|\[⇅\]/) // 자리 바꾸기 화살표는 PC 표(⇄)와 모바일 카드(⇅)가 다르다
        expect(joined).not.toMatch(/수락|강퇴|\d경기/) // 금지어 · 세는 단위는 「게임」
    })

    it('휴대폰 알림을 켤 수 없는 배포(출시 전 운영)에서는 그 절과 질문을 가린다', () => {
        expect(guideFlows({ push: true }).map((f) => f.id)).toContain(PUSH_GUIDE_ID)
        expect(guideFlows({ push: false }).map((f) => f.id)).not.toContain(PUSH_GUIDE_ID)
        const hidden = guideFaq({ push: false }).flatMap((f) => [f.q, f.a]).join('\n')
        expect(hidden).not.toMatch(/휴대폰 알림|이 기기 알림|앱 설치|홈 화면에 추가/)
        expect(guideFaq({ push: true }).length).toBeGreaterThan(guideFaq({ push: false }).length)
    })
})

describe('「메뉴 찾기」 절(12-27)', () => {
    it('소개 바로 다음에 선다 — 켜고 끄는 절과 상관없이', () => {
        expect(guideFlows({ push: false })[0].id).toBe(MENU_GUIDE_ID)
        expect(guideFlows({ push: true, clubs: true })[0].id).toBe(MENU_GUIDE_ID)
    })

    it('칸 이름은 메뉴의 단일 출처(`nav-items`)와 같다', () => {
        const text = flowText(menuFlow(true)).join('\n')
        for (const label of [NAV_LABEL.home, NAV_LABEL.matchesTab, NAV_LABEL.group, NAV_LABEL.records, NAV_LABEL.messages, NAV_LABEL.stats, NAV_LABEL.games, NAV_LABEL.ranking, NAV_LABEL.friends, NAV_LABEL.community, NAV_LABEL.bracket, NAV_LABEL.weekly, NAV_LABEL.guide]) {
            expect(text, label).toContain(label)
        }
    })

    it('「클럽」은 클럽이 열린 배포에서만 선다', () => {
        expect(flowText(menuFlow(true)).join('\n')).toContain(NAV_LABEL.clubs)
        expect(flowText(menuFlow(false)).join('\n')).not.toContain(NAV_LABEL.clubs)
    })

    it('`NAV_LABEL`에 없는 이름은 그 화면의 글자와 같다 — 화면이 이름을 바꾸면 가이드도 고친다', () => {
        const hub = readRepo('src/components/common/profile-hub-body.tsx')
        for (const word of Object.values(MENU_GUIDE_WORDS.hub)) expect(hub, `내 허브의 「${word}」`).toContain(`'${word}'`)
        const sheet = readRepo('src/components/common/record-tab.tsx')
        for (const word of Object.values(MENU_GUIDE_WORDS.sheet)) expect(sheet, `기록 시트의 「${word}」`).toContain(`"${word}"`)
    })
})

describe('클럽이 닫힌 배포', () => {
    it('「클럽」 절과 질문을 가린다 — 켜면 선다', () => {
        expect(guideFlows({ push: true }).map((f) => f.id)).not.toContain(CLUBS_GUIDE_ID)
        expect(guideFlows({ push: false, clubs: true }).map((f) => f.id)).toContain(CLUBS_GUIDE_ID)
        const closed = [...guideFlows({ push: true }).flatMap((f) => [f.title, f.summary, ...f.steps.map((s) => s.body)]), ...guideFaq({ push: true }).flatMap((f) => [f.q, f.a])].join('\n')
        expect(closed).not.toContain('클럽')
        expect(guideFaq({ push: true, clubs: true }).length).toBeGreaterThan(guideFaq({ push: true }).length)
    })

    it('클럽 절의 말 — 클럽 밖 사람을 비회원이라 부르지 않고, 방장 · 강퇴 · 탈퇴를 쓰지 않는다', () => {
        const flow = GUIDE_FLOWS.find((f) => f.id === CLUBS_GUIDE_ID)
        const text = [flow?.summary, ...(flow?.steps.map((s) => s.body) ?? [])].join('\n')
        expect(text).not.toMatch(/비회원|방장|강퇴|탈퇴|수락/)
    })
})

describe('splitGuideText', () => {
    it('대괄호 부분만 버튼 이름으로 나눈다', () => {
        expect(splitGuideText('목록에서 [참가 신청]을 누르고 [승인]')).toEqual([
            { text: '목록에서 ', ui: false },
            { text: '참가 신청', ui: true },
            { text: '을 누르고 ', ui: false },
            { text: '승인', ui: true },
        ])
    })

    it('버튼 이름이 없으면 한 덩어리', () => {
        expect(splitGuideText('그냥 문장')).toEqual([{ text: '그냥 문장', ui: false }])
    })
})
