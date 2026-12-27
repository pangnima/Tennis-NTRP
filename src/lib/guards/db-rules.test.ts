import { describe, expect, it } from 'vitest'

import { generatedNames, listRepo, MIGRATIONS, readRepo, sqlCode } from '@/lib/design/testing/repo-files'

/**
 * 마이그레이션 지킴이(12-17) — CLAUDE.md 「DB 스키마」·「Supabase」의 규칙을 새 마이그레이션마다 본다.
 * 대상은 재구축(0096) 이후의 `supabase/migrations/0NNN_*.sql`이다 — `archive/`는 그 앞의 기록이다.
 * 실패하면 마이그레이션을 고치고(아직 적용 전이면) 롤백 스모크를 다시 돌린다. 이미 적용했으면 다음 번호로 바로잡는다.
 */

type FnEvent = { name: string; file: string; trigger: boolean; drop: boolean; at: number }

/** 한 파일 안의 함수 만들기·지우기(나온 순서대로) */
function functionEvents(file: string): FnEvent[] {
    const code = sqlCode(readRepo(file))
    const made = [...code.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?([a-z_0-9]+)"?\s*\([^)]*\)\s*returns\s+(?:setof\s+)?(\w+)/g)]
        .map((m) => ({ name: m[1], file, trigger: m[2] === 'trigger', drop: false, at: m.index ?? 0 }))
    const dropped = [...code.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?([^;]+);/g)].flatMap((m) =>
        [...m[1].matchAll(/(?:public\.)?([a-z_0-9]+)\s*\(/g)].map((n) => ({ name: n[1], file, trigger: false, drop: true, at: m.index ?? 0 })))
    return [...made, ...dropped].sort((a, b) => a.at - b.at)
}

const ARCHIVE = listRepo('supabase/migrations/archive', (f) => f.endsWith('.sql'))

describe('새 함수는 권한을 닫고 search_path를 묶는다(CLAUDE.md 「DB 스키마」)', () => {
    // 처음 만든 마이그레이션만 본다 — `create or replace`로 다시 정의하면 권한은 그대로 남는다
    const firstMade = new Map<string, FnEvent>()
    for (const file of [...ARCHIVE, ...MIGRATIONS]) {
        for (const e of functionEvents(file)) if (!e.drop && !firstMade.has(e.name)) firstMade.set(e.name, e)
    }
    const fresh = [...firstMade.values()].filter((e) => MIGRATIONS.includes(e.file) && !e.trigger)

    it('같은 파일에 `revoke … from public`이 있다 — 기본 권한(PUBLIC 실행)이 anon까지 열어 둔다', () => {
        const open = fresh.filter((e) => !new RegExp(`revoke\\s+(?:all|execute)[^;]*\\b${e.name}\\b[^;]*from[^;]*\\bpublic\\b`).test(sqlCode(readRepo(e.file))))
        expect(fresh.length, '읽은 새 함수 수 — 0이면 파서가 고장 났다').toBeGreaterThan(50)
        expect(open.map((e) => `${e.file}: ${e.name}`)).toEqual([])
    })

    it('정의에 `set search_path`가 있다', () => {
        const loose = [...MIGRATIONS].flatMap((file) => {
            const code = sqlCode(readRepo(file))
            return [...code.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z_0-9]+)\s*\([^)]*\)\s*returns\s+(?:setof\s+)?(\w+)([\s\S]*?)\$(\w*)\$/g)].flatMap((m) => {
                if (m[2] === 'trigger') return []
                const end = code.indexOf(`$${m[4]}$`, (m.index ?? 0) + m[0].length)
                const definition = m[3] + code.slice(end, end + 300)
                return /set\s+search_path/.test(definition) ? [] : [`${file}: ${m[1]}`]
            })
        })
        expect(loose).toEqual([])
    })
})

