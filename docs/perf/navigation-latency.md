# 페이지 이동 지연 — 원인 · 기준선 · 개선 기록 (12-17~)

> 실사용자 테스트에서 「페이지 이동이 너무 오래 걸린다 · 멈춘 것 같아 여러 번 눌러야 이동된다」는 지적이 이어졌다(12-16).
> 이 문서는 **어디서 시간이 새는지(근거)** · **같은 방법으로 다시 재는 법** · **단계마다 무엇이 바뀌었는지**를 한곳에 둔다.
> 단계 계획의 정본은 이 문서의 「단계」 절이고, 오너 결정은 `ROADMAP.md` 「오너 결정」 표(12-17 두 건)에 있다.

## 1. 결론 — DB가 아니라 요청 앞단 · 왕복 횟수 · 무반응

prod 규모는 회원 5 · 매칭 6 · 게임 17(12-17)이고 앱 쿼리 실행 시간은 1~15ms(`pg_stat_statements`)다. **DB 튜닝은 효과가 없다.**
시간은 ① 미들웨어가 싱가포르에서 매 요청 Auth 서버를 부르는 왕복 ② 페이지마다 순차 왕복(깊이 최대 8) ③ 콜드 스타트 ④ 한 번의 조작에 전체 렌더 2~3번에서 새고,
그동안 **화면이 아무 반응을 하지 않아** 사용자가 다시 누르고 → 다시 누름이 이동을 처음부터 다시 시작해 더 느려지는 악순환이었다.

| # | 원인 | 근거(측정값) | 위치 |
|---|---|---|---|
| 1 | 미들웨어가 싱가포르(SIN)에서 돌고 매 요청 `auth.getUser()`로 Auth 서버 왕복 | 12-16 하루 **855회**, p50 129ms · p90 353ms · 최대 1,568ms. 토큰 갱신 29회 p50 795ms. dev 프리뷰는 같은 호출이 서울(ICN) p50 14ms — Hobby 플랜의 미들웨어 리전 차이 | `src/lib/supabase/middleware.ts` |
| 2 | 미들웨어 경유 자체 | Supabase 호출 없는 비로그인 리다이렉트도 TTFB 0.21~0.50초(미들웨어 밖 `/sw.js` 0.12초) | `src/proxy.ts`(5단계에 옮김) |
| 3 | 콜드 스타트 | `/guide` 첫 요청 2.44초 → 이후 0.51초. 사용자가 적어 함수가 자주 식는다 | Vercel 함수 |
| 4 | 누른 뒤 피드백 없음 · 다시 누르면 재시작 | 진행 표시 0곳, 탭 강조는 도착해야 바뀜. 로그에 같은 목록 렌더가 0.2초 안에 6번(04:49) | 하단 탭 · 링크 전부 |
| 5 | 인증 왕복 중복 + 페이지 워터폴 | `getUser`가 요청당 3번(미들웨어·레이아웃·페이지). 순차 왕복 깊이: 매칭 상세 8 · 통계 6 · 홈 5 · 경기 결과 5 · 게임 수정 5 | 페이지 22곳 |
| 6 | 한 번의 조작에 전체 렌더 2~3번 | `callRpc`의 `revalidatePath('/', 'layout')` + 클라이언트 `router.refresh()`. 알림 클릭 = 읽음 액션과 이동이 겹쳐 목적지 2~3번 렌더(로그 확인). 쪽지 열기는 안 읽은 것이 없어도 액션 + refresh | `src/lib/actions/call-rpc.ts` · `src/components/matches/use-action-run.ts` |
| 7 | 무거운 데이터 | 전 게임 + 라벨(`fetchUserGames`)을 8개 화면이 부른다(개수 세기·코트 기본값용 포함) | `src/lib/queries/games.ts` |
| 8 | 서비스 워커의 빈 fetch 핸들러 | 모든 요청이 워커를 거칠 수 있다(기기별 확인 필요) | `public/sw.js` → 5단계에 제거(4.3) |

**하지 않는 것**: DB 인덱스·쿼리 튜닝(지금 규모에서 효과 0) · 클라이언트 번들 다이어트(원인 아님) · 프리패치 요청을 미들웨어에서 빼기(만료 토큰 갱신이 Server Component로 넘어가 쿠키를 못 써 세션이 끊긴다 — Supabase SSR 함정).

## 2. 기준선 (prod, 12-16 하루 · 12-17 측정)

| 항목 | 값 |
|---|---|
| 미들웨어 `auth/v1/user` | 855회/일 · p50 129ms · p90 353ms · 최대 1,568ms(출발지 SIN, Amazon Singapore) |
| 미들웨어 토큰 갱신 `auth/v1/token` | 29회/일 · p50 795ms · p90 1,191ms |
| 서버 함수(ICN)의 `rest` | 1,004회/일 · p50 20ms · p90 235ms |
| 서버 함수(ICN)의 `auth/v1/user` | 139회/일 · p50 18ms |
| TTFB(이 PC → kix1 → icn1) | `/sw.js` 캐시 0.12초 · `/home` 비로그인 307 0.21~0.50초 · `/guide` 콜드 2.44초 / 따뜻 0.51초 |
| 한 사용자 타임라인(12-16 04:49) | 2초 안에 미들웨어 인증 14번(프리패치) · 같은 목록 렌더 0.2초 안에 6번 · 알림 클릭 뒤 매칭 상세 2번 렌더 · 토큰 갱신 동시 발생 |

⚠ **dev 프리뷰에서는 1·2번이 재현되지 않는다**(미들웨어가 서울에서 돈다). 전후 판정은 prod 로그로 한다.

## 3. 다시 재는 법

Supabase MCP `query_logs`(prod ref `rjuhydxaoizgfiatyfpo`, 원본 `edge_logs` — 최근 24시간). 읽기 조회만이라 prod 규칙(쓰기 금지)에 걸리지 않는다.

> ⚠ **누가 불렀나는 User-Agent로 가른다**(12-17 밤 바로잡음): 5단계 전 미들웨어는 UA `Vercel Edge Functions`였지만, Node 프록시가 된 뒤로는
> 프록시도 페이지 함수도 UA `node`라 구분이 안 됐다. 그래서 프록시의 Supabase 클라이언트가 **UA `ntrp-proxy`**를 단다
> (`src/lib/supabase/middleware.ts` `PROXY_USER_AGENT` — `X-Client-Info`는 `@supabase/ssr`가 덮어써서 못 쓴다).
> 12-17 밤 이전 로그는 `Vercel Edge Functions`(옛 Edge) 또는 `node`(프록시·함수 섞임)다. `cf.colo`는 「어디서 돌았나」 열 — 지금 프록시는 SIN, 함수는 ICN.

**① 누가 · 어디서 · 무엇을 부르나(호출 수 · 지연)** — 프록시 = UA `ntrp-proxy`(옛 `Vercel Edge Functions`), 서버 함수 = UA `node`

```sql
select
  multiIf(log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions'), 'proxy',
          log_attributes['request.headers.user_agent'] = 'node', 'function', 'browser') as src,
  log_attributes['request.cf.colo'] as colo,
  multiIf(log_attributes['request.path'] like '/auth/v1/user%', 'auth/user',
          log_attributes['request.path'] like '/auth/v1/token%', 'auth/token',
          log_attributes['request.path'] like '%jwks%', 'jwks',
          log_attributes['request.path'] like '/rest/v1/rpc/%', 'rest/rpc',
          log_attributes['request.path'] like '/rest/v1/%', 'rest/table', 'other') as kind,
  count() as n,
  round(quantile(0.5)(toFloat64OrZero(log_attributes['response.origin_time']))) as p50,
  round(quantile(0.9)(toFloat64OrZero(log_attributes['response.origin_time']))) as p90,
  round(max(toFloat64OrZero(log_attributes['response.origin_time']))) as mx
from logs where source = 'edge_logs'
group by src, colo, kind order by n desc limit 30
```

**② 시간별 추이(전후 비교의 한 줄)** — `proxy_jwks` = 콜드 프록시 인스턴스 수(인스턴스마다 공개 키를 한 번 받는다), `proxy_user`는 1단계 뒤 0이어야 한다

```sql
select toStartOfHour(timestamp) h,
 countIf(log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions') and log_attributes['request.path'] like '/auth/v1/user%') proxy_user,
 countIf(log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions') and log_attributes['request.path'] like '/auth/v1/token%') proxy_refresh,
 round(quantileIf(0.5)(toFloat64OrZero(log_attributes['response.origin_time']), log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions') and log_attributes['request.path'] like '/auth/v1/token%')) proxy_refresh_p50,
 countIf(log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions') and log_attributes['request.path'] like '%jwks%') proxy_jwks,
 countIf(log_attributes['request.headers.user_agent'] = 'node' and log_attributes['request.path'] like '%jwks%') function_jwks,
 countIf(log_attributes['request.headers.user_agent'] = 'node' and log_attributes['request.path'] like '/rest/%') function_rest,
 round(quantileIf(0.9)(toFloat64OrZero(log_attributes['response.origin_time']), log_attributes['request.headers.user_agent'] = 'node' and log_attributes['request.path'] like '/rest/%')) function_rest_p90
from logs where source = 'edge_logs' group by h order by h
```

