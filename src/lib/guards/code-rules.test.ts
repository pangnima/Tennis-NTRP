import { describe, expect, it } from 'vitest'

import { listRepo, LIVE_DOCS, readRepo } from '@/lib/design/testing/repo-files'
import { isCommentLine, lineHits, SOURCE_FILES } from '@/lib/design/testing/source-files'

/**
 * 코드 규칙 지킴이(12-17) — CLAUDE.md 「코딩 규칙」·「절대 하지 말 것」 가운데 **ESLint로 잡기 어려운 것**(줄 수 · 표기 · 클래스 조합 ·
 * 파일 전체를 보는 것). 한 줄 문법 규칙(console · default export · 테이블 직접 쓰기 · confirm() · service_role import)은
 * `eslint.config.mjs`가 맡는다.
 *
 * 실패하면 메시지의 규칙을 따른다. 규칙이 틀렸으면 오너에게 묻는다 — 아래 예외 표를 늘리기 전에(CLAUDE.md 「규칙 지킴이」).
 * 예외는 **이유와 함께** 표에 둔다.
 */

const TSX = SOURCE_FILES.filter((f) => f.rel.endsWith('.tsx'))
const lines = (text: string) => text.split('\n')

describe('컴포넌트는 150줄을 넘으면 나눈다(CLAUDE.md 「코딩 규칙」)', () => {
    const LIMIT = 150
    /** 예외 — 넘어도 되는 까닭이 있는 파일 */
    const ALLOW: Record<string, string> = {
        'app/(main)/styleguide/page.tsx': '견본(색·팝업·칩)을 한 장에 늘어놓는 개발용 화면 — 메뉴 없음 · noindex',
    }

    it('src/components · src/app의 .tsx가 150줄 안이다', () => {
        const over = TSX.filter((f) => !ALLOW[f.rel] && lines(f.text.trimEnd()).length > LIMIT).map((f) => `${f.rel} — ${lines(f.text.trimEnd()).length}줄`)
        expect(over, '150줄 넘는 컴포넌트 — 계산은 lib/의 순수 함수로, 화면 조각은 컴포넌트로 나눈다').toEqual([])
    })

    it('예외 표의 파일이 아직 있다(지운 파일을 표에 남기지 않는다)', () => {
        const rels = new Set(TSX.map((f) => f.rel))
        expect(Object.keys(ALLOW).filter((rel) => !rels.has(rel))).toEqual([])
    })
})

describe('이름 뒤의 「님」은 withHonorific 한 곳에서 붙인다(CLAUDE.md 「이름 표기」)', () => {
    it('`${이름}님` · `{이름}님`을 손으로 적지 않는다 — 비회원 이름이 「김코치님」이면 「김코치님님」이 된다', () => {
        // 「」로 묶은 이름(`「${p.guestName}」님`)은 이름의 끝이 아니라 따옴표 뒤에 붙어 그대로 둔다. 함수 자신은 뺀다.
        expect(lineHits(/\}님/, { skip: ['lib/profile/nickname.ts'], comments: false })).toEqual([])
    })
})

describe('밑줄 글자 링크는 토큰 하나(docs/design-system.md 「링크」)', () => {
    it('`underline-offset-*`는 tokens.ts의 UNDERLINE_LINK · NOTICE_LINK에만 — 누름 영역(LINK_HIT)이 함께 간다', () => {
        expect(lineHits(/underline-offset-/, { skip: ['lib/design/tokens.ts'], comments: false })).toEqual([])
    })
})

describe('뜻을 title 툴팁에 싣지 않는다(CLAUDE.md 「모바일 기준」)', () => {
    /** 소문자 JSX 요소(span·div·button…)의 정적 `title="…"` — 손가락 기기에서는 보이지 않는다. 잘린 글 전체를 담는 `title={값}`은 둔다 */
    it('HTML 요소에 글자를 그대로 적은 title="…"이 없다', () => {
        const hits = TSX.flatMap((f) => [...f.text.matchAll(/\stitle="[^"]*"/g)].flatMap((m) => {
            const before = f.text.slice(0, m.index)
            const open = before.lastIndexOf('<')
            const tag = /^<([A-Za-z][\w.]*)/.exec(before.slice(open))?.[1] ?? ''
            return /^[a-z]/.test(tag) ? [`${f.rel}:${lines(before).length} <${tag} title=…>`] : []
        }))
        expect(hits).toEqual([])
    })
})

