# 브라우저 E2E — 실행 규약

> 이 파일은 **환경·계정·태그·정리·도구·갱신 규칙**만 담는다. 무엇을 누르고 무엇이 보여야 하는지는 절차서에, 결과와 발견한 결함은 `runs.md`에 적는다.

## 절차서 인덱스

| 절차서 | 범위 | 시나리오 | 태그 |
|---|---|---|---|
| `rebuild-scenarios.md` | **현행(Week 72~)** — R 경기 기록 · M 매칭(공개·비공개·초대 링크·비회원·게임 보드·확정·정산·승계) · G 경기 결과 · H 홈·통계·랭킹·셸 · C·T·S 커뮤니티·쪽지·안전판 · P 휴대폰 알림·앱 설치(P1~P20) · **N 이름 표기**(N1~N8) · **K 내 라켓 · 스트링**(K1~K4) · **B 대진표 작성기**(B1~B16 — 비로그인) | R·M·G·H·C·T·S·P·N·K·B | 코트명·메모 `E2E-<시나리오>` |
| `account-scenarios.md` | 계정 생명주기 — 미들웨어 경계·회원가입·로그인·아이디/비밀번호 찾기·온보딩 게이트·내 정보·비밀번호 변경·구글·탈퇴 | A0~A9 | 신규 계정 `@e2e.test` |

재구축 이전의 절차서(매칭 룸 S0~S15 · 기록 R1~R5 · 여정 J1~J3)와 결함·UX 대장은 `docs/history/e2e-pre-rebuild/`에 있다 — 사라진 흐름(확인·이의·초대 수락·로테이션)의 기록이라 더 돌리지 않는다.

혼자 돌릴 때의 실행 순서는 **0단계(아래 「0단계 환경 점검」)** → A(탈퇴 A9 제외) → R → M → G → H → C·T·S → P → N → K → A9. **B(대진표 작성기)**는 계정이 필요 없어 어느 때든 따로 돌린다(쿠키를 비운 비로그인 창). 여러 영역을 동시에 돌리면 「병렬 실행 규약」을 따른다. 앞 단계의 데이터에 기대지 않도록 시나리오마다 **새 매칭을 만든다**(태그로 구별). **dev의 시험 기록은 지우지 않아도 된다**(오너 12-15) — 정리 SQL은 깨끗한 상태가 꼭 필요한 시나리오(H16·H18의 기록 0건 계정 등)나 오너가 정리를 요청할 때만 돌리고, 남긴 것은 `runs.md`에 적는다.

## 환경

