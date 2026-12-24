import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * 지킴이 테스트(문서·DB·코드 규칙)가 함께 읽는 **저장소 파일** — 테스트 전용이다(앱은 import하지 않는다).
 * 앱 소스는 `source-files.ts`의 `SOURCE_FILES`, 여기는 그 밖(문서 · 마이그레이션 · 생성 타입 · 설정 파일)을 읽는다.
 * 경로는 저장소 뿌리 기준의 `/` 구분.
 */
export const ROOT = path.resolve(__dirname, '../../../..')

export const readRepo = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')
export const repoHas = (rel: string) => existsSync(path.join(ROOT, rel))

/** 폴더 안의 파일(재귀) — 저장소 뿌리 기준 경로. `node_modules`·`.git`·`.next`는 보지 않는다 */
export function listRepo(dir: string, filter: (rel: string) => boolean = () => true): string[] {
    const out: string[] = []
    const walk = (rel: string) => {
        for (const name of readdirSync(path.join(ROOT, rel))) {
            if (name === 'node_modules' || name === '.git' || name === '.next') continue
            const child = rel ? `${rel}/${name}` : name
            if (statSync(path.join(ROOT, child)).isDirectory()) walk(child)
            else if (filter(child)) out.push(child)
        }
    }
    walk(dir)
    return out.sort()
}

/**
 * **살아 있는 문서** — 지금의 규칙·구조를 말하는 문서. 날짜가 박힌 기록(`docs/history/*` · `docs/e2e/runs.md` ·
 * `docs/e2e/responsive-audit-2026-12.md` · `ROADMAP.md`의 지난 절)은 그 시점의 기록이라 지킴이가 보지 않는다.
 */
export const LIVE_DOCS: readonly string[] = [
    'README.md',
    'CLAUDE.md',
    ...listRepo('docs', (f) => f.endsWith('.md') && !f.startsWith('docs/history/') && !f.startsWith('docs/e2e/')),
    'docs/e2e/README.md',
    'docs/e2e/rebuild-scenarios.md',
    'docs/e2e/account-scenarios.md',
]

// ── 마이그레이션 ─────────────────────────────────────────────────────
/** 지금 쓰는 마이그레이션(재구축 0096 이후 — `archive/`는 그 앞) — 번호 순 */
export const MIGRATIONS: readonly string[] = listRepo('supabase/migrations', (f) => /\/\d{4}_[a-z0-9_]+\.sql$/.test(f) && !f.includes('/archive/'))

/** SQL 주석(`-- …`)을 뺀 소문자 본문 — 규칙 검사가 설명 문장을 코드로 읽지 않게 */
export const sqlCode = (sql: string) => sql.replace(/--[^\n]*/g, '').toLowerCase()

/** `public.<name>`을 **마지막으로 정의한** 마이그레이션 — 다음 마이그레이션이 다시 정의하면 저절로 그 파일을 본다 */
export function lastDefinition(name: string): { file: string; sql: string } {
    const re = new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+public\\.${name}\\s*\\(`, 'i')
    const file = [...MIGRATIONS].reverse().find((f) => re.test(readRepo(f)))
    if (!file) throw new Error(`public.${name}을 정의한 마이그레이션이 없다`)
    return { file, sql: readRepo(file) }
}

/**
 * 생성 타입(`supabase.generated.ts`)의 한 덩어리(`Tables`·`Functions`)에 든 이름.
 * 이름표가 둘인 함수(오버로드)는 생성기가 `이름:` 뒤에서 줄을 바꿔 `| { … } | { … }`로 적는다 — 그 모양도 읽는다
 * (0149 `insert_game_players` · 0113 `throttle_hit`. 전에는 `이름: {`만 읽어 있는 함수를 없다고 봤다).
 */
export function generatedNames(block: 'Tables' | 'Functions'): string[] {
    const gen = readRepo('src/types/supabase.generated.ts')
    const start = gen.indexOf(`    ${block}: {`)
    const end = gen.indexOf(block === 'Tables' ? '    Views:' : '    Enums:', start)
    if (start < 0 || end < 0) throw new Error(`생성 타입에서 ${block} 덩어리를 찾지 못했다`)
    return [...gen.slice(start, end).matchAll(/^ {6}([a-z_0-9]+):(?: |$)/gm)].map((m) => m[1])
}
