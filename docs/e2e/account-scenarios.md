# 계정 생명주기 E2E 절차서 — A0~A9

> 규약(계정·태그·정리 SQL·도구)은 `README.md`. 결과와 결함은 `runs.md`. 표의 열은 `rebuild-scenarios.md`와 같다 — `#` · `계정` · `조작`(코드 라벨 그대로, `[ ]`는 버튼) · `기대` · `검증`(앱 술어 / RPC / SQL / vitest) · `수단`(B 브라우저 · S SQL · V vitest · M 사용자 수동 조작 + 실행자 검증 · 코드).
>
> 신규 가입 계정은 `e2e<n>@e2e.test`(README 「신규 가입·탈퇴 전용 계정」). 테스트 계정(`aaaa`~ · `admin`)은 탈퇴시키지 않는다. **A9(탈퇴)는 마지막 Phase에서** 돌린다. 표의 「A」는 남자01(`aaaa`), 「G」는 구글 전용 계정(오너의 구글 계정으로 dev에 가입 — 12-01 초기화로 지워지면 다시 가입한다).

> **12-16 갱신**(12-15 밤 전체 실행의 어긋남 반영): 구분선 글자 「또는」 · 헤더는 실명(이름 표기 — `rebuild-scenarios` N 절) · 비밀번호 불일치 문구 · 온보딩 [가입 완료] · 가입 서버 거절 뒤 동의 체크 유지(1.12) · 보호 칸 넷(6.8, 0136) · 콜백과 게이트의 같은 술어(5.10). **병렬 실행**이면 `aaaa`·남자20·C·D 대신 새 `e2e93NN` 계정과 로그인·찾기 전용 `wwwww`·`xxxxx`(README 「병렬 실행 규약」) — 공용 계정의 비밀번호·이메일 변경·탈퇴는 하지 않는다. 메일 링크는 `auth.one_time_tokens`로 재현한다(README 「도구」).
>
> **12-11 갱신**: 계정 메일을 켰다(Resend — 스위치 `AUTH_MAIL_ENABLED`는 운영 수신 확인 뒤 같은 날 걷었다, 메일은 늘 나간다) — A3·A4·A6의 메일 흐름은 실제로 받는다. 가입 이메일은 확인하지 않고, 대신 **아이디 계정에 붙은 소셜 로그인을 거절**한다(2.6·8.6). 12-01(0115·0116): 탈퇴는 현재 비밀번호를 받고(비밀번호 계정) 로그인 계정까지 지운다 → 같은 이메일·아이디로 재가입된다 · [로그아웃]은 이 기기만, 착지는 랜딩(`/`). 실행 기록은 `runs.md`.
>
## 경우의 수 표

| 축 | 값 | 시나리오 |
|---|---|---|
| 진입 상태 | 비로그인 / 로그인 / 탈퇴자 / 온보딩 미완성(ntrp null) | A0 / A0·A2 / A9 / A5 |
| 식별자 | 아이디만(0113) / 대문자·공백 정규화 / 이메일을 넣으면 안내 / 없는 아이디 / 소셜 전용 | A2·A3 |
| 가입 필드 | 아이디·이메일·비밀번호·확인·이름·닉네임·휴대폰·성별·주력손·시작일·NTRP·라켓·동의·사진 | A1 (전수) |
| 유일성 | 아이디·닉네임·이메일 실시간 + 서버 + 인덱스 / 탈퇴자 재사용 | A1 / A9 |
| 1회 입력 | 아이디(null이면) · 시작일(null이면) · NTRP·성별·주력손(가입 시) | A6 / A5 |
| 비밀번호 | 정책 4규칙 · 변경 · 찾기(메일) · 약한 비밀번호 배너 | A1·A7 / A4 / A2 |
| 소셜 | 재로그인 · next 복귀 · **아이디 계정에 붙으면 거절** · 탈퇴 뒤 새 계정 · 재가입 완성 화면 | A8 (M) / A9 |

## A0 준비 — 미들웨어 경계

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 0.1 | — | 정리 SQL(태그·회원) | 잔재 0 | README | S |
| 0.2 | 비로그인 | `/profile/settings` · `/games` · `/onboarding/profile` · `/matches/new?x=1` | 각각 `/login?next=<원경로+쿼리 인코딩>`(옛 `/me/personal-matches`·`/match-rooms/*`는 `next.config` 리다이렉트가 먼저 새 경로로 보낸다) | `lib/supabase/middleware.ts` 보호 목록 | B |
| 0.3 | 비로그인 | `/find-id` · `/forgot-password` · `/guide` · `/terms` · `/` | 리다이렉트 없이 열린다(옛 `/tiers`는 `next.config`가 `/`로 보낸다) | 공개 경로 | B |
| 0.4 | 비로그인 | `/login?next=//evil.example` → 로그인 | `//`는 거부 → `/home` | `isSafeNext` | B |
| 0.5 | A | 로그인 상태로 `/login` · `/signup` · `/` | 전부 `/home` | `isAuthRoute` 정확 일치 | B |
| 0.6 | A | 로그인 상태로 `/find-id` · `/forgot-password` | `/home`으로 리다이렉트(auth 라우트 — Week 63 U-4) | `middleware.ts` `isAuthRoute` | B |
| 0.7 | A | 로그아웃 | 랜딩(`/`). 뒤로가기로 보호 페이지 → `/login?next=` | `logoutAction`(`scope: 'local'`) | B |