**③ 분당 몰림(연타·프리패치 폭주 찾기)**

```sql
select toStartOfMinute(timestamp) as minute,
  countIf(log_attributes['request.headers.user_agent'] in ('ntrp-proxy', 'Vercel Edge Functions')) as proxy_calls,
  countIf(log_attributes['request.headers.user_agent'] = 'node' and log_attributes['request.path'] like '/rest/%') as page_rest,
  uniqExact(log_attributes['request.sb.auth_user']) as users
from logs where source = 'edge_logs'
group by minute order by page_rest desc limit 15
```

**④ 한 사용자의 타임라인(중복 렌더 찾기)** — `auth_user`에 회원 id(로그에서 본 값만 쓴다, 문서에 남기지 않는다)

```sql
select formatDateTime(timestamp, '%H:%i:%S') as t, toUnixTimestamp64Milli(timestamp) % 100000 as ms,
  if(log_attributes['request.headers.user_agent'] = 'Vercel Edge Functions', 'MW', if(log_attributes['request.headers.user_agent'] = 'node', 'NODE', 'BROWSER')) as src,
  replaceRegexpOne(log_attributes['request.path'], '^/(rest|auth)/v1/', '') as path,
  log_attributes['response.origin_time'] as origin
from logs where source = 'edge_logs' and log_attributes['request.sb.auth_user'] = '<회원 id>'
order by timestamp asc limit 200
```

**⑤ TTFB(콜드 · 미들웨어 경유)** — 같은 주소를 세 번(첫 번째가 콜드일 수 있다), `x-vercel-id`의 앞이 엣지 PoP · 뒤가 함수 리전

```bash
for i in 1 2 3; do curl -s -o /dev/null -D - https://ntrp.me/guide -w 'ttfb=%{time_starttransfer}s total=%{time_total}s\n' | grep -iE 'x-vercel-id|x-vercel-cache|ttfb'; echo ---; done
for i in 1 2 3; do curl -s -o /dev/null -D - https://ntrp.me/home -w 'ttfb=%{time_starttransfer}s\n' | grep -iE '^HTTP|x-vercel-id|ttfb'; echo ---; done
```

**⑥ 프록시가 어느 리전에서 도나 · 프록시 왕복 값**(5단계 — 리다이렉트 응답은 `x-vercel-id`에 리전이 안 붙는다)

```bash
curl -s -o /dev/null -D - https://ntrp.me/home | grep -i 'x-ntrp-proxy-region'   # 운영은 sin1(Hobby — 리전 설정과 무관)
# 프록시 왕복 값: 같은 CDN HIT끼리 견준다 — 프록시를 지나는 `/` 307과 프록시 밖 `/sw.js`
for p in /sw.js /terms /; do for i in 1 2 3; do curl -s -o /dev/null -w "$p %{time_starttransfer}\n" https://ntrp.me$p; done; done
curl -s https://ntrp.me/api/health                                               # 함수 자신의 리전·env
```

## 4. 단계 (효과 · 위험 순서)

| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 기준선 고정(이 문서) | 12-17 |
| 1 | **인증 왕복 제거** — 미들웨어 `getUser()` → `getClaims()`(ES256 서명을 캐시된 공개키로 로컬 검증 = 네트워크 0회), 요청 단위 뷰어 `getViewer`(`src/lib/auth/viewer.ts`) · `createClient`도 요청당 하나(`cache()`). 페이지·레이아웃 22곳이 `getViewer`. **쓰기(서버 액션)는 `getUser()` 그대로** — 오너 결정 12-17 | 12-17 dev |
| 2 | **누르는 즉시 반응** — 앱의 링크를 `Link`(`src/components/common/app-link.tsx`) 하나로: Next `useLinkStatus`로 「가는 중」을 올리면 맨 위 진행 막대(120ms 뒤) · 하단 탭·사이드바·서랍의 강조가 먼저 옮겨 가고 · **가는 중인 링크를 다시 누르면 무시**(`src/components/common/navigation-feedback.tsx`). 프로그램 이동(알림 · 이름 메뉴 · 비밀번호 뒤 · 폼 취소)은 `useNavigate()` | 12-17 dev |
| 3 | 중복 렌더 제거 — `revalidatePath('/', 'layout')` → `refresh()` · 액션 뒤 `router.refresh()` 걷기 · 알림 읽음을 라우터 밖으로 · 안 읽은 쪽지가 있을 때만 읽음 표시 · 레이팅 재계산을 `after()`로(조회 실패 때 null을 쓰는 구멍도) | 12-17 **운영**(`abbe487`) |
| 4 | 워터폴 평탄화 — 매칭 목록 병렬 · 매칭 상세 5물결→3 · 통계 4물결→2 · 홈 4물결→3 + 본문 스트리밍 · 게임 수정 병렬 (+ 폼 기본값 경량화) | 12-17 **운영**(`abbe487`) |
| 5 | 인프라(1~4 뒤 측정을 보고) — proxy.ts(Node) 이전 · 깨우기 핑 자리 · Fluid compute · 빈 fetch 핸들러 제거. ⚠ 「프록시를 서울로」는 틀린 전제였다(4.3 — 운영 sin1). 유료(Pro)는 측정값을 들고 오너에게 다시 묻는다 | 12-17 **운영**(`6263349`) — 4.3 · 4.4 |
| 6 | 검증 · 문서 · 지킴이 | 단계마다 |
| 2-가 | **멈춘 이동의 탈출구**(12-17 2차) — 가는 중이 5초 그대로면 잠금을 풀고 `window.location.assign`(전체 문서 이동). 아래 4.1 | 12-17 **운영**(`0ba1253`) |
| 4-가 | **셸 스트리밍**(12-17 2차) — 알림 · 안 읽은 쪽지 · 지금 치는 매칭을 `<Suspense>` 안으로. 첫 진입의 1~3초 하얀 화면을 없앤다. 아래 4.1 | 12-17 **운영**(`0ba1253`) |
| 6-가 | **`/guide` 정적화**(12-17 2차) — `(main)` → `(legal)`(쿠키 없음 → 빌드 `○ /guide`). 아래 4.1 · 12-17 밤 CTA로 입구를 되돌려 놓았다 | 12-17 **운영**(`0ba1253`) |

**1단계의 대가(오너 결정 12-17)**: 비밀번호 변경·탈퇴로 끊긴 **다른 기기**는 토큰 만료(1시간)까지 화면을 볼 수 있다. 쓰기는 서버 액션의 `getUser()`가 막는다. DB는 원래 JWT 서명만 보므로 데이터에 닿는 범위는 그대로다. **12-27 보완**: 쪽지함 · 쪽지 대화 · 내 정보 세 화면만 `getVerifiedViewer()`(`getUser` — 함수 icn1 → Auth 서울, 왕복 한 번)로 다시 확인해 끊긴 기기의 읽기를 막는다. 프록시(sin1)는 그대로 서명 검증이다.

**지킴이**: 화면 쪽(`page.tsx`·`layout.tsx`·`components/`·`lib/queries/`)의 `auth.getUser(` → `src/lib/guards/code-rules.test.ts` · `next/link` 직접 import → `eslint.config.mjs`.

### 4.1 2차(12-17) — 셸 스트리밍 · 멈춘 이동의 탈출구 · 가이드 정적화

| | 무엇을 바꿨나 | 어디 | 왜 |
|---|---|---|---|
| ① | 셸 스트리밍. 첫 렌더이 기다리는 것은 `getViewer`(네트워크 0)와 **프로필 한 행**(아바타·이름·완성 게이트)뿐. 알림 받은편지함 · 안 읽은 쪽지(`ShellHeader`)와 지금 치는 매칭(`ShellTabBar`)은 `<Suspense>` 안에서 도착하는 대로 채운다 | `src/app/(main)/layout.tsx` · `src/components/common/shell-header.tsx` · `src/components/common/shell-tab-bar.tsx` | 예전에는 레이아웃의 다섯 조회가 한 `Promise.all`에 묶여 첫 글자까지 막았다(콜드 1~3초 하얀 화면). 이제 **셸 + `loading.tsx` 스켈레톤**이 먼저 나가고 본문이 스트리밍된다 |
| ② | 멈춘 이동의 탈출구. `FALLBACK_MS`(5초) 동안 그대로면 pending 잠금을 먼저 풀고 `window.location.assign(href)`로 문서째 다시 연다. 시계는 **둘** — ① pending이 올라온 뒤(`useLinkStatus`·`useNavigate`) ② **누른 순간부터**(프리패치가 끝난 링크는 pending이 안 올라와 5~11초 이동에 막대도 잠금도 켜지지 않았다 — 프리뷰 실측) | `src/components/common/navigation-feedback.tsx` | 막대·잠금은 앱이 산 채로 도는 장치라, 라우터가 응답을 잃으면 영원히 「가는 중」이 되어 아무것도 누를 수 없었다(간헐적 2~18초 먹통). 브라우저의 문서 이동은 앱과 무관하게 늘 동작한다 |
| ③ | `/guide`를 `(main)`에서 `(legal)`로. 주소 `/guide` 그대로, 틀은 약관·방침과 같은 로고 + 본문 | `src/app/(legal)/guide/page.tsx` · `src/app/(legal)/layout.tsx` | 비로그인도 읽는 정적 문서가 세션 쿠키를 읽는 레이아웃 아래 있어 매 요청 서버 렌더 + 콜드 2.44초를 물었다. 쿠키 없는 그룹이라 **정적 프리렌더 · CDN 캐시**가 된다(빌드 결과 `○ /guide`) |

