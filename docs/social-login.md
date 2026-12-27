# 소셜 로그인(구글·카카오) 도입 계획

> **진행 상태(12-09 갱신)** — **구글 로그인은 dev·prod 둘 다에서 동작한다.** 코드(마이그레이션 0084 포함)와
> 콘솔 설정이 모두 끝났고, 첫 구글 가입이 완성 화면(`/onboarding/profile`)을 거쳐 정상 생성되는 것까지 확인했다.
> provider 메타데이터 **실측 결과는 §5의 [실측 완료] 블록**에 적었다.
> **Supabase 프로젝트는 둘이다** — dev `xiwwbgltkbvxdzxxxoba` · prod `rjuhydxaoizgfiatyfpo`(CLAUDE.md 「환경」). Auth 설정(Google provider·Site URL·Redirect URLs)은 **두 대시보드에서 각각** 한다.
> 상태 확인은 프로젝트마다 `curl "$SUPABASE_URL/auth/v1/settings" -H "apikey: $ANON_KEY"` → `external.google: true`.
> **카카오는 12-25에 `dev`에서 켰다**(`SOCIAL_PROVIDERS`의 `enabled: true` — 버튼·액션 허용 검사·문장용 이름이 이 목록 하나를 읽는다). 콘솔 · Supabase 설정은 오너가 dev·prod 모두 마쳤고, KOE205 대응 · 트리거 스모크 · 탈퇴 때 연결 해제까지 들어갔다 — **실측은 §5의 [카카오 실측] 블록**, 남은 일은 ROADMAP 「카카오 붙이는 날」.
> 실제 구현이 계획과 갈린 곳은 §5·§6·§7 각 절 머리의 **[구현됨]** 메모에 적었다.
>
> 이 문서는 **콘솔에서 손으로 할 일**과 **코드로 할 일**을 갈라 적는다.
> 계획은 2026-09(Week 52)에 썼고, 코드 근거는 줄 번호가 금방 어긋나서 **파일 + 함수 이름**으로 적는다(12-09). 문서 근거는 Supabase 공식 문서 URL.
> ⚠ 구글·카카오 개발자 콘솔의 **메뉴 이름은 바뀔 수 있다**. 이름이 다르면 같은 뜻의 항목을 찾으면 된다.

관련: `ROADMAP.md`의 「카카오 붙이는 날」 · 「도메인 산 날」(가입 이메일 확인은 **켜지 않기로** 했다 — 오너 결정 12-11, 대신 콜백이 아이디 계정에 붙은 소셜 로그인을 거절한다. §6.3), 콘솔 값 표는 `docs/setup-and-release.md` §7.2·§7.3. 1단계(가입 입력 규칙)는 마이그레이션 0079·0080으로 **완료됨**. 로그인은 0113부터 **아이디만**이라 아래의 「비밀번호 가입」은 아이디(비밀번호) 가입을 뜻한다.

---

## 1. 먼저 — OAuth가 실제로 어떻게 도는가

「구글로 로그인」 버튼 하나에 **세 당사자**가 관여한다. 이 그림을 머리에 넣으면 나머지는 설정 채우기다.

```
 [1] 사용자가 우리 앱에서 [Google] 클릭
        │
        ▼
 [2] 우리 앱(Server Action)이 Supabase에게 "구글 로그인 주소 하나 줘" → 그 주소로 브라우저를 보냄
        │
        ▼
 [3] Google 로그인 화면 (구글 서버) — 사용자가 계정 선택 + 동의
        │
        ▼
 [4] Google이 **Supabase의 주소**로 되돌려보냄
     https://<프로젝트 ref>.supabase.co/auth/v1/callback   (dev·prod 각각)
        │                                  ↑ 이 주소를 Google 콘솔에 등록해 둬야 한다
        ▼
 [5] Supabase가 사용자를 만들고(또는 기존 사용자에 연결하고),
     **우리 앱의 주소**로 `?code=...`를 붙여 되돌려보냄
     http://localhost:3000/auth/callback?code=xxxx        (dev)
     https://ntrp.me/auth/callback?code=…                 (prod)
        │                  ↑ 이 주소를 그 프로젝트의 Supabase 대시보드에 등록해 둬야 한다
        ▼
 [6] 우리 앱의 /auth/callback 이 code를 세션으로 바꿔 쿠키에 심는다
     supabase.auth.exchangeCodeForSession(code)
        │
        ▼
 [7] 로그인 완료 → 원래 가려던 곳으로 보낸다
```

### 가장 헷갈리는 지점 — **URL이 두 종류다**

| 어디에 등록? | 무슨 주소? | 이 프로젝트의 값 |
|---|---|---|
| **Google/Kakao 콘솔**의 Redirect URI | **Supabase**의 주소(둘 다 등록) | dev `https://xiwwbgltkbvxdzxxxoba.supabase.co/auth/v1/callback` · prod `https://rjuhydxaoizgfiatyfpo.supabase.co/auth/v1/callback` |
| **Supabase 대시보드**의 Redirect URLs | **우리 앱**의 주소(프로젝트마다) | dev `http://localhost:3000/**` · prod `https://ntrp.me/**` |

둘을 바꿔 넣으면 `redirect_uri_mismatch`(구글) 또는 로그인 후 엉뚱한 곳으로 튕긴다. **[4]는 구글→Supabase, [5]는 Supabase→우리 앱**이라는 것만 기억하면 된다.

### 용어

| 용어 | 뜻 |
|---|---|
| **provider** | 로그인을 대신 해 주는 쪽. `google`, `kakao` |
| **Client ID / Client Secret** | 우리 앱이 provider에게 자신을 증명하는 아이디·비밀번호. provider 콘솔에서 발급받아 **Supabase 대시보드에 붙여넣는다**. 우리 코드나 `.env`에는 넣지 않는다 |
| **Redirect URI / Callback URL** | 로그인이 끝난 뒤 되돌아올 주소. 위 표 참고 |
| **code** | [5]에서 넘어오는 일회용 교환권. 이것만으로는 로그인이 아니고, `exchangeCodeForSession`으로 세션과 바꿔야 한다 |
| **PKCE** | code를 가로채도 쓰지 못하게 하는 방식. `@supabase/ssr`의 기본값이라 **우리가 따로 설정할 것이 없다**(`src/lib/supabase/client.ts`에 `flowType` 설정이 없는 것이 그 뜻이다) |
| **identity** | "이 사용자는 구글로도 로그인한다"는 연결 기록. 한 사용자가 여러 identity(비밀번호·구글·카카오)를 가질 수 있다 |

---

## 2. 이 프로젝트에서 어려운 건 배선이 아니다 — **빈 프로필**

위 [1]~[7]은 어느 Next.js 앱이나 같고 코드도 짧다. **이 프로젝트가 갈리는 지점은 그 다음**이다.