## A1 이메일 가입 — 필드 전수 · 실시간 중복 · 제출 잠금

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 1.1 | 비로그인 | `/signup` | 제목 `계정 만들기`, [카카오 로그인] · [Google로 계속하기] + 구분선 「또는 아이디로 가입」(`AuthDivider` — 옛 `OR`), 「이미 계정이 있으신가요? 로그인」. **[회원가입] 비활성**(빈 폼) | `pwWeak`·`tennisMissing` 초기 true | B |
| 1.2 | — | 아이디 `abc` / `ABC_1` / `한글아이디` / `aaaa` / `e2esignup1` | `아이디는 4자 이상이어야 합니다.` / 입력 중 소문자로 바뀌거나 `영문 소문자·숫자·밑줄(_)만…` / 같은 문구 / `이미 사용 중인 아이디입니다.`(400ms 뒤) / `사용 가능한 아이디입니다.` | `validateLoginId`, RPC `is_login_id_taken` | B |
| 1.3 | — | 이메일 `abc` / `aaaa@dev.test` / `e2e1@e2e.test` | 형식 오류(브라우저 type=email + 앱) / `이미 가입된 이메일입니다.` + 같은 줄 [로그인]·[아이디 찾기] / 통과. 칸 아래 굵은 안내 「아이디·비밀번호를 찾을 때 이 주소로 메일이 갑니다.」(12-11 — 가입 이메일을 확인하지 않는다) | RPC `is_email_taken`(auth.users 기준) | B |
| 1.4 | — | 비밀번호 `abcdefgh` → `abcdefg1` → `E2e!pass1` | 체크리스트 `8자 이상`·`영문 포함`·`숫자 포함`·`특수문자 포함`이 2/4 → 3/4 → 4/4로 바뀜. 확인 칸 `E2e!pass2` → `비밀번호가 일치하지 않습니다.` | `PasswordRulesHint`, `validatePassword` | B |
| 1.5 | — | 이름 `홍길동1` / 21자 / `테스트가입자` | blur 후 `이름에는 숫자를 넣을 수 없습니다.` / `maxLength=20`이 잘라 21자 불가(문구 없음) / 통과 | `validateName`(DB 거울 없음 — 앱 전용) | B |
| 1.6 | — | 닉네임 `a` / `남자닉네임01`(A의 닉네임 — 이름 `남자01`은 닉네임이 아니다) / `e2e_signup1` | `닉네임은 2자 이상이어야 합니다.` / `이미 사용 중인 닉네임입니다.` / `사용 가능한 닉네임입니다.` | RPC `is_nickname_taken`(`lower(btrim)`) | B |
| 1.7 | — | 휴대폰 칸 | `010-` 프리필. `010-1` blur → `휴대폰 번호 형식이 올바르지 않습니다. (예: 010-1234-5678)`. `39920393030` 입력 → 입력은 받아 `399-2039-3030`으로 하이픈이 붙고, **blur 뒤 같은 형식 문구로 막는다**(앞자리가 010이 아니라서 — 입력 중에는 거부하지 않는다). `01012345601` → `010-1234-5601`. `010-`만 남기면 미입력으로 통과(선택) | `formatPhoneNumber`·`isValidMobilePhone`·`isBlankPhone` | B |
| 1.8 | — | 성별·주력손·NTRP 토글 | **셋 다 미선택으로 시작**(Week 56), 하단 안내 `성별·주력손·테니스 시작일·NTRP를 모두 채워야 다음으로 넘어갈 수 있습니다.` 셋을 고르고 시작일 `2030/01` → `년/월 형식으로 입력해 주세요 (예: 2022/07). 미래 월은 입력할 수 없습니다.` → `2022/07` → `2022년 7월부터` → 안내 사라짐 | `SignupTennisSection`, `parseYearMonth` | B |
| 1.9 | — | 라켓 `기타` 선택 → 빈 채로 제출 시도 | `racket_other` required로 막힘 → `테스트라켓` 입력 | `racket-field.tsx` | B |
| 1.10 | — | 동의 체크 안 하고 제출 | 브라우저 required 툴팁, 서버 미호출 | `agree_privacy` | B |
| 1.11 | — | 동의 체크 → 모든 필드 유효 → 비밀번호 확인만 틀리게 → [회원가입] | 버튼 비활성 그대로(`pwMismatch`). 고치면 활성 | disabled 조건 7종 | B |
| 1.12 | — | **실패 후 보존**: 폼을 모두 채우고 **개인정보 동의에 체크**한 뒤(실시간 검사는 통과한 상태), 제출 직전에 SQL로 **보조 계정**(따로 만든 `e2e<n+3>@e2e.test` — 테스트 계정 53개의 닉네임은 바꾸지 않는다)의 닉네임을 이 폼의 닉네임(`e2e_signup1`)으로 바꾼다 → [회원가입] | 서버 `이미 사용 중인 닉네임입니다.` + **입력값 유지**(Week 52 uncontrolled reset 수정) — **동의 체크(`#agree_privacy`의 `checked`)도 그대로**라 닉네임만 고쳐 바로 다시 제출된다(12-15 밤 수정: React 19의 폼 리셋이 DOM 체크를 풀어 다시 제출하면 required 툴팁이 떴다 — `ConsentCheckbox`가 리셋 뒤 state로 되돌린다. 온보딩 폼도 같은 조각). 끝나면 보조 계정 닉네임을 되돌린다 | `signupAction` 순서 8 · `consent-checkbox.tsx` | B+S |
| 1.13 | — | [회원가입] 성공 | `/home` 착지(환영 배너 없음 — 0게임 회원은 홈의 예시 패널). 초대 링크의 `next`로 왔으면 바로 그 매칭의 참가자. 헤더에 아바타(사진을 올렸다면 스토리지 URL, 512px webp) + PC(768px 이상)는 **실명** `테스트가입자`(헤더는 `userDisplay.name` — 나에게는 실명, `rebuild-scenarios` N6. 닉네임이 아니다) | `signupAction` | B |
| 1.14 | — | SQL | `public.users`: `login_id='e2esignup1'`, `email`, `nickname`, `name='테스트가입자'`, `phone='010-1234-5601'`, `gender·dominant_hand·ntrp·tennis_start_date='2022-07-01'`, `profile_image`=기본 아바타 경로, `racket_brand`·`racket_model`(1.9에서 「기타」를 고르면 `racket_brand`에는 「기타」가 아니라 **적은 이름 `테스트라켓`**이 저장된다), `deleted_at null`. `auth.users` 1행, `raw_user_meta_data`에 같은 값 | `handle_new_user` | S |
| 1.15 | — | anon 컨텍스트 SQL `is_login_id_taken('e2esignup1')`·`is_nickname_taken('E2E_SIGNUP1')`·`is_email_taken('E2E1@e2e.test')` | 전부 true(정규화·anon EXECUTE) | 0080·0081·0085 | S |
| 1.16 | — | 같은 이메일로 다시 가입(다른 아이디·닉네임) | 실시간 `이미 가입된 이메일입니다.` + 제출 잠금 | `emailTaken` | B |

