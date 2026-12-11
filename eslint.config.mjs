import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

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
    rules: {
      // localStorage 하이드레이션 패턴에서 useEffect + setState는 의도된 사용법
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    // 화면 규칙(docs/design-system.md) — 버튼은 ActionButton, 칩은 chipClass, 토스트는 notify 하나로만
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**', 'src/lib/feedback/notify.ts', 'src/components/common/toaster.tsx'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [
          { name: '@/components/ui/button', message: '버튼은 ActionButton을 씁니다(ui/button의 text-sm이 타이포 단계를 우회한다).' },
          { name: '@/components/ui/badge', message: '칩 모양은 chipClass 하나입니다.' },
          { name: 'sonner', message: '토스트는 lib/feedback/notify로만 띄웁니다.' },
        ],
      }],
    },
  },
]);

export default eslintConfig;