**게이트는 왜 스트리밍 뒤로 못 미루나**: 프로필 완성 게이트가 스트리밍이 시작된 뒤에 redirect하면 이미 보낸 셸을 되돌릴 수 없다(소셜 가입자에게 셸이 보였다가 통째로 바뀐다). `ntrp` 한 컬럼 조회는 계속 첫 렌더에 남긴다 — 대신 헤더 신원과 같은 행이라 왕복은 하나다.

**가이드가 잃은 것과 되찾은 것**: `(main)` 헤더의 [회원가입]·[로그인]과 앱 메뉴(가이드에 있던 유일한 앱 쪽 입구)가 사라졌고, **12-17 밤 오너 결정으로 본문에 [앱 시작하기]를 두어 입구를 되찾았다**(`components/guide/guide-cta.tsx` — 첫머리 강조 카드 · 자주 묻는 질문 뒤 카드). 주소는 `/` 하나다: 정적 문서라 로그인 상태에 따라 달라지는 버튼은 이 틀에 둘 수 없으므로, 로그인한 사람은 미들웨어가 `/home`으로 보내고 처음 온 사람은 랜딩에서 가입·로그인을 고른다(로그인 상태로 눌러 `/home` 착지 확인). 뒤로가기는 보던 화면 그대로다.

### 4.2 3차(12-17) — 중복 렌더 제거 · 워터폴 평탄화 · 본문 스트리밍

**12-17 밤 `abbe487`로 운영에 나갔다**(`main` `05191f7`..`abbe487` fast-forward · DB 마이그레이션 없음). 릴리스 뒤 실측은 5절 끝.

세 가지를 함께 고쳤다: ① 한 번의 조작에 화면이 2~3번 그려지던 것(3단계) ② 페이지마다 조회가 줄지어 늘어서던 것(4단계) ③ 목록·카드가 도착할 때까지 첫 글자까지 막히던 것(본문 스트리밍). DB·환경변수 변경 없음 — 코드만 바뀐다.

| | 무엇을 바꿨나 | 어디 | 왜 |
|---|---|---|---|
| ① | **다시 그리기는 `refresh()` 하나**. `revalidatePath('/', 'layout')`(전역 무효화)을 액션 전부에서 걷었다 | `src/lib/actions/call-rpc.ts` · `games.ts` · `matches.ts` · `community.ts` · `messages.ts` · `profile.ts` | `revalidatePath('/', 'layout')`은 응답 헤더로 `ActionDidRevalidateStaticAndDynamic`을 보내고, 클라이언트는 **프리패치 캐시를 통째로 버린다**(`invalidateEntirePrefetchCache`) — 보이는 링크가 전부 다시 받고, 액션이 부른 화면이 RefreshAll로 한 번 다시 그려졌다. `refresh()`는 `ActionDidRevalidateDynamicOnly`라 프리패치 캐시를 건드리지 않고 지금 화면만 다시 받는다. 다른 화면은 동적 경로라 옮겨 갈 때 늘 새로 받는다(`staleTimes.dynamic` = 0) |
| ② | **액션 뒤 클라이언트 `router.refresh()` 걷기** — `useActionRun` · 폼·보드·정산·알림·쪽지에서 19곳 제거 | `src/components/matches/use-action-run.ts` · `match-form` · `post-form` · `board/use-match-board` · `settlement-start-button` · `notification-bell` · `thread-read-marker` 등 | 액션이 이미 다시 그리는데 클라이언트가 한 번 더 그려 같은 화면이 두 번 돌았다. 남긴 것은 **서버가 다시 그리지 않는 자리**뿐(없음 — 전부 액션이 `refresh()`를 부른다) |
| ③ | **알림 읽음을 라우터 밖으로** — 한 건 읽고 떠나는 자리는 다시 그리지 않는다(`markNotificationsReadAction(ids)`), 그 자리에 남는 **전체 읽음만** `redraw`로 한 번 | `src/lib/actions/notifications.ts` · `components/notifications/` | 예전에는 목록에서 알림을 누르면 ① 읽음 액션이 `/me/notifications`를 무효화해 화면을 다시 그리고 ② `navigate()`가 목적지를 그려 **목적지가 2~3번** 그려졌다(12-16 04:49 로그). 종의 숫자는 이미 낙관적으로 줄고, 목적지로 옮겨 가면 레이아웃도 새로 받는다 |
| ④ | **쪽지는 안 읽은 것이 있을 때만 읽음 처리** — `fetchConversation`이 `conversation_reads.last_read_at`과 견줘 `unread`를 함께 돌려주고, 화면은 그때만 `ThreadReadMarker`를 올린다 | `src/lib/queries/messages.ts` · `app/(main)/messages/[userId]/page.tsx` · `components/messages/thread-read-marker.tsx` | 예전에는 읽을 것이 없어도 대화를 열 때마다 `markConversationReadAction`(전역 무효화) + `router.refresh()`가 돌아 화면이 3번 그려졌다 |
| ⑤ | **레이팅 캐시를 `after()`로** — 게임·매칭 액션은 저장 응답을 보낸 뒤 다시 계산한다. **조회 실패 때 null을 덮어쓰는 구멍도 막았다**: `fetchGamesByPlayer`가 실패와 0건을 가른다(`null`) | `src/lib/actions/games.ts` · `matches.ts` · `lib/games/recompute.ts` · `lib/queries/games.ts` | 참가자 수만큼 도는 조회·재생·UPDATE를 저장 응답이 기다렸다. 구멍: 조회가 실패하면 0게임으로 오해해 `personal_ntrp`·`personal_step`을 null로 덮어썼다(랭킹·참가자 표의 값이 사라진다) — 이제 실패면 아무것도 쓰지 않는다 |
| ⑥ | **워터폴 평탄화** — 매칭 상세 5물결→3 · 통계 4→2 · 홈 4→3 · 매칭 목록 3→2 · 게임 수정 3→2 | 아래 표 | 서로를 기다릴 이유가 없는 조회를 `Promise.all`로 묶고, 매칭 확정 여부·참가자 판정처럼 **판정이 있어야 부를 수 있는 것**만 둘째 물결로 보냈다 |
| ⑦ | **폼 기본값 경량화** — 매칭 만들기·매칭 수정·경기 수정이 전적 전체(`get_user_games` + 선수 이름 라벨) 대신 **최근 게임의 코트·표면만** 읽는다 | `src/lib/queries/games.ts` `fetchGameDefaults` | 세 화면이 앞 몇 줄만 쓰려고 전적 전체를 받고 버렸다 |
| ⑧ | **본문 스트리밍** — 홈 · 커뮤니티 · 내 정보가 셸(제목·탭·진입 카드)을 먼저 보내고 내용은 `<Suspense>` 스켈레톤 뒤에서 채운다. 내 정보는 `auth.getUser()`(Auth 왕복 1회)를 토큰(`getViewerAccount`)으로 바꿨다 | `app/(main)/home/page.tsx` · `components/home/home-body.tsx` · `community/page.tsx` · `components/community/community-post-list.tsx` · `profile/settings/page.tsx` · `components/profile/profile-settings-body.tsx` · `lib/auth/viewer.ts` | 목록·카드가 도착할 때까지 첫 글자까지 막혔다. 내 정보의 판정(비밀번호 계정인가)은 토큰의 `app_metadata.providers`로 같은 정확도 — `hasPasswordIdentity`·`PASSWORD_PROVIDER` 그대로 |

**순차 왕복(물결) 전후** — 한 물결 = 앞 물결의 응답이 있어야 시작할 수 있는 조회 묶음. 예전 값은 코드에서 센 값이고, 0단계 문서의 「깊이 8·6·5」는 함수 안쪽 단계까지 센 수라 이 표의 물결 수와 단위가 다르다.

| 화면 | 예전 | 지금 | 어떻게 |
|---|---|---|---|
| 매칭 상세 `/matches/[id]` | 5 | **3** | ① 매칭·명단·비회원·게임·내 신청을 한꺼번에(게임은 확정 여부를 기다리지 않고 `locked`만 나중에 덧씌운다) ② 게임 이름표·호스트 행·신청 목록·초대 토큰·내 정산 계좌·댓글·정산 ③ 댓글의 이름표 |
| 통계 `/profile/[userId]` | 4 | **2** | ① 회원 행·전적 RPC·내가 건 차단 ② 게임 이름표 + 상대·파트너 이름표(같은 물결) |
| 홈 `/home` | 4 | **3** | 페이지는 조회를 안 기다린다(진입 카드 먼저). 본문 ① 프로필(셸과 같은 함수 — 요청당 한 번)·게임·내 매칭·최근 글·이 기기 알림 ② 게임 이름표·매칭 목록 ③ 최근 게임이 붙은 매칭 |
| 매칭 목록 `/matches` | 3 | **2** | 내 참가·내 신청을 한꺼번에 → 목록 |
| 경기 수정 `/games/[id]/edit` | 3 | **2** | 게임과 폼 기본값을 한꺼번에(전적 전체 대신 최근 코트만) |
| 커뮤니티 `/community` · 내 정보 `/profile/settings` | 1~2 (첫 글자까지 막음) | **셸 0 → 본문 1** | 제목·탭·진입 카드가 먼저 나가고 본문만 물결 하나 |