describe('스크롤 그릇(overflow-y-auto)은 기준 상자다(CLAUDE.md ⚠ 스크롤 그릇)', () => {
    /** 예외 — 위치 클래스가 그 줄에 없어도 이미 기준 상자인 것 */
    const ALLOW: Record<string, string> = {
        'components/common/app-dialog.tsx': 'DialogContent가 fixed다 — relative를 더하면 클래스 병합이 fixed를 지워 팝업이 깨진다',
    }
    const scrollLines = SOURCE_FILES.flatMap((f) =>
        lines(f.text).flatMap((line, i) => (!isCommentLine(line) && /\boverflow-y-auto\b/.test(line) ? [{ at: `${f.rel}:${i + 1}`, rel: f.rel, line }] : [])))

    it('같은 클래스 줄에 relative(또는 absolute·fixed·sticky)가 있다 — 없으면 안의 sr-only가 문서를 늘려 화면 전체가 스크롤된다', () => {
        expect(scrollLines.length, '읽은 스크롤 그릇 수').toBeGreaterThan(5)
        expect(scrollLines.filter((s) => !ALLOW[s.rel] && !/\b(relative|absolute|fixed|sticky)\b/.test(s.line)).map((s) => s.at)).toEqual([])
    })

    it('스크롤 그릇에 items-center · justify-center를 직접 걸지 않는다 — 내용이 길면 위쪽이 스크롤로도 닿지 않는다', () => {
        expect(scrollLines.filter((s) => /\b(items-center|justify-center)\b/.test(s.line)).map((s) => s.at)).toEqual([])
    })
})

describe('파일에 날것의 제어 문자가 없다', () => {
    // 탭·줄바꿈 밖의 제어 문자가 하나라도 있으면 git이 파일을 바이너리로 보고 diff를 보여 주지 않는다(12-16 nickname.ts)
    const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
    it('src · 문서 · 마이그레이션 · scripts', () => {
        const files = [
            ...listRepo('src', (f) => /\.(ts|tsx|css)$/.test(f)),
            ...LIVE_DOCS,
            ...listRepo('supabase/migrations', (f) => f.endsWith('.sql')),
            ...listRepo('scripts'),
        ]
        expect(files.filter((f) => CONTROL.test(readRepo(f))), '제어 문자는 이스케이프(\\u0007)로 적는다').toEqual([])
    })
})

describe('비밀값을 코드에 두지 않는다(CLAUDE.md 「절대 하지 말 것」)', () => {
    const sources = [...SOURCE_FILES.map((f) => ({ rel: f.rel, text: f.text })), { rel: '.env.example', text: readRepo('.env.example') }]

    it('NEXT_PUBLIC_(브라우저까지 가는 값)에 비밀 이름이 없다', () => {
        const names = new Set(sources.flatMap((f) => [...f.text.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)].map((m) => m[0])))
        expect([...names].filter((n) => /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|TOKEN/.test(n))).toEqual([])
    })

    it('JWT·비밀 키 모양의 글자가 없다(키는 환경변수로만)', () => {
        expect(sources.filter((f) => /eyJ[A-Za-z0-9_-]{10,}\.|sb_secret_[A-Za-z0-9]/.test(f.text)).map((f) => f.rel)).toEqual([])
    })
})

describe('지킴이 규칙을 주석으로 끄지 않는다(CLAUDE.md 「절대 하지 말 것」)', () => {
    /** eslint.config.mjs가 CLAUDE.md 규칙으로 건 것 — 이 규칙들은 주석으로 끄지 않는다. 틀렸으면 설정을 오너와 고친다 */
    const GUARD_RULES = ['no-console', 'no-restricted-syntax', 'no-restricted-imports', 'import/no-default-export', '@typescript-eslint/no-explicit-any']

    it('eslint-disable은 끌 규칙 이름을 적고, 지킴이 규칙은 끄지 않는다', () => {
        const hits = SOURCE_FILES.flatMap((f) => lines(f.text).flatMap((line, i) => {
            const m = /eslint-disable(?:-next-line|-line)?(?![\w-])([^*\n]*)/.exec(line)
            if (!m) return []
            const named = m[1].split('--')[0].split(',').map((r) => r.trim()).filter(Boolean)
            return named.length === 0 || named.some((r) => GUARD_RULES.includes(r)) ? [`${f.rel}:${i + 1}`] : []
        }))
        expect(hits).toEqual([])
    })
})