## A2 로그인

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 2.1 | — | `/login` | 라벨 `아이디`(placeholder `아이디를 입력하세요`), `비밀번호` + 눈 아이콘(`비밀번호 표시`/`비밀번호 숨기기`), 링크 `아이디 찾기`·`비밀번호 찾기`·[회원가입], 구분선 「또는」 + [카카오 로그인] · [Google로 계속하기](12-25 — 카카오가 위). 「로그인 상태 유지」는 **없다**(2.8) | `login-form.tsx` | B |
| 2.2 | A·E | `aaaa` / `AAAA ` / `aaaaa` + `123123` | 로그인 → `/home`(테스트 계정은 비밀번호가 정책 미달이라 실제로는 2.7의 착지). **`aaaa@dev.test`(이메일)** → 로그인하지 않고 `이메일이 아니라 아이디로 로그인합니다. 아이디가 기억나지 않으면 아이디 찾기를 이용해 주세요.` | `classifyLoginInput`·`lookupLoginEmail`(0113) | B |
| 2.3 | — | `nobody99`+`123123` / `aaaa`+`wrong` / `ab`(형식 오류) | 전부 **같은 문구** `아이디 또는 비밀번호가 올바르지 않습니다.` | `INVALID_CREDENTIALS_MESSAGE` | B |
| 2.4 | — | 롤백 스모크: `set local role anon` / `authenticated`로 `resolve_login_email('aaaa','ip:x')` · service_role로 `('AAAA ','ip:203.0.113.9')` · 같은 subject 11번째 | **42501(권한 없음)** / `aaaa@dev.test` / `rate_limited`(다른 subject는 통과) — 아이디→이메일 열거가 닫혔다(0113). `pg_proc`에 옛 1인자 시그니처 없음 | 0113 | S |
| 2.5 | A | `/login?next=%2Fmatches%3Ftab%3Dmine` → 로그인 | `/matches?tab=mine` | hidden `next` | B |
| 2.6 | — | `/login?error=oauth` / `?error=deleted` / `?error=id_account` | 배너 `소셜 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.` / `탈퇴한 계정입니다.` / `이 이메일로 아이디 가입한 계정이 있어 구글로는 로그인할 수 없습니다. 아이디로 로그인해 주세요. 직접 가입한 적이 없다면 운영자에게 문의해 주세요.` | `mapAuthQueryError` | B |
| 2.7 | A | 비밀번호 `123123`(정책 미달)으로 로그인 | 대시보드 최소 길이 8이 **켜져 있으면** `/profile/<A>?notice=weak_password` + 배너 `비밀번호 규칙이 강화되었습니다.` … / 꺼져 있으면 배너 없음 → **SKIP(사유: 대시보드 설정)**으로 기록하고 Week 60 잔여 유지 | `data.weakPassword` | B |
| 2.8 | A | 로그인 폼 | 「로그인 상태 유지」 체크박스 **없음**(Week 63 U-pre-2 — 동작이 없던 UI를 없앴다) | — | B |
| 2.9 | A | 눈 아이콘 | 비밀번호 평문 토글, aria-label 전환 | — | B |