**하지 않은 것**: 페이지 본문 전체의 정적화 · `Link`의 프리패치 방식 변경(동적 경로는 지금도 껍데기만 프리패치한다). 인프라(미들웨어 리전·콜드 스타트)는 다음 차수(4.3)로 넘겼다.

### 4.3 5단계(12-17) — 인프라: Next 16 프록시 · 깨끗한 워커 · Fluid · 깨우기 핑

**12-17 밤 2차 릴리스(`6263349`)로 운영에 나갔다.** DB·환경변수 변경 없음 — 코드와 `vercel.json`뿐이다.

> ⚠ **①의 「프록시가 서울(icn1)에서 돈다」는 틀린 전제였다**(12-17 밤 운영 실측 · Vercel 문서로 바로잡음). Vercel 문서: 「Routing Middleware는 **리전 설정과 상관없이 모든 리전에** 배포되고, Hobby 플랜은 더 적은 리전에서 돈다」(`vercel.com/docs/functions/configuring-functions/region` 「Limits」). 운영의 프록시는 `x-ntrp-proxy-region: sin1`, 같은 배포의 함수(`/api/health`)는 icn1이다. 프리뷰에서 본 icn1은 운영과 달랐다(왜 다른지는 확인하지 못했다 — 판정은 운영 값으로 한다). 옛 Edge도 SIN이라 **나빠지지도 좋아지지도 않았다**. `proxy.ts`(Next 16 규약 · 폐기 경고 해소)는 그대로 맞다. 뒤따른 조치는 4.4.
3·4단계 뒤에도 남은 큰 지연은 **함수 콜드/대기**였다(4.2 끝 · 5절: 매칭 리스트 2,228ms · 커뮤니티 RSC 30초 · 배포 직후 첫 이동 7초). 5단계는 그중 **돈을 안 쓰고 코드로 되는 넷**이다.

