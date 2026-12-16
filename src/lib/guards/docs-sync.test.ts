import { describe, expect, it } from 'vitest'

import { generatedNames, listRepo, LIVE_DOCS, readRepo, repoHas } from '@/lib/design/testing/repo-files'
import { SOURCE_FILES } from '@/lib/design/testing/source-files'
import { PUSH_TYPES } from '@/lib/notifications/push'
import { NOTIFICATION_TYPES } from '@/types'
// 렌더 함수 — `npm run docs:html`이 쓰는 것과 같다(scripts/docs-html.mjs)
import { renderDocHtml } from '../../../scripts/docs-html.mjs'

/**
 * 문서 동기화 지킴이(12-17) — **문서가 코드를 따라오는지** 본다. 문서를 고치는 일을 사람·세션의 기억에 맡기지 않는다.
 * 대상은 지금의 규칙·구조를 말하는 문서(`LIVE_DOCS`)뿐이다 — 날짜가 박힌 기록(history · runs · 점검 기록 · ROADMAP 지난 절)은 보지 않는다.
 * 실패하면 메시지가 가리키는 문서를 고친다(어느 문서를 고치는지는 CLAUDE.md 「작업 완료 후 체크리스트」의 표).
 */

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** 경로·이름이 문서에 **그 자체로** 있나 — `/home`이 `/home/x`의 앞부분으로만 있는 것은 아니다 */
const mentions = (doc: string, word: string) => new RegExp(`(?<![\\w/\\-])${escape(word)}(?![\\w/\\-\\[])`).test(doc)

describe('화면 경로 ↔ docs/screens.md · CLAUDE.md', () => {
    // src/app의 page.tsx·route.ts → 주소. (group)은 주소에 없다
    const routes = listRepo('src/app', (f) => /\/(page\.tsx|route\.ts)$/.test(f))
        .map((f) => '/' + f.replace(/^src\/app\/?/, '').replace(/\/?(page\.tsx|route\.ts)$/, '').split('/').filter((p) => p && !/^\(.+\)$/.test(p)).join('/'))
        .filter((r) => r !== '/')

    it('화면 주소마다 docs/screens.md에 줄이 있다 — 화면을 더하면 명세도 더한다', () => {
        const screens = readRepo('docs/screens.md')
        expect(routes.length, '읽은 주소 수').toBeGreaterThan(30)
        expect(routes.filter((r) => !r.startsWith('/api/') && !mentions(screens, r))).toEqual([])
    })

    it('API 라우트는 CLAUDE.md 폴더 구조에 있다', () => {
        const claude = readRepo('CLAUDE.md')
        expect(routes.filter((r) => r.startsWith('/api/') && !claude.includes(`${r.slice(1)}/`))).toEqual([])
    })
})