## A3 아이디 찾기

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 3.1 | 비로그인 | `/find-id` | 필드 `이름`(placeholder `가입할 때 적은 이름`)·`이메일`, 버튼 [아이디 찾기], 하단 링크 | — | B |
| 3.2 | — | `남자01` + ` AAAA@DEV.TEST ` | 카드 `회원님의 아이디는 **aa** 입니다.`(앞 2자 + 길이만큼 `*`) + `뒷부분은 가려져 있습니다. 전체 아이디는 가입한 이메일로 받을 수 있습니다.` + **[메일로 전체 아이디 받기]** + [로그인] [비밀번호 찾기] [다시 찾기] | `find_login_id` 마스킹 | B |
| 3.3 | — | `남자04` + `dddd@dev.test` | `회원님의 아이디는 **dd** 입니다.` — 테스트 계정은 모두 아이디가 있다(`scripts/reset-dev.ts`) | 0113 | B |
| 3.4 | — | 구글 전용 계정(G)의 이름 + 그 구글 이메일 | `이 계정은 **구글** 계정으로 가입했습니다…` + [Google로 계속하기] | `social` | M |
| 3.5 | — | `남자01` + `bbb@bbb.com` / 빈 이름 / `abc`(이메일 형식) | `입력한 이름과 이메일이 일치하는 회원이 없습니다.` / `이름을 입력해 주세요.` / `이메일 형식이 올바르지 않습니다.` | 어느 쪽이 틀렸는지 말하지 않는다 | B |
| 3.6 | — | 이름 칸 `남자01`(숫자 포함) | 통과(가입 규칙 미적용 — 의도) | plain input | B |
| 3.7 | — | 롤백 스모크: anon·authenticated로 `find_login_id('남자01','aaaa@dev.test','ip:x')` / service_role로 호출 | 42501 / jsonb에 `masked`만, `login_id` 원문 **없음** | 0113 | S |
| 3.8 | — | 3.2의 카드에서 [메일로 전체 아이디 받기](받을 수 있는 주소여야 한다 — 테스트 계정의 이메일을 잠시 실제 주소로 바꾼다) | `가입한 이메일로 링크를 보냈습니다. 링크를 열면 전체 아이디를 보여 드리고, 비밀번호도 새로 정할 수 있습니다.` — 메일의 링크 = 4.6의 재설정 링크. 한 주소에 시간당 3통(`recovery_mail`) | `sendLoginIdMailAction` | M(dev 실측 12-11) |

## A4 비밀번호 찾기 — 메일(12-11부터 늘 켜짐)

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 4.1 | 비로그인 | `/forgot-password` → 아이디 입력 → 제출 | 제목 아래 `아이디를 입력하면 가입한 이메일로 재설정 링크를 보내드립니다.` + 아이디 칸. 제출하면 폼 대신 `입력한 정보가 가입되어 있다면 가입한 이메일로 비밀번호 재설정 링크를 보냈습니다…` + `몇 분이 지나도 오지 않으면 스팸함을 확인하고, 그래도 없으면 운영자에게 문의해 주세요.`(mailto). 없는 아이디도 같은 문구(존재 여부 비노출) | `ForgotPasswordForm` | B |
| 4.2 | — | 실제 메일 받기(받을 수 있는 주소의 계정으로) | 메일 제목·보낸 사람 `noreply@ntrp.me`, 링크 = `/auth/confirm?token_hash=…&type=recovery` → 4.6과 같은 화면. 한 주소에 시간당 3통(`recovery_mail`) | `requestPasswordResetAction`, `setup-and-release.md` §7.6 | M(dev 실측 12-11) |
| 4.3 | — / A | `/reset-password` 세션 없이 / **평소 로그인 세션으로** | `/forgot-password`로 / **`/profile/settings`로**(11-30 — 재설정 링크로 들어온 세션만 연다. 전에는 로그인만 되어 있으면 현재 비밀번호 없이 바꿀 수 있었다) | `recoveryState` | B |
| 4.4 | — | `/auth/confirm?token_hash=bogus&type=recovery` / `?type=signup&token_hash=x`(받지 않는 종류) | 둘 다 `/forgot-password?error=expired` + 배너 `재설정 링크가 만료되었거나 이미 사용되었습니다. 다시 요청해 주세요.`(로그인 상태면 미들웨어가 `/home`으로 보낸다) | `parseConfirmType` | B |
| 4.5 | — | Supabase dev 대시보드의 Site URL | 메일 링크의 앞부분이 된다 — dev는 `http://localhost:3000`(또는 프리뷰 주소)이어야 링크가 열린다(12-11에 옛 주소가 남아 죽은 링크가 나갔다) | Auth 설정 | S |
| 4.6 | 남자20 | **메일 없이 재설정 흐름**: dev service_role로 `auth.admin.generateLink({ type: 'recovery', email })`의 `hashed_token` → 새 브라우저 컨텍스트에서 `/auth/confirm?token_hash=…&type=recovery` | `/reset-password` + `회원님의 아이디는 **tttt** 입니다.`(전체 아이디 — 남자20 = `tttt`) + 새 비밀번호 폼. 확인 칸 불일치 → 칸 아래 `비밀번호가 일치하지 않습니다.` + [비밀번호 변경] 잠금(서버까지 가지 않는다). [비밀번호 변경] → `/login?notice=password_reset` + 배너 `비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.`, 세션 쿠키 0. 새 비밀번호로 로그인된다. 메일 없이 재현하는 다른 길: 4.1로 메일을 보내게 한 뒤 `auth.one_time_tokens.token_hash`(`pkce_` 접두 포함 그대로) — README 「도구」. 병렬 실행이면 남자20 대신 새 계정 | `/auth/confirm` → `recoveryState` | B+S |
| 4.7 | 남자20 | 4.6을 두 기기로: 기기 1 로그인 상태 → 기기 2에서 재설정 | 기기 1의 다음 이동이 `/login?next=…`(전 기기 로그아웃 `signOut({ scope: 'global' })`). 같은 링크 재사용 → `?error=expired` | `resetPasswordAction` | B |
| 4.8 | — | 뒷정리 | `update auth.users set encrypted_password = extensions.crypt('123123', extensions.gen_salt('bf'))`로 비밀번호 복구. ⚠ 재설정 세션의 JWT `amr`은 `recovery`가 아니라 **`otp`**다(11-30 실측 — `isRecentRecovery`가 둘 다 받는다) | — | S |