| | 무엇을 바꿨나 | 어디 | 왜 |
|---|---|---|---|
| ① | **프록시를 Next 16 규약으로** — `middleware.ts` → `proxy.ts`, 내보내는 함수도 `proxy`. Next 16은 프록시를 **Node 런타임으로 고정**한다(`runtime`을 적으면 빌드가 거부) | `src/proxy.ts`(옛 미들웨어 파일을 이 자리로 옮겼다 — 그 파일은 지금 없다) | Edge 미들웨어는 Hobby 플랜에서 함수 리전 설정(`vercel.json` `regions`)을 따르지 않는다 — prod 로그의 출발지가 **싱가포르**였고(1절 ①) Auth 서버 왕복이 p50 129ms·p90 353ms였다. ~~Node 프록시는 Vercel 함수가 되어 `icn1`(서울)에서 돈다~~ — **틀렸다**(위 ⚠: 운영 sin1). 남은 효과는 Next 16의 `middleware` 폐기 경고가 사라진 것 |
| ② | **빈 `fetch` 핸들러 제거** — `self.addEventListener('fetch', () => {})`를 걷었다. `install`·`activate`·`push`·`notificationclick`은 그대로 | `public/sw.js` | 설치 조건은 **fetch 핸들러와 무관**해졌다(크롬 메뉴 설치 108 안드로이드·112 데스크톱에서 요구 철회, 현재 Chromium 설치 파이프라인에 서비스 워커 검사 자체가 없다 — `components/webapps/browser/installable/installable_evaluator.cc` · `app_banner_manager.cc`에 service worker 언급 없음). 크롬은 빈 핸들러를 무시하는 최적화를 이미 넣어(Chrome for Developers 「Revisiting Chrome's installability criteria」) 체감 이득은 작고, 남는 것은 **워커를 거치는 다른 엔진·옛 크롬의 비용**과 "가로채는 코드"라는 오해다. 푸시는 리스너와 무관 |
| ③ | **Fluid compute** — `vercel.json`에 `"fluid": true` | `vercel.json` | 대시보드 스위치 없이 **배포 단위로** 켜진다(무료 플랜 포함). 우선순위는 함수 코드 > `vercel.json` > 대시보드 > Fluid 기본값이라, 대시보드에서 따로 켤 필요가 없다(켜져 있어도 이 값이 이긴다) |
| ④ | **깨우기 핑 자리** — `/api/health`. DB 0회 · `force-dynamic` · `no-store`, 응답에 그 함수의 리전·env(12-17 밤부터 프록시 밖 — 4.4) | `src/app/api/health/route.ts` | Hobby는 함수를 미리 데워 두지 않는다(pre-warm은 유료). 무료 외부 스케줄이 몇 분마다 부를 자리가 필요했다. **정적 프리렌더가 되면 CDN이 응답해 뜻이 없으므로** `force-dynamic`이다. Supabase 무활동 정지는 `/api/keepalive`(Vercel Cron) 몫 그대로 — 핑은 DB에 닿지 않는다 |
| ⑤ | **지킴이** — 위 셋이 조용히 되돌아가지 않게 | `src/lib/guards/infra-rules.test.ts` | 빈 fetch 핸들러는 "설치 조건"이라는 옛 이유로 다시 붙기 쉽고, `middleware.ts`로 되돌리면 조용히 Edge(싱가포르)로 돌아가며 경고 한 줄만 남고, health가 정적이 되면 핑이 조용히 무효가 된다 |

**프리뷰 실측(12-17, `922d3bf` · 이 PC의 엣지 pdx1 → 함수 icn1)**

| 무엇 | 값 |
|---|---|
| 프록시가 돈 리전 | `x-ntrp-proxy-region: **icn1**` — 비로그인 `/home` 307 · `/login` 200 · `/api/health` 200 · `/guide` 200 전부 |
| `/api/health` | `{"ok":true,"region":"icn1","env":"preview"}` · TTFB 처음 0.71~1.06s → 웜 **0.33~0.37s** |
| `/home` 307(프록시만 지나는 응답) | 웜 **0.173~0.232s** (전 Edge 프리뷰 `9294de2` 0.184~0.194s) — 리다이렉트는 원래 짧아 차이가 없다 |
| `/login`(프록시 + 페이지 함수) | 콜드 **1.49s** (전 `9294de2` 1.71s) · 웜 0.36~0.46s (전 0.35~0.46s) — **프록시를 함수로 바꾼 대가가 보이지 않는다** |
| `/guide` | CDN `HIT`(age 345초) · TTFB 0.17~0.32s — 정적 유지 |
| 서비스 워커 · 설치 조건 | 배포된 `/sw.js`에 `fetch` 리스너 없음(`install`·`activate`·`push`·`notificationclick`만) · 브라우저에서 scope `/` · `activated` · `controller` 있음 · `pushManager` 있음 · 내 정보의 **[앱 설치] 버튼이 그대로 서고 눌리는 상태**(`beforeinstallprompt`가 잡혔다 = 설치 조건 통과). **같은 브라우저에서 전 프리뷰(`9294de2`, 빈 핸들러)와 새 프리뷰 둘 다 버튼이 서서 A/B로 확인** — 핸들러 제거가 설치를 깨지 않았다 |
| 로그인·화면 | `aaaa`로 로그인(서버 액션 POST 통과) → `/matches`·`/home`·`/community`·`/profile/settings` 본문까지 렌더 · `/` → `/home` · `/admin/reports` → 진짜 404 · 내 정보의 비밀번호 폼·「이 기기 알림」 그대로 |
| 검사 | `npm run check` **1037건**(infra-rules 8건 포함) · `npm run build`(`○ /guide` · `ƒ /api/health` · 프록시 폐기 경고 없음) · Vercel 프리뷰 빌드 성공 |

⚠ **이 자리 수치로 전후를 판정하지 않는다** — 프리뷰는 콜드가 지배했다(커뮤니티 첫 진입이 40초대까지 정체해 5초 탈출구가 울렸다 — 3·4단계 때와 같은 프리뷰 병). 판정은 **릴리스 뒤 prod 로그(3절 ②)와 `x-ntrp-proxy-region`**으로 한다: 목표는 미들웨어 `auth/v1/user`의 출발지가 SIN이 아니라 ICN이 되는 것, 그리고 2~3초 콜드가 줄어드는 것.

**남은 판단(오너)**

- **무료 깨우기 핑** — **두지 않는다(오너 결정 12-17 밤)**. 아래는 그 판단의 근거와, 다시 볼 때의 문안이다. 근거를 바로잡았다: 「`/api/health`가 프록시를 지나가 프록시를 데운다」는 틀렸다 — 프록시는 요청이 들어온 곳 가까운 리전에서 돌아, GitHub Actions(미국 서버)의 핑은 미국 쪽 프록시를 데울 뿐 한국 사용자가 지나는 sin1을 데우지 못한다. 함수(icn1)도 health가 페이지와 같은 함수 묶음일 때만 데운다(확인 못 함). 먼저 3절 ②의 `proxy_jwks`·`function_jwks`(콜드 인스턴스 수)를 하루 이상 재서 콜드가 얼마나 잦은지 본다. 붙이기로 하면 아래 파일 하나다 — Hobby는 Vercel Cron이 하루 1회뿐이고, GitHub Actions 스케줄은 **기본 브랜치(`main`)에 병합된 뒤에야** 돈다(하루 288회). 오너가 정한 "GitHub Actions는 두지 않는다"는 **규칙 검사를 두 번 돌리지 않는다**는 뜻이라(오너 결정 12-17 규칙 지킴이) 이 핑은 다른 목적이지만, 운영에 도는 일이므로 오너가 정한다.

```yaml
# .github/workflows/wake.yml — 붙이기로 정하면 이 파일 하나다(브랜치 필터 없음 = main에서만 돈다)
name: wake
on:
  schedule: [{ cron: '*/5 * * * *' }]
  workflow_dispatch: {}
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - run: curl -fsS --max-time 20 https://ntrp.me/api/health
```

- **유료(Pro)** — 미리 데우기(pre-warm)와 바이트코드 캐시는 유료다(`vercel.com/docs/fluid-compute` · "pre-warms instances on paid plans"). **새 근거(12-17 밤)**: Hobby의 프록시는 싱가포르(sin1)를 거쳐 **모든 요청에 약 0.1~0.25초**를 더한다(4.4 실측). Pro는 Routing Middleware를 모든 리전에 두므로(Hobby만 「더 적은 리전」) 서울 가까이에서 돌 것으로 예상한다 — 전환하면 ⑥ curl로 확인한다. 5절 값을 들고 다시 묻는다(오너 결정 12-17 인프라).


### 4.4 12-17 밤 점검 — 탈출구 결함 · 프록시 왕복 · 측정 표식

오늘 단계 전체를 다시 읽고 운영 로그·curl로 대조했다. 고친 것과 남긴 관찰:

| | 무엇 | 어디 | 왜 |
|---|---|---|---|
| ① | **5초 탈출구가 이동을 막은 링크에서도 울리던 결함**(`0ba1253`부터 운영) — 클릭 시계를 창 단위 클릭 리스너에서 **`Link`의 `onNavigate`**로 옮겼다. `replace` 이동(하단 탭)은 탈출구도 `location.replace` | `src/components/common/app-link.tsx` · `navigation-feedback.tsx` · `navigation-watchdog.ts` · `navigation-key.ts`(+ 테스트) | 창 capture 리스너는 링크 자신의 `onClick`보다 먼저 돌아 「이 클릭이 이동인가」를 몰랐다. **비공개 매칭 줄**(비밀번호 팝업)을 누르면 6초 뒤 상세로 문서째 넘어가 입력 중인 비밀번호가 사라졌고, **하단 탭 뿌리 다시 누름**(`?tab=mine` 등)은 맨 위로 올린 뒤 6초 뒤 거르기가 풀린 탭 뿌리로 새로 열렸다(히스토리 +2) — dev에서 재현. `onNavigate`는 Next가 실제로 클라이언트 이동을 시작할 때만 부른다(`client/app-dir/link.js` `linkClicked` — 사용자 `onClick`이 막았거나 보조키·`download`·바깥 주소면 안 부른다) |
| ② | **공개 정적 경로를 프록시 밖으로** — `/guide`·`/terms`·`/privacy`(12-24에 `/bracket`도)·`robots.txt`·`sitemap.xml`·`opengraph-image`·`/api/health`·`/api/keepalive`·`/api/push/dispatch` | `src/proxy.ts` matcher · `src/lib/guards/infra-rules.test.ts` | 운영 실측: 같은 CDN HIT라도 프록시 밖 `/sw.js`·manifest **36~43ms**, 프록시를 지나는 `/guide`·`/terms`·`/robots.txt` **125~304ms**. 세션도 리다이렉트도 필요 없는 경로가 싱가포르 왕복을 물고 있었다 |
| ③ | **프록시의 Supabase 요청에 표식** — UA `ntrp-proxy` | `src/lib/supabase/middleware.ts` | 3절 SQL이 5단계 뒤 프록시와 함수를 가를 수 없게 됐다(둘 다 UA `node`). dev 로그에서 `ntrp-proxy`로 찍히는 것을 확인 |
| ④ | 사실 바로잡기 — 「프록시 = 서울」 | `src/proxy.ts` 주석 · 지킴이 설명 · `CLAUDE.md` · 4.3 · `ROADMAP.md` | 4.3 ⚠ |

**고치지 않고 남긴 관찰**(후보):
- 액션 뒤 다른 주소로 가는 자리(매칭 만들기 → 상세 · 기록 화면의 [최종 확정] → 매칭룸)는 액션의 `refresh()`가 **떠날 화면을 한 번 더 그린 뒤** 이동한다 — 서버 일 한 번이 헛돈다. 고치면 그 액션이 서버에서 `redirect()`하는 쪽(한 번 왕복)이다.
- 레이팅 캐시를 `after()`로 미룬 대가로, 저장 직후 다시 그린 화면의 티어·NTRP(캐시 값)는 한 박자 늦다 — 다음 이동에서 맞는다.

**확인해서 문제없던 것**: 1단계 효과(아래 5절) · 매칭 상세 병렬화 뒤에도 신청 목록·초대 토큰·정산 계좌는 호스트일 때만 부른다 · 초대 화면의 [이름 고르기]는 `refresh()`가 없어도 쿠키를 바꾼 액션이라 바로 다시 그려진다(dev) · 전역 무효화를 걷은 뒤에도 앱 안 뒤로가기는 새 값을 보인다(목록 → 상세 [참가 신청] → 뒤로 = 목록에 「신청 중」, dev).

### 4.5 12-23 — 콜드 경로 다이어트 · 탭은 즉시, 내용은 뒤에서

오너 지적(12-23): 탭 사이 이동의 첫 로딩이 느리다 · 안드로이드에서 백그라운드로 갔다 다시 열면 화면이 늦게 뜬다 · 늦더라도 먼저 보일 것이 있어야 한다.
12-17의 측정은 「따뜻한 경로」였다. 이번에는 운영 로그(12-21~22)의 실제 세션 타임라인으로 **쉬었다 온 첫 요청**을 쟀다 — 회원이 적어 거의 모든 진입이 완전 콜드다.

**콜드 진입 한 번의 해부**(두 세션이 같은 모양 — 서버 쪽만 약 4.4초, 따뜻하면 0.2~0.5초):

| 순서 | 무엇 | 실측 |
|---|---|---|
| ① | `/` → 307 → `/home`(PWA `start_url`이 `/`였다) | 프록시 왕복 1회 |
| ② | 프록시(sin1)의 토큰 재발급 | 1.18 · 1.42 · 1.53초 |
| ③ | 프록시의 JWKS 조회 | 0.35~0.38초 — 「getClaims = 네트워크 0」은 따뜻한 인스턴스 얘기였다(캐시 10분 · 인스턴스별) |
| ④ | 함수(icn1) 콜드 스타트 | 1.1~1.2초 |
| ⑤ | 함수의 JWKS 조회 | 0.27초 — 라우트를 옮길 때 2~3번 더(라우트마다 다른 인스턴스) |
| ⑥ | 첫 DB 물결 | 각 0.44~0.81초(웜 0.02~0.06초). **Supabase는 30초만 쉬어도 식는다**(dev: 곧바로 0.08초 · 35초 뒤 0.28초 · 75초 뒤 0.78초) — 화면을 1분 읽다 탭을 누를 때마다 되풀이된다 |
| ⑦ | 스플래시가 하이드레이션까지 화면을 가림(12-18) | 내용이 와 있어도 안 보였다 |

**1단계 — 콜드 경로 다이어트**

| | 무엇 | 어디 |
|---|---|---|
| 1-1 | **JWKS를 환경변수로 쥔다** — `getClaims(undefined, { jwks: pinnedJwks() })`. 준 키에 `kid`가 있으면 조회하지 않고, 없으면(키 교체) 예전처럼 받아 온다. ⚠ **서명 키를 폐기하면 `SUPABASE_JWKS`도 바꾼다** — 안 바꾸면 폐기된 키를 계속 믿는다 | `src/lib/supabase/jwks.ts` · `middleware.ts` · `lib/auth/viewer.ts` · `recovery-guard.ts` |
| 1-2 | 출입증(JWT) 수명 1시간 → **8시간**(오너 결정 — 대시보드 두 곳, 코드 없음). 끊긴 다른 기기의 읽기 여유도 최대 8시간이 된다 | Supabase Authentication 설정 |
| 1-3 | 매니페스트 `id: '/'`를 못 박고 `start_url: '/home'` | `src/app/manifest.ts` |
| 1-4 | **첫 바이트를 프로필 조회에서 푼다** — 레이아웃은 `getViewer`만 기다리고 빈 틀(`ShellSkeleton`)을 먼저 보낸다. 진짜 셸과 프로필 완성 게이트는 `<Suspense>` 안의 `MainShell` | `src/app/(main)/layout.tsx` · `shell-skeleton.tsx` · `page-skeleton.tsx` |
| 1-5 | **스플래시를 스크립트에서 뗀다** — CSS 애니메이션만으로 0.64초 뒤 걷힌다(`visibility: hidden`까지). 앱을 새로 열 때 한 번만(`sessionStorage` 인라인 스크립트), **복귀 스플래시는 걷었다**(오너 결정) | `globals.css` · `components/pwa/app-splash.tsx` · `lib/pwa/splash.ts` |
| 1-6 | 탈출구 `FALLBACK_MS` 5초 → **8초** — 서버만 4.4초인 콜드 이동을 5초에 끊고 문서째 다시 시작하던 것 | `navigation-key.ts` |
| 1-7 | `PushSync`는 5초 뒤에 — 첫 화면 요청과 같은 순간에 식은 서버를 함께 두드리지 않게 | `components/pwa/push-sync.tsx` |
| 0 | **실기기 진단 표시** — 주소에 `?perf=1`(끄기 `?perf=0`)을 붙이면 화면 구석에 문서 종류(새로 열기 · 새로고침 · **버려졌다 다시 받음**) · 첫 바이트 · 첫 그림 · 스크립트 준비 · 탭 이동 · 복귀 값이 뜬다. 그 아래 **화면 높이 진단**(12-23 — 창 · dvh/svh/lvh · 안전 영역 · 하단 탭 자리, 안드로이드에서 당겨 새로고침한 뒤 하단 탭이 가려진 신고를 읽으려고 — `use-viewport-probe.ts`). 저장 · 전송 없음 | `components/pwa/perf-probe*.tsx` · `lib/pwa/perf-probe.ts` |

**2단계 — 탭은 즉시, 내용은 뒤에서**(오너 결정 — 직전 값이 잠깐 보일 수 있음을 받아들인다). 핑으로 서버를 데우는 대신 **사용자 앱이 제 길을 데운다**.

| | 무엇 | 어디 |
|---|---|---|
| 2-1 | **탭 뿌리 넷을 통째로 받아 둔다**(`NavItem.prefetchFull` → `Link prefetch`) — 지금 서 있는 뿌리는 빼고(`navPrefetch`). 누르면 서버를 기다리지 않는다 | `lib/nav-items.ts` · `mobile-tab-bar.tsx` · `sidebar-nav-row.tsx` |
| 2-2 | **도착하면 뒤에서 다시 받는다** — 그려진 지 30초가 넘었거나 내 쓰기(서버 액션이 셸을 다시 그린 시각)보다 먼저 그려진 화면이면 보인 뒤 `router.refresh()` 한 번. 시각은 서버 시각끼리 견준다(`requestNow()` — 한 요청 안에서 셸과 본문이 같은 값) | `lib/navigation/freshness.ts` · `request-now.ts` · `components/common/freshness.tsx` · 탭 뿌리 페이지 넷 |
| 2-3 | **돌아오면 뒤에서 다시 받는다** — 30초 넘게 숨었다 오면 **읽는 화면**(`isReadingPath` — 탭 뿌리 · 경기 결과 · 랭킹 · 쪽지함 · 알림 · 통계)에서만. 적는 화면과 입력 칸이 있는 상세(매칭룸 · 글 · 쪽지 대화)는 건드리지 않는다 | 같은 파일 |

알아 둘 것:
- **`router.refresh()` 한 번 = 요청 4건**(지금 화면 + 받아 둔 다른 탭 셋 — Next가 받아 둔 조각을 모두 버리고 보이는 링크를 다시 받는다). 그래서 같은 주소는 10초에 한 번만, 그리고 내가 부른 다시 받기의 결과는 「쓰기」로 세지 않는다(세면 탭을 누를 때마다 되풀이된다). 회원이 늘어 부담이 되면 30초를 늘리거나 받아 두는 탭을 줄인다.
- ⚠ **다시 받기 전에 회선을 먼저 본다** — Next는 이 요청이 실패하면 그 주소를 문서째 다시 연다(코트의 약한 회선에서 읽던 화면이 오류 화면이 된다). 그래서 프록시 밖 정적 파일 `/sw.js`의 머리를 3초 한도로 먼저 받아 본다. `experimental.useOffline`(실패한 요청을 기다렸다 다시 보낸다)이 정식이 되면 이 장치를 걷을 수 있다.
- 서버 액션의 `refresh()`는 받아 둔 다른 탭을 버리지 않는다(4.2). 그래서 글을 쓰고 커뮤니티 탭을 누르면 **쓰기 전 목록이 먼저 보이고 곧 새 글이 든 목록으로 바뀐다**(로컬 0.18초).
- 프리패치(로딩 틀)가 끝난 링크는 누르는 즉시 주소가 바뀌어 탈출구가 울리지 않는다 — 탈출구는 주소가 안 바뀌는 이동(프리패치가 없거나 라우터가 멈춘 경우)의 장치다.
- 목록 줄 링크는 줄마다 프리패치 2건(틀 + 로딩 틀)을 보낸다(글 3줄 = 6건 실측). 「누를 때만」으로 바꾸는 것은 **하지 않았다** — 줄을 눌렀을 때 주소가 바로 안 바뀌게 되어 체감이 달라진다. 운영 로그의 분당 몰림(3절 ③)을 보고 정한다.

**릴리스 뒤 볼 것**: 3절 ②의 `proxy_jwks` · `function_jwks`가 **0**(환경변수를 넣은 뒤) · `proxy_refresh` 횟수(수명 8시간 뒤 줄어야 한다) · 오너 안드로이드에서 `?perf=1`의 「문서」 줄 — 복귀가 느릴 때 「버려졌다 다시 받음」이면 1단계가, 아니면 2-3이 맡는 자리다.

**후보(이번 범위 밖)**: 캐시 컴포넌트(`cacheComponents` + `partialPrefetching` — 정적 셸을 CDN이 먼저 준다, 30여 라우트를 고치는 일) · `experimental.useOffline` · 매칭룸의 복귀 갱신(보드가 적던 값과 새 값을 합치는 규칙이 먼저) · 유료(Vercel Pro — ④ / Supabase 컴퓨트 — ②⑥)는 1·2단계 뒤 남은 값을 들고 묻는다.

## 5. 측정 기록

| 날짜 | 어디서 | 무엇 | 결과 |
|---|---|---|---|
| 12-17 | 로컬 dev(390×844, 테스트 계정) | 하단 탭 [매칭리스트] 누름 | 탭 강조 **18ms** · 주소 변경 101ms · 막대 안 뜸(120ms 전에 도착 — 의도) |
| 12-17 | 로컬 dev + 지연 600ms · 1.6Mbps | 하단 탭 [커뮤니티]를 300ms 간격 3번 | 탭 강조 16ms · 막대 145ms~도착 640ms · 끝까지 차며 사라짐 · **서버 요청 1번**(다시 누름 무시) |
| 12-17 | 로컬 dev + 같은 지연 | 검색어 탭 「내 매칭」(`?tab=mine` — 스켈레톤이 없는 자리) | 막대 186ms~1,338ms 내내 표시(전에는 이 1.3초 동안 화면 변화 없음) |
| 12-17 | 로컬 dev(1440×900) | 사이드바 [랭킹] | 강조 48ms · 주소 변경 123ms |
| **1단계 릴리스 뒤** | prod 로그 ②번 SQL(12-16 13시 ~ 12-17 13시 UTC) | 미들웨어 `auth/v1/user` | **855회/일 → 12-17 01시(UTC) 이후 0회**(목표 달성). 남은 것: 토큰 갱신 `auth/v1/token` 시간당 1~5회 · SIN p50 **0.37~1.13초** · 콜드 인스턴스의 JWKS 조회(SIN 시간당 2~18회, p50 15~351ms) |
| 12-17 | prod `ntrp.me`(`71a06d7` — 2차 3건 **전**) · 새 테스트 계정 `test_qa` · 원격 크롬(pdx1 엣지 → icn1 함수 — 이 자리의 값은 망 편차를 품는다) | 문서 첫 진입 `/home` TTFB | **3,616ms / 12,272ms / 105ms** (콜드 · 멈춤 · 따뜻 — 같은 화면이 이렇게 갈린다) |
| 12-17 | 같은 자리 | 사이드바 클릭 → 본문 표시 | 홈 863ms · **매칭 리스트 5,776ms**(RSC 5,103ms/4KB) · 내 정보 1,090ms · 커뮤니티 2,458ms · **한 번은 스켈레톤에서 약 20초 멈춤** · 매칭 상세 758ms |
| 12-17 | 같은 자리 | 첫 화면 프리패치 RSC(커뮤니티·랭킹·통계·guide) | 2,625~2,754ms(첫 묶음) → 209~253ms(뒤 묶음) |
| 12-17 | prod `/guide`(비로그인, curl ×3) | 캐시 · TTFB | 매번 `x-vercel-cache: MISS` · 1.56s(첫) → 0.26s — **매 요청 함수 렌더** |
| 12-17 | dev 프리뷰 `d741298` `/guide`(curl ×4) | 캐시 · TTFB | 1번째 `PRERENDER` 0.70s → 이후 **`HIT` 0.30~0.36s**(함수 호출 없음) |
| 12-17 | dev 프리뷰(`aaaa`) | 셸 스트리밍 | 문서 첫 진입에서 **사이드바 · 헤더(알림 12건) · 하단 탭이 먼저** 뜨고 본문은 `loading.tsx` 스켈레톤 — 23초 뒤에도 셸은 그대로(예전엔 그 시간 내내 하얀 화면) |
| 12-17 | dev 프리뷰 번들(`1pw5ekvqtcdpx.js`) | 5초 탈출구가 배포본에 있나 | `...setTimeout(()=>{p.current===d&&(m(),window.location.assign(new URL(d,window.location.origin).href))},5e3)` · `...i.current=null,l()!==o&&(m(),window.location.assign(...))` — pending·클릭 두 시계 모두 |
| 12-17 | dev 프리뷰(같은 계정, 따뜻해진 뒤) | 클릭 → 본문(3건) | 커뮤니티·홈·경기 결과 모두 **5초 안**(탈출구가 울리지 않음 — 울리는 순간은 이 세션에서 못 봤다) · 같은 프리뷰의 콜드 요청은 TTFB 3~20초까지 나왔다(프리뷰 콜드 스타트가 커서 **이 자리 수치로 전후를 판정하지 않는다**) |
| **12-17 밤 릴리스 뒤** | prod `ntrp.me`(`0ba1253`) · `test_qa` · 같은 원격 크롬(pdx1 엣지 → icn1) · curl | 문서 첫 진입 TTFB(따뜻) | `/home` **83ms** · `/matches` 94ms · `/community` 110ms · `/profile/settings` 63ms · 첫 헤더 셸이 100ms 안에 온다(전에는 본문이 다 준비될 때까지 3,616ms · 12,272ms) |
| 같은 자리 | 같은 자리 | 첫 화면 FCP · DCL(따뜻) | `/matches` 656ms / 452ms · `/community` 732ms / 441ms · `/profile/settings` 896ms / 550ms · `/home`(2번째) 793ms load |
| 같은 자리 | 같은 자리 | 콜드 스타트가 남은 자리 | `/matches` 문서 TTFB **2,228ms**(FCP 3,032ms) · `/home` 첫 진입 TTFB 371ms · DCL 3,221ms · load 5,326ms — **함수가 식어 있으면 여전히 2~3초**다(3·4단계 몫) |
| 같은 자리 | 같은 자리 | 사이드바 클릭 → 본문(따뜻) | 매칭 리스트 **373·395·417ms**(전 5,776ms) · 커뮤니티 2,380ms(전 2,458ms) · 내 정보 2,661ms(전 1,090ms — **1회 표본·콜드**) · 홈 533ms(커뮤니티에서) · 2,277ms(내 정보에서) · 랭킹 431ms |
| 같은 자리 | 같은 자리 | 배포 직후 첫 매칭 리스트(함수 콜드) | 본문까지 **약 7초** — 5초 탈출구가 도는 구간이고, 그 뒤 같은 클릭은 0.4초 |
| 같은 자리 | prod `/guide`(curl ×5 · 브라우저) | 캐시 · TTFB | 첫 요청 `PRERENDER` 947ms → 이후 **`HIT` 214~372ms**(`age` 2→14초) · 브라우저 TTFB **29ms** · FCP 756ms — 전에는 매 요청 `MISS` 1.56s/0.26s |
| 같은 자리 | prod 번들(`1pw5ekvqtcdpx.js`) | 5초 탈출구가 운영에 있나 | `setTimeout(()=>{p.current===d&&(m(),window.location.assign(new URL(d,window.location.origin).href))},5e3)` — 클릭 시계 있는 그대로 운영 번들에 있다(울리는 순간은 이번에도 못 봤다: 따뜻한 이동이 모두 5초 안) |
| **12-17 3·4단계 직후** | dev 프리뷰(`d1c3309`) · `aaaa`(기록 0)와 `jjjj`(56게임) · 원격 크롬(pdx1 엣지 → icn1) | 문서 첫 진입 TTFB (`/home`, 따뜻 · 기록 56게임) | **121ms** · 문서 전체 스트리밍 894ms · FCP 1,176ms · DCL 1,081ms — 셸이 먼저 오고 본문이 뒤따른다(전에는 첫 글자까지 3,616ms · 12,272ms가 나왔다) |
| 같은 자리 | 같은 자리 | `/community` 문서 TTFB | 619ms · 응답이 **360ms 더 스트리밍**된 뒤 끝났다(셸 → 목록) · FCP 1,260ms · DCL 1,037ms |
| 같은 자리 | 같은 자리 | **스트리밍이 눈에 보이는 순간**(내 정보 · 커뮤니티) | 내 정보를 누르자 제목·설명이 먼저 섰고(`seen 2.7s` 시점 `main`에 h1뿐) 카드 다섯은 그 뒤에 채워졌다. 커뮤니티도 제목·말머리 탭이 먼저, 목록은 스켈레톤 뒤 — **전에는 둘 다 통째로 기다렸다** |
| 같은 자리 | 같은 자리 | 클릭 → 본문(따뜻한 함수끼리) | 통계 → 홈 **RSC 1건 520ms** · 본문 보임 0.8s(물결 셋이 RSC 한 번 안에 들어온다). 커뮤니티 → 내 정보 RSC 1건 2,720ms |
| 같은 자리 | 같은 자리 | 한 번의 조작에 화면을 몇 번 그리나 | **댓글 등록: RSC 1건(458ms)** — 예전엔 전역 무효화 1번 + `router.refresh()` 1번으로 2번 |
| 같은 자리 | 같은 자리 | 알림 클릭 = 읽음 + 이동 | 종 12 → **11**(낙관적) · 목적지 RSC **1건(3,683ms)** · **현재 화면을 다시 그리는 RSC 0건** — 예전엔 읽음 액션이 `/me/notifications`를 무효화해 목적지가 2~3번 그려졌다 |
| 같은 자리 | 같은 자리 | 쪽지 대화 열기(안 읽은 것 없음) | 읽음 액션 **POST 0건** — 대화 RSC 2건(프리패치 포함)뿐. 전에는 열 때마다 액션 + 다시 그리기가 돌았다 |
| 같은 자리 | 같은 자리 | 폼 기본값이 살아 있나(경량화 뒤) | `jjjj`로 `/matches/new` — 표면 **하드** · 코트명 **E2E-R8** 프리필(마지막 경기 그대로). `aaaa`는 게임 0건이라 빈 값 |
| 같은 자리 | 같은 자리 | 내 정보의 비밀번호·소셜 판정이 그대로인가(토큰으로 바꾼 뒤) | `aaaa`(비밀번호 계정) — 「비밀번호 변경」 폼이 서고 소셜 안내는 없다. 아이디·이메일(`aaaa` · `aaaa@dev.test`)도 그대로 |
| 같은 자리 | 같은 자리 | 화면이 그대로인가(교차 계정) | `aaaa`(기록 0): 홈 예시 조각·달력 · 매칭 리스트 표 · 커뮤니티(공지 고정) · 내 정보 · 경기 결과. `jjjj`(56게임): 홈 숫자·달력·최근 경기 · 통계 전 카드(라이벌·파트너·표면·손잡이) · 이름은 전부 「남자닉네임19(남**9)」 라벨 |
| ⚠ 같은 날 프리뷰 | 같은 자리 | 콜드 스타트가 이 자리의 값을 지배한다 | 문서 TTFB가 **8,670ms · 20,613ms**까지 나왔고 한 RSC 프리패치가 **34.7초** 걸렸다(그래서 5초 탈출구가 여러 번 울렸다 — 의도대로 전체 문서 이동). **이 자리 수치는 전후 판정에 쓰지 않는다** — 판정은 릴리스 뒤 prod 로그(3절 ②)로 한다 |
| **12-17 3·4단계 릴리스 뒤** | prod `ntrp.me`(`abbe487`) · `test_qa` · 같은 원격 크롬(pdx1 엣지 → icn1) · curl | 문서 첫 진입 TTFB(따뜻) | `/home` **73 · 88ms** · `/matches` **100ms** · `/community` 652ms(그 전 같은 주소 16,856ms) · `/profile/settings` 2,924ms(콜드) — 전(`05191f7`) 83 · 94 · 110 · 63ms와 같은 대역. curl 비로그인 307: `/home` 575→206→444 · `/matches` 201→188→84 · `/community` 90→110→374 · `/profile/settings` 96→95→385ms |
| 같은 자리 | 같은 자리 | 첫 화면 FCP · DCL(문서, 따뜻) | `/matches` 712 / 397ms · `/community` 1,316 / 1,005ms · `/home` 4,712 / 4,264ms(정적 자산이 이 자리에서 38초까지 늘어진 회차가 있어 FCP는 망 편차가 크다) |
| 같은 자리 | 같은 자리 | **클릭 → 탭 강조·주소**(셸) | **98 · 105 · 106 · 112 · 120 · 125 · 129 · 133 · 135 · 138 · 145 · 154 · 159 · 167 · 181ms** — 이번 세션 16회 전부 200ms 안(예전엔 도착해야 바뀌었다) |
| 같은 자리 | 같은 자리 | **클릭 → 본문**(웜) | 매칭 리스트 **448 · 514 · 816ms**(전 373~417ms) · 커뮤니티 **395 · 433ms**(전 2,380ms) · 내 정보 **439 · 496 · 923ms**(전 2,661ms) · 통계 **444 · 567ms** · 매칭 상세 **1,452ms**(전 758ms) · 홈 복귀 **408 · 464ms**(전 533 / 2,277ms) · 경기 결과 6,547ms(그 회차 RSC ttfb 6,012ms — 콜드) |
| 같은 자리 | 같은 자리 | 한 번 누르면 RSC가 몇 번 오나 | 클릭마다 목적지 RSC **정확히 1건**(매칭 · 커뮤니티 · 내 정보 · 홈 · 경기 결과 · 매칭 상세) — 중복 렌더가 사라진 것을 요청 수로 확인. 서버 응답 크기: 매칭 4.5KB · 커뮤니티 4.7KB · 내 정보 3.7KB · 홈 6.8KB |
| 같은 자리 | 같은 자리 | 서버 응답(RSC) 시간의 갈림 | 웜 **138~290ms**(매칭 234 · 244 · 1,284 / 커뮤니티 166 · 232 / 내 정보 138 · 228 · 4,326 / 홈 200 · 225 / 통계 200 · 290) — 같은 화면이 회차마다 0.14~4.3초로 갈린다(함수 콜드·대기) |
| 같은 자리 | 같은 자리 | 멈춤은 남아 있나 | 커뮤니티 RSC가 **ttfb 30,241ms · 총 30.3초**(그동안 본문은 「불러오는 중입니다」 — 셸·탭은 그대로) · 홈 복귀 때 RSC 요청 자체가 **22,922ms에야 시작**(브라우저 쪽 정체) · `/community` 문서 TTFB 16,856ms · 내 정보 RSC 4,326ms — 전(`71a06d7`·`0ba1253`)에도 8,670 · 20,613ms가 나온 자리 |
| 같은 자리 | 같은 자리 | 결론 | **웜 구간은 전과 같은 대역**(±100ms, 표본 2~3회)이고, 이번 단계의 값은 **즉시 반응(≤200ms) · 클릭당 렌더 1회**로 나타났다. 남은 큰 지연은 함수 콜드/대기 = **5단계(인프라) 몫**이다 |
| **12-17 5단계 dev** | dev 프리뷰(`922d3bf`) · curl · 원격 크롬(pdx1 엣지 → 함수 icn1) | 프록시 리전(5단계의 핵심) | `/home` 307 · `/login` · `/api/health` · `/guide` 모두 `x-ntrp-proxy-region: **icn1**` — 전에는 응답에 리전이 안 붙었고 로그상 Edge가 싱가포르에서 돌았다 |
| 같은 자리 | 같은 자리 | `/api/health`(새 라우트) | `{"ok":true,"region":"icn1","env":"preview"}` · `cache-control: no-store` · TTFB 처음 0.71~1.06s → 웜 **0.33~0.37s** |
| 같은 자리 | 같은 자리 | 프록시를 함수로 바꾼 대가가 있나(같은 날 둘을 번갈아) | `/home` 307 웜 **0.173~0.232s**(전 `9294de2` 0.184~0.194s) · `/login` 콜드 **1.49s**(전 1.71s)·웜 0.36~0.46s(전 0.35~0.46s) — 차이 없음 |
| 같은 자리 | 같은 자리 | 워커에서 `fetch` 리스너를 걷었다 — 설치·푸시는? | 배포된 `/sw.js`에 `install`·`activate`·`push`·`notificationclick`만 · 브라우저: scope `/` · `activated` · `controller` 있음 · `pushManager` 있음 · 알림 권한 `default` · 구독 없음 · 내 정보 **[앱 설치] 버튼 섬**(`beforeinstallprompt` 잡힘 — 전 프리뷰와 같은 브라우저에서 둘 다 서서 설치 조건 그대로) |
| 같은 자리 | 같은 자리 | 인증·리다이렉트·정적 가이드 | `aaaa` 로그인(서버 액션 POST) → `/matches`·`/home`·`/community` 본문 렌더 · `/` → `/home` · `/admin/reports` → 404 · `/guide` CDN `HIT`(age 345초) TTFB 0.17~0.32s · 내 정보의 비밀번호 폼·「이 기기 알림」 그대로 |
| 같은 자리 | 같은 자리 | 5단계 프리뷰의 한계 | 커뮤니티 첫 진입이 **40초대**까지 정체(5초 탈출구가 울려 문서째 다시 열었다) · 빌드 뒤 첫 요청은 1~1.5s — **프리뷰 판정 금지**, 릴리스 뒤 prod 로그로 |
| **12-17 밤 2차 릴리스 뒤** | prod `ntrp.me`(`6263349`) · curl(이 PC → 엣지 icn1) | 프록시 리전 | ⚠ **`x-ntrp-proxy-region: sin1`** — `/login` 200 · `/home`·`/matches` 307 · `/guide` · `/` 모두 싱가포르. 같은 배포의 `/api/health`는 `{"region":"icn1","env":"production"}`(함수는 서울). **프리뷰는 icn1이었는데 운영은 프록시만 sin1** — 옛 Edge 미들웨어도 싱가포르였으니 나빠지지는 않았지만 5단계 ①의 목표는 운영에서 이루지 못했다. **원인(12-17 밤 확인)**: Routing Middleware는 리전 설정과 무관하게 돈다(Hobby는 적은 리전) — 4.3 ⚠ |
| **12-17 밤 점검** | prod `ntrp.me`(`6263349`) · curl(이 PC → 엣지 icn1) | 프록시 왕복 값 | CDN HIT끼리: 프록시 밖 `/sw.js` **36·40ms** · `manifest` **36·43ms** / 프록시 경유 `/guide` 142·170·304ms · `/terms` 127·168ms · `/robots.txt` 125·142ms — **프록시 경유가 약 0.1~0.25초 더 든다**(4.4 ②의 근거) |
| 같은 자리 | 같은 자리 | 프록시가 리전 값을 언제 읽나 | 빌드 결과(`.next/server/chunks/…`)에 `process.env.VERCEL_REGION??"local"`이 그대로 — 실행할 때 읽는다. 운영 `x-ntrp-proxy-region: sin1`은 참값 |
| 같은 자리 | dev 로컬(3100) · 390px · `ffff` | 탈출구 결함 재현(고치기 전) | 비공개 매칭 줄 → 팝업 → 6초 뒤 `/matches/<id>`로 문서째 이동 · `/matches?tab=mine`에서 하단 탭 다시 누름 → 6초 뒤 `/matches`로 새로 열림, `history.length` 6 → 8 |
| 같은 자리 | 같은 자리 | 고친 뒤 | 두 자리 모두 6.5초 뒤에도 같은 문서·같은 주소(히스토리 그대로) · 하단 탭 [커뮤니티]의 RSC를 8초 지연시키면 **5.4초에 탈출구가 울려** `/community` 도착, 히스토리 +1(= 탭 뿌리의 뒤로가기 가드 몫 — 같은 화면을 새로 열면 +2) · 보통 이동(홈 → 매칭 → 만들기)은 30초 넘게 같은 문서 |
| **12-17 밤 3차 릴리스 뒤** | prod `ntrp.me`(`8be16d2`) · curl(이 PC → 엣지 icn1) | 공개 정적 경로를 프록시 밖으로(4.4 ②) | `/guide` CDN HIT **40~75ms**(6회 · 전 142~304ms) · `/terms` **40~76ms**(전 127~168ms) · `/privacy` 51·62ms · `/robots.txt` 37·38ms(전 125·142ms) · `/api/health` 65·67ms — 응답에 `x-ntrp-proxy-region` 없음. `/`·`/login`·비로그인 `/home` 307은 그대로 프록시(sin1) 통과 |
| **12-23** | prod 로그(12-21 22:32 · 12-22 05:10 UTC, 한 세션 타임라인 ④) | 콜드 진입의 서버 구간 | **약 4.4초** — 토큰 재발급 1.18~1.53초 · 프록시 JWKS 0.35~0.38초 · 함수 콜드 1.1~1.2초 · 함수 JWKS 0.27초 · 첫 DB 물결 0.44~0.81초(4.5의 표) |
| 12-23 | dev Supabase · curl | 쉬는 시간과 첫 REST | 곧바로 0.08초 · 35초 뒤 0.28초 · 75초 뒤 0.78초 · 150초 뒤 0.44초 — 30초면 식는다 |
| 12-23 | 사본 운영 빌드(3100 → dev DB, `SUPABASE_JWKS` 주입) · 390×844 | 1단계 | 스크립트를 전부 막아도 스플래시가 0.74초에 걷히고 폼이 보인다 · 새로고침에는 없음 · `/home` 첫 조각(빈 틀) **23ms** → 셸 112ms · 시험 구간의 프록시 · 함수 JWKS 조회 **0건**(dev 로그) · 탈출구 **8.03초** |
| 12-23 | 같은 자리 | 2단계 — 탭 누름 | 로드 뒤 다른 탭 셋을 통째로 받아 둔다(RSC 3건) · 누름 → 주소 24~53ms · 스켈레톤 없음 · **요청 0건** |
| 12-23 | 같은 자리 | 2단계 — 뒤에서 다시 받기 | 32초 묵힌 뒤 탭: 즉시 표시 + 회선 확인 1 + RSC 4(지금 화면 + 탭 셋) · 곧바로 다른 탭 0건 · 3초 숨김 0건 · 31초 숨김(커뮤니티) 같은 4건 · 31초 숨김(`/record`) **0건** · 글 쓰고 커뮤니티 탭: 새 글 0.18초 뒤 · `/sw.js`를 막으면 다시 받기 없음 · 문서 재로드 없음 |