이 앱의 회원가입 폼은 계정 정보만 받는 게 아니라 **NTRP·성별·주력손·시작일·라켓**을 함께 받는다. (**12-27부터 아이디 가입도 두 단계다** — `/signup`은 계정만 만들고 아래의 프로필 완성 화면이 소셜 · 아이디 가입의 공통 2단계가 됐다. 이 절은 그 화면이 생긴 까닭의 기록이다.) 그런데 소셜 로그인은 그 폼을 통째로 건너뛴다. **도입 전(Week 52) 상태**에서는 이런 일이 벌어졌다 — 다섯 줄 모두 지금은 풀렸다(마지막 열):

| 코드(도입 전) | 그때 동작 | 결과 | 지금 |
|---|---|---|---|
| `handle_new_user`의 `coalesce(nullif(...'ntrp'...), 3.0)` | 메타데이터에 ntrp가 없으면 **3.0을 박는다** | 고른 적 없는 실력이 프로필에 남는다 | 기본값 제거(0084, 0085가 본문을 이어받음) — 소셜 가입자는 `ntrp is null`로 들어와 완성 화면에서 고른다 |
| `updateProfileAction`(`lib/actions/profile.ts`)의 주석 | *"이름·성별·주력손·시작일·NTRP는 가입 시 1회 입력, 변경 불가 — update 대상에서 제외"* | **본인도 고칠 수 없다** | 보호 칸은 DB 트리거 `guard_user_protected_columns`가 지킨다(0103) — `ntrp`·`login_id`는 **비어 있을 때 1회** 쓸 수 있어 완성 화면이 채운다 |
| `users.email`이 **NOT NULL** + 트리거가 `new.email`을 그대로 사용 | 카카오는 이메일이 없을 수 있다 | 트리거가 터지고 **같은 트랜잭션이라 가입 전체가 롤백** | 트리거가 `<uuid>@no-email.local`로 채운다(0084), 화면은 `isPlaceholderEmail`(`lib/auth/email.ts`)로 「이메일 없음」 |
| 탈퇴 차단이 `loginAction`에만 있음 | OAuth 경로는 그 검사를 지나지 않는다 | 익명화된 「탈퇴한 회원」이 **그대로 로그인된다** | `loginAction`(`lib/actions/auth.ts`)과 `/auth/callback`(`app/auth/callback/route.ts`)이 같은 `deleted_at` 검사를 본다. 0115부터는 탈퇴가 **로그인 계정(`auth.users`)까지 지워** 평소엔 이 검사에 닿지도 않는다(그 전 탈퇴자용 안전망) |
| `nickname` 폴백 = 이메일 앞부분 | `hong@gmail.com` → 닉네임 `hong` | 본인이 정하지 않은 닉네임이 헤더에 노출 | 완성 화면이 닉네임을 다시 받는다(`NicknameField` — 중복 검사 포함) |

NTRP는 레이팅·티어·통계의 입력값이라 3.0이 박히는 건 **데이터 오염**이고, 나중에 고치려 해도 그 회원이 진짜 3.0이었는지 알 수 없다.

> **그래서 §4(콘솔) · §5(마이그레이션) · §6(코드) · §7(프로필 완성 게이트)은 한 묶음이다.**
> 버튼만 먼저 켜 두고 게이트를 나중에 붙이면, 그 사이에 가입한 회원의 데이터는 되돌릴 수 없다.

---

## 3. 설계 결정 요약

| 항목 | 결정 | 이유 |
|---|---|---|
| 소셜 가입자의 테니스 정보 | **전용 완성 화면 강제** (`/onboarding/profile`) | 기본값을 박으면 불변 정책 때문에 영영 못 고친다 |
| 「미입력」의 판정 | **`ntrp is null`** 하나(`needsProfileOnboarding`, `lib/profile/onboarding-gate.ts`) | 술어 하나로 집합을 가르는 이 레포의 어법. 트리거에서 기본값 3.0을 없애야 성립한다 |
| 게이트 위치 | **`src/app/(main)/layout.tsx`** (미들웨어 아님) | 그 레이아웃은 **이미 users를 select**한다 → 컬럼 하나 추가로 **쿼리 0회 증가**. 미들웨어에 넣으면 모든 요청에 조회가 하나씩 붙는다 |
| 완성 화면 경로 | `/onboarding/profile` | 로그인한 사람만 쓰는 화면이라 `/signup` 쪽(로그인 상태를 튕겨내는 `isAuthRoute`)이 아니라 **보호 라우트**(`isMainRoute`, `lib/supabase/middleware.ts`)에 둔다 |
| 콜백 route | **새로 만든다** (`/auth/callback`) | 기존 `/auth/confirm`은 `verifyOtp({token_hash, type})`이라 파라미터 계약도 호출 API도 다르다. 그쪽은 계정 메일 링크(`recovery`·`email_change`만)의 진입점이라 건드리면 회귀 위험 |
| `signInWithOAuth` 호출 위치 | **Server Action**(`signInWithOAuthAction`) | 공식 문서가 지원하는 패턴이고, 이 레포의 "쓰기는 Server Action으로만" 규칙과 맞는다. `SocialLoginButtons`를 서버 컴포넌트인 채로 둘 수 있고 `next`를 hidden input으로 실어 보내기 쉽다 |
| 켜진 provider | **`SOCIAL_PROVIDERS` 한 목록**(`lib/auth/account-providers.ts`, 12-01) | 버튼·액션의 허용 검사(`isEnabledSocialProvider`)·문장용 이름이 같은 목록을 읽는다. 지금 구글만 `enabled: true`, 카카오는 `false`로 자리만 |
| 카카오 이메일 | **없어도 되게 한다** + 트리거에 폴백 | 비즈 앱 전환은 운영 절차라 언제 될지 모른다. 방어를 먼저 넣어 둔다 |

---

## 4. 콘솔 설정 (코드 0줄 — 직접 하실 부분)

### 4.1 Google Cloud Console — https://console.cloud.google.com

1. 프로젝트 생성(이미 있으면 선택)
2. **OAuth consent screen(동의 화면)** 구성
   - 개인정보처리방침·이용약관 링크는 **프로덕션 게시 때** 필요하다. **테스트 상태에서는 없어도 로그인이 된다**
     (본인 계정을 테스트 사용자로 등록하면 약관 없이 끝까지 확인할 수 있다 — Week 55에 그렇게 했다)
   - **개인 Gmail로 충분하다.** 회사(Workspace) 계정이 있어야 고를 수 있는 것은 `Internal` 하나뿐인데,
     일반 사용자가 가입하는 서비스는 어차피 `External`이 맞다
   - 앱 이름은 사용자에게 그대로 보인다("ntrp.me에서 내 Google 계정에 접근하려고 합니다")
   - 외부(External) 사용자로 두면 테스트 단계에서는 **테스트 사용자로 등록한 계정만** 로그인된다. 본인 계정을 꼭 추가할 것