## A5 온보딩 프로필 완성 게이트 (신규 계정 e2e1)

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 5.1 | — | SQL `update public.users set ntrp=null, gender=null, dominant_hand=null, tennis_start_date=null where email='e2e1@e2e.test'` | 1행 | 게이트 조건 `ntrp is null` | S |
| 5.2 | e2e1 | 로그인 → 착지 / `/matches` / `/profile/settings` | 전부 `/onboarding/profile`로. 헤더·사이드바 **없음**, eyebrow `ALMOST THERE`, h1 `프로필을 완성해 주세요`, 하단 [다른 계정으로 로그인]만 | `(main)/layout.tsx`의 `needsProfileOnboarding` | B |
| 5.3 | e2e1 | `/onboarding/profile?next=%2Fmatches` 직접 | 열림(보호 라우트라 로그인 필요) | — | B |
| 5.4 | e2e1 | 폼 | 사진(기존 아바타 유지) · **이름 칸은 비어 있다**(아이디 가입자는 이름을 미리 채우지 않는다 — 실명을 믿을 수 있는 provider만 채운다, `providesRealName`. 구글은 8.5) · 닉네임 프리필 · 휴대폰 · 성별·주력손·시작일·NTRP **미선택** · 라켓 · 동의. 버튼 **[가입 완료]** 비활성 | `ProfileOnboardingForm` disabled = `nicknameTaken ‖ tennisMissing` | B |
| 5.5 | e2e1 | 닉네임을 `남자닉네임02`로 | `이미 사용 중인 닉네임입니다.` + 잠금(본인 닉네임은 `excludeUserId`로 통과) | `is_nickname_taken(p_exclude_user_id)` | B |
| 5.6 | e2e1 | 성별 여성·왼손·`2021/03`·NTRP 2.5·동의 → [회원가입] | `/matches`(next) 착지, 헤더·사이드바 복귀(next가 없으면 `/home`). SQL: 넷이 채워짐 | `completeProfileAction` → `next` | B+S |
| 5.7 | e2e1 | 다시 `/onboarding/profile` | `/home`으로 되돌림 | `page.tsx:38` | B |
| 5.8 | e2e1 | `/profile/settings` | 성별 `여성`·주력손 `왼손`·시작일 `2021년 3월`·NTRP `2.5` **읽기 전용** | 입력 후 불변 | B |
| 5.9 | — | `completeProfileAction` 재호출 경로 | 코드: `ntrp != null` → `이미 입력된 정보입니다.` | `onboarding.ts` | 코드 |
| 5.10 | — | 소셜 콜백과 레이아웃 게이트의 판정 | 코드: `/auth/callback`과 `(main)/layout.tsx`가 **같은 술어 `needsProfileOnboarding(profile)`**을 부른다(12-15 밤 — 전에는 콜백만 `profile?.ntrp == null`이라 프로필 행이 없을 때 완성 화면으로 보냈다가 그 화면이 곧장 되돌려 보냈다). 프로필 행이 없으면 둘 다 통과, `ntrp`가 비어 있으면 둘 다 완성 화면 | `onboarding-gate.ts` · `auth/callback/route.ts` | 코드 |