describe('화면을 그리는 곳의 로그인 확인은 getViewer 하나(CLAUDE.md 「데이터 흐름」 · 오너 결정 12-17)', () => {
    /**
     * 예외 — 화면인데 Auth 서버의 사용자 기록이 꼭 필요한 곳(JWT에 없는 값). 서버 액션(`lib/actions`)·라우트 핸들러(`route.ts`)는
     * 쓰기의 권위 있는 확인이라 이 규칙 밖이다.
     */
    const ALLOW: Record<string, string> = {
        'app/onboarding/profile/page.tsx': '가입 직후 한 번 — 소셜 provider를 Auth 서버의 최신 기록으로 읽는다',
    }
    const isScreen = (rel: string) => /(^|\/)(page|layout)\.tsx$/.test(rel) || rel.startsWith('components/') || rel.startsWith('lib/queries/')

    it('page·layout·컴포넌트·쿼리에서 auth.getUser()를 부르지 않는다 — 화면 하나에 Auth 서버 왕복이 쌓인다(lib/auth/viewer.ts)', () => {
        const hits = SOURCE_FILES.filter((f) => isScreen(f.rel) && !ALLOW[f.rel]).flatMap((f) =>
            lines(f.text).flatMap((line, i) => (!isCommentLine(line) && /auth\.getUser\(/.test(line) ? [`${f.rel}:${i + 1}`] : [])))
        expect(hits, 'getViewer()(lib/auth/viewer.ts)를 쓴다').toEqual([])
    })

    it('예외 표의 파일이 아직 getUser를 쓴다(필요 없어진 예외를 남기지 않는다)', () => {
        const byRel = new Map(SOURCE_FILES.map((f) => [f.rel, f.text]))
        expect(Object.keys(ALLOW).filter((rel) => !/auth\.getUser\(/.test(byRel.get(rel) ?? ''))).toEqual([])
    })
})

describe('민감한 화면은 Auth 서버에 로그인을 확인한다(lib/auth/viewer.ts `getVerifiedViewer` · 12-27)', () => {
    /** 끊긴 기기(비밀번호 변경 · 탈퇴)가 토큰 만료까지 읽으면 안 되는 화면 — 늘리기 전에 Auth 왕복 한 번의 값을 따진다 */
    const VERIFIED_SCREENS: Record<string, string> = {
        'app/(main)/messages/page.tsx': '쪽지함 — 누구와 주고받았는지',
        'app/(main)/messages/[userId]/page.tsx': '쪽지 대화 — 본문',
        'app/(main)/profile/settings/page.tsx': '내 정보 — 이메일 · 정산 계좌 · 차단한 회원',
    }

    it('세 화면이 getVerifiedViewer를 부른다', () => {
        const byRel = new Map(SOURCE_FILES.map((f) => [f.rel, f.text]))
        expect(Object.keys(VERIFIED_SCREENS).filter((rel) => !/getVerifiedViewer\(/.test(byRel.get(rel) ?? ''))).toEqual([])
    })
})

describe('그 밖의 한 곳 규칙', () => {
    it("`next` 검사는 isSafeNext 하나 — startsWith('/')를 손으로 적지 않는다(CLAUDE.md 「next」)", () => {
        expect(lineHits(/startsWith\(['"]\/['"]\)/, { skip: ['lib/auth/safe-next.ts'], comments: false })).toEqual([])
    })

    it('브라우저용 Supabase 클라이언트는 쓸 때 받는다 — `client.ts`를 값으로 import하지 않는다(12-24, 첫 JS 62KB)', () => {
        // `import type`은 된다(타입은 번들에 실리지 않는다). 값은 `lib/supabase/client-lazy.ts`의 `loadBrowserClient()`로
        const hits = lineHits(/^import (?!type )[^\n]*from '@\/lib\/supabase\/client'/, { skip: ['lib/supabase/client-lazy.ts'], comments: false })
        expect(hits, '`loadBrowserClient()`를 쓰세요 — 한 곳이라도 정적으로 import하면 그 화면의 첫 JS에 통째로 실린다').toEqual([])
    })

    it('root layout은 canonical을 두지 않는다 — 공개 화면 다섯이 저마다 갖는다(12-16 · 대진표 작성기 12-24)', () => {
        expect(readRepo('src/app/layout.tsx')).not.toMatch(/canonical\s*:/)
        for (const rel of ['src/app/page.tsx', 'src/app/(legal)/guide/page.tsx', 'src/app/(legal)/terms/page.tsx', 'src/app/(legal)/privacy/page.tsx', 'src/app/(legal)/bracket/page.tsx']) {
            expect(readRepo(rel), rel).toMatch(/canonical\s*:/)
        }
    })
})