3. **사용자 인증 정보 → OAuth 클라이언트 ID 만들기 → 애플리케이션 유형: 웹 애플리케이션**
4. 두 칸을 채운다
   - **승인된 JavaScript 원본**: `http://localhost:3000`, `https://ntrp.me`(옛 `https://baselineplay.vercel.app`은 2026-09-15 등록 — 서버 리다이렉트 흐름에서는 검사되지 않는 칸이라 이것만으로 배포 로그인이 고쳐지지는 않는다)
   - **승인된 리디렉션 URI**: `https://xiwwbgltkbvxdzxxxoba.supabase.co/auth/v1/callback`(dev) · `https://rjuhydxaoizgfiatyfpo.supabase.co/auth/v1/callback`(prod) — 둘 다
     → ⚠ **Supabase 주소다.** 우리 앱 주소가 아니다(§1 표)
5. 발급된 **클라이언트 ID / 클라이언트 보안 비밀번호**를 복사 → **dev·prod 두 Supabase 대시보드**에 붙여넣는다(§4.3 — 클라이언트 하나를 둘이 같이 쓴다)

필요한 scope는 `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` 세 개다(기본값).
`access_type=offline` / `prompt=consent`는 **구글 API(캘린더·드라이브 등)를 대신 호출할 때만** 필요하다. 우리는 로그인만 하므로 **넣지 않는다**.

> 출처: https://supabase.com/docs/guides/auth/social-login/auth-google

### 4.2 Kakao Developers — https://developers.kakao.com

카카오는 구글보다 손이 더 간다. 특히 **이메일**이 문제다.

1. 내 애플리케이션 → 애플리케이션 추가
2. **앱 설정 > 앱 키**에서 **REST API 키**를 복사 → 이것이 Supabase에 넣을 **Client ID**다
   (JavaScript 키·Native 키가 아니다)
3. **카카오 로그인**을 **활성화 ON**
4. **카카오 로그인 > 보안**에서 **Client Secret을 생성하고 「사용함」으로 활성화**
   → Supabase가 secret을 요구하므로 이 단계를 빼먹으면 로그인이 실패한다
5. **Redirect URI**에 dev·prod 두 Supabase 콜백 등록 — `https://xiwwbgltkbvxdzxxxoba.supabase.co/auth/v1/callback` · `https://rjuhydxaoizgfiatyfpo.supabase.co/auth/v1/callback`
6. **카카오 로그인 > 일반**에서 **State: ON**
7. **동의항목** 설정
   - `profile_nickname`(닉네임), `profile_image`(프로필 사진) → 켠다
   - `account_email`(이메일) → ⚠ **비즈 앱으로 전환해야만 요청할 수 있다**
     (앱 설정 > 앱 > 일반의 **비즈니스 정보**를 채우면 전환된다)

**이메일을 못 받는 경우의 처리** — 공식 문서가 명시한다:

> "If you don't need an email address (or `account_email` isn't available for your app), you can omit `account_email` and enable **Allow users without an email** in the Supabase Kakao provider settings."

즉 **비즈 앱 전환 전에는 Supabase의 Kakao provider 설정에서 "Allow users without an email"을 켜야** 로그인이 된다. 그러면 **이메일이 없는 계정이 생기고**, `users.email`이 NOT NULL인 우리 스키마와 충돌한다 → §5의 폴백이 그래서 필요하다.

> 출처: https://supabase.com/docs/guides/auth/social-login/auth-kakao

### 4.3 Supabase 대시보드 — **dev·prod 각각**

두 프로젝트(dev `xiwwbgltkbvxdzxxxoba` · prod `rjuhydxaoizgfiatyfpo`)의 Auth 설정은 서로 따라가지 않는다. 아래를 **두 대시보드에서 한 번씩** 한다(값 표는 `docs/setup-and-release.md` §7.2).

1. **Authentication → Providers**
   - **Google**: Enable → Client ID / Client Secret 붙여넣기(dev·prod가 같은 구글 클라이언트를 쓴다)
   - **Kakao**: Enable → REST API 키 / Client Secret 붙여넣기 → 필요하면 **Allow users without an email** 켜기 — **prod가 먼저**(`enabled`는 코드 상수라 켜는 순간 dev·prod가 함께 켜진다, ROADMAP 「카카오 붙이는 날」)
   - 이 화면에 표시되는 **Callback URL**이 §4.1-4·§4.2-5에 넣을 바로 그 값이다(복사 버튼이 있다 — 프로젝트마다 다르다)
2. **Authentication → URL Configuration → Redirect URLs**에 **우리 앱 주소**를 추가
   - dev: `http://localhost:3000/**`(로컬 로그인이 통과하는 근거). Vercel 프리뷰(= dev DB)에서도 쓰려면 `https://*-<팀슬러그>.vercel.app/**`
   - prod: `https://ntrp.me/**`
   - ⚠ **`ttd-dev.vercel.app`·`ttd-kohl.vercel.app`은 죽은 도메인**이다(Vercel `DEPLOYMENT_NOT_FOUND`) — 남아 있으면 지운다
3. **Site URL** — prod = `https://ntrp.me`(2026-12-10 — 옮기는 순서는 `docs/setup-and-release.md` §7.4), dev = `http://localhost:3000`.
   Site URL은 `redirectTo`가 **allowlist에서 거부됐을 때**의 폴백 착지점이다 — 거부는 에러가 아니라 **조용한 대체**라
   Site URL이 죽은 도메인이면 증상이 로그인 화면이 아니라 Vercel 404로 엉뚱한 자리에서 난다(Week 59). 계정 메일 템플릿의 `{{ .SiteURL }}`도 이 값이다

> 와일드카드 규칙: `*`는 구분자(`.` `/`)를 넘지 않고 `**`는 넘는다.
> 출처: https://supabase.com/docs/guides/auth/redirect-urls

---

## 5. 마이그레이션 `0081_handle_new_user_oauth.sql`

> **[구현됨] 실제 번호는 `0084_handle_new_user_oauth.sql`이다** — 이 문서를 쓴 뒤 0081~0083이 먼저 들어갔다.
> 계획과 갈린 점 둘: (1) `name`은 `name`→`full_name`→이메일 앞부분, `profile_image`는
> `profile_image`(우리 가입 경로)→`avatar_url`→`picture` **사슬**로 받는다 — 어떤 키가 오는지 보장이 없어
> 한 키에 걸지 않았다. (2) `v_email`은 `split_part`에도 쓰이므로 이메일이 없는 계정의 닉네임 폴백은
> `<uuid앞자리>` 형태가 된다(임시값이라 완성 화면에서 다시 받는다).
> 롤백 스모크 3건 통과: 구글 가입(ntrp null·avatar_url 매핑) · 이메일 없는 provider(폴백) · 기존 비밀번호 가입 회귀.
> 이후 0085(`login_id`)가 이 본문을 그대로 옮겨 적고 한 줄을 더했다 — `handle_new_user`를 다시 고칠 때는 **가장 최근 정의**를 복사한다.
> 적용 시점 `ntrp is null`은 0건이라 기존 54명은 게이트에 걸리지 않는다.