## A6 프로필 설정 (`/profile/settings`)

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 6.1 | A | 진입 | 헤더 `내 정보 수정`, 이름 `이름 (변경 불가)` 회색, 성별·주력손·시작일·NTRP 읽기 전용, 편집 가능: 사진·닉네임·휴대폰·라켓·통계 공개. 폼 아래 카드 **「로그인 정보」**: `아이디 (변경 불가)` `aaaa` · `이메일` `aaaa@dev.test` + `아이디·비밀번호 찾기 메일을 받는 주소입니다.` + **[이메일 변경]** | `account-login-card.tsx` | B |
| 6.2 | A(병렬이면 새 계정) | 닉네임 `남자닉네임02` → 저장 / `<닉네임>임시` → 저장 → 원복 | 실시간 `이미 사용 중인 닉네임입니다.` + 잠금 / 저장 → 토스트 `저장했습니다`. 헤더는 실명이라 닉네임이 보이지 않는다 — 바뀐 닉네임은 내 통계(`/profile/<내 id>`) 머리 「<새 닉네임>(실명)」과 남이 보는 「<새 닉네임>(가린 이름)」(`rebuild-scenarios` N3·N6)으로 확인 | `checkIdentityFields`, 23505 | B |
| 6.3 | A | 휴대폰 `010-1` 저장 시도 / 비움 저장 | 형식 문구 / 저장되고 SQL `phone null`(빈 문자열 아님 — 0079) | `isBlankPhone` | B+S |
| 6.4 | A | 라켓 `바볼랏` + 모델 `퓨어 드라이브` 저장 → 원복 | SQL 반영 | — | B+S |
| 6.5 | A | 통계 공개 `비공개` 저장 | SQL `stats_hidden=true`; R4에서 타인 화면 확인 후 원복 | `toggleStatsHiddenAction` | B+S |
| 6.6 | A | 사진 [기본 이미지로 변경] 저장 / [이미지 변경] **6MB** png / **11MB** png | 기본 아바타 경로 변경(고른 파일은 버려진다) / 6MB: 고르는 즉시 `줄이는 중…` → input의 파일이 512px webp(≈170KB)로 바뀌고 저장 후 `profile_image`가 버킷 URL, `storage.objects` size < 300KB / 11MB: 필드 문구 `사진이 너무 큽니다. 10MB 이하로 골라 주세요.` + [저장하기] 비활성 + input 비움 | `use-avatar-file.ts`·`avatar-limits.ts`·0087 버킷(Week 63 F-15·F-27) | B+S |
| 6.7 | — | (없어짐, 11-30) 아이디 1회 설정 | 로그인이 아이디만이라 아이디 없는 비밀번호 계정은 들어올 수 없다 — 설정란·`canSetLoginId`를 걷어냈다. 폼에 `#login_id` 없음 | 0113 | B |
| 6.7b | A | 「로그인 정보」의 [이메일 변경] | 팝업 `새 이메일`·`현재 비밀번호` → 틀린 비밀번호 `현재 비밀번호가 올바르지 않습니다` / 형식 `이메일 형식이 올바르지 않습니다.` / 같은 주소 `지금 쓰는 이메일과 같습니다.` / 남의 주소 `이미 가입된 이메일입니다.` / 성공 = 토스트 `새 주소로 확인 메일을 보냈습니다…` → 메일의 링크(`/auth/confirm?type=email_change`) → `/profile/settings`에 새 주소, `auth.users.email` = `public.users.email`(0114). 12-11: 확인 링크까지 dev에서 실측. 끝나면 이메일을 `<아이디>@dev.test`로 되돌린다 | `changeEmailAction`, 0114 | B+M |
| 6.8 | 새 계정(완성 프로필) · 온보딩 전 계정(5.1의 e2e1) | **보호 칸 롤백 스모크** — `begin; set local role authenticated; select set_config('request.jwt.claims', json_build_object('sub','<uuid>','role','authenticated')::text, true);` 뒤 본인 행 UPDATE를 칸마다 하나씩 → `rollback;` ① 완성 프로필(`ntrp` 있음): `login_id` · `name` · `gender` · `dominant_hand` · `tennis_start_date`(값이 있을 때) ② 같은 계정의 `nickname`·`phone` ③ 온보딩 전(`ntrp` null): `name`·`gender`·`dominant_hand`·`tennis_start_date` ④ 완성 프로필인데 `tennis_start_date`가 null인 계정(6.9): 시작일 채우기 | ① 다섯 모두 `protected_column`(0136 — 이름·성별·주력손·시작일은 약관 4조 「가입 후 변경할 수 없다」. 고치기 전에는 넷이 `row_count = 1`로 통과했다. `login_id`는 0103부터) ② 통과(바꿀 수 있는 칸) ③ 통과(소셜 가입자의 프로필 완성이 `ntrp`와 함께 쓴다) ④ 통과(비어 있을 때 1회). `role`·`personal_ntrp`·`personal_step`·`ntrp`(채운 뒤)·`deleted_at`도 `protected_column` | `guard_user_protected_columns`(0103·0110·0123·0136) · `begin; … rollback;` | S |
| 6.9 | D | 시작일 null 만들기(SQL) → 설정 화면 | `YearMonthField` 1회 입력란 + hint `한 번만 입력할 수 있습니다` → `2019/12` 저장 → 읽기 전용. 다시 SQL로 `updateProfileAction` 경로 → `테니스 시작일은 이미 입력되어 변경할 수 없습니다.`(코드) | 입력 후 불변 | B+S |
| 6.10 | A | 구글 사진 URL 계정(G)의 설정 화면 | **M**: 사용자가 G로 진입 → 크래시 없이 사진 표시(Week 56 ① 잔여) | `<img>` 폴백 | M |
| 6.11 | A | 「정산 계좌」 카드(0120 — 프로필 폼과 「로그인 정보」 사이) — 은행 없이 저장 / 번호 `12-34` / `3333-01-1234567` 저장 → 새로고침 → [삭제] | `은행을 골라 주세요.` / `계좌번호를 다시 확인해 주세요(숫자 7~16자리).` / 토스트 `정산 계좌를 저장했습니다`, 버튼이 [정산 계좌 변경](바뀐 것이 없으면 비활성) + [삭제], 새로고침 뒤 번호는 숫자만(`3333011234567`). SQL: `account_number_enc`가 평문이 아님·`account_last4`. 남의 계좌·테이블 직접 SELECT는 롤백 스모크 | `set_my_payout_account` | B+S |

