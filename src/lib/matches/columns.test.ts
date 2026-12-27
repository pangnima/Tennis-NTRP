import { describe, expect, it } from 'vitest'

import { listRepo, readRepo } from '@/lib/design/testing/repo-files'
import { MATCH_BASE_COLUMNS, MATCH_NOTES_BATCH, MATCH_PRIVATE_COLUMNS } from './columns'

/**
 * 매칭의 칸 지킴이(0163 · 0164) — `matches.notes`는 컬럼 권한으로 닫혀 있다. `select('*')`나 닫힌 칸을 읽는 조회는
 * **권한 오류로 0줄**이 되어 화면에서는 「없는 매칭」처럼 조용히 비어 보인다. 그래서 읽는 칸을 한 표에 두고 여기서 대조한다.
 * 실패하면: 매칭에 칸을 더했다 → 마이그레이션에 `grant select (새 칸) …`을 적고 `MATCH_BASE_COLUMNS`에 더한다(닫아 둘 칸이면 `MATCH_PRIVATE_COLUMNS`).
 */

const columns = MATCH_BASE_COLUMNS.split(',').map((c) => c.trim())

/** 생성 타입의 `matches` 블록 — 행의 칸과 계산 칸(`*`에도 실리지 않는 함수 칸) */
function generatedMatchColumns(): { row: string[]; computed: string[] } {
    const text = readRepo('src/types/supabase.generated.ts')
    const block = text.slice(text.indexOf('\n      matches: {'))
    const row = block.slice(block.indexOf('Row: {') + 6, block.indexOf('}'))
    const computed = block.slice(block.indexOf('ComputedFields:') + 15, block.indexOf('Insert: {'))
    return {
        row: [...row.matchAll(/^\s+([a-z_0-9]+)\??:/gm)].map((m) => m[1]),
        computed: [...computed.matchAll(/"([a-z_0-9]+)"/g)].map((m) => m[1]),
    }
}

describe('매칭을 읽는 칸 = 테이블의 칸 − 닫힌 칸', () => {
    const { row, computed } = generatedMatchColumns()
    const stored = row.filter((c) => !computed.includes(c))

    it('생성 타입을 읽었다', () => {
        expect(stored.length).toBeGreaterThan(15)
        expect(stored).toContain('notes')
    })

    it('MATCH_BASE_COLUMNS는 닫힌 칸을 뺀 전부다 — 칸을 더하면 grant와 이 목록을 함께 고친다', () => {
        const closed: readonly string[] = MATCH_PRIVATE_COLUMNS
        expect([...columns].sort()).toEqual(stored.filter((c) => !closed.includes(c)).sort())
    })

    it('0164가 여는 칸과 같다', () => {
        const sql = readRepo('supabase/migrations/0164_match_notes_private.sql').replace(/--[^\n]*/g, '')
        const granted = /grant\s+select\s*\(([^)]*)\)\s*on\s+public\.matches\s+to\s+authenticated/.exec(sql)?.[1] ?? ''
        expect(granted.split(',').map((c) => c.trim()).sort()).toEqual([...columns].sort())
    })

    it('메모를 읽는 묶음 크기는 DB의 상한과 같다', () => {
        const sql = readRepo('supabase/migrations/0163_match_notes_rpc.sql')
        expect(sql).toContain(`p_match_ids[1:${MATCH_NOTES_BATCH}]`)
    })
})

describe('매칭을 `*`로 읽지 않는다 — 권한 오류가 조용히 0줄이 된다', () => {
    const SOURCES = listRepo('src', (f) => /\.(ts|tsx)$/.test(f) && !f.includes('.test.') && !f.endsWith('supabase.generated.ts'))

    /** 괄호로 묶인 임베드(`club:clubs(name)` · `match_members(count)`)를 걷어 낸 맨 위 칸 목록 */
    const topLevel = (literal: string): string => {
        let out = literal
        for (let prev = ''; prev !== out;) { prev = out; out = out.replace(/\([^()]*\)/g, '') }
        return out
    }

    /** 조회의 select 인자를 글자로 — 상수면 같은 파일의 정의를 따라간다 */
    function selectLiterals(src: string): string[] {
        return [...src.matchAll(/from\('matches'\)\s*\.select\(\s*([^\n]*)/g)].map((m) => {
            const arg = m[1]
            if (/^['"`]/.test(arg)) return arg
            const name = /^[A-Za-z_0-9]+/.exec(arg)?.[0] ?? ''
            if (name === 'MATCH_BASE_COLUMNS') return `'${MATCH_BASE_COLUMNS}'`
            return new RegExp(`const ${name}\\s*=\\s*([^\\n]*)`).exec(src)?.[1] ?? `?${name}`
        })
    }

    it('`from(\'matches\')`의 select는 칸을 적는다(상수면 MATCH_BASE_COLUMNS에서 만든다)', () => {
        const found: string[] = []
        const bad: string[] = []
        for (const file of SOURCES) {
            const src = readRepo(file)
            for (const literal of selectLiterals(src)) {
                found.push(file)
                const body = topLevel(literal.replace('${MATCH_BASE_COLUMNS}', ''))
                const closed = MATCH_PRIVATE_COLUMNS.some((c) => new RegExp(`\\b${c}\\b`).test(body))
                if (literal.startsWith('?') || body.includes('*') || body.includes('${') || closed) bad.push(`${file}: ${literal.slice(0, 80)}`)
            }
        }
        expect(found.length, '매칭 조회를 찾지 못했다 — 검사식이 낡았다').toBeGreaterThan(5)
        expect(bad).toEqual([])
    })

    it('다른 테이블의 조회가 매칭을 `matches(*)`로 임베드하지 않는다', () => {
        const bad = SOURCES.filter((file) => /matches(?:![a-z_0-9]+)?\(\s*\*/.test(readRepo(file)))
        expect(bad).toEqual([])
    })
})