`handle_new_user`를 한 번 더 고친다. 0079가 고친 본문을 **복사해서** 이어 쓴다(0079 이전 정의를 복사하면 `phone` 빈 문자열 문제가 되살아난다 — 0078 머리말이 같은 실수를 경고한다).

⚠ **먼저 실제 값을 확인하고 쓴다.** provider가 `raw_user_meta_data`에 어떤 키를 넣는지는 **공식 문서에 없다.** 추측으로 쓰지 말고, 구글·카카오로 한 번 로그인한 다음:

```sql
select raw_user_meta_data from auth.users order by created_at desc limit 1;
select identity_data from auth.identities order by created_at desc limit 1;
```

를 읽어 키 이름을 눈으로 보고 트리거를 쓴다. (흔히 `name`·`full_name`·`avatar_url`·`picture`·`email`이 오지만 **보장은 없다**.)

> **[실측 완료 — 구글, Week 55]** 첫 구글 로그인 뒤 `raw_user_meta_data`를 읽은 결과는 아래와 같다.
> `name`과 `full_name`이 **둘 다**, `picture`와 `avatar_url`이 **둘 다** 온다(Supabase가 provider 필드를
> 자기 이름으로 정규화해 함께 넣는다). `profile_image`는 오지 않는다 — 그 키는 우리 비밀번호(아이디) 가입 경로의 것이다.
> 그래서 0084의 coalesce 사슬은 이름을 `name`에서, 사진을 `avatar_url`에서 집는다.
>
> ```json
> {
>   "iss": "https://accounts.google.com",
>   "sub": "1045709996044742…",          // provider_id와 같은 값
>   "name": "J Pi",
>   "full_name": "J Pi",
>   "email": "…@gmail.com",
>   "email_verified": true,
>   "picture": "https://lh3.googleusercontent.com/a/…=s96-c",
>   "avatar_url": "https://lh3.googleusercontent.com/a/…=s96-c",
>   "provider_id": "1045709996044742…",
>   "phone_verified": false
> }
> ```
>
> **[카카오 실측 — 12-25, dev]**
>
> **① scope — KOE205.** Supabase(GoTrue)는 카카오 인가 주소에 늘 `account_email`을 싣는다. dev `auth/v1/authorize?provider=kakao`의 302를 읽은 결과:
>
> | 요청 | 카카오로 가는 `scope` |
> |---|---|
> | 기본 | `account_email profile_image profile_nickname` |
> | `scopes=profile_nickname`(supabase-js의 `scopes` 옵션) | `account_email profile_image profile_nickname profile_nickname` — **덧붙이기만 한다** |
> | `scope=profile_nickname profile_image`(supabase-js의 `queryParams`) | `profile_nickname profile_image` — **갈아 끼운다** |
>
> 카카오 문서(trouble-shooting): 「KOE205 invalid_scope — 앱에 설정하지 않은 카카오 로그인 동의항목을 포함해 인가 코드를 요청한 경우」.
> 우리 앱은 이메일 동의항목이 없으므로(비즈 앱 전환 전) 기본값 그대로면 막힌다. 그래서 `SocialProvider.scope`(`lib/auth/account-providers.ts`)를
> `signInWithOAuthAction`이 `queryParams`로 보낸다. 로컬에서 [카카오 로그인]을 눌러 `scope=profile_nickname+profile_image`로 카카오 로그인 화면까지
> 오류 없이 닿는 것을 확인했다. **이메일 동의항목을 켜는 날 이 값에 `account_email`을 더한다.**
>
> **② 트리거 — 롤백 스모크.** GoTrue의 카카오 provider가 만드는 모양(이메일 없음)으로 `auth.users`에 넣고 되돌렸다:
>
> ```json
> {
>   "iss": "https://kapi.kakao.com",
>   "sub": "4012345678",                 // 카카오 회원번호 = provider_id
>   "name": "테니스왕",                    // 카카오 **닉네임**(실명 아님) — full_name · user_name · preferred_username도 같은 값
>   "avatar_url": "http://k.kakaocdn.net/…", "picture": "http://k.kakaocdn.net/…",
>   "provider_id": "4012345678",
>   "email_verified": false, "phone_verified": false
> }
> ```
>
> 결과: 가입 성공 · `users.email` = `<uuid>@no-email.local`(0084 폴백) · `ntrp` null(완성 화면으로) · `name` = 카카오 닉네임 ·
> `profile_image` = `avatar_url` · `phone`·`gender` null. 트리거가 가입 폼 값으로 읽는 `nickname`·`phone`·`gender` 키는 **오지 않는다** — 충돌 없음, 마이그레이션 불필요.
> 임시 닉네임은 자리 채움 주소의 앞부분이라 **계정 id의 앞 20자**(「eed53c30-9b92-46d3-a」)가 된다 — 완성 화면은 이 값을 칸에 보이지 않고 비운다(`onboardingNicknameDefault`).
> 이름 칸도 비운다(`providesRealName: false` — 카카오 표시명은 닉네임).
>
> **③ 실계정 로그인 — 12-25 13:33(KST), 오너의 카카오 계정 · 로컬 3000번.** KOE 오류 없이 동의 화면 → 완성 화면 → 프로필 저장까지 됐다.
> `raw_user_meta_data`(= `auth.identities.identity_data`)의 실제 키는 열 개:
> `iss` · `sub` · `provider_id`(둘 다 카카오 회원번호, 숫자 10자) · `name` · `full_name` · `user_name` · `preferred_username`(넷 다 카카오 닉네임) ·
> `avatar_url` · `email_verified: false` · `phone_verified: false`. **`email` 키는 아예 없고 `auth.users.email`도 null**, `picture`는 오지 않는다(②의 예상과 다른 한 가지).
> `app_metadata`는 `{"provider":"kakao","providers":["kakao"]}`. `users.email` = `<uuid>@no-email.local` · 완성 화면 뒤 `ntrp`·성별·주력손·시작일이 채워졌다.
>
> ⚠ **`avatar_url`은 `http://k.kakaocdn.net/…`(http)로 온다.** https 화면에서는 섞인 콘텐츠라, 소셜 콜백이 로그인할 때 `http://`를 `https://`로 한 번 바꿔 둔다
> (`secureAvatarUrl` — `lib/profile/avatar-url.ts`, `app/auth/callback/route.ts`).

바꿀 것은 셋이다.