## A7 비밀번호 변경

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 7.1 | A | 폼 노출 | `비밀번호 변경` 카드 + 체크리스트 | `hasPasswordIdentity` true | B |
| 7.2 | A(병렬이면 새 계정) | 현재 `wrong` / 새 `abcdefgh` / 확인 불일치 / 새 = 현재 | `현재 비밀번호가 올바르지 않습니다.` / 정책 문구 / 확인 칸 아래 `비밀번호가 일치하지 않습니다.` + [비밀번호 변경] 잠금(서버까지 가지 않는다) / `기존 비밀번호와 다른 비밀번호를 입력해 주세요.`. 서버 오류는 폼 아래 한 줄(`FormError`), 세 칸은 지워지지 않는다(controlled) | `updatePasswordAction` 순서(정책 → 불일치 → 현재 비밀번호) | B |
| 7.3 | A(병렬이면 새 계정 — 공용 계정의 비밀번호는 바꾸지 않는다) | 현재 비밀번호 → 새 `E2e!pass9` → 성공 | 토스트 `비밀번호를 바꿨습니다. 다른 기기에서는 로그아웃됩니다` + 세 칸 비움 → 다른 기기의 다음 이동은 `/login`(이 기기는 그대로 — 알림 구독도 이 기기 것만 남는다, `rebuild-scenarios` P7·P20) → 로그아웃 → 새 비번 로그인. 테스트 계정이었으면 원복은 앱으로 불가(`123123`은 정책 미달) — 4.8의 SQL `crypt`로 | `signInWithPassword` 확인 | B |
| 7.4 | G | 설정 화면 | **M**: `SocialAccountNotice` `구글 계정으로 로그인하고 있어 이 계정에는 비밀번호가 없습니다.`, 폼 없음. 서버 축은 코드(`소셜 계정으로 로그인 중이라 비밀번호를 변경할 수 없습니다.`) | `account-providers.ts` fail-open | M+코드 |

## A8 구글 로그인 — 수단 M (사용자 조작 · 실행자 검증)

| # | 계정 | 조작(사용자) | 기대 | 검증(실행자) | 수단 |
|---|---|---|---|---|---|
| 8.1 | G | `/login` → [Google로 계속하기] → 재로그인 | 계정 선택 없이 바로 `/home`(구글 세션 잔존 — 정상) | `auth_logs`: `/authorize` referer가 `…/auth/callback` 전체 경로 + `/token grant_type=pkce 200` | M+S |
| 8.2 | G | 로그아웃 → `/login?next=%2Fmatches` → 구글 | `/matches` 복귀(소셜 버튼에 next 전달) | — | M |
| 8.3 | G | 헤더 아바타 | 구글 사진(`lh3.googleusercontent.com`)이 `<img>`로 표시 | SQL `profile_image` 호스트 | M+S |
| 8.4 | G | `/profile/settings` | 크래시 없음(Week 56 ①), 사진 표시, 「로그인 정보」에 아이디 줄 **없음**(소셜 전용)·이메일 + `구글 계정의 이메일입니다.`·[이메일 변경] 없음, 비밀번호 안내 카드 | `AccountLoginCard` | M |
| 8.5 | G | **재가입**(사용자 확인 후): 실행자가 SQL로 `auth.users`·`public.users` 두 행 삭제 → 사용자가 구글 로그인 | `/onboarding/profile`로(ntrp null). 완성 화면이 **사진(구글 URL 유지)·이름(구글 표시명 프리필)·닉네임·휴대폰·테니스·동의**를 받는다. 사진에 손대지 않고 저장 → `profile_image` 구글 URL 그대로 | 0084 트리거 `full_name`/`avatar_url` 사슬, `AvatarUploadField initialImage` | M+S |
| 8.6 | G | **아이디 계정에 붙은 구글 로그인 거절**(12-11): 실행자가 SQL로 G에 `email` identity와 `providers: ["google","email"]`을 잠시 붙인다 → 사용자가 구글 로그인 → 실행자가 되돌린다 → 다시 구글 로그인 | 붙인 동안: 로그인되지 않고 `/login?error=id_account` + 2.6의 안내. 되돌린 뒤: 정상 로그인. ⚠ dev 서버가 새 코드를 못 읽고 있으면 `?error=` 없이 `/login`으로 간다 — 서버를 다시 켠다 | `isSocialOnPasswordAccount`(`/auth/callback`), `auth_logs`의 login → logout 쌍 | M+S |
| 8.7 | G | 탈퇴 뒤 재로그인 | **A9.10** — 0115부터 탈퇴가 로그인 계정을 지우므로 새 계정으로 가입된다(차단이 아니다) | — | M |

