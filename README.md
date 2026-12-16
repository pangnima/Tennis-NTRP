# ntrp.me — 테니스 매칭 플랫폼

매칭으로 함께 칠 사람을 모으고, 친 게임을 한 장에 기록하면 승률·레이팅·랭킹이 쌓이는 서비스입니다.
기록은 저장 즉시 반영되고, 틀리면 참가자 누구나 고칩니다(수정 기록이 남는다).
Next.js 16(App Router) + Supabase(Auth·PostgreSQL·Storage), Vercel 배포.

## 처음 실행하기

> **처음이거나 새 PC라면 → [`docs/setup-and-release.md`](docs/setup-and-release.md)** — 계정·설치·`.env.local`·매일 개발·DB 변경·실서비스 배포·문제 해결을 Windows·Mac 단계별로 적었다.

```bash
npm install
cp .env.example .env.local   # 값 채우는 법은 .env.example 주석 참고
npm run dev                  # http://localhost:3000
```

로컬은 언제나 **테스트 서버(dev)** 에 붙습니다. 실서비스 DB에는 붙을 수 없습니다(값을 로컬에 두지 않습니다).

## 환경이 두 개입니다

| | 테스트(dev) | 실서비스(prod) |
|---|---|---|
| Supabase 프로젝트 | Tennis-NTRP-dev `xiwwbgltkbvxdzxxxoba` | Tennis-NTRP-prod `rjuhydxaoizgfiatyfpo` |
| 붙는 곳 | 로컬 `npm run dev`, Vercel 프리뷰(`dev` 브랜치) | `ntrp.me`(`main` 브랜치) |
| 계정 | 테스트 계정(비밀번호 `123123`, `docs/e2e/README.md`) | 실제 가입자만 |

- **개발은 `dev` 브랜치**에서 합니다. `main`에 push하면 곧 실서비스 배포입니다.
- **릴리스**: DB 변경(마이그레이션)이 있으면 prod에 먼저 적용(**컬럼·함수를 지우는 변경이면 앱을 먼저 내보낸 뒤 DB** — `docs/setup-and-release.md` 6.2) → `git checkout main && git merge dev && git push` → `git checkout dev`.

## 확인 명령

```bash
npm run check   # 타입 · 린트 · 테스트(규칙 지킴이 포함)
npm run build   # 실서비스 빌드 — npm run dev가 켜져 있으면 먼저 끈다
```

`git push` 전에 `npm run check`가 저절로 돌고(`npm install`이 `.githooks/`를 켠다), Vercel은 린트·테스트를 통과한 커밋만 배포합니다. 막히면 빨간 줄이 고칠 규칙·문서를 말합니다 — `--no-verify`로 넘기지 않습니다(`CLAUDE.md` 「규칙 지킴이」).

## 문서 지도

| 무엇을 알고 싶나 | 어디 |
|---|---|
| 새 PC 세팅 · 개발 흐름 · 실서비스 배포 순서 (초보자용 단계별) | `docs/setup-and-release.md` |
| 규칙·구조·도메인 용어·DB 요약 (Claude가 매 세션 읽는 문서) | `CLAUDE.md` |
| 할 일 · 오너 결정 · 릴리스 기록 | `ROADMAP.md` |
| 화면별 명세 · RPC 목록 · 알림이 언제 누구에게 가나 | `docs/screens.md` · `docs/db-rpc.md` · `docs/notifications.md` |
| 규칙을 지키게 하는 검사(무엇이 무엇을 막나) | `CLAUDE.md` 「규칙 지킴이」 |
| 오너가 커뮤니티에 올릴 공지 초안 | `docs/notices/` |
| 주차별 결정 배경(왜 그렇게 했나) | `docs/history/` |
| 설계 문서(화면 규칙 `design-system` · 레이팅 `rating` · 소셜 로그인 `social-login`) | `docs/` |
| 브라우저 테스트 절차·결과·결함 대장 | `docs/e2e/` |
| DB 스키마 재현 정본(새 환경 만들 때) | `supabase/history/` + `scripts/db-history.ts` |
| 마이그레이션(변경 이력) | `supabase/migrations/` |