```sql
-- (a) email 폴백 — 카카오는 이메일이 없을 수 있는데 users.email은 NOT NULL이다.
--     트리거가 auth.users INSERT와 같은 트랜잭션이라, 여기서 터지면 로그인 자체가 실패한다.
v_email := coalesce(new.email, new.id::text || '@no-email.local');

-- (b) ntrp 기본값 제거 — 'ntrp is null'이 "테니스 정보 미입력"의 권위 술어가 된다.
--     아이디(비밀번호) 가입은 signupAction이 NTRP를 필수 검증하므로 null이 올 수 없다 → 기존 경로는 무영향.
nullif(new.raw_user_meta_data->>'ntrp', '')::numeric        -- coalesce(..., 3.0) 를 걷어낸다

-- (c) provider 프로필 매핑 (위에서 확인한 실제 키로)
coalesce(nullif(btrim(new.raw_user_meta_data->>'name'), ''),
         nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
         split_part(v_email, '@', 1))                        -- name
nullif(new.raw_user_meta_data->>'avatar_url', '')            -- profile_image
```

`nickname`은 0079가 이미 「폴백이면 길이 clamp + 중복 회피」를 하고 있으므로 **그대로 두면 된다**. 다만 그 값은 임시이므로 §7의 완성 화면에서 다시 받는다.

> ⚠ `users.email`에는 UNIQUE가 없다(유일성은 `auth.users`가 쥔다). 폴백 이메일이 충돌할 일은 `new.id`가 들어가므로 없다.

---

## 6. 코드

> **[구현됨]** 처음 계획(Week 52)의 코드 견본은 지웠다 — 아래는 **지금 코드가 하는 일**의 요약이고, 정본은 각 파일이다.
> 계획과 갈린 점: (1) `?error=` 문구는 `mapAuthError`가 아니라 **`mapAuthQueryError`**로 따로 뒀고(옆에 `?notice=`용 `mapAuthQueryNotice`),
> 탈퇴 문구는 `DELETED_ACCOUNT_MESSAGE` 하나를 `loginAction`과 콜백이 함께 본다.
> (2) 구글 브랜드 마크는 hex라 **`components/auth/provider-marks.tsx`**로 떼어 `colors.test.ts` ALLOWLIST에 넣었다 —
> 버튼 본체는 컬러 가드 아래 남는다. (3) `/signup`의 버튼은 `SignupForm` **밖**에 둔다(폼 중첩 불가).
> (4) `loginAction`의 next 검사도 `isSafeNext`로 바꿔 두 경로가 같은 술어를 본다.

### 6.1 `signInWithOAuthAction` — `src/lib/actions/auth.ts`

- provider는 **`isEnabledSocialProvider`**(`lib/auth/account-providers.ts`의 `SOCIAL_PROVIDERS`에서 `enabled`인 것)만 받는다. 꺼 둔 카카오를 손으로 보낸 요청은 `/login`으로 돌려보낸다.
- `next`는 **`isSafeNext`**(`lib/auth/safe-next.ts` — 내부 경로만) 통과한 것만 `redirectTo`의 `/auth/callback?next=…`에 싣는다.
- `redirectTo`의 베이스는 `NEXT_PUBLIC_SITE_URL` → 요청 `origin` → `https://<host>` 순(`requestPasswordResetAction`, `lib/actions/recovery.ts`와 같은 관용구). 그래서 Vercel Preview는 `NEXT_PUBLIC_SITE_URL`을 비워 두면 제 주소로 돌아온다.
- 실패하면 `/login?error=oauth`. ⚠ `redirect()`는 예외를 던진다 — try/catch 안에 두지 않는다.

### 6.2 버튼 — `src/components/auth/social-login-buttons.tsx`

- `SocialLoginButtons`는 서버 컴포넌트다. 켜진 provider마다(`enabledSocialProviders()`, 목록 순서) 폼 하나 — hidden `provider`·`next` + 전폭 `ActionButton`(lg). 마크·브랜드색은 `provider-marks.tsx`의 `PROVIDER_BRAND`.
- 놓인 곳은 셋: **로그인**·**가입**(둘 다 `next`를 내려준다 — 초대 링크로 온 사람이 소셜로 들어와도 가려던 곳을 잃지 않는다) · **아이디 찾기 결과**(`find-id-result.tsx` — 「구글 계정으로 가입했습니다」 뒤에 그 provider 버튼만, `only`).
- **앱 안 브라우저**(카카오톡 등)에서는 구글 버튼 대신 안내를 그린다 — 구글이 그 안의 로그인을 막는다(`lib/auth/in-app-browser.ts`, 카카오톡이면 [다른 브라우저로 열기]).

### 6.3 콜백 — `src/app/auth/callback/route.ts`

