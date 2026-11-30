# 브라우저 E2E — 실행 규약

> 이 파일은 **환경·계정·태그·정리·도구·갱신 규칙**만 담는다. 무엇을 누르고 무엇이 보여야 하는지는 절차서에, 결과와 발견한 결함은 `runs.md`에 적는다.

## 절차서 인덱스

| 절차서 | 범위 | 시나리오 | 태그 |
|---|---|---|---|
| `rebuild-scenarios.md` | **현행(Week 72~)** — R 경기 기록 · M 매칭(공개·비공개·초대 링크·비회원·게임 보드·확정) · G 경기 결과 · H 홈·통계·랭킹·셸 | R·M·G·H | 코트명·메모 `E2E-<시나리오>` |
| `account-scenarios.md` | 계정 생명주기 — 미들웨어 경계·회원가입·로그인·아이디/비밀번호 찾기·온보딩 게이트·내 정보·비밀번호 변경·구글·탈퇴 | A0~A9 | 신규 계정 `@e2e.test` |

재구축 이전의 절차서(매칭 룸 S0~S15 · 기록 R1~R5 · 여정 J1~J3)와 결함·UX 대장은 `docs/history/e2e-pre-rebuild/`에 있다 — 사라진 흐름(확인·이의·초대 수락·로테이션)의 기록이라 더 돌리지 않는다.

실행 순서는 A(탈퇴 A9 제외) → R → M → G → H → A9. 앞 단계의 데이터에 기대지 않도록 단계마다 정리 SQL을 돌린다.

## 환경

