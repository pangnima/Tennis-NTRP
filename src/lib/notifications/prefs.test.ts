import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'

import { PUSH_GROUPS, PUSH_GROUP_KEYS, isPushGroupKey, parseMutedGroups, pushGroupNotice, pushGroupOf, visiblePushGroups, withGroupMuted } from './prefs'
import { PUSH_TYPES } from './push'

/** 늘 오는 알림 — 어느 묶음에도 들지 않는다(끄는 스위치가 없다) */
const ALWAYS_ON = [
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
    'match_tomorrow', 'match_settlement', 'match_deleted', 'match_updated', 'match_ended', 'match_confirmed',
    'club_applied', 'club_role',
] as const

describe('PUSH_GROUPS — 받을 알림의 여섯 묶음(0162)', () => {
    it('묶음은 여섯이고 키가 겹치지 않는다', () => {
        expect(PUSH_GROUP_KEYS).toEqual(['comments', 'messages', 'games', 'report', 'friends', 'clubs'])
        expect(new Set(PUSH_GROUP_KEYS).size).toBe(PUSH_GROUPS.length)
    })

    it('묶음의 타입은 모두 휴대폰으로 울리는 타입이고, 한 타입은 한 묶음에만 든다', () => {
        const all = PUSH_GROUPS.flatMap((g) => [...g.types])
        for (const type of all) expect((PUSH_TYPES as readonly string[]).includes(type), type).toBe(true)
        expect(new Set(all).size).toBe(all.length)
    })

    it('휴대폰 알림 24종 = 끌 수 있는 11종 + 늘 오는 13종', () => {
        const grouped = PUSH_TYPES.filter((t) => pushGroupOf(t) !== null)
        const always = PUSH_TYPES.filter((t) => pushGroupOf(t) === null)
        expect(grouped).toHaveLength(11)
        expect([...always].sort()).toEqual([...ALWAYS_ON].sort())
    })

    it('매칭 진행 · 클럽 가입 신청 · 내 자격 변경은 끌 수 없다', () => {
        for (const type of ALWAYS_ON) expect(pushGroupOf(type), type).toBeNull()
        expect(pushGroupOf('match_joined')).toBeNull()
        expect(pushGroupOf('없는 타입')).toBeNull()
    })

    it('클럽 묶음은 클럽별 [알림 끄기](0159)와 같은 범위다 — 새 공지 · 새 매칭', () => {
        expect(PUSH_GROUPS.find((g) => g.key === 'clubs')?.types).toEqual(['club_notice', 'club_match'])
    })

    it('DB notification_push_group(마지막으로 정의한 마이그레이션)과 같은 표다', () => {
        const { sql } = lastDefinition('notification_push_group')
        const body = sql.match(/function public\.notification_push_group[\s\S]*?select case([\s\S]*?)\bend;/)
        expect(body, 'notification_push_group 본문').not.toBeNull()
        const db = [...(body?.[1] ?? '').matchAll(/when p_type in \(([^)]*)\) then '([a-z]+)'/g)]
            .map((m) => ({ key: m[2], types: [...m[1].matchAll(/'([a-z_]+)'/g)].map((t) => t[1]).sort() }))
        expect(db).toEqual(PUSH_GROUPS.map((g) => ({ key: g.key, types: [...g.types].sort() })))
    })

    it('DB의 CHECK · 저장 함수가 받는 키도 같은 여섯이다', () => {
        const { sql } = lastDefinition('set_push_group_muted')
        const lists = [...sql.matchAll(/<@ array\[([^\]]*)\]::text\[\]/g)].map((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((k) => k[1]))
        expect(lists.length).toBeGreaterThanOrEqual(2)
        for (const keys of lists) expect(keys).toEqual([...PUSH_GROUP_KEYS])
    })
})

describe('묶음 키 다루기', () => {
    it('isPushGroupKey — 여섯 키만', () => {
        expect(isPushGroupKey('comments')).toBe(true)
        expect(isPushGroupKey('matches')).toBe(false)
        expect(isPushGroupKey(null)).toBe(false)
        expect(isPushGroupKey(3)).toBe(false)
    })

    it('parseMutedGroups — 모르는 값 · 겹친 값을 버리고 표의 순서로', () => {
        expect(parseMutedGroups(['clubs', 'bogus', 'comments', 'clubs'])).toEqual(['comments', 'clubs'])
        expect(parseMutedGroups(null)).toEqual([])
        expect(parseMutedGroups('comments')).toEqual([])
    })

    it('withGroupMuted — 끄면 더하고 켜면 뺀다(이미 그 상태면 그대로)', () => {
        expect(withGroupMuted([], 'messages', true)).toEqual(['messages'])
        expect(withGroupMuted(['messages'], 'messages', true)).toEqual(['messages'])
        expect(withGroupMuted(['comments', 'messages'], 'comments', false)).toEqual(['messages'])
        expect(withGroupMuted(['messages'], 'comments', false)).toEqual(['messages'])
    })

    it('visiblePushGroups — 클럽이 닫힌 배포에는 「클럽 소식」이 없다', () => {
        expect(visiblePushGroups(true).map((g) => g.key)).toEqual([...PUSH_GROUP_KEYS])
        expect(visiblePushGroups(false).map((g) => g.key)).toEqual(['comments', 'messages', 'games', 'report', 'friends'])
        for (const g of visiblePushGroups(false)) expect(`${g.label} ${g.hint}`).not.toContain('클럽')
    })

    it('pushGroupNotice — 바꾼 뒤의 한 줄', () => {
        expect(pushGroupNotice('comments', true)).toBe('댓글 알림을 받지 않습니다')
        expect(pushGroupNotice('report', false)).toBe('주간 리포트 알림을 받습니다')
    })
})