공식 예제(https://supabase.com/docs/guides/auth/social-login/auth-kakao 「Callback endpoint」)를 옮긴 것이다. 순서:

1. `next`는 `isSafeNext`로 거른다. 로그인 화면으로 되돌릴 때도 `next`를 들고 간다(초대 링크로 와서 한 번 실패해도 초대가 끊기지 않게).
2. `code`가 없으면 `/login?error=oauth` — 단 provider 동의 화면에서 **취소**(`error=access_denied`)한 것은 오류가 아니라 배너 없이 `/login`(12-01).
3. `exchangeCodeForSession(code)` 실패 → `/login?error=oauth`.
4. **아이디 계정에 붙은 소셜 로그인 거절**(12-11) — 로그인된 계정에 비밀번호 identity(`email`)와 소셜 identity가 함께 있으면(`isSocialOnPasswordAccount`, `lib/auth/account-providers.ts`) 로그아웃 후 `/login?error=id_account`. 가입 이메일을 확인하지 않으므로, 남의 이메일로 아이디 가입을 해 둔 계정에 그 이메일 주인의 구글 로그인이 자동으로 합쳐지는 것(Supabase 자동 연결)을 막는다. 매번 거절한다(합쳐진 identity는 그 계정에 남는다 — 로그인에는 못 쓴다).
5. **탈퇴 차단** — `users.deleted_at`이 있으면 로그아웃 후 `/login?error=deleted`. 0115부터 탈퇴는 로그인 계정까지 지우므로 평소엔 걸리지 않는다(그 전 탈퇴자용 안전망).
6. `ntrp`가 비었으면 `/onboarding/profile?next=…`, 아니면 `next` 또는 **`HOME_PATH`(`/home`)**.

리다이렉트는 `redirectTo`(`lib/auth/route-redirect.ts`, `/auth/confirm`과 공용) — 로드밸런서 뒤에서 `x-forwarded-host`로 원래 호스트를 복원한다.

`/auth/confirm`은 별개다 — 계정 메일 링크(`recovery`·`email_change`만, `parseConfirmType`)를 `verifyOtp`로 검증하고, 목적지는 종류가 정한다(`next`를 받지 않는다).

### 6.4 문구 — `src/lib/auth/auth-error-messages.ts`

`?error=oauth` / `?error=deleted` / `?error=id_account`는 `mapAuthQueryError`, `?notice=`(탈퇴 완료·비밀번호 재설정 완료)는 `mapAuthQueryNotice`가 로그인 화면의 문구로 바꾼다. `mapAuthError`는 **Supabase Auth 영문 메시지 전용**이라 그 규칙 배열에 섞지 않는다(0079에서 23505를 `mapAuthError`에 넣지 않은 것과 같은 이유).

---

## 7. 프로필 완성 게이트

> **[구현됨]** 술어와 경로는 `lib/profile/onboarding-gate.ts`가 단일 출처다(`needsProfileOnboarding`·`PROFILE_ONBOARDING_PATH`).
> `/onboarding`은 `(main)` **밖**이고, **미들웨어의 보호 라우트에 넣었다** — 그러지 않으면 비로그인도 열 수 있다.
> 저장은 `completeProfileAction`(`lib/actions/onboarding.ts`)이고 `ntrp`가 이미 있으면 거절한다.
> 화면에는 **로그아웃 탈출구**를 뒀다(그 화면에는 헤더가 없어 다른 계정으로 들어온 사람이 갇힌다).

### 7.1 판정 — `src/app/(main)/layout.tsx`

그 레이아웃이 원래 읽던 `users` select에 `ntrp` 하나를 더하고 `needsProfileOnboarding(profile)`이면 `/onboarding/profile`로 보낸다. **pathname 검사는 없다** — 서버 레이아웃은 pathname을 못 읽으므로, 완성 화면을 `(main)` 밖에 두어 **애초에 이 레이아웃을 지나지 않게** 했다(안에 두면 스스로를 리다이렉트해 루프).

### 7.2 화면 — `/onboarding/profile` (`src/components/onboarding/profile-onboarding-form.tsx`)

- 필드는 **가입 폼의 것을 그대로** 쓴다: 사진(`AvatarUploadField` — 손대지 않으면 provider 사진을 그대로 둔다) · 이름(`NameField`) · 닉네임(`NicknameField` — 중복 검사 포함, 소셜 가입자의 닉네임은 이메일 앞부분으로 만든 임시값이다) · 전화(`PhoneField`) · 개인정보 수집·이용 동의(`ConsentCheckbox`) · 테니스 정보(`SignupTennisSection`).
- 이름 칸은 provider 표시명이 실명일 때만 미리 채운다(`providesRealName` — 카카오는 닉네임이라 비운다).
- 하단은 `FormActions`가 아니라 **가입 폼과 같은 전폭 버튼**이다 — 되돌아갈 곳이 없는 한 방향 화면이라 취소가 없다.

### 7.3 저장 — `completeProfileAction`

`updateProfileAction`을 열지 **않는다**. 별도 액션이 `ntrp`가 비어 있을 때만 1회 채운다(이미 있으면 「이미 입력된 정보입니다.」).

- 검증은 **`signupAction`과 같은 것**을 본다: `isGenderValue`·`isHandValue`·`isSignupNtrp`·`parseYearMonth`·`checkIdentityFields`(0079).
- DB 쪽 근거: 보호 칸 트리거 `guard_user_protected_columns`(0103)가 `ntrp`·`login_id`를 **비어 있을 때 1회**만 쓰게 한다 — 기존 회원은 이미 값이 있어 여전히 잠긴다. 본인 UPDATE는 `users_update` 정책이 통과시킨다.
- 초대 링크로 와서 가입한 사람은 저장 직후 참가시키고 매칭으로 보낸다(`resolveInviteLanding`, `lib/matches/invite-landing.ts`).

---

## 8. 실행 순서 체크리스트

**코드는 먼저 들어갔다**(Week 55). 순서를 뒤집을 수 있었던 이유는 0084를 **버튼보다 먼저** 적용해
NTRP 3.0이 박히는 창을 아예 만들지 않았기 때문이다 — 원래 계획의 "4~5번은 자기 계정으로만,
8번에서 지운다"는 경고는 그래서 해당 없음이 됐다.

**끝난 것**

- [x] **코드** §6.1~6.3 (`signInWithOAuthAction` · `/auth/callback` · 버튼 연결 + `next` 전달 + `/signup` 노출)
- [x] **마이그레이션** §5 → `0084_handle_new_user_oauth.sql` 롤백 스모크 3건 후 `apply_migration` 완료
- [x] **완성 화면·게이트·전용 액션** §7 (`/onboarding/profile` · `(main)/layout.tsx` 게이트 · `completeProfileAction`)
- [x] `npx tsc --noEmit` · `npm run lint` · `npm run build` · `npx vitest run` 통과, conventional commit
- [x] 그때의 CLAUDE.md 이력표·백로그 갱신(지금 할 일은 `ROADMAP.md`, 지난 서사는 `docs/history/`)

**콘솔에서 손으로 한 일**

- [x] **1** §4.1 Google Cloud Console → OAuth 동의 화면 + 웹 클라이언트 ID 발급
      (개인정보처리방침·이용약관 링크는 **프로덕션 게시 때** 필요하고 **테스트 상태에서는 없어도 로그인이 된다** —
       우리 scope는 `openid`·`email`·`profile`뿐인 **비민감 scope**라
       2~6주짜리 구글 심사는 받지 않는다. 테스트 상태의 제약은 테스트 사용자 100명·"확인되지 않은 앱" 경고·동의 7일 만료)
- [x] **2** §4.3 Supabase(dev·prod 각각) → Authentication › Providers › **Google 활성화** + Client ID/Secret 붙여넣기
- [x] **3** §4.3 dev Redirect URLs에 `http://localhost:3000/**` — auth_logs에서 통과 확인(Week 59)
- [x] **4** 켜졌는지 확인: `curl "$SUPABASE_URL/auth/v1/settings" -H "apikey: $ANON_KEY"` → **`external.google: true` 확인됨**
- [x] **5** ~~자기 계정으로 한 번 로그인한 뒤 **§5가 경고한 실측**~~ — **완료(Week 55)**. §5의 [실측 완료] 블록 참고
- [x] **6** 배포(prod `https://baselineplay.vercel.app`): prod 대시보드의 **Site URL**·**Redirect URLs**(`…/**`), Vercel Production `NEXT_PUBLIC_SITE_URL`
      (Preview는 비워 두면 액션이 요청 origin을 쓴다). 값 표는 `docs/setup-and-release.md` §7.1·§7.2. 코드 폴백은 `src/lib/site-url.ts`의 `DEFAULT_SITE_URL` 하나다(메타데이터·OG용 — 인증 리다이렉트는 보지 않는다)

**남은 것**

- [ ] **7** §9 시나리오 통과 (⑤ 카카오는 12-25 버튼을 켰다 — 실계정 로그인 대기)
- [ ] **8** 시험 계정 정리 — 앱에서 **탈퇴**하면 로그인 계정(`auth.users`)이 지워진다(0115). dev의 E2E 계정은 `scripts/e2e-cleanup.sql`이 남은 행까지 지운다(§9-bis)

---

## 9. 테스트 시나리오

| # | 시나리오 | 기대 |
|---|---|---|
| 1 | 구글 최초 로그인 | `/onboarding/profile`로 강제 이동, 채우면 정상 진입 |
| 2 | 구글 재로그인 | 완성 화면 건너뛰고 바로 `/home` |
| 3 | `/onboarding/profile`을 건너뛰고 URL로 `/matches` 직접 진입 | 다시 완성 화면으로 튕김 |
| 4 | **같은 이메일**로 아이디(비밀번호) 가입한 계정이 있는 상태에서 구글 로그인 | **거절된다**(12-11) — 로그인되지 않고 `/login?error=id_account` + 「이 이메일로 아이디 가입한 계정이 있어 구글로는 로그인할 수 없습니다…」. 구글 전용 계정은 그대로 로그인된다. dev 실측 12-11(`docs/e2e/runs.md`) |
| 5 | 카카오 로그인(이메일 미동의) — 12-25 버튼을 켰다(실계정 로그인 대기) | 가입 성공, `users.email`에 폴백 값. **롤백되면 §5의 (a)가 빠진 것** |
| 6 | 탈퇴한 계정의 구글 로그인 | 0115 이후 탈퇴: 로그인 계정이 지워져 있으므로 **새 계정**으로 가입 → 완성 화면(기록은 이어지지 않는다). `/login?error=deleted`는 0115 **이전** 탈퇴자(로그인 계정이 남은 행)에게만 |
| 7 | 비로그인으로 초대 링크(`/matches/join/[token]`) → `/invite/<token>` → [회원으로 참가] → `/login?next=…` → 구글 | 로그인(신규면 완성 화면) 후 **그 매칭에 참가된 채 매칭 상세로**(`next` 전달 확인) |
| 8 | 기존 아이디(비밀번호) 회원의 프로필 설정 | NTRP·성별 등이 **여전히 읽기 전용**(정책이 안 열렸는지) |
| 9 | 구글 계정의 프로필 설정 — **「로그인 정보」 카드**(11-30) | 아이디 줄이 **없다**(소셜 전용 계정은 아이디가 없다)·이메일은 `구글 계정의 이메일입니다.`와 함께 읽기 전용·[이메일 변경] 없음(`AccountLoginCard`가 `hasPasswordIdentity`를 본다). 아이디 1회 설정란은 0113에서 없어졌다 |

4번 근거 — 공식 문서:
> "Supabase Auth automatically links identities with the same email address to a single user."
> https://supabase.com/docs/guides/auth/auth-identity-linking

E2E 절차서는 `docs/e2e/account-scenarios.md` A8(구글)·A9(탈퇴). 구글 탈퇴 → 재로그인 A9.10은 0115 이후 아직 돌리지 않았다(`docs/e2e/runs.md`).

---

## 9-bis. 실행 후 발견한 결함 (Week 56) — 카카오를 켤 때 같은 자리를 본다

계획서(§1~§8)가 예상하지 못한 것들이다. **전부 "provider가 준 값이 기존 가정을 깬다"는 한 뿌리**다.

| # | 결함 | 자리 | 교훈 |
|---|---|---|---|
| 1 | **`/profile/settings`가 통째로 죽었다** | `profile-settings-form`이 DB 원본 `profile_image`를 `next/image`에 넣었는데 `remotePatterns`에 `lh3.googleusercontent.com`이 없었다 | **사용자 데이터에 좌우되는 값에 허용목록을 쓰면 안 된다.** 집합이 닫혀 있지 않은데 누락의 대가가 404가 아니라 **렌더 throw**다. 아바타는 `next/image`로 그리지 않는다(next.config 주석) |
| 2 | 그 화면에 `error.tsx`가 없어 **global-error가 루트 레이아웃째 대체**했다 | `(main)` 안에서 경계가 있는 곳은 셋뿐이었다 | `(main)/error.tsx`를 뒀다. 사용자가 본 화면의 **생김새**(헤더 유무)가 곧 어느 경계가 잡았는지를 말한다 — 진단의 첫 단서 |
| 3 | 완성 화면이 **개인정보 수집·이용 동의를 건너뛰었다** | 가입 폼에만 체크박스가 있었다 | 소셜 경로는 가입 폼을 통째로 우회한다. **가입 폼이 받는 것을 하나씩 대조**할 것 |
| 4 | **이름이 provider 표시명으로 영구 고정** | 완성 화면에도 설정에도 이름 칸이 없었다 | 〃 (`J Pi` 같은 값이 그대로 남는다) |
| 5 | 완성 화면에 사진 선택이 없었고, `AvatarUploadField`를 그냥 넣었다면 **기본 아바타가 provider 사진을 덮었다** | `default_avatar` hidden이 늘 값을 보낸다 | 공용 필드를 재사용할 때 **"손대지 않으면 아무 일도 없어야 한다"**를 확인할 것 |
| 6 | **0084가 DB에서 없앤 기본값 3.0을 UI가 되살려 두고 있었다** | `signup-tennis-section`의 `useState(SIGNUP_NTRP_DEFAULT)` | 마이그레이션으로 기본값을 없앨 때 **그 컬럼에 값을 넣는 화면도 함께 본다**(0072의 "가드와 노출 조건" 규칙의 UI판) |
| 7 | 비밀번호 없는 계정에 **비밀번호 변경 폼**이 보였다 | `settings/page.tsx`가 조건 없이 렌더 | 소셜 계정에만 뜻이 없어지는 UI가 있는지 훑을 것. 판정은 `lib/auth/account-providers.ts` |
| 8 | 시작일을 비우면 **어디서도 채울 수 없었다** | 설정은 읽기 전용, 완성 화면은 재진입 차단 | 선택 입력 + 불변 정책 + 재진입 차단이 겹치면 **입력 창구가 0이 된다** |

**카카오를 켜기 전 확인할 것**(전체 목록은 ROADMAP 「카카오 붙이는 날」)
- `raw_user_meta_data` 실측(§5) — 특히 이메일 미동의 계정에 `email` 키가 **아예 없는지**(0084의 폴백이 도는지).
- 사진 호스트가 `k.kakaocdn.net`이어도 아바타는 `<img>`라 **config 변경이 필요 없다**(위 1번).
- `socialProviderLabel`이 `kakao → '카카오'`를 이미 안다(`SOCIAL_PROVIDERS`의 `label`).
- `SOCIAL_PROVIDERS`(`lib/auth/account-providers.ts`)의 카카오는 12-25에 `enabled: true`가 됐다. 카카오가 주는 표시명은 닉네임이라 완성 화면의 「이름」 칸은 비워 둔다(`providesRealName`).

### 탈퇴 뒤 재가입 — 0115부터 된다

탈퇴(`deleteAccountAction` → RPC `delete_my_account`, 0115)는 `public.users` 행을 **익명화해 남기고**(`deleted_at`, 「탈퇴한 회원」) **`auth.users` 행을 지운다**(identity·세션 cascade).
그래서 같은 이메일·같은 구글 계정으로 다시 들어오면 **새 계정**으로 가입되고 완성 화면을 다시 거친다(기록은 이어지지 않는다 — 오너 결정 12-01).
`public.users.id`는 `auth.users`를 **참조하지 않아**(FK 없음) 익명화 행과 경기 기록은 그대로 남는다.

0115 **이전**에 탈퇴한 계정만 `auth.users` 행이 남아 있어, 로그인하면 `/auth/callback`이 `deleted_at`을 보고 `/login?error=deleted`로 되돌린다(의도된 동작).

**dev 정리** — E2E가 남긴 계정은 `scripts/e2e-cleanup.sql`이 지운다(dev 전용): `%@e2e.test` 이메일의 `auth.users`와, **탈퇴해 `auth.users` 행이 없는 `public.users` 행**을 함께 잡는다.
손으로 한 행을 지워야 하면 두 테이블을 모두 본다(한쪽만 지우면 고아 행이 남는다):

```sql
select * from public.users where id = '<uuid>';   -- 되돌릴 수 있게 먼저 떠 둔다
delete from public.users where id = '<uuid>';
delete from auth.users   where id = '<uuid>';     -- 0115 이후 탈퇴 행이면 이미 없다
```

경기·매칭을 만든 계정의 `public.users` 행은 이렇게 지울 수 없다 — `matches.host_id`·`games.created_by`·`games.updated_by`·`game_players.user_id`가 `on delete` 없는(RESTRICT) FK다(0096). 매칭·게임을 먼저 지운다(`e2e-cleanup.sql`이 그 순서).

---

### 탈퇴 때 카카오 연결 해제 (12-25)

카카오 문서(kakaologin/common 「서비스의 탈퇴 절차」): 「서비스는 반드시 탈퇴 과정에 연결 해제 요청을 포함해 앱과 사용자의 연결을 끊어야 합니다.」
끊지 않으면 카카오 쪽에 우리 앱과의 연결이 남아, 탈퇴한 사람이 다시 가입할 때 동의 화면이 생략된다.

- `deleteAccountAction`이 identity에서 카카오 회원번호를 읽어 두고(`kakaoUserIdOf` — `identity_data.provider_id` → `sub` → `id`, 숫자만) **`delete_my_account`가 성공한 뒤** `unlinkKakaoUser`(`lib/auth/kakao-unlink.ts`)를 부른다. 앞이 아니라 뒤인 이유: 탈퇴가 실패했는데 연결만 끊기는 일을 만들지 않는다.
- 요청: `POST https://kapi.kakao.com/v1/user/unlink` · 헤더 `Authorization: KakaoAK <어드민 키>` · 본문 `target_id_type=user_id&target_id=<회원번호>`. 우리는 카카오 토큰을 저장하지 않아 어드민 키 방식만 쓸 수 있다.
- 열쇠는 서버 env **`KAKAO_ADMIN_KEY`**(Kakao Developers → 앱 키 → 어드민 키 → Vercel Production · Preview. `NEXT_PUBLIC_` 금지). **없으면 조용히 건너뛴다** — 탈퇴는 그대로 끝난다. 3초 안에 답이 없어도 같다.
- 구글에는 같은 일을 하지 않는다(구글은 사용자가 제 계정에서 끊는다).

---

## 10. 자주 나는 에러와 원인

| 증상 | 원인 |
|---|---|
| 구글: `redirect_uri_mismatch` | Google 콘솔의 **승인된 리디렉션 URI**가 Supabase 주소(`.../auth/v1/callback`)가 아니다. 우리 앱 주소를 넣은 경우 |
| 로그인 후 Site URL(홈)으로만 감 | Supabase **Redirect URLs**에 우리 앱 주소가 없어 `redirectTo`가 무시됐다 |
| 구글 동의 뒤 Vercel `404 DEPLOYMENT_NOT_FOUND` | 위와 같은 원인 + **Site URL이 죽은 옛 배포 도메인**이다. 로컬만 되는 이유는 allowlist에 `localhost`가 있어서. 판정은 auth_logs `/authorize`의 `referer`가 전체 경로(`…/auth/callback`)면 통과, 도메인만이면 Site URL 폴백(Week 59) |
| 카카오: `KOE205`(invalid_scope — 「설정하지 않은 동의항목: account_email」) | 인가 주소의 scope에 `account_email`이 섞였다. `SocialProvider.scope`가 비었거나 `queryParams`가 빠졌다(§5 [카카오 실측] ①) |
| 카카오: secret 관련 실패 | **카카오 로그인 > 보안**에서 Client Secret을 「사용함」으로 활성화하지 않았다 |
| 카카오 로그인이 아예 안 됨 | 이메일 동의를 못 받는데 Supabase의 **Allow users without an email**이 꺼져 있다 |
| `Database error saving new user` (불투명) | `handle_new_user`가 터졌다. 대개 NOT NULL(email) 또는 0079의 CHECK 위반. `auth.users`와 같은 트랜잭션이라 메시지가 뭉개진다 → `supabase` 로그를 보거나 트리거를 한 줄씩 좁혀서 확인 |
| 콜백에서 `code` 교환 실패 | PKCE의 `code_verifier` 쿠키가 유실됐다. Server Action/Route Handler가 아닌 Server Component에서 쿠키를 쓰려 했거나(`src/lib/supabase/server.ts` `createClient`의 쿠키 `setAll`을 감싼 빈 catch가 실패를 삼킨다), 다른 브라우저/시크릿창에서 콜백을 연 경우 |
| 테스트 계정만 로그인되고 남은 안 됨 | 구글 OAuth 동의 화면이 **테스트 모드**다. 게시(Publish)하거나 테스트 사용자에 추가 |

---

## 11. 하지 않기로 한 것 · 열린 질문

- **수동 identity linking**(`linkIdentity`)은 넣지 않는다 — 자동 연결로 충분하고, 별도 대시보드 설정이 필요한 beta 기능이다.
- **OAuth 계정에 비밀번호 추가**는 `updateUser({ password })`로 가능하다(문서 FAQ). 요구가 생기면 그때.
- **자동 identity linking**은 끄지 않고 둔다(끄는 설정 이름은 문서에서 확인하지 못했다) — 합쳐진 뒤 콜백이 거절한다(§6.3의 4).
- **provider 메타데이터 키 목록**은 문서에 없다(§5의 경고). 반드시 실측한다.
- 소셜 로그아웃은 **우리 세션만**, 그것도 **이 기기만** 끊는다(`logoutAction` — `signOut({ scope: 'local' })`). 구글·카카오 세션은 그대로라 다시 누르면 계정 선택 없이 바로 로그인된다 — 정상이다.
- **가입 이메일 확인(Confirm email)은 켜지 않는다**(오너 결정 12-11 — 12-01의 「오픈 전에 켠다」를 뒤집었다. 가입에 기다리는 단계가 생기고 초대 링크 가입이 복잡해진다). 자동 연결 위험은 콜백 거절로 막는다. 남는 약점: 이메일 오타는 걸러지지 않는다(가입 폼의 강조 문구) · 남의 이메일로 아이디 가입을 해 두면 그 주인은 그 이메일로 구글 가입을 못 한다(운영자 문의 — `setup-and-release.md` §7.6의 9).