- 원격 Supabase **dev**(프로젝트 `xiwwbgltkbvxdzxxxoba`)를 그대로 쓴다. 로컬 스택 없음. **prod(`rjuhydxaoizgfiatyfpo`)에서는 절대 돌리지 않는다**(Week 68 — 테스트 계정·`E2E-%` 태그·정리 SQL은 전부 dev의 것이다).
- 앱은 `npm run dev`(http://localhost:3000). 뷰포트 **1280×900** 고정 — 헤더 [로그아웃] 텍스트가 `sm` 미만에서 숨는다.
- 브라우저는 **Playwright MCP**(`browser_navigate` / `browser_snapshot` / `browser_click` / `browser_type` / `browser_handle_dialog`). Chrome 확장은 이 앱에서 스크린샷·스크립트 주입 타임아웃이 잦아 보조로만. **MCP가 둘 다 안 닿으면**(Week 63) npx 캐시의 `playwright` 패키지를 node 스크립트에서 `chromium.launch({ channel: 'chrome', headless: true })`로 띄운다 — 로그인은 `/login` 폼 제출, 파일 업로드는 `setInputFiles`, 배치마다 `browser.newContext()`. 스토리지 객체는 SQL로 지울 수 없다(`storage.protect_delete`) — supabase-js로 그 계정에 로그인해 `storage.from('avatars').remove()`.
- DB 확인·보조 액션은 Supabase MCP `execute_sql`. 사용자 컨텍스트는
  `select set_config('request.jwt.claims', json_build_object('sub', '<uuid>', 'role', 'authenticated')::text, true);`
  로 바꾼 뒤 RPC를 부른다(같은 문장 안에서). 상태 검증은 읽기 전용 SELECT.

## 계정 역할

| 역할 | 이름 | 이메일 | 아이디(`login_id`) | uuid | 용도 |
|---|---|---|---|---|---|
| A 호스트 | 남자01 | `aaa@aaa.com` | `namja01` | `74a001d0-dbcd-4267-b170-e1508c0c4245` | 테스트 매칭의 호스트(기록 0건의 초기 계정) |
| B | 남자02 | `bbb@bbb.com` | `namja02` | `ea590465-a547-429e-ade0-100e63ac78e0` | 참가 신청 · 스코어 수정 |
| C | 남자03 | `ccc@ccc.com` | `namja03` | `8416914e-438a-42d2-a262-dbfc645bd13e` | 비밀번호 입장 · 내보내기 |
| D | 남자04 | `ddd@ddd.com` | `namja04`(시작일은 Week 62 A6.9에서 `2019/12`로 채움) | `465f21cc-7497-43c5-b807-edc0ff1d0faf` | 복식 네 번째 자리 |
| E | 여자01 | `aaaa@aaaa.com` | `yeoja01` | `b9f16281-e62c-4989-a59c-395cee6e344e` | 혼합 복식 |
| F | 여자02 | `bbbb@bbbb.com` | `yeoja02` | `df9ca938-3c82-455e-acc5-e94d5bd3ea1a` | 혼합 복식 |
| G 구글 | 장평우 | `pangnima@gmail.com` | null(소셜 전용) | — | 구글 로그인(**M** — 사용자 수동 조작) |

비밀번호는 전부 `123123`. **로그인은 아이디만**(0113 — 이메일을 넣으면 안내 문구가 나온다): 남자NN = `namjaNN` · 여자NN = `yeojaNN` · 관리자 = `admin`(11-30에 `scripts/dev-login-ids.sql`로 붙였다 — 새 dev 계정을 시드하면 다시 실행). **관리자와 실명 계정(J Pi·장평우·정서윤)은 쓰지 않는다.** 11-26에 dev의 경기·매칭·알림을 전부 지우고 `scripts/seed-dev.sql`로 다시 넣었다(매칭 12 · 직접 기록 38게임 · 수정 기록 — 남자02~26·여자02~26이 재료, 남자24~26의 예전 기록도 이때 지워졌다). 다시 깨끗한 상태가 필요하면 그 파일 머리의 delete 문 → 파일 실행 → `npm run db:backfill-personal-ntrp`. 비공개 시드 매칭의 비밀번호는 `1234`. 테스트 계정의 `personal_ntrp`·통계가 오염되는 것은 허용한다. **A~G는 탈퇴시키지 않는다** — 탈퇴는 아래 신규 계정으로만.

계정 전환: 헤더의 로그아웃 폼(`form[action]` 안의 submit 버튼, 아이콘 + `로그아웃`) → `/login`에서 `#identifier`·`#password` 입력 → `로그인`.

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

온보딩 게이트(A5)는 이메일 가입자가 항상 `ntrp`를 갖고 있어 자연히 밟을 수 없다 — 신규 계정에 SQL로 `update public.users set ntrp = null, gender = null, dominant_hand = null, tennis_start_date = null where email = 'e2e<n>@e2e.test';`를 넣어 만든다.

**회원 정리** — 탈퇴는 `public.users.email`을 `deleted+<uid>@deleted.local`로 바꾸므로 `public`만 보면 못 찾는다. `scripts/e2e-cleanup.sql`이 `auth.users.email like '%@e2e.test'`로 id를 잡아 **두 테이블을 함께** 지운다(둘 사이에 FK가 없어 한쪽만 지우면 고아가 남는다). 그 계정이 만든 방·기록은 같은 스크립트가 태그로 먼저 지운다.

## 태그 규약

- 테스트 매칭은 **코트명**을 `E2E-<시나리오>`로 넣는다(예: `E2E-M3`). 목록·상세 머리에 그대로 보여 식별이 쉽고, 정리 SQL이 이 값으로 찾는다 — `E2E-%` 전체를 잡는다.
- 매칭 없는 직접 기록도 **코트명**을 `E2E-R<n>`으로 넣는다(메모만 달면 지운 게임의 수정 기록이 정리 SQL에 안 잡힌다 — `game_edits`에는 메모가 없다).
- **비공개 매칭도 코트명을 반드시 넣는다** — 참가 전에는 명단이 안 보여 태그 없이는 손으로 찾기 어렵다.
- 비회원 이름은 `E2E비회원1` … 처럼 접두를 붙인다(같은 이름 거부 `guest_name_taken` 검증에도 쓴다).

## 정리 SQL

**`scripts/e2e-cleanup.sql`** 하나다 — 태그(코트명 `E2E-%`)로 잡은 매칭·게임·그 매칭의 알림과 `@e2e.test` 계정을 한 트랜잭션으로 지우고 마지막 SELECT가 전부 0이어야 한다(매칭을 지우면 명단·비회원·신청·수정 기록은 cascade로 함께 간다). **dev(테스트 서버)에서만** 돌린다: Supabase MCP `execute_sql`에 파일 전체를 그대로 보낸다.

## 도구 메모 (runs.md에서 승격)

- **입력 미도달**: Playwright MCP에서 `fill`은 되는데 `click`·`type` 이벤트가 문서에 닿지 않는 상태가 간헐적으로 생긴다. 같은 컨텍스트에서 `page.context().newPage()`로 새 탭을 열면 즉시 복구된다. 단계마다 첫 클릭이 반응하지 않으면 재시도하지 말고 새 탭으로 갈아탄다.
- **확인 팝업**: 네이티브 `confirm()`은 없다 — 확인을 묻는 행동은 전부 `ConfirmButton`(AlertDialog)이라 팝업 안의 확인 버튼을 한 번 더 누른다(`role=alertdialog` 안의 버튼).
- **폼 제출**: [저장하기]·[아이디 찾기] 같은 submit 버튼 클릭이 닿지 않으면 `form.requestSubmit()`으로 우회한다(서버 액션은 그대로 돈다).
- **뷰포트**: 기본 1280×900. 모바일 관찰은 `browser_resize` 390×844.
- **수단 M**(구글): 사용자가 브라우저를 조작하고, 실행자는 SQL(`users`·`auth.users`)과 `auth_logs`(`/authorize` referer·`/token` pkce)로 검증한다.

## 실행 방법

1. `runs.md`에 새 실행 블록(날짜·커밋 해시·실행자)을 연다.
2. `scripts/e2e-cleanup.sql`을 먼저 돌려 잔재 0을 확인한다(S0).
3. 절차서의 시나리오를 번호 순서로 따른다. 각 단계는 **조작 → 기대 결과 → 검증** 순으로, 검증 열의 SQL이 있으면 실행해 값을 적는다.
4. 결과는 절차서가 아니라 `runs.md`에 적는다(절차서는 안정적으로 유지). 라벨·URL이 코드와 어긋나면 **절차서를 그 자리에서 고친다**.
5. 결함은 그 실행 블록에 바로 적는다(재현·기대·실제). 뒤 시나리오를 막는 것만 그 자리에서 판단을 묻는다.
6. 끝나면 `scripts/e2e-cleanup.sql` → 잔재 0 → `runs.md` 마감 + 상단 **「시나리오별 최근 통과」 매트릭스**의 해당 행을 갱신한다.

## 문서 갱신 규칙

| 파일 | 언제 |
|---|---|
| `README.md` | 계정·태그·정리·도구 규약이 바뀔 때 |
| 절차서 | 흐름·라벨·가드가 바뀔 때 그 행만. 회귀 근거(Week·마이그레이션)는 비고에 남긴다 |
| `runs.md` | 실행마다 append. 지우지 않는다. **상단 매트릭스만** 최신 상태로 고친다(무엇을 언제 마지막으로 통과했나) |

매칭·게임·직접 기록 코드를 건드린 커밋은 해당 시나리오 번호를 다시 돌리고 `runs.md`에 한 줄 남긴다(CLAUDE.md 완료 체크리스트).