- 원격 Supabase **dev**(프로젝트 `xiwwbgltkbvxdzxxxoba`)를 그대로 쓴다. 로컬 스택 없음. **prod(`rjuhydxaoizgfiatyfpo`)에서는 절대 돌리지 않는다**(Week 68 — 테스트 계정·`E2E-%` 태그·정리 SQL은 전부 dev의 것이다).
- 앱은 `npm run dev`(http://localhost:3000). 뷰포트는 **390×844 먼저, 그다음 1280×900**(`rebuild-scenarios.md` 머리와 같다). 헤더의 [로그아웃]은 PC에만 있다 — 모바일은 서랍 맨 아래와 내 정보 화면의 「로그아웃」 줄.
- 브라우저는 **독립 node + playwright 스크립트가 1순위**(12-15 — 아래 「도구」). Playwright MCP(`browser_navigate` / `browser_snapshot` …)는 포인터 클릭이 문서에 닿지 않는 일이 잦고(12-15 세 번) 여러 영역이 한 브라우저를 나눠 쓰게 되므로 눈으로 한 화면을 볼 때만 쓴다. Chrome 확장은 스크린샷·스크립트 주입 타임아웃이 잦아 보조로만. 스토리지 객체는 SQL로 지울 수 없다(`storage.protect_delete`) — supabase-js로 그 계정에 로그인해 `storage.from('avatars').remove()`.

## 0단계 환경 점검 (돌리기 전에 한 번)

1. **dev 서버가 지금 소스의 CSS를 내주나** — `globals.css`의 토큰은 핫 리로드가 놓치는 일이 있다(12-11 두 번, 12-15: 12-11 전에 뜬 서버라 `--holiday`가 없어 달력 빨간날이 칠해지지 않았다 — H19). 서버가 내준 CSS에서 최근 토큰을 찾는다:
   ```bash
   # 랜딩 HTML이 거는 CSS를 모두 받아 --holiday를 센다 — 0이면 dev 서버를 다시 띄운다
   for p in $(curl -s http://localhost:3000/ | grep -oE '/_next/static/[^"]+\.css' | sort -u); do
     printf '%s ' "$p"; curl -s "http://localhost:3000$p" | grep -c -- '--holiday'
   done
   ```
   브라우저라면 `getComputedStyle(document.documentElement).getPropertyValue('--holiday')`가 빈 값이 아닌지 본다. **`globals.css`가 그 서버가 뜬 뒤에 바뀌었으면 dev 서버를 다시 띄운다**(오너의 서버면 오너에게 묻는다 — 끄고 켜는 것은 오너 몫). 다시 띄운 뒤 첫 화면 컴파일은 30~60초 걸린다.
2. **P 절 서버(공개 키 필요)** — 오너의 3000 서버에는 VAPID 공개 키가 없다(= 「공개 키 없는 배포」 역할 — P1·P15·M22⑥이 이것을 본다). 키가 필요한 P2~P20·M22는 **작업 트리 사본**에서 띄운다:
   ```bash
   S=<스크래치 폴더>/pushcopy
   rsync -a --exclude node_modules --exclude .next --exclude .git --exclude .playwright-mcp /Users/pangnima/ttd/ "$S"/
   cp -c -R /Users/pangnima/ttd/node_modules "$S"/       # APFS clone — 즉시
   npx web-push generate-vapid-keys                       # 시험용 키 한 쌍(dev·prod 키를 쓰지 않는다)
   # "$S/.env.production.local"에 NEXT_PUBLIC_VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY · VAPID_SUBJECT · PUSH_DISPATCH_SECRET(openssl rand -hex 32)
   cd "$S" && npx next build && npx next start -p 3100   # 개발 모드(next dev -p 3100)도 되지만 워커 등록이 켤 때뿐이다
   ```
   끝나면 **그 서버만**(pid의 cwd가 사본인지 확인) 멈추고 사본·브라우저 프로필 폴더를 지운다(`.env` 사본이 들어 있다). 이 폴더에서 `npm run build`는 돌리지 않는다(dev 서버가 깨진다).
3. **계정·데이터**: 배정할 계정 표(아래 「병렬 실행 규약」)를 `runs.md`의 새 실행 블록 머리에 적는다. `aaaa`·`aaaaa`·`admin`이 아직 기록 0건인지 SQL로 본다(`select count(*) from game_players where user_id in (…)` = 0).

## 병렬 실행 규약 (영역 여섯을 동시에)

12-15 밤 전체 실행처럼 영역을 나눠 동시에 돌릴 때(실행자마다 독립 브라우저 — 「도구」):

| 영역 | 절차서 | 배정 계정(12-15 밤 실행 — `runs.md`) | 비고 |
|---|---|---|---|
| R·G | `rebuild-scenarios` R·G | `jjjj`(남자10 — R8~R13의 치는 중 매칭 호스트) · `llll` · `uuuu`(남자01 대신 기록자) · `vvvv` · `ttttt` | 치는 중 매칭은 **새로 만든다**(시드 매칭 일시를 옮겼다 되돌리면 0133 자동 확정이 걸린다) |
| M | M | `bbbb` `cccc` `dddd` `kkkk` `mmmm` `nnnn` `oooo` `pppp` `qqqq` `rrrr` · `bbbbb` `ccccc` `ddddd` `eeeee` `fffff` + 새 계정 `e2e92NN` | M1j 관리자 역할은 이 중 하나를 잠시 `admin` → 끝나면 `member` |
| H | H | `wwww` `xxxx` `yyyy`(비공개) `zzzz`(3게임) `zzzzz` `uuuuu` `vvvvv` + **보기만** `aaaa`·`aaaaa`·`admin`·`jjjj` | H18(0건 계정에 쓰기)은 병렬에서는 SKIP |
| C·T·S | C·T·S | `ggggg`~`sssss`(여자07~19) + `admin`(공지·신고 처리만) | 쪽지 제한 검사는 배정 계정끼리만 |
| P | P | `eeee` `ffff` `gggg` `hhhh` `iiii` `ssss` + 새 계정 `e2e73NN`(P7·P20 — 비밀번호를 바꾼다) | 키 있는 사본 서버(3100) — 0단계 2 |
| A | `account-scenarios` | 새 계정 `e2e93NN` + 로그인·찾기만 `wwwww`·`xxxxx` | 공용 계정의 비밀번호·이메일 변경·탈퇴 금지 |

- **영역마다 배정 계정만 쓴다.** 절차서가 다른 계정(남자10·남자01 …)을 지목하면 배정 계정으로 바꾸고 결과에 「대체: 남자10 → 남자21」처럼 적는다. 배정이 위와 다르면(계정을 새로 나누면) **영역마다 겹치지 않게 배정하고 `runs.md`의 그 실행 블록에 표로 적는다.**
- **`aaaa`·`aaaaa`·`admin`에 게임·매칭 기록을 남기지 않는다**(보기만 — `admin`은 게시판 공지·신고 처리 · **오픈 전의 클럽 만들기**(L 절 — 클럽은 게임 · 매칭 기록이 아니다)만). 다른 영역의 매칭에 이 셋을 넣지 않는다.
- 새 `@e2e.test` 계정의 번호는 영역마다 대역을 나눈다(위 표의 `92NN`·`73NN`·`93NN`).
- 정리 SQL(`scripts/e2e-cleanup.sql`)·`npm run db:reset-dev`는 **돌리지 않는다**(다른 영역의 데이터를 지운다). `run_match_jobs()`를 부르면 다른 영역의 매칭도 함께 처리된다(「경기 종료」 알림 등) — 부른 시각을 적는다.
- 로그인 시도 제한(아래 「도구」)을 여섯 영역이 나눠 쓴다 — 로그인 세션은 한 번 만들어 `storageState`로 재사용한다.
- 저장소 파일(코드·문서)은 실행 중에 고치지 않는다. 절차서와 코드가 다르면 「절차서 어긋남」으로 적고(근거 — `CLAUDE.md`·`docs/screens.md`가 정본) 실행이 끝난 뒤 한 사람이 고친다.
- DB 확인·보조 액션은 Supabase MCP `execute_sql`. 사용자 컨텍스트는
  `select set_config('request.jwt.claims', json_build_object('sub', '<uuid>', 'role', 'authenticated')::text, true);`
  로 바꾼 뒤 RPC를 부른다(같은 문장 안에서). 상태 검증은 읽기 전용 SELECT.

## 계정 역할

| 역할 | 이름 | 아이디(`login_id`) | 이메일 | uuid | 용도 |
|---|---|---|---|---|---|
| A 호스트 | 남자01 | `aaaa` | `aaaa@dev.test` | `d0b02cb0-b62a-471a-807e-334d4fe7d2b9` | 테스트 매칭의 호스트(**기록 0건**의 초기 계정) |
| B | 남자02 | `bbbb` | `bbbb@dev.test` | `ec42bbcd-83e5-4a06-9a4c-457450f31d2b` | 참가 신청 · 스코어 수정 |
| C | 남자03 | `cccc` | `cccc@dev.test` | `350ba769-3a10-4c75-b1e0-7bad6f6f4d5b` | 비밀번호 입장 · 내보내기 |
| D | 남자04 | `dddd` | `dddd@dev.test` | `1fce0aa3-6e18-4144-83c9-72a384973169` | 복식 네 번째 자리 |
| E | 여자01 | `aaaaa` | `aaaaa@dev.test` | `f200479b-34e1-4973-ac5a-2bedd83315a8` | 혼합 복식(**기록 0건**) |
| F | 여자02 | `bbbbb` | `bbbbb@dev.test` | `6b460e41-b586-4960-ad27-d2b47e07120e` | 혼합 복식 |
| G 구글 | (없음) | null(소셜 전용) | 오너의 구글 계정 | — | 구글 로그인(**M** — 사용자 수동 조작). 12-01 초기화 때 지웠다 — dev에서 구글로 로그인하면 프로필 완성 화면부터 새로 만들어진다 |

### 테스트 계정 53개 (12-01 초기화)

| | 이름 · 닉네임 | 아이디 | 이메일 |
|---|---|---|---|
| 남자 26 | 남자01~26 · 남자닉네임01~26 | **4글자** `aaaa` `bbbb` … `zzzz` | `<아이디>@dev.test` |
| 여자 26 | 여자01~26 · 여자닉네임01~26 | **5글자** `aaaaa` `bbbbb` … `zzzzz` | `<아이디>@dev.test` |
| 관리자 | 관리자 | `admin` | `admin@dev.test` |

비밀번호는 전부 `123123`. **로그인은 아이디만**(0113 — 이메일을 넣으면 안내 문구가 나온다). 번호와 글자는 순서대로 짝이다(01 = a, 02 = b … 10 = j … 26 = z). `123123`은 비밀번호 규칙에 못 미쳐서 로그인하면 홈이 아니라 통계 화면에 「약한 비밀번호」 안내와 함께 착지한다. 이메일이 `.test`인 이유는 실제로 존재할 수 없는 주소라 메일 발송을 켜도 밖으로 나가지 않기 때문이다(가입 시험용 `@e2e.test`와 다른 도메인이라 정리 SQL이 지우지 않는다).

**눈여겨볼 계정**

| 아이디 | 무엇을 보려고 |
|---|---|
| `aaaa`(남자01) · `aaaaa`(여자01) · `admin` | **기록 0건** — 홈·통계·경기 결과의 예시 패널(H16). 시드는 이 셋을 어떤 매칭·게임에도 넣지 않는다. **기록을 남기지 않는다** — 전환 테스트(H18)로 게임을 적었으면 정리 SQL 뒤에 `npm run db:backfill-personal-ntrp`까지 돌려 `personal_ntrp`를 비운다(정리 SQL은 게임만 지운다) |
| `jjjj`(남자10) | 주인공 — 견본 매칭 대부분에 참가(호스트·신청 중·비공개), 기록이 가장 많다(54게임) |
| `zzzz`(남자26) · `zzzzz`(여자26) | 3게임뿐 — 랭킹 기준(5게임)에 못 미친다 |
| `yyyy`(남자25) | 통계 비공개 — 남이 프로필을 열면 가려진다. 랭킹에도 나오지 않는다 |
| `admin` | 관리자 — 내 정보에 「코트명 정리」. 기록 0건 |

나머지 계정은 기록이 18~45게임씩, 9월·10월·11월에 고루 있다(시드가 실행한 날 기준 90일 전부터 넣는다). 비공개 견본 매칭의 비밀번호는 `1234`. 테스트 계정의 `personal_ntrp`·통계가 오염되는 것은 허용한다. **A~F는 탈퇴시키지 않는다** — 탈퇴는 아래 신규 계정으로만.

**다시 깨끗한 상태로**(dev에서만): `npm run db:reset-dev`(계정·매칭·게임·알림·코트를 전부 지우고 53개를 다시 만든다 — 구글 계정 등 그 밖의 계정도 지워진다) → `scripts/seed-dev.sql` 실행 → `npm run db:backfill-personal-ntrp`. 관리자 API가 `123123`을 받지 않아 스크립트가 임시 비밀번호로 만든다 — `scripts/reset-dev.ts` 머리의 SQL 한 줄로 해시를 덮어쓴다. 기록만 다시 넣으려면 `seed-dev.sql` 머리의 delete 문.

계정 전환: 헤더의 로그아웃 폼(`form[action]` 안의 submit 버튼, 아이콘 + `로그아웃`) → 랜딩(`/`)에 떨어진다 → `/login`을 열어 `#identifier`·`#password` 입력 → `로그인`.

### 신규 가입·탈퇴 전용 계정 (Week 62)

가입 폼과 탈퇴는 실제로 행을 만들고 익명화하므로 **그때그때 새로 만드는 계정**을 쓴다.

| 항목 | 값 | 이유 |
|---|---|---|
| 이메일 | `e2e<n>@e2e.test` | 정리 SQL이 이 도메인으로 찾는다 |
| 아이디 | `e2esignup<n>` | 영문 소문자·숫자 4~20자 |
| 닉네임 | `e2e_signup<n>` | 2~20자 |
| 이름 | `테스트가입자` | 이름에는 숫자를 넣을 수 없다(0081) |
| 비밀번호 | `E2e!pass<n>` | 8자 + 영문 + 숫자 + 특수문자 |
| 휴대폰 | `010-1234-56<nn>` 또는 비움 | 선택 입력 |

온보딩 게이트(A5)는 아이디(비밀번호) 가입자가 항상 `ntrp`를 갖고 있어 자연히 밟을 수 없다 — 신규 계정에 SQL로 `update public.users set ntrp = null, gender = null, dominant_hand = null, tennis_start_date = null where email = 'e2e<n>@e2e.test';`를 넣어 만든다.

**회원 정리** — 탈퇴는 `public.users.email`을 `deleted+<uid>@deleted.local`로 바꾸므로 `public`만 보면 못 찾는다. 아직 탈퇴하지 않은 계정은 `scripts/e2e-cleanup.sql`이 `auth.users.email like '%@e2e.test'`로 id를 잡아 **두 테이블을 함께** 지운다(둘 사이에 FK가 없어 한쪽만 지우면 고아가 남는다). **0115부터 탈퇴하면 `auth.users` 행이 지워지므로** 이메일로는 못 찾는다 — 그래서 같은 스크립트가 「`deleted_at`이 있고 `auth.users` 행이 없는」 `public.users` 행도 함께 지운다(dev 전용 — dev의 시드 계정 53개에는 탈퇴 행이 없어 E2E가 남긴 것만 걸린다). 그 계정이 만든 매칭·기록은 같은 스크립트가 태그로 먼저 지운다.

## 태그 규약

- 테스트 매칭은 **코트명**을 `E2E-<시나리오>`로 넣는다(예: `E2E-M3`). 목록·상세 머리에 그대로 보여 식별이 쉽고, 정리 SQL이 이 값으로 찾는다 — `E2E-%` 전체를 잡는다.
- 매칭 없는 직접 기록도 **코트명**을 `E2E-R<n>`으로 넣는다(메모만 달면 지운 게임의 수정 기록이 정리 SQL에 안 잡힌다 — `game_edits`에는 메모가 없다).
- **비공개 매칭도 코트명을 반드시 넣는다** — 참가 전에는 명단이 안 보여 태그 없이는 손으로 찾기 어렵다.
- 비회원 이름은 `E2E비회원1` … 처럼 접두를 붙인다(같은 이름 거부 `guest_name_taken` 검증에도 쓴다).

## 정리 SQL

**`scripts/e2e-cleanup.sql`** 하나다 — 태그(코트명 `E2E-%`)로 잡은 매칭·게임·그 매칭의 알림과 `@e2e.test` 계정을 한 트랜잭션으로 지우고 마지막 SELECT가 전부 0이어야 한다(매칭을 지우면 명단·비회원·신청·수정 기록은 cascade로 함께 간다). **dev(테스트 서버)에서만** 돌린다: Supabase MCP `execute_sql`에 파일 전체를 그대로 보낸다.

## 도구 메모 (runs.md에서 승격)

- **1순위 = 독립 node + playwright 스크립트**(12-15 밤 여섯 영역 모두 이것으로 돌렸다). npx 캐시의 `playwright`를 불러 시스템 크롬으로 띄운다:
  ```js
  import { createRequire } from 'node:module'
  const require = createRequire('/Users/pangnima/.npm/_npx/<해시>/node_modules/')   // ls ~/.npm/_npx/*/node_modules/playwright 로 찾는다
  const { chromium, webkit, devices } = require('playwright')
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: 'state-bbbb.json' }) // 계정마다 새 컨텍스트
  ```
  스크립트·스크린샷은 스크래치 폴더의 영역 폴더에만 둔다. dev 서버의 첫 컴파일이 느리니 timeout은 30~60초. `page.on('pageerror')`·`page.on('console')`(type error)을 모아 적는다.
- **로그인 세션 재사용**: 계정마다 한 번 `/login` 폼(`#identifier`·`#password` → `form button[type=submit]`)으로 로그인하고 `ctx.storageState({ path })`로 저장해 다음 컨텍스트에 싣는다. 비밀번호 `123123` 계정은 로그인 뒤 `/profile/<id>?notice=weak_password`에 착지한다(정상).
- **로컬 로그인 시도 제한**: 아이디 → 이메일 조회 `resolve_login_email`의 제한은 출처마다 분당 10회인데, 로컬에서는 모든 요청의 subject가 `ip:::1` **하나**다 — 여러 스크립트가 동시에 로그인하면 「요청이 너무 많습니다」가 뜬다. 결함이 아니다: 20~30초 기다렸다 다시 하고, 위 세션 재사용으로 로그인 횟수를 줄인다.
- **Next dev 표시**: 390px에서 dev 서버의 Next 표시(왼쪽 아래 N 배지, `nextjs-portal`)가 하단 탭 「홈」을 덮어 실제 클릭을 가로챈다. 클릭 전에 숨긴다 — `await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })`. 운영 빌드(`next start`)에는 없다.
- **메일 링크 재현**(메일을 받을 수 없는 `@e2e.test`·`@dev.test`): 메일을 보내게 한 뒤(비밀번호 찾기 · 아이디 찾기 · 이메일 변경) dev DB에서 `select token_hash, token_type from auth.one_time_tokens where user_id = '<uuid>' order by created_at desc limit 1;` → `/auth/confirm?token_hash=<token_hash 그대로 — pkce_ 접두 포함>&type=recovery`(이메일 변경은 `type=email_change`)를 연다. service_role이 있으면 `auth.admin.generateLink({ type: 'recovery', email })`의 `hashed_token`도 된다(메일은 나가지 않는다).
- **`next start`(운영 빌드)의 `/auth/confirm`**은 `https://localhost…`로 리다이렉트한다(Next가 붙이는 `x-forwarded-host` — Vercel에서는 맞는 동작). 메일 링크 흐름은 로컬 dev 서버(3000)에서 돌리거나, 운영 빌드에서는 그 `Location` 한 번만 `http`로 바꿔 따라간다.
- **푸시**(P 절): 키 있는 사본 서버(0단계 2) + **`chromium.launchPersistentContext(<프로필 폴더>, { channel: 'chrome' })`** — 일반 `browser.newContext()`는 시크릿이라 크롬이 Push API를 막는다(「incognito에서 Push API 미지원」). 권한은 `ctx.grantPermissions(['notifications'], { origin })`, 막힌 브라우저는 CDP `Browser.setPermission`(denied). **standalone(홈 화면 앱) 판정**은 CDP `Emulation.setEmulatedMedia`의 `display-mode`가 `matchMedia`에 닿지 않으므로 `addInitScript`로 대역한다:
  ```js
  await ctx.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { ...real(q), matches: true, media: q } : real(q))
  })
  ```
  아이폰 사파리는 `webkit.launch()` + `devices['iPhone 13']`(또는 playwright-ios MCP). 워커가 띄운 알림은 `(await navigator.serviceWorker.ready).getNotifications()`로 읽는다.
- **입력 미도달**(Playwright MCP·영구 프로필의 첫 탭): `fill`은 되는데 `click`·`type`이 문서에 닿지 않는 상태가 간헐적으로 생긴다(`window` capture 단계의 `pointerdown`도 0). 같은 컨텍스트에서 `context().newPage()`로 새 탭을 열면 복구된다 — 첫 클릭이 반응하지 않으면 재시도하지 말고 새 탭으로. MCP 브라우저는 닫아도 로그인이 남으니 비로그인 흐름(특히 초대 링크 — 로그인 상태면 여는 것만으로 참가된다) 전에 `clearCookies()`.
- **확인 팝업**: 네이티브 `confirm()`은 없다 — 확인을 묻는 행동은 전부 `ConfirmButton`(AlertDialog)이라 팝업 안의 확인 버튼을 한 번 더 누른다(`role=alertdialog` 안의 버튼).
- **폼 제출**: [저장하기]·[아이디 찾기] 같은 submit 버튼 클릭이 닿지 않으면 `form.requestSubmit()`으로 우회한다(서버 액션은 그대로 돈다).
- **뷰포트**: 390×844 먼저, 그다음 1280×900 — 「환경」과 같다. 터치 기기 흉내는 `newContext({ hasTouch: true, isMobile: true })`(`pointer: coarse` 갈래 — 홈 알림 카드 등).
- **dev 전용 경고**: `Performance.measure … negative time stamp` pageerror는 Next dev의 계측이다(화면 영향 없음) — 적되 결함으로 세지 않는다.
- **수단 M**(구글): 사용자가 브라우저를 조작하고, 실행자는 SQL(`users`·`auth.users`)과 `auth_logs`(`/authorize` referer·`/token` pkce)로 검증한다.

## 공통 점검 (방문한 모든 화면)

시나리오 칸에 적혀 있지 않아도 화면을 열 때마다 본다. 걸리면 그 시나리오를 ⚠로 적는다.

| 점검 | 방법 | 기대 |
|---|---|---|
| 콘솔 오류 | `page.on('pageerror')` + `console` type `error` | 0건 — **hydration 경고 포함**(12-15: `/record` 새 줄 key가 서버·브라우저에서 달랐다). 위 「dev 전용 경고」와 오프라인 시험의 `ERR_INTERNET_DISCONNECTED`만 예외 |
| 가로 넘침 | `[...document.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible')` + `documentElement.scrollWidth > innerWidth` | 0개(말줄임 `truncate` 칸은 `overflow: hidden`이라 걸리지 않는다) |
| 문서 스크롤 | `document.documentElement.scrollHeight === innerHeight` | 셸 화면 전부 참(스크롤은 `<main>`만 — H15) |
| 이모지 | `/[\p{Emoji_Presentation}\u{FE0F}]/u.test(document.body.innerText)`(`no-emoji.test.ts`와 같은 식 — 글자로 그려지는 기호 © ⚠ ⇄ ★는 걸지 않는다) | 거짓(design-system §6.4 — 12-15: 통계의 「🧊 연패」) |
| **남의 실명** | 화면 `innerText`와 페이지 HTML에서 `/(남\|여)자\d{2}/g` | **본인 실명 말고 0건**(`rebuild-scenarios.md` N8 — 관리자 신고 화면과 회원 검색의 네트워크 응답만 예외) |

## 실행 방법

1. `runs.md`에 새 실행 블록(날짜·커밋 해시·실행자)을 연다.
2. 앞 실행의 잔재는 지우지 않아도 된다(오너 12-15) — 새 매칭·새 태그로 시작해 앞 데이터에 기대지 않는다. 깨끗한 상태가 꼭 필요할 때만 `scripts/e2e-cleanup.sql`(마지막 SELECT가 전부 0).
3. 절차서의 시나리오를 번호 순서로 따른다. 각 단계는 **조작 → 기대 결과 → 검증** 순으로, 검증 열의 SQL이 있으면 실행해 값을 적는다.
4. 결과는 절차서가 아니라 `runs.md`에 적는다(절차서는 안정적으로 유지). 라벨·URL이 코드와 어긋나면 **절차서를 그 자리에서 고친다**.
5. 결함은 그 실행 블록에 바로 적는다(재현·기대·실제). 뒤 시나리오를 막는 것만 그 자리에서 판단을 묻는다.
6. 끝나면 `runs.md` 마감 — **남긴 시험 데이터**(매칭 태그·계정)를 한 줄로 적고 상단 **「시나리오별 최근 통과」 매트릭스**의 해당 행을 갱신한다(정리 SQL은 돌리지 않는다 — 오너 12-15).

## 문서 갱신 규칙

| 파일 | 언제 |
|---|---|
| `README.md` | 계정·태그·정리·도구 규약이 바뀔 때 |
| 절차서 | 흐름·라벨·가드가 바뀔 때 그 행만. 회귀 근거(Week·마이그레이션)는 비고에 남긴다 |
| `runs.md` | 실행마다 append. 지우지 않는다. **상단 매트릭스만** 최신 상태로 고친다(무엇을 언제 마지막으로 통과했나) |

매칭·게임·직접 기록 코드를 건드린 커밋은 해당 시나리오 번호를 다시 돌리고 `runs.md`에 한 줄 남긴다(CLAUDE.md 완료 체크리스트).