describe('RLS 정책은 auth.uid()를 한 번만 부른다(CLAUDE.md 「Supabase」)', () => {
    it('정책식의 auth.uid()는 (select auth.uid())로 감싼다 — 감싸지 않으면 행마다 다시 부른다', () => {
        const policies = MIGRATIONS.flatMap((file) => [...sqlCode(readRepo(file)).matchAll(/create\s+policy[^;]*;/g)].map((m) => ({ file, m })))
        expect(policies.length, '읽은 정책 수').toBeGreaterThan(10)
        const raw = MIGRATIONS.flatMap((file) => [...sqlCode(readRepo(file)).matchAll(/create\s+policy[^;]*;/g)]
            .filter((m) => /(?<!select\s)auth\.uid\(\)/.test(m[0]))
            .map((m) => `${file}: ${m[0].slice(0, 60)}`))
        expect(raw).toEqual([])
    })
})

describe('생성 타입이 DB를 따라온다(CLAUDE.md 「작업 완료 후 체크리스트」)', () => {
    /** 예외 — 생성기가 내보내지 않는 함수. 지금은 없다(두 벌 오버로드는 `generatedNames`가 읽는다 — `throttle_hit`의 예외를 12-24에 걷었다) */
    const ALLOW: Record<string, string> = {}

    it('살아 있는 함수(트리거 제외)마다 supabase.generated.ts에 있다 — DB를 바꾸면 타입을 다시 만든다', () => {
        const live = new Map<string, boolean>()
        for (const file of MIGRATIONS) for (const e of functionEvents(file)) live.set(e.name, !e.drop && !e.trigger)
        const generated = new Set(generatedNames('Functions'))
        expect(generated.size, '생성 타입의 함수 수').toBeGreaterThan(100)
        // 이름표가 둘인 함수도 읽는다 — 읽지 못하면 아래 검사가 「없는 함수」로 잘못 말한다
        expect(['insert_game_players', 'throttle_hit'].filter((name) => !generated.has(name)), '오버로드 표기를 읽지 못했다').toEqual([])
        expect([...live].filter(([name, alive]) => alive && !ALLOW[name] && !generated.has(name)).map(([name]) => name)).toEqual([])
    })
})

describe('칸마다 권한을 주는 테이블에 칸을 더하면 grant를 함께 적는다(0164 — `matches`)', () => {
    /** `matches`의 select를 칸마다 주도록 좁힌 마이그레이션 — 그 뒤의 파일만 본다 */
    const NARROWED = 'supabase/migrations/0164_match_notes_private.sql'
    /** 닫아 둔 칸 — select 권한을 주지 않는다(앱의 `MATCH_PRIVATE_COLUMNS`와 같다) */
    const PRIVATE = ['notes']

    it('좁힌 마이그레이션이 있다', () => {
        expect(MIGRATIONS).toContain(NARROWED)
        expect(sqlCode(readRepo(NARROWED))).toMatch(/revoke\s+select\s+on\s+public\.matches\s+from[^;]*authenticated/)
    })

    it('그 뒤로 `matches`에 더한 칸은 같은 파일에서 `grant select (칸) on public.matches to authenticated` — 빠지면 그 칸을 읽는 조회가 권한 오류로 빈다', () => {
        const missing: string[] = []
        for (const file of MIGRATIONS.filter((f) => f > NARROWED)) {
            const code = sqlCode(readRepo(file))
            const added = [...code.matchAll(/alter\s+table\s+(?:only\s+)?(?:public\.)?matches\b([^;]*);/g)]
                .flatMap((m) => [...m[1].matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?"?([a-z_0-9]+)"?/g)].map((c) => c[1]))
            const granted = [...code.matchAll(/grant\s+select\s*\(([^)]*)\)\s*on\s+(?:table\s+)?public\.matches\s+to\s+authenticated/g)]
                .flatMap((m) => m[1].split(',').map((c) => c.trim()))
            for (const column of added) if (!PRIVATE.includes(column) && !granted.includes(column)) missing.push(`${file}: ${column}`)
        }
        expect(missing).toEqual([])
    })
})

describe('재현 정본(supabase/history)이 마이그레이션을 따라온다', () => {
    it('마이그레이션마다 supabase/history에 같은 이름의 사본이 있다 — 적용 뒤 `scripts/db-history.ts export`', () => {
        const history = listRepo('supabase/history', (f) => f.endsWith('.sql'))
        const missing = MIGRATIONS.map((f) => f.split('/').pop() ?? f).filter((name) => !history.some((h) => h.endsWith(`_${name}`)))
        expect(missing).toEqual([])
    })
})
