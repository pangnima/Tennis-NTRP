import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * 규칙 지킴이의 ESLint 몫 — 에디터와 `npm run lint`(= `npm run check`, push 전 훅, Vercel 빌드)에 바로 뜬다.
 * 파일을 가로지르는 규칙(문서 동기화·DB·줄 수·표기)은 vitest 지킴이 `src/lib/guards/*.test.ts`가 맡는다(CLAUDE.md 「규칙 지킴이」).
 * 막히면 규칙을 따른다. 규칙이 틀렸으면 오너에게 묻는다 — 예외 줄을 늘리거나 `eslint-disable`로 넘지 않는다.
 */

// 화면 규칙(docs/design-system.md) — 버튼은 ActionButton, 칩은 chipClass, 토스트는 notify 하나로만
const SCREEN_IMPORTS = [
  { name: '@/components/ui/button', message: '버튼은 ActionButton을 씁니다(ui/button의 text-sm이 타이포 단계를 우회한다).' },
  { name: '@/components/ui/badge', message: '칩 모양은 chipClass 하나입니다.' },
  { name: 'sonner', message: '토스트는 lib/feedback/notify로만 띄웁니다.' },
  { name: 'next/link', importNames: ['default'], message: '링크는 @/components/common/app-link의 Link를 씁니다 — 누르는 즉시 진행 막대·탭 강조, 같은 링크 연타 무시(docs/design-system.md §8 「이동 중」).' },
];
// service_role 클라이언트 — 쓰는 곳은 셋뿐이다(CLAUDE.md 「Supabase」): 레이팅 캐시 · 로그인 전 조회 · 웹 푸시 발송
const ADMIN_IMPORT = { name: '@/lib/supabase/admin', message: 'service_role은 recompute.ts · server-lookup.ts · push-send.ts · weekly-send.ts에서만 씁니다(CLAUDE.md 「Supabase」). 회원 세션으로 RPC를 부르세요.' };
const ADMIN_FILES = ['src/lib/games/recompute.ts', 'src/lib/auth/server-lookup.ts', 'src/lib/notifications/push-send.ts', 'src/lib/reports/weekly-send.ts'];

// Next 규약 파일 — 프레임워크가 default export를 요구한다
const NEXT_CONVENTION_FILES = ['src/app/**/{page,layout,loading,error,not-found,global-error,template,default,opengraph-image,twitter-image,icon,apple-icon,manifest,robots,sitemap}.{ts,tsx}'];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // 쓰이지 않는 eslint-disable 주석은 오류 — 규칙이 바뀌어 필요 없어진 끄기가 남아 다음 위반을 가리지 않게(12-17)
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // localStorage 하이드레이션 패턴에서 useEffect + setState는 의도된 사용법
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**', 'src/lib/feedback/notify.ts', 'src/components/common/toaster.tsx', 'src/components/common/app-link.tsx'],
    rules: {
      'no-restricted-imports': ['error', { paths: [...SCREEN_IMPORTS, ADMIN_IMPORT] }],
    },
  },
  {
    files: ADMIN_FILES,
    rules: {
      'no-restricted-imports': ['error', { paths: SCREEN_IMPORTS }],
    },
  },
  {
    // CLAUDE.md 「절대 하지 말 것」·「데이터 흐름」을 코드에서 바로 막는다
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**'],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'import/no-default-export': 'error',
      'no-restricted-syntax': ['error',
        {
          selector: "CallExpression[callee.name='confirm'], CallExpression[callee.object.name='window'][callee.property.name='confirm']",
          message: '네이티브 confirm()은 쓰지 않습니다 — 확인은 ConfirmButton · ConfirmDialog(docs/design-system.md §7).',
        },
        {
          selector: "CallExpression[callee.property.name=/^(insert|upsert|delete)$/][callee.object.callee.property.name='from']",
          message: '테이블에 직접 쓰지 않습니다 — 쓰기는 전부 RPC(CLAUDE.md 「DB 스키마」 · docs/db-rpc.md).',
        },
        {
          selector: "CallExpression[callee.property.name='update'][callee.object.callee.property.name='from']:not([callee.object.arguments.0.value='users'])",
          message: '테이블에 직접 쓰지 않습니다 — 쓰기는 전부 RPC. 예외는 users의 본인 UPDATE 하나(보호 칸은 트리거가 막는다, CLAUDE.md DB 표).',
        },
        {
          selector: "CallExpression[callee.property.name='select'][arguments.0.value='*'][callee.object.callee.property.name='from'][callee.object.arguments.0.value='users']",
          message: "users는 select('*')로 읽지 않습니다 — 공개 컬럼 PUBLIC_USER_COLUMNS만(email·phone·login_id는 본인만, get_my_account).",
        },
        {
          selector: "CallExpression[callee.property.name='select'][arguments.0.value=/^\\s*\\*/][callee.object.callee.property.name='from'][callee.object.arguments.0.value='matches']",
          message: "matches는 select('*')로 읽지 않습니다 — 메모(notes)는 컬럼 권한으로 닫혀 있어 권한 오류가 납니다(0164). 칸은 MATCH_BASE_COLUMNS(lib/matches/columns.ts), 메모는 get_match_notes.",
        },
      ],
    },
  },
  {
    files: NEXT_CONVENTION_FILES,
    rules: { 'import/no-default-export': 'off' },
  },
]);

export default eslintConfig;