## A9 회원 탈퇴 — 신규 계정 e2e1·e2e2 (마지막 Phase)

> 전제: e2e1은 앞 Phase에서 매칭 참가·게임 기록이 있는 상태로 두고, e2e2는 깨끗한 상태. **테스트 계정 53개는 탈퇴시키지 않는다.**

| # | 계정 | 조작 | 기대 | 검증 | 수단 |
|---|---|---|---|---|---|
| 9.1 | e2e1 | `/profile/settings` 하단 | 카드 `회원 탈퇴` / `프로필·연락처·로그인 정보가 삭제됩니다. 내가 연 매칭은 삭제되거나 모집이 마감되고, 지난 경기 기록은 '탈퇴한 회원'으로 남습니다. 다시 가입할 수 있지만 기록은 이어지지 않습니다.` [회원 탈퇴] | `delete-account-button.tsx` | B |
| 9.2 | e2e1 | [회원 탈퇴] → 팝업 | 비밀번호 계정: **현재 비밀번호** 칸이 있는 팝업(틀리면 그 자리에 오류) / 소셜 계정: 확인 팝업 `정말 탈퇴하시겠습니까? …` [탈퇴하기]. 닫으면 아무 일 없음 | `deleteAccountAction` | B |
| 9.3 | e2e1 | 내가 연 미확정 매칭 둘(스코어 없음 / 스코어 있음) + 참가만 한 시작 전 매칭 하나가 있는 채로 탈퇴 | 성공 → `/login?notice=account_deleted` + `탈퇴가 완료되었습니다…`. 스코어 없는 내 매칭은 **삭제**, 스코어 있는 내 매칭은 **모집 마감**(자동 확정에 맡긴다), 참가만 한 매칭에서는 **나감**(게임은 남는다). 정산 완료 표시가 있었으면 지워지고 자동 댓글. **내가 받는 사람인 열린 정산은 닫힌다**(0136 — 계좌가 지워지는데 정산이 열린 채라 참가자의 [계좌 복사]가 실패했다: 그 매칭의 참가자 화면에 [계좌 복사]가 없다) | `delete_my_account`(0115) | B+S |
| 9.4 | — | SQL `public.users` · `auth.users` | `name='탈퇴한 회원'`, `nickname='탈퇴한 회원'`, `email='deleted+<uid>@deleted.local'`, `login_id null`, `phone·profile_image·gender·dominant_hand·tennis_start_date·racket_brand·racket_model null`, `stats_hidden=true`, `personal_ntrp null`, `deleted_at` 세팅. **`auth.users` 행 없음**(identity·세션 cascade), `user_payout_accounts` 행 없음 | `delete_my_account` | S |
| 9.5 | — | 옛 아이디 `e2esignup1`+비번 | `아이디 또는 비밀번호가 올바르지 않습니다.`(로그인 계정이 지워졌다) | `loginAction` | B |
| 9.6 | — | `/find-id` `테스트가입자`+`e2e1@e2e.test` | `일치하는 회원이 없습니다`(탈퇴 제외) | `find_login_id` `deleted_at is null` | B |
| 9.7 | — | e2e2 가입에 **e2e1의 옛 닉네임·아이디·이메일** 재사용 | 실시간 `사용 가능`, 가입 성공(새 계정 — 기록은 이어지지 않는다) | 0079·0085·0115 | B+S |
| 9.8 | A | 탈퇴자가 뛴 게임 줄(경기 결과·매칭 보드) / 탈퇴자 프로필 URL `/profile/<e2e1 uid>` | 게임 줄은 **가린 스냅샷 이름 + `탈퇴` 배지**(「테***자 [탈퇴]」 — 12-15 밤 이름 표기, `labelPlayer`. 매칭 명단은 「탈퇴한 회원 [탈퇴]」) / 프로필: 헤더 `탈퇴한 회원` + `탈퇴` 배지, 성별·주력손·NTRP 줄 **없음**, 본문 `탈퇴한 회원입니다.`(F-pre-8). SQL: `personal_ntrp null`(`ntrp`는 게이트 술어라 남긴다) | `member-profile-header.tsx`·`deleted-badge.tsx` | B+S |
| 9.9 | e2e2 | e2e2도 탈퇴 | **두 번째 탈퇴 성공**(닉네임 `탈퇴한 회원` 리터럴 충돌 없음 — 부분 인덱스) | 0079 결정의 실증 | B+S |
| 9.10 | G | (사용자 확인 후) 구글 계정 탈퇴 → 구글 재로그인 | **새 계정**으로 가입된다(0115 — 탈퇴가 로그인 계정을 지운다) → `/onboarding/profile` 완성 화면, 옛 기록은 이어지지 않는다. `/login?error=deleted`는 0115 이전 탈퇴자에게만 | `delete_my_account` · `/auth/callback` | M+S |
| 9.11 | — | 회원 정리 SQL | `auth_rows=0`, `public_rows=0` | README | S |