describe('DB ↔ 문서', () => {
    it('앱이 부르는 RPC마다 docs/db-rpc.md에 있다 — 자격·오류 코드를 거기서 찾는다', () => {
        const rpcDoc = readRepo('docs/db-rpc.md')
        const called = new Set(SOURCE_FILES.flatMap((f) => [...f.text.matchAll(/\.rpc\(\s*'([a-z_0-9]+)'/g)].map((m) => m[1])))
        expect(called.size, '읽은 RPC 수').toBeGreaterThan(50)
        expect([...called].filter((name) => !mentions(rpcDoc, name)).sort()).toEqual([])
    })

    it('테이블마다 CLAUDE.md DB 표에 있고, 머리의 「테이블 N개」가 개수와 같다', () => {
        const claude = readRepo('CLAUDE.md')
        const tables = generatedNames('Tables')
        expect(tables.filter((t) => !claude.includes(`\`${t}\``))).toEqual([])
        expect(Number(/테이블 (\d+)개/.exec(claude)?.[1]), 'CLAUDE.md 「DB 스키마 (… — 테이블 N개)」').toBe(tables.length)
    })
})

describe('알림 ↔ docs/notifications.md · 개수', () => {
    it('알림 타입마다 docs/notifications.md 표에 줄이 있다', () => {
        const doc = readRepo('docs/notifications.md')
        expect(NOTIFICATION_TYPES.filter((t) => !doc.includes(`\`${t}\``))).toEqual([])
    })

    it('문서가 말하는 알림 개수(「N종」)는 지금 개수뿐이다 — 전체 · 휴대폰 · 휴대폰이 아닌 것', () => {
        // 타입을 더하면 여러 문서의 숫자가 따로 낡는다(11 → 13 → 17이 문서마다 달랐다, 12-16). 알림 이야기 가까이의 「N종」만 본다
        const allowed = new Set([NOTIFICATION_TYPES.length, PUSH_TYPES.length, NOTIFICATION_TYPES.length - PUSH_TYPES.length])
        const files = [...LIVE_DOCS, 'src/lib/guide/content.ts']
        const stale = files.flatMap((f) => {
            const text = readRepo(f)
            return [...text.matchAll(/(\d+)종/g)].flatMap((m) => {
                const near = text.slice(Math.max(0, (m.index ?? 0) - 24), m.index)
                const aboutNotifications = /알림|푸시|휴대폰|PUSH|push|타입|울리/.test(near)
                return aboutNotifications && !allowed.has(Number(m[1])) ? [`${f}: …${near}${m[0]}`] : []
            })
        })
        expect(stale, `지금은 전체 ${NOTIFICATION_TYPES.length}종 · 휴대폰 ${PUSH_TYPES.length}종`).toEqual([])
    })
})

describe('문서가 가리키는 파일이 있다', () => {
    /** 예외 — 없는 파일을 일부러 적은 자리(걷어 낸 것의 기록 · 예시 이름) */
    const ALLOW: Record<string, string> = {
        'docs/setup-and-release.md|src/lib/auth/auth-mail-mode.ts': '12-11에 걷어 낸 메일 스위치 — 「지금은 없다」는 기록',
        'docs/setup-and-release.md|0138_add_match_level.sql': '새 마이그레이션의 예시 이름',
        'docs/social-login.md|0081_handle_new_user_oauth.sql': '재구축 전 마이그레이션 이름(그 시점의 설계 기록)',
    }
    const all = [...listRepo('src'), ...listRepo('docs'), ...listRepo('supabase'), ...listRepo('scripts'), ...listRepo('public')]
    const exists = (p: string) => (p.includes('/') ? repoHas(p) || all.some((a) => a.endsWith(`/${p}`)) : all.some((a) => a === p || a.endsWith(`/${p}`)))
        || ['README.md', 'CLAUDE.md', 'ROADMAP.md', 'vercel.json', 'package.json', 'next.config.ts', 'eslint.config.mjs', 'vitest.config.ts'].includes(p)

    it('살아 있는 문서의 `…ts·tsx·md·sql·mjs·css·json·html` 경로가 실제로 있다 — 파일을 옮기거나 지우면 문서도 고친다', () => {
        const missing = LIVE_DOCS.flatMap((doc) => [...readRepo(doc).matchAll(/`([\w./\-[\]()]+\.(?:ts|tsx|md|sql|mjs|css|json|html))`/g)]
            .map((m) => m[1])
            .filter((p) => !p.startsWith('/') && !ALLOW[`${doc}|${p}`] && !exists(p))
            .map((p) => `${doc}: ${p}`))
        expect([...new Set(missing)]).toEqual([])
    })
})

describe('문서의 [버튼] 이름이 화면에 있다', () => {
    /** 예외 — 글자가 코드에서 조립되는 모양 설명 */
    const ALLOW = new Set(['← 쪽지', '← 커뮤니티', '공개 | 비공개', '공개 | 비밀글', '이전 경기 더 보기 · 남은 N게임', '전체 / 내 매칭(?tab=mine)'])
    // 화면 소스 — 가이드 자신(문구·더미 조각)은 빼고 본다
    const screen = SOURCE_FILES.filter((f) => !f.rel.startsWith('lib/guide/')).map((f) => f.text).join('\n')

    it('사용 가이드 · 공지 초안 · 화면 명세의 [버튼]이 화면 소스에 있다 — 버튼 이름을 바꾸면 문서도 고친다', () => {
        const files = ['src/lib/guide/content.ts', 'docs/screens.md', ...LIVE_DOCS.filter((d) => d.startsWith('docs/notices/'))]
        const missing = files.flatMap((f) => [...readRepo(f).matchAll(/\[([^[\]\n`'$]{1,24})\](?!\()/g)]
            .map((m) => m[1].trim())
            .filter((name) => !ALLOW.has(name) && !/^[\d\s,~x×.]+$/.test(name) && !screen.includes(name))
            .map((name) => `${f}: [${name}]`))
        expect([...new Set(missing)]).toEqual([])
    })
})

describe('docs/setup-and-release.html 사본이 md와 같다', () => {
    it('md를 고쳤으면 `npm run docs:html`로 다시 만든다', () => {
        const same = renderDocHtml(readRepo('docs/setup-and-release.md')) === readRepo('docs/setup-and-release.html')
        expect(same, 'setup-and-release.html이 md와 다르다 — npm run docs:html로 다시 만든다').toBe(true)
    })
})
