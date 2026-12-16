# 테니스 매칭·경기 기록 플랫폼 — CLAUDE.md

> 이 문서는 **현재 규칙과 구조**만 담는다. Week 72 재구축의 배경·달라진 점·남은 일은 `docs/history/week-72-rebuild.md`, 그 이전(Week 1~71)의 규칙과 서사는 `docs/history/claude-md-2026-11-25.md`(재구축 직전 CLAUDE.md 전문)·`…09-16.md`·`…09-08.md`에 있다. 사람용 진입 문서는 `README.md`(**새 PC 세팅·배포 순서의 초보자용 단계별 안내는 `docs/setup-and-release.md`** — 세팅·릴리스 절차가 바뀌면 이 문서도 함께 고친다), **할 일은 `ROADMAP.md`**, 설계 문서는 `docs/`(**screens** = 화면별 명세 · **db-rpc** = RPC 목록 · **notifications** = 알림 19종이 언제·누구에게 가는지 · **design-system** = 화면 규칙 하나 · rating · social-login), **브라우저 E2E는 `docs/e2e/`**(README = 계정·도구 규약 / `rebuild-scenarios.md` = 현행 절차서 / `runs.md` 실행 기록).

## 프로젝트 정의
개인 회원 중심의 테니스 **매칭 + 경기 기록** 서비스. 공개/비공개 매칭이나 매칭 없는 기록으로 회원·비회원 경기를 쌓고, 그 누적으로 통계·강약점·랭킹을 돌려준다. 핵심 기능은 **매칭 · 경기 기록 · 내 정보** 셋. 클럽은 이후(지금은 코드도 DB도 없다).

**설계 원칙(Week 72)**: 간편화가 최우선이다. ① 기록은 **한 장**에서 끝난다(참가자 + 스코어). ② **기다리는 단계가 없다** — 저장 즉시 반영, 틀리면 참가자 누구나 고친다. **예외 하나: 공개 매칭 참가는 호스트 승인**(오너 결정 11-26, 무분별한 입장 방지 — 0099). ③ 상태는 **둘**이다(확정 전/확정됨 — 12-14에 라벨을 「진행 중」에서 바꿨다: 시작 전 매칭이 경기 진행 중으로 읽혔다. 상태의 개수는 그대로다) — **모집 마감**(0101)은 상태가 아니라 「신청 중」처럼 따로 붙는 모집 여부다. ④ 새 개념·새 상태·새 버튼을 더하기 전에 화면을 먼저 의심한다(설명이 필요해지면 복잡해진 것이다). 오버엔지니어링 금지.

## 환경 (dev / prod 두 프로젝트)
| | dev (테스트 전용) | prod (실사용자 전용) |
|---|---|---|
| Supabase ref | `xiwwbgltkbvxdzxxxoba` (Tennis-NTRP-dev, 서울) | `rjuhydxaoizgfiatyfpo` (Tennis-NTRP-prod, 서울) |
| 누가 붙나 | 로컬 `npm run dev`(`.env.local`) · E2E · Vercel **Preview/Development** | Vercel **Production**(ntrp.me)만 |
| 계정 | 테스트 계정 **53개**(12-01 초기화 — `npm run db:reset-dev`): 남자01~26 = 아이디 `aaaa`~`zzzz`(4글자) · 여자01~26 = `aaaaa`~`zzzzz`(5글자) · 관리자 = `admin`, 비밀번호 전부 `123123`, 이메일 `<아이디>@dev.test`. **`aaaa`·`aaaaa`·`admin`은 기록 0건**, 나머지 50명은 3달 치 기록이 있다(`scripts/seed-dev.sql` — 견본 매칭 12 + 90일 치). 눈여겨볼 계정(주인공 `jjjj` · 3게임뿐 `zzzz`·`zzzzz` · 통계 비공개 `yyyy`)은 `docs/e2e/README.md` | 실사용자만 |
| git 브랜치 | **`dev`** — 평소 작업·커밋은 전부 여기 | **`main`** — 릴리스 전용. `dev`를 merge할 때만 움직인다 |
| MCP | `apply_migration`·`execute_sql` 쓰기 자유 | **읽기 조회 + 마이그레이션 적용만** — `execute_sql`로 데이터를 만들거나 고치지 않는다, E2E·시드 금지 |

**브랜치·릴리스**: 개발은 `dev`에서 커밋·push(Vercel 프리뷰 = dev DB). 릴리스는 ① 마이그레이션을 **prod DB에 먼저** 적용(더하기만 하는 변경일 때 — **컬럼·함수를 지우는 변경이면 앱 먼저 → DB**: 떠 있는 옛 앱이 지워진 것을 찾다가 깨진다, 0122에서 그렇게 했다. `docs/setup-and-release.md` 6.2) → ② `git checkout main && git merge dev && git push` → ③ Vercel Production 배포 → ④ `git checkout dev`. `main`에 직접 커밋하지 않는다.
**마이그레이션**: dev 롤백 스모크 → dev 적용 → prod 적용. 재현 정본은 `supabase/history/`(원격 `schema_migrations` 사본) — 적용 뒤 `scripts/db-history.ts export`로 갱신한다. 히스토리 밖에서 `execute_sql`로만 한 DDL·권한 변경은 prod에 재현되지 않는다. Auth 설정(Google provider·Site URL·Redirect URLs)은 두 대시보드에서 각각.
**Vercel 환경변수**는 **Production(prod 값)·Preview(dev 값)를 따로** 둔다: `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY`(공개용 — 빌드 때 코드에 박히므로 바꾸면 재배포) + `SUPABASE_SERVICE_ROLE_KEY`(비밀 — `NEXT_PUBLIC_` 금지, **없으면 아이디 로그인·아이디 찾기가 안 되고**(0113) 레이팅 캐시가 멈춘다 — 로컬 `.env.local`에도 dev 키가 있어야 한다). 앞의 둘이 빠지면 미들웨어가 모든 요청에서 죽는다(`MIDDLEWARE_INVOCATION_FAILED`). 릴리스 기록은 `ROADMAP.md`·`docs/history/`에 있다.

## 기술 스택
Next.js 16 (App Router) · React 19 · TypeScript strict · shadcn/ui(@base-ui/react) + Tailwind v4 · Supabase(Auth + PostgreSQL + Storage) · Vercel · vitest(순수 함수만)

## 폴더 구조
```
src/
├── app/
│   ├── (auth)/                  login · signup · find-id · forgot-password · reset-password
│   ├── auth/confirm · callback  계정 메일 링크(재설정 `recovery` · 이메일 변경 `email_change`만 받는다) / 소셜 로그인 착지
│   ├── onboarding/profile/      소셜 가입자 프로필 완성 — (main) 밖(게이트가 그 레이아웃에 있어 안에 두면 루프)
│   ├── (legal)/                 terms · privacy — 로고와 본문뿐인 틀. **(main) 밖**이라 프로필 완성 게이트를 타지 않는다(소셜 가입자가 동의 전에 읽는다). 주소는 `/terms`·`/privacy` 그대로
│   ├── matches/join/[token]/    초대 링크 착지(route handler, **보호 라우트 아님**) — 로그인 회원은 참가시키고 매칭으로(**참가가 막히면 `/invite/<token>?join=blocked` 회원 보기** — 로그인·가입 직후의 착지도 같은 `joinByInvite`), 비로그인은 `/invite/<token>`으로
│   ├── api/keepalive/           Vercel Cron(매일 1회) — prod 무활동 정지 방지
│   ├── api/push/dispatch/       웹 푸시 발송 라우트 — DB 트리거가 `pg_net`으로 부른다(헤더 `x-push-secret`)
│   ├── (main)/                  로그인 후 셸 + 프로필 완성 게이트
│   │   ├── home/                홈 — 진입 카드 둘(게임 기록하기·매칭 만들기) + **「현재 진행 중인 매칭」**(12-15 — 치는 중일 때만, `splitHomeMatches` → `pickLiveMatch`) + 휴대폰 알림 안내 카드(휴대폰 · 꺼져 있을 때만) + 숫자 셋(게임·승률·NTRP) + **「내 일정」 달력** + 다가오는 내 매칭(진행 중인 것은 빼고) + **커뮤니티 최근 글**(한 카드의 1줄 링크 셋 — `RecentPostLinks`) + 최근 경기
│   │   ├── matches/             목록(전체/내 매칭) · new · [id](상세)
│   │   ├── invite/[token]/      초대받은 매칭(0108) — **비로그인도 열린다**: 요약 · [회원으로 참가]/[비회원으로 참가] · 명단 · 대진(읽기 전용). 참가가 막혀 돌아온 로그인 회원(`?join=blocked`)에게는 참가 패널 대신 **회원 보기**(막힌 까닭 한 줄 · 내 비회원 이름을 고르면 바로 승계)
│   │   ├── record/              게임 기록하기(메뉴 이름은 `NAV_LABEL.record`) — **지금 기록할 곳을 고른다**(12-14): 치는 중인 매칭의 보드 / 오늘 적던 자리에 이어 적는 폼 / 빈 폼(`?mode=new`는 언제나 빈 폼). 폼은 한 장: 경기 정보 → 누구와(참가자 여러 명) → 게임(줄마다 대진·스코어)
│   │   ├── games/               경기 결과(묶음 목록 + 수정 기록) · [id]/edit(직접 기록의 게임 하나 — 스코어 수정)
│   │   ├── ranking/             개인 랭킹(전체/단식/복식)
│   │   ├── profile/[userId]     통계(본인/타인) · profile/settings(내 정보)
│   │   ├── me/notifications/    알림 전체 목록
│   │   ├── community/           커뮤니티(0126) — 목록(말머리 탭 · 제목 검색) · new · [id](본문 + 댓글 — 비밀글이면 관문) · [id]/edit
│   │   ├── messages/            쪽지(0127) — 쪽지함(상대 목록) · [userId](주고받은 쪽지 + 입력 칸)
│   │   ├── admin/courts/        코트명 정리(**관리자 전용**, 메뉴 없음 — 관리자가 아니면 404)
│   │   ├── admin/reports/       신고 관리(관리자 전용 — 스냅샷 · [숨기기]·[문제없음]·[되돌리기])
│   │   └── guide/               사용 가이드 — 비로그인도 열린다
│   ├── manifest.ts              PWA 매니페스트(1단계 = 홈 화면 설치·전체 화면) — 아이콘은 `public/icons/`, 워커는 `public/sw.js`
│   ├── robots.ts · sitemap.ts   검색(12-16) — 여는 것은 공개 화면 넷(`/`·`/guide`·`/terms`·`/privacy`, 정본 주소 canonical은 그 화면들이 제 metadata에 — root layout에는 없다), 막는 목록은 미들웨어 보호 라우트와 같은 표 `lib/auth/protected-paths.ts`
│   ├── fonts/                   Pretendard **dynamic subset**(12-16 — 글자 조각 92개를 unicode-range로, `next/font`가 아니다. 굵기·글꼴 변수는 `globals.css`)
│   └── page.tsx                 랜딩(정적, 다크)
├── components/
│   ├── ui/                      shadcn 생성물 — 직접 수정 금지
│   ├── common/                  셸(Header·Sidebar·MobileTabBar·MobileNav·**RecordTabButton**(하단 탭 가운데 — 기록 시트, 공 그림·라이브 표시는 `RecordTabBall`))·PageHeader·FormActions·**ActionButton**(+`action-button-class.ts` 단계표)·ConfirmButton(+**ConfirmDialog** — 메뉴 항목이 여는 확인 팝업)·**AppDialog**(짧은 입력 팝업)·**MemberMenu**(회원 이름 메뉴 — 쪽지 보내기 · 차단하기, +`member-identity.tsx`의 이름·아바타 조각)·**ReportButton**([신고] — 사유 팝업)·**chip-class**(칩 모양)·**OutcomeCell**(결과 칸 「승·패·무」 — 최근 폼·상대 전적)·**EventIcon**(사건 아이콘 — 알림 줄·자동 댓글 앞의 아이콘 원)·Toaster·**DataList**(표/카드 그릇)·LinkTabs(화면을 가르는 축, 오른쪽 `trailing`)·**ExamplePanel**(기록 0건의 빈 자리를 맡는 벤토 패널 — 「예시」 칩·제목·돌아오는 것 셋 │ 화면 조각)·**ExampleFrame**(조각의 창 — `inert` + sr-only 한 줄)·**TileLinks**(글자 바로가기 — 랜딩 타일·가이드 절)·**LinkSegments**(거르는 축 — 링크 세그먼트 토글)·member-search/
│   ├── record/                  **RecordLiveMatch**(치는 중인 매칭의 기록 화면 — 머리 한 줄 + 보드만)·**RecordContextFold**(이어 적기의 접힌 자리 정보)·GameForm(직접 기록 폼)·use-game-form(참가자 풀 + 게임 줄)·RecordPoolField(참가자 목록 하나 + 검색 결과 [추가]·[+ 비회원])·RecordGameRows(보드의 `BoardRow`를 그대로, `plain`)
│   ├── games/                   **GameSessionBlock**(묶음: 머리 줄 + 메모 줄 `GameSessionMemo` + 게임 줄 + 수정 기록)·**GameSessionFold**(머리를 누르면 접히고 펴지는 틀 — `/games`는 맨 위 묶음만 펼침, 12-15)·GameRow(게임 한 줄)·GameHistory(아코디언)·GameCardActions·GameEditForm
│   ├── matches/                 MatchCard·MatchForm(+MatchAccessField 공개/비공개·비밀번호)·match-actions(헤더·나가기·내보내기)·MatchApplyButton·MatchApplicationList(호스트의 신청 목록)·MatchPasswordGate·MatchHostTools(호스트 도구 — 넓은 화면 버튼 · 좁은 화면 「⋯ 관리」 메뉴, + MatchInviteDialog 회원 초대 팝업)·**MatchHeadline**(머리 한 덩어리 — 상세·초대 화면 공용)·MatchMembersSection/MatchMemberRow·**MatchGuestRow**(명단의 비회원 줄 — `match-guest-row.tsx`, 열은 참가자 표와 같다)·**MatchPushWarning**(알림 받는 기기가 없는 참가 회원에게 매칭룸 경고 — 0135 `has_push_subscription`)·match-guest-actions([+ 비회원 추가]·[빼기])·**invite/**(초대 화면 — InviteJoinPanel(비로그인)·**InviteMemberBlocked**(참가가 막혀 돌아온 로그인 회원 — 까닭 한 줄 + 이름 고르면 바로 승계, 12-16)·**InviteClaimPrompt**(「명단에서 내 이름을 골라 주세요」 강조 카드 — 확정 전 · 명단에 비회원이 있을 때)·InviteMeCard(내 참가 — [가입하고 내 기록 가져오기])·InviteRoster)·person-cells(이름·성별·NTRP·티어)·**board/**(게임 보드 — 대진표 + 스코어, 포/백, 자동 대진표 패널. `BoardRow` = 표 한 줄 + `BoardRowCard`(좁은 자리의 좌우 배치), 자리·[⇄]는 `BoardSeat`·`BoardSwapButton`)·**comments/**(댓글 — MatchCommentsSection·줄·폼·삭제)·**MatchMembersHeader**(「참가자 N/정원 · 정산 n/m명」 + 버튼 줄)·**settlement/**(정산 조각 — 참가자 표가 쓴다: settlement-rows(줄의 「정산」 칸 `SettlementCell`)·settlement-actions(줄의 버튼)·SettlementStartButton(금액 팝업)·PayoutCopyButton)
│   ├── personal-matches/        폼 조각(스코어 줄·애드 토글·경기 정보·코트명 자동완성) — record/·games/·matches/가 쓴다
│   ├── guide/                   사용 가이드 — GuideFlowSection(절 = 단계 목록 + 화면 조각)·GuideToc(목차)·GuideText(문장 속 `[버튼]` → 굵은 글자)·GuideFaq(`<details>`)
│   ├── styleguide/              /styleguide의 색 견본·팝업 견본
│   ├── stats/ profile/          통계 카드 한 벌·프로필 헤더·설정 폼·**PayoutAccountCard**(정산 계좌)·MessagePolicyCard(「쪽지 받기」)·BlockButton·BlockedMembersCard·ProfilePeerActions(남의 프로필의 [쪽지]·[차단])
│   ├── admin/                   코트명 정리 — CourtMergeBox(이름 칩 + 공식 명칭 + 합치기)·CourtOfficialRow(이름 바꾸기·별칭 빼기) / 신고 관리 — ReportRow·report-actions·AdminHideButton
│   ├── community/               PostRow(목록 줄 — `POST_COLS`)·PostForm(카드 한 장 — PostCategoryField 말머리 │ 제목 · PostAccessToggle 공개 범위 │ PostMatchField 매칭 붙이기 · 맨 아래 PostPasswordField)·PostHeadline·post-actions·PostPasswordGate(비밀글 관문)·PostMatchCard(붙인 매칭)·**comments/**(매칭 댓글과 같은 네 조각)
│   ├── messages/                ThreadRow(쪽지함 줄)·MessageBubble·MessageForm·ThreadScrollToEnd(열면 맨 아래로)·ThreadReadMarker(열면 읽음)·MessageIconLink(헤더 아이콘 + 점)·AskByMessage(「쪽지로 묻기」)
│   ├── home/                    **HomeCalendar**(「내 일정」 달력 — 날짜 칸 + 고른 날의 줄 `HomeCalendarDayList`)·HomeEntryCard(홈의 진입 카드 — 버튼이 아니라 설명 붙은 카드 링크, 색은 아이콘 원만)·**HomeLiveMatchCard**(「현재 진행 중인 매칭」 카드 — 강조 면 `CARD_EMPHASIS`)·HomeStat(숫자 한 칸)·HomeExample(0게임의 예시 조각)·**HomePushCard**(휴대폰 알림 안내 — 판정은 `homePushCardMode`, [알림 켜기]가 그 자리에서 켠다)
│   ├── landing/                 랜딩 벤토 — BentoTile(면 셋: 회색·노랑·카드)·LoginTile·기능 타일 — 사진은 `lib/photos.ts`의 표 하나(랜딩·인증 화면 공용)를 `common/PhotoBackdrop`(사진 + 스크림)이 깐다
│   ├── auth/                    **AuthShell**(인증 화면 다섯의 틀 — 넓으면 왼쪽 사진 타일 + 오른쪽 폼, 좁으면 사진 띠 + 폼)·폼과 칸들
│   └── notifications/(+ PushOffNotice — 알림 목록 위 「휴대폰 알림이 꺼져 있습니다」) onboarding/ pwa/(서비스 워커 등록 — 운영 빌드에서만 · **PushSync** — 앱을 열 때 이 기기 구독 맞추기 · **usePushDevice** — 켜기·끄기 훅(내 정보 카드·홈 카드 공용, 누르는 즉시 바뀐다) · **use-device-mode**(standalone·손가락·설치 갈래 훅) · **InstallAppButton** — [앱 설치](설치 창) · [설치 방법 보기](아이폰은 `InstallGuideSheet`) · **InstallGuideButton**·**InstallGuideSheet** — 「공유(□↑) → 홈 화면에 추가」 순서 시트(누른 뒤에만 — 아이폰 사파리와 아이폰의 다른 브라우저가 함께 쓴다)) theme/ legal/
├── lib/
│   ├── games/                   게임 규칙(순수, vitest) — perspective(관점 변환)·input(직접 기록 입력·검증)·permissions·summary·**list(묶음·필터·구분·월 묶기)**·**history(수정 기록 문구)**·**lineup(자동 대진표)**·**lineup-sides(포/백)**·**board(보드 편집·저장 차이)**·**live(「치는 중」 — 지금 기록할 곳 고르기)**·errors·map·defaults / recompute(레이팅 캐시, server-only)
│   ├── matches/                 when.ts — 시간 표기·종료 시각·상태(DB `match_end_at`의 거울) · **calendar.ts**(홈 달력의 재료 — 달의 날짜 표(일~토) · 날짜마다 내 매칭·전적) · **holidays.ts**(공휴일 표 — **해마다 다음 해를 덧붙인다**, 지금 2026·2027) · court.ts(코트명 찾기 규칙) · court-clusters.ts(관리자 화면의 「합칠 만한 묶음」 제안) · **home.ts**(홈의 매칭 두 갈래 — `splitHomeMatches`: 진행 중 하나 · 다가오는 것) · **invite.ts**(초대 링크로 읽는 매칭 — `toInviteView` · 승계가 열려 있나 `inviteClaimOpen` · 승계 문구) · **guest-link.ts**(비회원 전용 초대 링크 — 꼬리표 `?g=` 만들기·맞춰 보기, server-only) · **claim.ts**(비회원 자리 승계 — 초대 쿠키 둘을 읽어 `claim_match_guest`를 부르고 쿠키를 지운다, server-only) · invite-landing.ts(로그인·가입 직후의 초대 링크 착지 — 승계 먼저, server-only)
│   ├── actions/                 Server Actions — 쓰기는 전부 여기(games·matches·auth·**recovery**(아이디·비밀번호 찾기)·profile·onboarding·notifications·admin-courts·**comments**·**settlement**·**payout-account**·**community**·**messages**·**blocks**·**reports** — 로그인 확인 → RPC → 다시 그리기는 `call-rpc.ts`의 `callRpc` 하나)
│   ├── queries/                 read-only(games·matches·invite·analytics·notifications·users·courts·comments·settlement·community·messages·blocks·reports)
│   ├── analytics/ rating/       통계 집계·레이팅 엔진(순수) — 입력은 `PersonalMatch` 관점 모양
│   ├── personal-matches/        analytics가 읽는 관점 타입의 도우미(winner·result-badge·ntrp)
│   ├── design/                  **화면 토큰** — tokens.ts(TYPO·TYPO_SCALE·TEXT_TONES·CARD·`CARD_EMPHASIS` — 꼭 봐야 하는 카드의 강조 면: 초대 화면 유도 카드 · 홈 진행 중 카드)·도메인 스타일 맵(match-type-style·surface·outcome·member-badges·**event-visual**(사건 아이콘의 톤 넷))·강제 테스트(colors·typography) · feedback/notify.ts(토스트 하나)
│   ├── guards/                  **규칙 지킴이 테스트**(12-17) — code-rules · docs-sync · db-rules(「규칙 지킴이」). 문서·SQL 읽기 도우미는 `design/testing/repo-files.ts`
│   ├── examples/                **기록 0건인 회원의 예시 조각** 재료 — sample-games.ts(오늘 기준 24게임) → sample-stats.ts(실제 집계 함수에 넣은 값, 테스트가 카드마다 비지 않음을 지킨다)
│   ├── guide/                   content.ts = 안내 문구 단일 출처(`GUIDE_OVERVIEW` — 랜딩 「이렇게 씁니다」도 읽는다 · `GUIDE_FLOWS` · `guideFaq`) · fixtures.ts = 랜딩·가이드의 화면 조각 더미
│   ├── community/ messages/     커뮤니티·쪽지의 순수 규칙(vitest) — categories.ts(말머리 · 탭 · 누가 고르나)·post.ts(글 입력 검증 · 길이)·report.ts(신고 사유 · 상태) / message.ts(쪽지 검증 · `messageHref` · 초안 문구) + server-only 도우미(form.ts · context.ts)
│   ├── notifications/           labels.ts = 알림 19종 문구·링크 단일 출처(언제·누구에게는 `docs/notifications.md`) · visuals.ts = 알림의 그림(타입마다 아이콘 + 톤) · **push.ts**(웹 푸시 순수 규칙 — 대상 17종 `PUSH_TYPES` · 알림 한 건 단위 조건 `isPushNotification`(0137) · 푸시 한 벌 `buildPushMessage` · 기기 지원 판정 · 기기 쿠키) · push-browser.ts(브라우저 — 구독 만들기) · push-device.ts·push-send.ts·open-landing.ts(server-only — 기기 쿠키 · 발송 · 알림 열기)
│   ├── supabase/                env · client · server · middleware · **admin(service_role, server-only)**
│   └── photos.ts(사진 표 — 자리 이름 → 사진·alt, 스크림 실측 주석) · nav-items.ts(메뉴 단일 출처) · stats.ts(승률 winRateOf·승패 한 벌 WinLoss) · auth/(+ **protected-paths.ts** — 로그인해야 여는 경로 한 벌: 미들웨어 · robots) profile/ format/ legal/ image/ og/(공유 이미지 — 다크 토큰 미러·사진 로더) · brand/(로고 도형 상수 — 화면과 OG가 함께 읽는다) · pwa/(install-prompt.ts — 크롬의 `beforeinstallprompt`를 붙잡아 [앱 설치]가 쓴다 · **install.ts** — 설치 갈래 판정 `installMode`·아이폰 판별·아이폰 안내 순서(정본) · display.ts — standalone·손가락 판정)
├── middleware.ts                세션 갱신 + 보호 라우트(POST는 통과 — 목록은 `lib/auth/protected-paths.ts`)
└── types/                       index.ts(도메인 타입) · supabase.generated.ts(DB 타입 **생성물** — 손대지 않는다) · supabase.ts(생성물 + RPC nullable 덮어쓰기 표 — 앱은 이것만 import)
scripts/                         db-history.ts · backfill-personal-ntrp.ts · e2e-cleanup.sql · docs-to-html.mjs + docs-html.mjs(`docs/setup-and-release.md` → `.html` 사본, `npm run docs:html` — 렌더 함수는 지킴이도 쓴다) · **reset-dev.ts**(dev 전용 — 전부 비우고 테스트 계정 53개를 다시 만든다, dev가 아니면 멈춘다) · **seed-dev.sql**(dev 시드 — 견본 매칭 + 90일 치 기록, RPC로 넣는다)
supabase/                        migrations/(00NN_slug) · history/(재현 정본)
```

## 화면 (사이트맵)
**화면별 상세 명세는 `docs/screens.md`** — 화면을 고치기 전에 그 화면의 줄을 읽고, 고친 뒤 함께 고친다. 메뉴의 단일 출처는 `lib/nav-items.ts`(라벨은 `NAV_LABEL`만 읽는다). 모바일은 하단 탭 다섯(**홈 · 매칭리스트 · 기록(가운데 노란 테니스공 — 페이지가 아니라 **기록 시트**: 현재 진행 중인 매칭 기록 / 개인 기록 등록 / 매칭 등록. **치는 중인 매칭이 있으면 공이 부른다**(12-16 — 오른쪽 위 라이브 점(계속 퍼진다) · 공 안의 「진행 중」 · 2.8초에 한 번 통통 + 파동, `RecordTabBall`)) · 커뮤니티 · 통계**, 12-15 오너 결정 — 셸 세로 틀의 마지막 칸, `fixed` 아님. 「내 정보」는 PC·모바일 모두 헤더의 아바타. 탭은 **`replace`로 이동해 히스토리를 쌓지 않고**, 제자리에서 다시 누르면 스크롤만 맨 위로 올린다(`isNavItemRoot` · 12-15). 모바일에서 **탭의 뿌리에서는 뒤로가기가 두 번**이다 — 첫 뒤로가기에 「한 번 더 누르면 종료됩니다」를 2초 띄우고, 2초 안의 두 번째로 나간다(홈 화면 앱이 한 번에 닫히지 않게. 기록 시트가 열려 있으면 시트를 먼저 닫는다 · `ExitBackGuard` · `lib/pwa/exit-guard.ts` · 12-15)), PC는 1뎁스 사이드바(맨 위 버튼 둘 [게임 기록하기]·[매칭 만들기]). **커뮤니티**는 하단 탭 넷째 · 사이드바·서랍 메뉴 · 홈의 「커뮤니티 최근 글」로, **쪽지**는 헤더의 종 옆 편지 아이콘으로 들어간다. 숫자 뱃지는 없다 — "일어난 일"은 헤더의 종이 맡고, 안 읽은 쪽지는 편지 아이콘의 **점**이 말한다.

| 경로 | 화면 |
|---|---|
| `/` | 랜딩(정적, 다크 — 로그인 상태면 `/home`). 로그인 타일이 있다. [로그아웃]의 착지 |
| `/login` `/signup` `/find-id` `/forgot-password` `/reset-password` | 인증 화면 다섯 — `AuthShell` 한 틀, 언제나 다크 |
| `/auth/confirm` · `/auth/callback` · `/onboarding/profile` | 계정 메일 링크 / 소셜 로그인 착지 / 소셜 가입자 프로필 완성 |
| `/home` | 로그인 후 착지 — 진입 카드 둘 · **현재 진행 중인 매칭**(치는 중일 때만 — 종목·일시·방 제목·코트 + [게임 기록하기]·[매칭룸]) · 휴대폰 알림 안내 카드(이 기기 알림이 꺼져 있을 때만 — 홈 화면 앱이면 노란 [알림 켜기] 배너 + [나중에], 브라우저 휴대폰이면 [알림 켜기]·[앱 설치]·[닫기], 아이폰 사파리는 [설치 방법 보기]) · 숫자 셋(게임·승률·NTRP) · 「내 일정」 달력(일~토 · 빨간날 · 점 둘: 매칭 예정 · 친 날) · 다가오는 내 매칭(진행 중인 매칭은 빼고) · 커뮤니티 최근 글(1줄 링크 3건 — 말머리·제목·댓글 수) · 최근 경기(0게임이면 예시 패널) |
| `/matches` · `/matches/new` · `/matches/[id]` · `/matches/[id]/edit` | 매칭 리스트(탭 전체/내 매칭) · 만들기 · 상세(참가자 표 + 게임 보드 + 댓글, 정산은 참가자 표 안) · 수정(호스트·확정 전) |
| `/matches/join/[token]` · `/invite/[token]` | 초대 링크 착지(route handler) · 초대받은 매칭(**비로그인도 열린다**) |
| `/record` | 게임 기록하기 — **지금 기록할 곳을 고른다**: ① 치는 중인 매칭 → 게임 보드만 있는 기록 화면 ② 오늘 적던 직접 기록 자리 → 이어 적는 폼 ③ 빈 폼(매칭 없이 친 경기, 한 장: 경기 정보 → 누구와 → 게임). `?mode=new` = 언제나 빈 폼 |
| `/games` · `/games/[id]/edit` | 경기 결과(묶음 목록 + 수정 기록) · 직접 기록의 스코어 수정(매칭 게임은 매칭 화면으로 보낸다) |
| `/ranking` | 랭킹(전체/단식/복식, 5게임 이상 — 티어 + 점수로 말한다) |
| `/profile/[userId]` · `/profile` · `/profile/settings` | 통계(본인/타인 — 남의 것이면 [쪽지]·[차단]) · 내 통계로 보내기 · 내 정보(프로필 · 정산 계좌 · 이 기기 알림 · **앱 설치** · 쪽지 받기 · 차단한 회원 · 로그인 정보) |
| `/me/notifications` · `/guide` · `/terms` `/privacy` | 알림 목록 · 사용 가이드(비로그인도) · 약관·방침((main) 밖) |
| `/community` · `/community/new` · `/community/[id]` · `/community/[id]/edit` | 커뮤니티(회원만 — 말머리 탭 전체/자유/대타/모집/건의/공지 · 제목 검색) · 글쓰기 · 글(본문 + 댓글, 비밀글이면 비밀번호 관문) · 수정(글쓴이) |
| `/messages` · `/messages/[userId]` | 쪽지함(상대 목록) · 한 사람과 주고받은 쪽지 + 입력 칸(`?post=`·`?match=`면 초안) |
| `/admin/courts` · `/admin/reports` · `/styleguide` | 코트명 정리 · 신고 관리(둘 다 관리자 전용 — 아니면 404) · 스타일 가이드(메뉴 없음·noindex) |

**화면의 버튼 이름·규칙(기간·조건)을 바꾸면 `lib/guide/content.ts`(사용 가이드 문구)도 고친다.** 옛 경로(`/match-rooms/*`·`/me/match-rooms`·`/me/personal-matches/*`·`/me/analytics`·`/me/match-requests`·`/dashboard`·`/clubs/*`·`/tiers`)는 `next.config.ts`가 새 화면으로 리다이렉트한다. 같은 파일이 모든 응답에 **보안 헤더 넷**을 붙인다(12-16 — `X-Frame-Options: DENY` · `Referrer-Policy` · `nosniff` · `Permissions-Policy`로 카메라·마이크·위치·결제·USB 끔. 웹 푸시 알림 권한은 막지 않는다).

## 데이터 흐름
```
Server Component (read)  → lib/queries/*.ts → createServerClient → PostgreSQL (RLS)
Server Action (mutation) → lib/actions/*.ts → RPC(쓰기는 전부 RPC) → revalidatePath('/', 'layout')
Client Component (read)  → lib/supabase/client.ts — RLS로 보호된 read-only만(회원 검색)
```

## DB 스키마 (0096~0097 재구축 + 0125~0128 커뮤니티·쪽지 + 0129 웹 푸시 — 테이블 28개)
| 테이블 | 핵심 규칙 |
|---|---|
| `users` | **email·phone·login_id는 컬럼 권한으로 본인만**(0110 — 남의 것은 API로도 못 읽는다, 본인 것은 `get_my_account()`. 공개 컬럼 목록은 `PUBLIC_USER_COLUMNS`, `select('*')` 금지 — 새 컬럼은 공개라면 `grant select (…)`를 따로). 본인만 UPDATE — **단, 보호 칸은 트리거 `guard_user_protected_columns`가 막는다(0103)**: `role` 변경 불가 · `personal_ntrp`·`personal_step`(0123)은 서버의 service_role만(탈퇴 익명화로 비우는 것만 허용) · `ntrp`·`login_id`는 비어 있을 때 1회 · `email`은 탈퇴 익명화 때만 · `deleted_at`은 되돌릴 수 없다(0110) · **`name`·`gender`·`dominant_hand`는 온보딩 전(ntrp가 비어 있을 때)에만, `tennis_start_date`는 비어 있을 때 1회 또는 온보딩 전에만**(0136 — 약관 「가입 후 변경할 수 없다」)(어기면 `protected_column`). 화면(PostgREST)에서 온 UPDATE만 본다. `users_select`는 `authenticated` 전용. 행 생성은 `handle_new_user` 트리거. `login_id`(가입 시 1회 후 불변)·`ntrp`(자가선언, 가입 1회)·`personal_ntrp`(개인 경기 레이팅 **캐시**)·`personal_step`(티어 사다리의 지금 칸 0~21 **캐시**, 0123)·`deleted_at`(soft delete)·`stats_hidden`. 닉네임·아이디 부분 유니크(탈퇴 행 제외) |
| `matches` | 매칭. `host_id`·**`title`**(방 제목 1~40자, 0101 이전 행은 null)·종목·`played_at`·`played_time`·`duration_minutes`(기본 120)·표면·코트명(새 매칭은 필수, 저장할 때 같은 코트의 대표 철자로)·**`court_no`**(코트 번호, 선택 10자, 0102)·**`court_fee`**(코트 비용 총액, 선택, 0104)·**`capacity`**(정원, 호스트 포함 2~50, 0104)·메모·**`is_listed`**(공개)·**`confirmed_at`**(호스트 최종 확정 = 잠금)·**`closed_at`**(모집 마감, 0101). SELECT: **로그인 회원 전원**(0099 — 비공개도 목록에 자물쇠로). 명단·게임은 `can_see_match`(공개 ∨ 참가자) |
| `match_secrets` | `invite_token` · **`password_hash`**(비공개 매칭 비밀번호, bcrypt, null = 없음) — 정책 0개(RPC 전용) |
| `match_applications` | 공개 매칭 **참가 신청**(0099). `(match_id, user_id)` — 행이 있으면 신청 중, 승인하면 `match_members`로 옮겨지고 거절·취소·확정·경기 시작이면 지워진다. SELECT = 본인 ∨ 그 매칭 호스트 |
| `match_members` | `(match_id, user_id, role host/player)`. **행이 있으면 참가 중** — 상태 컬럼 없음, 나가면 행 삭제 |
| `match_guests` | **명단의 비회원**(0108) — `match_id`(cascade)·`name`(1~20자, 매칭 안에서 유일 = 보드의 선수 키 `guest:<이름>`)·`ntrp`(필수)·`gender`·`hand`·`added_by`(null = 초대 링크로 스스로 등록). **정원에 포함**(`match_headcount` = 회원 + 비회원). SELECT = `can_see_match`, 쓰기는 RPC 전용. 게임의 비회원 선수(`game_players`)와 FK로 묶지 않는다 — 명단에서 빼도 게임은 남는다 |
| `games` | **게임 1건 = 1행 = 스코어 하나**(0105 — `sets`는 `[{t1,t2,t1Ad?,t2Ad?}]` **한 개까지**, `games_one_set_check`. Ad = 애드 코트에 선 사람의 slot). `match_id`(null = 매칭 없이 직접 기록)·`created_by`·종목·일시·표면·코트·메모·`duration_minutes`·`court_no`(직접 기록의 길이·코트 번호 — 매칭 게임은 매칭의 값)·`updated_by/at`·`locked_at`(매칭 밖 게임의 잠금)·`created_at`(기본 `clock_timestamp()`, 0106 — 한 번에 저장한 게임들의 순서). **`sets = []`은 매칭 게임만**(대진만 짠 「예정」 게임, 0098 — 직접 기록은 점수 필수). SELECT: 참가자 ∪ 볼 수 있는 매칭의 게임 |
| `game_players` | `(game_id, team 1/2, slot 1/2)` + `user_id`(null = 비회원)·`name`(스냅샷)·`hand`·`ntrp`(스냅샷)·`gender`(**비회원만**, 0107 — 회원은 프로필이 정본이라 null). 단식 2행/복식 4행 |
| `notifications` | 사건 기록. `match_id`(set null)·`game_id`(FK 없음)·`payload`(매칭 스냅샷 + actorName)·`dedupe_key`. 본인 행만 SELECT, 쓰기는 `send_notifications` 전용. 타입 19종(0135 — 언제·누구에게는 `docs/notifications.md`) |
| `game_edits` | **수정 기록**(0105) — 스코어가 있던 게임의 스코어·선수 변경(`edit`)과 삭제(`delete`). `game_id`(FK 없음 — 지워진 뒤에도 남는다)·`match_id`(cascade)·`actor_id`·`before`/`after`(스코어 + 선수 스냅샷)·`member_ids`·묶음 찾기용 종목·일시·코트. SELECT = 본인이 `member_ids`에 있거나 그 매칭을 볼 수 있을 때, 쓰기는 RPC 안에서만(`log_game_edit`) |
| `rpc_rate_limits` | anon RPC 시도 제한 카운터(0093) |
| `match_comments` | **매칭 댓글**(0119) — `match_id`(cascade)·`author_id`(set null)·`kind`(`user`/`system`)·`body`(1~500자)·`event`·`payload`(자동 댓글의 재료 — 문구는 앱 `systemCommentText`가 만든다)·`created_at`. SELECT = `is_match_member`(참가 회원만 — 나가면 못 읽는다), 쓰기는 RPC |
| `user_payout_accounts` | **정산 계좌**(0120) — `user_id` PK·`bank`·`account_number_enc`(**암호화** — pgcrypto + Vault 키 `payout_account_key`, 마이그레이션이 환경마다 만든다)·`account_last4`·`holder`. **정책 0개**(읽기도 RPC). 탈퇴하면 지운다 |
| `match_settlements` · `match_payments` | **정산**(0121·0122) — 매칭당 한 행(`payee_id`(지금은 호스트)·`amount` = 1인당 금액·`closed_at`) · **낸 표시**(`user_id`(null = 비회원)·`name`·`amount`·`paid_at` — **행이 있으면 낸 것**. 낸 사람은 명단에서 빠지지 않는다, 0122). SELECT = `is_match_member`, 쓰기는 RPC |
| `courts` · `court_aliases` | **공식 코트**(0103, 관리자가 합쳐 만든 정식 명칭 1~40자) · 그 코트를 가리키는 **키 전부**(`key` = `court_key(alias)` PK — 공식 명칭 자신의 키도 한 줄이라 공식끼리 겹칠 수 없다). 정책 0개(읽기·쓰기 모두 RPC) |
| `user_blocks` | **차단**(0125) — `(blocker_id, blocked_id)`. SELECT = 내가 건 것만(차단당한 사실은 읽을 수 없다). 정책식은 `block_peer_ids()`(양방향 상대 배열)를 읽는다. **쪽지·게시판에만** 적용 — 매칭 참가·매칭 댓글은 그대로 |
| `posts` · `post_bodies` · `post_secrets` · `post_unlocks` | **커뮤니티 글**(0126) — `posts` = 목록에 보이는 것(`category` free/sub/recruit/request/notice · `title` 1~60 · `match_id`(붙인 매칭, set null) · `is_secret` · `comment_count` · `hidden_at`) / `post_bodies` = 본문(1~4000) / `post_secrets` = 비밀글 비밀번호(bcrypt, 정책 0개) / `post_unlocks` = 연 사람. **본문·댓글의 문은 `can_read_post()` 하나**(숨김 아님 ∧ 차단 아님 ∧ (비밀글 아님 ∨ 글쓴이 ∨ 연 사람)) — 비밀글도 `posts` 행(제목)은 보인다. SELECT는 `authenticated`만(비로그인에게 열지 않는다) |
| `post_comments` | 글의 댓글(1~500자) — `author_id`(set null)·`hidden_at`. SELECT = `can_read_post` ∧ 차단 아님 ∧ (숨김 아님 ∨ 내 것) |
| `conversations` · `messages` · `conversation_reads` | **쪽지**(0127) — 대화 = 두 사람당 한 행(`user_low < user_high`, `kind`는 지금 `direct`뿐 — P5·P8이 갈래를 더한다) · 쪽지(1~1000자, 지우기 없음) · 읽은 자리. SELECT = `is_conversation_member`. `users.message_policy`(`all`/`none` — 「쪽지 받기」, 공개 컬럼) |
| `push_subscriptions` | **웹 푸시 구독**(0129) — 알림을 켠 기기 하나 = 한 행(`endpoint` 유일 · `p256dh` · `auth`). **기기 이름·종류는 받지 않는다**(방침 1조). 정책 0개(RPC 전용). 알림 INSERT → 트리거 `notifications_push_dispatch` → `pg_net` → 앱 발송 라우트 — Vault `push_dispatch_url`·`push_dispatch_secret`이 없는 환경에서는 아무것도 하지 않는다 |
| `reports` | **신고**(0128) — 대상 `post`/`post_comment`/`message` · 사유 다섯 · **스냅샷**(신고 시점의 글자 — 관리자는 이것만 본다) · 상태 `open`/`hidden`/`dismissed`. 정책 0개(관리자 RPC 전용 — RLS에 관리자 갈래를 두지 않는다) |

**쓰기는 전부 RPC**(테이블에 쓰기 정책이 없다. 신규 RPC는 `revoke execute … from public, anon` + `set search_path = public`). **RPC별 자격·오류 코드는 `docs/db-rpc.md`** — DB를 건드리기 전에 그 갈래를 읽고, 고친 뒤 함께 고친다. 뼈대만:
- **게임을 쓰는 문은 종류마다 하나**: 직접 기록 = `record_game`, 매칭 게임 = `save_match_games`(보드 저장 — 줄마다 `version`이 다르면 `game_conflict`). 선수 검증·삽입은 내부 `insert_game_players` 하나, 수정·삭제 자격과 잠금 검사는 `lock_editable_game` 한 곳
- **매칭**: `create_match`·`update_match`·`join_match`(토큰 = 바로 참가 / 비공개 + 비밀번호 / 공개는 `apply_match` → 호스트 `decide_application`)·`leave_match`·`remove_match_member`·`set_match_closed`·`set_match_confirmed`(되돌릴 수 없다)·`delete_match`. 정원 판정은 내부 `match_is_full` 하나. **빠진 사람이 든 예정 게임은 함께 지운다**(0134 — 나가기·내보내기·비회원 빼기·비회원 본인 취소가 내부 `drop_departed_lineups`를 부른다, 스코어 게임은 남는다). `update_match`는 일시·길이·코트가 바뀌면 참가 회원에게 「매칭 변경」(0135)
- **비회원·초대 링크**: `add_match_guest`·`remove_match_guest`·**`claim_match_guest`**(0130~0133 — 초대 링크로 등록했거나 이름을 고른 비회원 자리를 가입·로그인한 계정으로 승계, **최종 확정 전 · 자동 확정 시각(경기 종료 + 24시간) 전에만** · 정원 무관·자리 수 불변 · 게임의 version을 올려 오래된 보드는 `game_conflict` · 수정 기록 「선수 변경」 · 호스트 알림 `payload.claimedGuest`) / anon에게 연 것은 가입 중복 검사 셋과 `get_invited_match`·`join_match_as_guest`·`leave_match_as_guest`뿐이다(열쇠는 32자 토큰)
- **댓글·정산·정산 계좌**: `add_match_comment`·`delete_match_comment` / `start_match_settlement`·`set_match_payment`·`get_match_payout_account` / `set_my_payout_account`. 정산 완료된 사람은 명단에서 못 빠진다(내부 `assert_payment_not_settled`)
- **커뮤니티**: `create_post`·`update_post`·`delete_post`(글쓴이 ∨ 관리자)·`unlock_post`(오답은 raise 없이 `wrong_password` 상태)·`add_post_comment`·`delete_post_comment`. 매칭을 붙일 수 있는 것은 **내가 호스트인 확정 전 매칭 · 말머리 대타/모집**뿐, 공지는 관리자만
- **쪽지 · 차단 · 신고**: `send_message`(거절 사유 탈퇴·차단·받지 않음은 **`message_not_allowed` 하나** — 차단 사실이 드러나지 않게 · 답장 전 3통 `message_awaiting_reply` · 하루 새 상대 10명 `message_daily_limit`(0136 — 공통 `rate_limited`는 창이 1분~1일이라 「잠시 후」로만 말한다))·`mark_conversation_read`·`get_message_threads`·`has_unread_messages` / `set_user_block` / `report_content` · 관리자 `admin_report_list`·`resolve_report`·`admin_hide_content`. 쓰기 전 자격은 내부 `assert_can_write()` 한 곳(이용 제한을 넣을 자리)
- **코트명**: `search_court_names` · 관리자 `merge_court_names`·`rename_court`·`remove_court_alias`(`is_admin()`). 저장 전 내부 `canonical_court_name`
- **읽기**: `get_user_games`(통계·전적의 재료 — 예정 게임 제외) · `get_member_rankings` · `get_my_account`
- **계정**: `delete_my_account`(익명화 + 로그인 계정 삭제) · 로그인 전 조회 `resolve_login_email`·`find_login_id`(**service_role 전용** — `lib/auth/server-lookup.ts`만 부른다)
- **웹 푸시**: `save_push_subscription`·`delete_push_subscription`·`clear_my_push_subscriptions` / service_role 전용 `get_push_jobs`·`prune_push_subscriptions` · 푸시 대상 17종은 DB `is_push_type` ↔ 앱 `PUSH_TYPES`, 알림 한 건 단위 조건은 DB `is_push_notification` ↔ 앱 `isPushNotification`(거울) · `has_push_subscription`(0135 — 내 계정에 알림 기기가 있나, 매칭룸 경고가 읽는다)
- **알림**: 넣는 문은 `send_notifications` 하나 · **예약**(pg_cron `match_jobs` */30 → `run_match_jobs()`): 전날 20시 리마인드 · 시작 지난 매칭의 신청 삭제 · **경기 종료 알림**(0135·0137 — 끝나고 **1시간** 뒤 첫 점검에 참가 회원 전원에게, 스코어가 없으면 「오늘 기록을 입력해 주세요」(`hasScores: false`)·있으면 자동 확정 시각, 매칭마다 1번) · 자동 확정(매칭 — **경기 종료 + 24시간 고정**, 0133)·자동 잠금(직접 기록 — 끝나고 스코어가 24시간 안 바뀌면)

## 도메인 어휘
| 용어 | 규칙 |
|---|---|
| **게임** | **한 게임 = 스코어 하나 = 한 줄**(0105 — 6:4, 3:6으로 두 번 쳤으면 두 줄, 1승 1패). 통계·랭킹도 게임 하나씩 센다 — **세는 단위는 「게임」**(「N경기」라 하지 않는다). 글자는 `lib/design/outcome.ts`의 셋만: 전적 `formatRecord` 「3승 0패」(승·패는 0도) · `formatTally` 「4게임 3승 1패」 · 스코어 `formatScore` 「6:4」(「6-4」 아님). 코드의 `sets` 배열은 길이 0(예정)·1뿐이다 |
| **묶음** | 경기 결과에서 같은 자리의 게임을 모은 덩어리(`lib/games/list.ts` `sessionKey`) — 매칭 게임 = 같은 매칭, 직접 기록 = 같은 날짜·시각·코트(번호)·종목. 저장되는 개념이 아니라 읽을 때 만든다(같은 시각에 다시 기록하면 같은 묶음에 붙는다). 머리 줄의 일시는 「시작~종료」(직접 기록은 길이를 적었을 때) |
| **수정 기록** | 참가자 누구나 고치고 지울 수 있어 **누가·언제·무엇을** 바꿨는지 남긴다(`game_edits`) — 스코어가 있던 게임의 스코어·선수 변경과 삭제. 예정 대진을 고치거나 처음 스코어를 넣는 것은 「기록」이라 남지 않는다. 묶음 아래 아코디언(`GameHistory`, 문구는 `lib/games/history.ts`) |
| **대진표 / 예정 게임** | 매칭의 게임 보드에서 선수만 배치하고 스코어를 비운 게임 = 「예정」. 저장하면 참가자 모두가 같은 대진을 보고, 전적·통계·경기 결과에는 **스코어가 들어간 게임만** 들어간다. 참가자 누구나 대진·스코어를 고친다. **자동 대진표**(`lib/games/lineup.ts`, 옛 Week 40 알고리즘 이식) = 참가자 체크(+비회원 바로 추가) · 코트 1~4면 · 1인당 게임 수(권장 = 소요 시간 ÷ 30분) → 출전 편차 ≤1·파트너/상대 반복 회피·팀 NTRP 균형·혼복 1남1녀(선호)·같은 라운드 한 사람 한 코트·게임마다 회원 1명 이상, 같은 시드 = 같은 대진. **포/백**(`lib/games/lineup-sides.ts`, 오너 결정 12-15 — 팀 배열 순서 = 자리 `[포, 백]`): 같은 짝이 다시 만나면 지난번과 반대 자리 · 처음 만난 짝은 혼복이면 여자 포, 그 밖에는 포를 덜 선 사람이 포 · **혼복 4명(남 2·여 2)은 같은 짝으로 두 게임(여자 포 → 남자 포) 친 뒤 짝을 바꾼다**(팀 NTRP 차가 작은 조합부터, 시드 무관). 남복·여복 4명은 앞 3게임에 모든 짝이 한 번씩 서고 남는 게임은 실력 균형(무작위 아님 — 오너 12-15). 다시 만들면 **예정 게임만** 바뀐다. **빠진 사람이 든 예정 게임은 게임째 지워진다**(0134, 오너 결정 12-15 — 경기를 한 시점에 남아 있는 사람만 기록이 남는다. 나가기·내보내기·비회원 빼기·비회원 본인 취소 모두, 경기 시작 전·후 상관없이. 빈 자리를 둘 수 없어 게임째 지우고 남은 사람으로 다시 짠다. 스코어가 들어간 게임은 「친 경기」라 남는다 — 노쇼는 이후) |
| **관점** | 게임은 절대 좌표(team/slot)로 **한 번만** 저장되고, "나·파트너·상대"는 읽을 때 만든다 — `lib/games/perspective.ts`의 `toPersonalMatch(game, viewerId)`가 통계가 읽는 `PersonalMatch` 모양으로 바꾼다. 기록 폼과 게임 보드는 절대 좌표(자리 = team/slot) 그대로 받는다(`lib/games/board.ts`) |
| **치는 중** | 「게임 기록하기」(`/record`)가 지금 기록할 곳을 고르는 규칙(12-14 오너 결정, `lib/games/live.ts`). **범위 = 시작 30분 전 ~ 종료 1시간 30분 뒤**(종료 = 시작 + 길이, 직접 기록에 길이가 없으면 2시간). ① **지금 치는 매칭**(내가 참가 · 확정 전 · 범위 안 — 둘이면 가장 최근에 시작한 것) → 게임 보드만 있는 기록 화면 ② **오늘 적던 직접 기록 자리**(같은 묶음, 범위 안) → 경기 정보·참가자·직전 대진이 채워진 폼 ③ 빈 폼. **저장되는 상태가 아니다** — 그때그때 시각으로 판정하고, 「이어 적기」는 같은 `sessionKey`로 저장되게 폼을 채워 줄 뿐이다. 빈 폼으로 가는 문은 `?mode=new` 하나(하단 탭 `+` · 두 화면의 링크). 모든 [게임 기록하기] 입구가 같은 규칙이다 |
| **확정 / 잠금** | 기록은 저장 즉시 반영된다. 잠그는 손은 하나씩 — 매칭은 **호스트의 [최종 확정]**(`confirmed_at`), 매칭 밖 게임은 **기록한 사람의 [확정]**(`locked_at`). 잠기면 수정·삭제·게임 추가·참가·나가기·**비회원 자리 승계**(0132)가 막히고 **되돌릴 수 없다**(0118 오너 결정 12-10 — 확정한 사람도 못 푼다. 지난 기록이 랭킹·레이팅을 뒤늦게 흔들지 않게). 아무도 안 눌러도 자동으로 잠긴다 — **매칭은 경기 종료 + 24시간에 고정**(0133 오너 결정 12-15 — 스코어를 고쳐도·승계해도 늦춰지지 않는다. 고칠 때마다 24시간을 다시 세면 확정이 끝없이 미뤄질 수 있었다. 스코어 있는 게임이 있을 때만, 종료 24시간 뒤에 처음 적은 스코어는 다음 점검에 확정 — 늦은 기록의 유예는 후보. 앱 거울 `matchAutoConfirmAt`·`autoConfirmNotice`), **직접 기록은 경기가 끝나고 스코어가 24시간 동안 바뀌지 않으면**(고치면 24시간이 다시 시작된다 — 오너 결정 12-15로 유지). 앱 술어 `canEditGame`·`canLockGame` ↔ DB `lock_editable_game`·`set_game_locked` |
| **매칭 상태** | 둘뿐: `확정 전` / `확정됨`(`lib/matches/when.ts` `MATCH_STATUS_LABEL`, 12-14 — 옛 라벨 「진행 중」은 경기 진행 중으로 읽혀 바꿨다). 「신청 중」은 매칭 상태가 아니라 한 회원의 신청 여부다 |
| **모집 마감** | 호스트의 [모집 마감](0101, `closed_at`) — 대기 중 신청 자동 취소(알림 `match_declined` + `reason:'closed'`), 새 신청·비밀번호·초대 링크 입장 막음(호스트의 직접 초대는 된다), [마감 해제]로 다시 엶. 매칭 상태가 아니다. 화면에는 경기 시작·확정·**정원이 참**과 함께 「모집 마감」 한 말(`isRecruitmentClosed`) |
| **코트 비용 · 정원** | 0104(`lib/matches/fee.ts`). 비용 = 코트 **총액**(선택) — 화면이 정원으로 나눠 「1인당 약 N원」(100원 올림)을 보여 준다. 이 줄은 안내이고, 실제로 걷는 금액은 [정산 시작]이 정한다(「정산」). 정원 = 호스트 포함 인원(**회원 + 명단의 비회원**, 0108) — 차면 새 신청·비밀번호·초대 링크·승인·참가자의 비회원 추가가 막히고(저장하는 상태가 아니라 그때그때 센다) 누가 나가거나 정원을 늘리면 다시 열린다. 호스트의 직접 초대와 호스트의 비회원 추가는 정원을 넘겨도 된다 |
| **코트명** | 함께 쌓는 코트 목록(0102) — 운영자가 코트를 등록하지 않는다. 칸의 후보 = 「최근 코트」(내 것) + 「함께 쓰는 코트」(매칭에 쓰인 이름, 매칭 수) + 「새 코트로 쓰기」, 찾기는 띄어쓰기 무시·줄임말(양시숲)·초성(ㅇㅈㅅㅁ)(`lib/matches/court.ts` ↔ DB). 새로 쓰는데 비슷한 이름이 있으면 칸 아래 「비슷한 코트가 있어요 [이걸로]」(막지 않음). 매칭은 필수, 직접 기록은 선택. 코트 번호는 매칭만(`formatCourt` — 숫자면 「3번 코트」). **공식 코트 · 별칭(0103)**: 이름이 갈리면(「올공·올림픽·올림픽공원」) 관리자가 `/admin/courts`에서 정식 명칭 하나로 합친다 — 지난 매칭·경기의 코트명까지 바뀌고, 합친 옛 이름은 별칭이 되어 그 이름으로 적어도 공식 명칭으로 저장된다. 칸의 후보 맨 위 묶음 「공식 코트」(별칭으로 걸리면 「다른 이름: 올공」) |
| **이름 표기** | 남에게 보이는 회원 이름은 **어디서나 「닉네임(김*수)」**(12-11 목록 호스트 → 12-15 밤 오너 결정으로 전부 — 참가자 표·신청·보드·경기 결과·수정 기록·통계(상대 전적·라이벌·파트너)·랭킹·프로필 머리·댓글·자동 댓글·알림·휴대폰 알림·회원 검색). **나에게는 「닉네임(홍길동)」**(실명 전체 — 헤더·홈 인사·내 정보·기록 폼도 실명). **비회원은 적은 이름 그대로**(이름이 곧 키 `guest:<이름>`). 탈퇴는 「탈퇴한 회원」(게임 좌석은 가린 스냅샷 + 탈퇴 배지). **초대 화면만 「김*수」**(닉네임 없음 — 개인정보처리방침 2조. 초대 RPC가 주는 이름이라 참가가 막혀 그 화면을 보는 로그인 회원에게도 같다). **「님」은 한 번만** — 이름 뒤에 「님」을 붙이는 자리는 `withHonorific`을 거친다(비회원 이름은 자유 글자라 「김코치님」이면 더 붙이지 않는다, 12-16. 알림의 「「이름」님」처럼 따옴표로 묶은 이름은 그대로). **관리자 신고 화면은 실명**(운영 판단). **가리는 곳은 서버** — 규칙 `lib/profile/mask-name.ts`(`memberLabel`·`maskName`·`splitMemberLabel`), 길목 `lib/queries/member-labels.ts`(`fetchMemberLabels`), 게임 좌석 `lib/games/labels.ts`(`labelGamePlayers`), 알림 `lib/notifications/actor-label.ts`(`withActorLabel`). 쿼리는 `viewerId`를 받아 라벨을 만들고 **남의 실명을 HTML·RSC에 싣지 않는다**(`toPerson`의 `name`이 이미 라벨). 표시는 `MemberLabelText`(좁으면 닉네임이 먼저 줄어든다). 깊이는 **화면만**(DB 컬럼 권한은 그대로 — 회원 검색은 브라우저 조회라 응답에는 남는다). 회원 이름 스냅샷은 DB가 `users`에서 다시 읽어 라벨이 저장되지 않는다(`insert_game_players`) |
| **방 제목** | 목록·상세의 이름(`displayMatchTitle` — 없으면 「남복 매칭」). 알림의 매칭 한 줄은 그대로 일시·코트·종목(`matchTitle`) |
| **공개 / 비공개 · 초대** | **공개** = 목록에서 누구나 [참가 신청] → 호스트 [승인]/[거절](둘 다 알림), 신청자는 언제든 취소, 경기 시작이면 신청 마감. **비공개** = 목록에 자물쇠, **비밀번호**(4~20자, bcrypt — 호스트도 다시 볼 수 없고 바꾸기만)를 넣으면 바로 참가, 명단·게임은 참가 전 비공개. **초대**(호스트가 회원을 부르기·초대 링크) = 신청·비밀번호 없이 즉시 참가 — 그래서 초대는 호스트만. 호스트는 참가자를 **[내보내기]**(스코어 게임은 남고 그 사람이 든 예정 게임은 지워진다(0134), 다시 신청·입장할 수 있다 — 차단 목록 없음). **초대 링크는 비로그인에게도 열린다**(0108) — 로그인하지 않은 사람은 `/invite/<token>`에서 매칭을 보고 [회원으로 참가](로그인·가입 후 자동 참가) 또는 [비회원으로 참가]를 고른다. 링크로 보이는 것은 참가자의 이름·성별·구분과 대진·스코어뿐이고 매칭 종료 7일 뒤 닫힌다(재발급은 없다) |
| **비회원** | 계정 없이 이름으로 적는 선수. **매칭에서는 명단에 등록한다**(0108, `match_guests` — 정원에 포함. 참가자 누구나 넣고 호스트·넣은 사람이 뺀다, 초대 링크로 본인이 직접 등록할 수도 있다. 넣는 곳은 명단 하나 — 참가자 표의 [+ 비회원 추가]와 보드의 [+ 비회원]이 같은 문), 직접 기록에서는 그 기록의 참가자로만 존재한다. 계정이 없어 스코어 입력·통계·레이팅이 없고, **초대 링크에서 등록했거나 명단에서 내 이름을 고른 비회원은 그 기기에서 가입·로그인하면 그 자리가 내 계정으로 승계된다**(0130~0133 `claim_match_guest` — **매칭이 최종 확정되기 전 · 경기 종료 24시간 전에만**(오너 결정 12-15 — 확정된 기록과 남의 레이팅은 승계로 바뀌지 않는다), 정원이 찬 매칭에서도, 대전·스코어·전적이 따라온다. 열쇠는 기기의 비회원 id 쿠키 · 그 기기에서 고른 이름 · **호스트가 건넨 전용 링크**(비회원 줄의 [링크 복사] → `/matches/join/<token>?g=<sha256(토큰+이름) 앞 12자>`, `lib/matches/guest-link.ts` — 저장하지 않는 꼬리표라 DB 변경 없음, 권한은 이름 고르기와 같다. 고른 이름은 가입 주소의 `next`로도 실려 다른 브라우저에서도 따라간다). **잘못된 승계의 되돌리기는 [내보내기]**(자동 복원 없음 — 오너 12-15): 내보내면 그 회원이 든 예정 게임은 저절로 지워지고(0134), 내보낸 자리는 회원이든 비회원이든 새로 등록해 스코어 게임은 보드에서 선수를 바꾸고 예정 게임은 대진을 다시 짠다. 승계는 **선수 변경**이다 — 호스트에게 「OO님이 비회원 「△△」 자리를 이어받았습니다」 알림, 스코어 있던 게임에 수정 기록, 승계 전에 연 보드의 저장은 충돌. 초대 화면은 명단에 비회원이 있으면 맨 위 강조 카드 「명단에서 내 이름을 골라 주세요」로 먼저 이름을 고르게 한다(`InviteClaimPrompt` → [가입하고 내 기록 가져오기]). **이미 회원이면**(12-16 오너 결정) 호스트가 건넨 **전용 링크**(또는 그 기기에서 비회원으로 직접 등록했으면 공용 링크)를 로그인한 채 열면 바로 승계된다(그 밖에 공용 링크로 빈자리가 있는 매칭을 열면 새 참가자로 들어가고 비회원 자리는 남는다 — 12-17 점검에서 확인, ROADMAP 후보). 참가가 막힌 매칭(확정 전 · 정원·모집 마감)이면 초대 화면의 회원 보기에서 「명단에 내 이름이 있나요?」의 이름을 누르는 즉시 그 자리를 가져와 매칭으로 간다(`claimInviteGuestAction` — 권한은 이름 고르기와 같다). 매칭 없이 직접 기록한 비회원은 이어지지 않는다. `lib/matches/claim.ts` · 여는 술어 `inviteClaimOpen`). 초대 화면은 **기기로 본인을 알아본다**(0109 — 등록한 기기 = 쿠키의 비회원 id → 강조 + 본인 취소 / 다른 기기 = 명단에서 이름 고르기 → 강조만. `lib/matches/invite.ts` `InviteMe`). 넣을 때 이름·NTRP·**성별**·주력손을 받는다(`GuestAddForm` 하나 — 참가자 표·자동 대진표·초대 화면·경기 기록 공용). 성별은 종목과 상관없이 받되 **남복 = 남 · 여복 = 여로 고정**(`fixedGuestGender` — 화면 규칙, 회원은 막지 않는다), 게임과 함께 저장된다(0107). 게임마다 회원이 한 명은 있어야 한다 |
| **NTRP · 티어 · 점수** | **화면의 말은 셋**(12-01 오너 결정 — 화면에 「레이팅」을 쓰지 않는다, 코드 식별자·`docs/rating.md`에만): **NTRP** = 숫자 · **티어** = 그 숫자의 구간 이름 · **티어마다 1·2·3 세 단계**(12-11 — 글자 「골드 2」, 그림 자리는 별 세 칸 「골드 ★★☆」 `TierStars`) · **점수** = 그 단계 안의 위치 0~99(단위 대문자 `P`, 「골드 2 84P」 — 100P면 다음 단계, 점수는 저장하지 않고 `getTierProgress`가 만든다). 숫자는 홈·통계 머리, 티어 + 점수는 통계·**랭킹**(랭킹은 숫자 없이 티어 · 단계 + 점수만 — 같은 값의 두 표현을 한 줄에 나란히 두지 않는다). **자릿수 둘**: 가입 값·비회원 값·스냅샷 1자리(「3.5」) / 경기로 움직이는 내 NTRP 2자리(「2.54」, `formatNtrp(v, 2)`). 값의 출처는 셋: 자가선언 `users.ntrp`(가입 1회, 불변) / 개인 경기로 오르내리는 값(통계·홈은 매번 계산, **`users.personal_ntrp`는 그 캐시**로 랭킹과 다음 게임의 스냅샷이 읽는다) / `game_players.ntrp` = 기록 시점 스냅샷(상대 강도 — **비회원 상대도 넣을 때 적은 NTRP로 레이팅에 반영된다**, 비회원 본인은 레이팅이 없다). **티어**(아이언~챌린저)는 그 값을 0.5 폭으로 묶은 이름이라 NTRP와 같은 숫자다 — **가입 값이 티어의 한가운데**(골드 = 2.25~2.75, 가입 2.5 = 「골드 2 50P」. 챌린저는 4.25~ 단계 없이 점수만), 한 단계 = NTRP 0.167 = 100P. **승급은 경계에서, 강등은 40P 더 내려가야**(강등 완충 — 그동안 칸을 지키고 점수는 0P, `nextRung`) — 그래서 칸은 값만으로 알 수 없고 **`users.personal_step`에 캐시한다**(0123, 칸 번호 = 티어 × 3 + 단계. 화면은 재생 결과의 `rung`이나 `cachedRung`을 읽고 값에서 다시 만들지 않는다 — `tier.test.ts` 지킴이). 참가자 표에서는 NTRP 칸에 붙이고(「골드 2」), 경기 기록이 없거나 **통계 비공개면 그리지 않는다**(프로필 머리 칩·라이벌 줄도 같다 — 남에게 보이는 값은 `derivePublicNtrp`) |
| **레이팅 캐시** | 게임을 기록·수정·삭제하면 액션이 **참가 회원 전원**의 캐시(값 `personal_ntrp` + 칸 `personal_step`)를 다시 계산한다(`lib/games/recompute.ts`). **`SUPABASE_SERVICE_ROLE_KEY`가 꼭 있어야 한다**(0103·0123 — 두 칸은 회원 세션으로 쓸 수 없게 잠겼다. 키가 없으면 아무것도 갱신되지 않는다). 일괄 보정은 `npm run db:backfill-personal-ntrp` |
| **댓글** | 매칭룸의 1차 소통 창구(0119, 오너 결정 12-10 — 실시간 대화 P5 전까지). **참가 회원만** 읽고 쓴다(비회원·초대 화면·비참가자에게는 없다). 실시간이 아니다(새로 그려야 보인다) — 새 글은 알림으로 안다. 확정된 매칭에서도 쓴다. 안전판은 호스트 삭제·500자·시도 제한(신고·차단은 P4). **자동 댓글** = 정산 사건의 한 줄(`kind = 'system'`, 지울 수 없다 — `lib/matches/comments.ts`). 줄 앞에 **사건 아이콘**이 선다(「정산 완료」 = 체크·민트 ↔ 「정산 완료 취소」 = 되돌리기·노랑 — `systemCommentVisual`, 알림의 정산 그림과 같은 표) |
| **정산 · 정산 계좌** | 코트비를 **누가 냈는지** 매칭룸에서 본다(0120~0122, 오너 결정 12-10). **돈은 서비스 밖에서 오가고 표시만 한다.** 정산 계좌 = 내 정보에 한 번 적어 두는 계좌(선택 — 가입·온보딩 폼에는 없다). 호스트의 **[정산 시작]**이 1인당 금액을 확정하고, 그때부터 **그 매칭의 참가 회원만 · 정산 중에만** [계좌 복사]로 계좌를 받는다(전원 완료 · 매칭 종료 7일 뒤 저절로 닫힌다 — 마감 버튼은 없다. 비회원·초대 링크에는 안 보인다). **화면은 참가자 표 하나**(12-10 — 제목의 「정산 2/3명 · 1인당 N원」, 줄의 「정산」 칸, 제목 오른쪽 버튼. 정산 섹션을 따로 두지 않는다 — 같은 사람을 두 목록에 세우지 않는다). **[정산 완료]는 받는 사람만** 누른다(기다리는 단계 없음 — 보낸 사람은 댓글로 말한다). **상태는 둘**(0122, 오너 결정 12-10): 미정산 ↔ 정산 완료([취소]로 되돌린다) — 환불이라는 상태는 없다. **정산 완료된 사람은 명단에서 빠지지 않는다**(나가기·내보내기·빼기가 꺼진다, DB `payment_settled`) — 빠져야 하면 호스트가 [취소]한 뒤에 나가고, 돈을 돌려주는 일은 서비스 밖에서 한다. **매칭 상태가 아니다**(상태는 둘뿐 — 확정된 매칭에서도 한다). 독촉 알림은 없다 |
| **커뮤니티** | 말머리 있는 게시판 하나(0126, 오너 결정 12-12) — **회원 누구나 쓰고 회원만 읽는다**. 말머리 = 자유 · 대타 구함 · 인원 모집 · 건의·요청 + **공지**(관리자만, 「전체」 탭 맨 위에 최근 3건). 글자만(이미지 없음). 글쓴이 표기는 목록의 호스트와 같은 **「닉네임(김*수)」**(서버가 가린다 — `toPostAuthor`). **비밀글** = 목록에 자물쇠 + 제목, 비밀번호(4~20자 — 글쓴이도 다시 못 보고 바꾸기만)를 넣은 회원만 본문·댓글을 읽고 한 번 열면 계속 열린다(비밀번호를 바꾸면 다시 잠긴다). **매칭 붙이기** = 대타·모집 글에 내가 호스트인 확정 전 매칭을 붙인다(글 아래 「붙인 매칭」 카드 — 비공개면 「호스트에게 쪽지로 묻기」). 없는 글·숨긴 글·차단된 글은 가르지 않고 「없는 글입니다」 하나. 탈퇴해도 글·댓글은 남고 글쓴이만 「탈퇴한 회원」 |
| **쪽지** | 회원끼리 주고받는 짧은 글(0127 — P6 「1:1 대화」의 비실시간판). **상대별로 묶인다**(쪽지함 = 사람 목록, 한 사람을 열면 주고받은 것 + 입력 칸). 실시간이 아니다 — 새 쪽지는 알림 + 헤더 편지 아이콘의 점. **지우기는 없다.** 제한: 10분 30통 · 하루 새 상대 10명 · **답장 받기 전 3통까지**. 「쪽지 받기」를 끄면 받지도 보내지도 않는다. 시작점은 [쪽지](남의 프로필 · 글·댓글의 글쓴이) · 「쪽지로 묻기」(비밀글 · 비공개 매칭) — 주소의 `?post=`·`?match=`를 **서버가 읽어 초안 문구**를 채운다(`lib/messages/context.ts`, 그 글·매칭이 상대의 것일 때만) |
| **차단 · 신고** | 안전판(0125·0128). **차단** = 서로의 글·댓글이 안 보이고 쪽지를 주고받지 못한다 — **쪽지·게시판에만**(매칭 참가·매칭 댓글은 그대로), 상대에게 알리지 않고 거절 문구도 차단이라고 말하지 않는다. 거는 손은 둘: **이름 메뉴**(글쓴이 · 댓글 쓴 사람 · 쪽지 화면의 상대 이름을 누르면 「쪽지 보내기 · 차단하기」 — 12-13 오너 결정, 그 자리의 아바타는 통계로 간다)와 프로필·쪽지 화면의 [차단] 버튼. 내 정보 「차단한 회원」에서 푼다. **신고** = 글·댓글·쪽지의 [신고](사유 다섯 + 내용) → 관리자가 `/admin/reports`에서 **스냅샷**을 보고 [숨기기]·[문제없음]·[되돌리기]. 숨긴 것은 쓴 사람에게만 「숨김」 칩과 함께 보인다. 관리자도 게시판에서는 보통 회원이고 **남의 쪽지함을 읽는 길은 없다**. 이용 제한(쓰기 정지)은 없다(P4) |
| **휴대폰 알림(웹 푸시)** | PWA 2단계(0129, 오너 결정 12-14) — 알림 19종 가운데 **내가 볼 일 17종**이 휴대폰으로도 울린다(`PUSH_TYPES` ↔ DB `is_push_type`: 쪽지 · 내 글 댓글 · 매칭 댓글 · 신청·승인·거절·내보내짐·추가됨 · 매칭 변경 · 내일 매칭 · 경기 종료 · 정산 · 매칭 삭제 · 매칭 확정 + 경기 기록 셋 — 참가·나감은 목록에만, 0137). **경기 기록 셋은 조건이 붙는다**(`isPushNotification` ↔ DB `is_push_notification`, 0137): 매칭 없이 적는 개인 기록은 등록·수정·삭제 모두 울리고, 매칭 보드는 **매칭당 첫 스코어 한 번**(`payload.firstScore`)만 — 매칭 게임의 수정·삭제는 목록에만 남는다. **알림 받는 기기가 하나도 없는 회원**에게는 매칭룸(참가 회원 · 확정 전) 머리 아래에 「놓친 알림으로 불이익(패널티)을 받을 수 있다」 경고와 [알림 켜기](→ 내 정보 `#push`)가 선다(`MatchPushWarning`, 오너 결정 12-15 — 알림 설정 화면이 아니라 매칭룸에서. 계정 기준이라 휴대폰에서 켜 두었으면 PC에서도 안 보인다). 글자는 알림 목록과 같은 출처(`labels.ts`), **쪽지 본문은 싣지 않는다**, 앱 아이콘 숫자 뱃지는 없다. 「대화마다·글마다 안 읽은 알림 1건」이라 읽기 전까지 한 번만 울린다. 켜는 곳은 셋(12-15) — 내 정보 「이 기기 알림」 · **홈 안내 카드의 [알림 켜기]**(휴대폰에서 꺼져 있을 때만, [닫기]로 치우면 그 기기에서는 다시 안 보인다) · 알림 목록 위 한 줄. 스위치는 **누르는 즉시 바뀌고**(`usePushDevice` — 실패하면 되돌린다) **기기마다** 켜고, 켠 회원은 httpOnly 쿠키 `push_device`가 기억한다(같은 기기의 다른 회원에게 저절로 옮겨지지 않는다). 로그아웃 = 이 기기 구독 삭제 · 비밀번호 변경 = 다른 기기 · 재설정·탈퇴 = 전부. **다시 로그인하면 이 기기의 켜 둔 구독을 다시 저장한다**(12-15 — `syncPushAction`이 같은 endpoint여도 upsert, `PushSync`는 회원마다 한 번·로그인 화면이 열리면 초기화. 전에는 서버가 지운 구독이 「켜짐」으로만 보였다). 누르면 `/me/notifications/open/<id>`(읽음 → 목적지). 발송 = 알림 INSERT → DB 트리거 → `pg_net` → `/api/push/dispatch`(헤더 `x-push-secret`) → `web-push`. 환경을 켜는 절차는 `docs/setup-and-release.md` §7.7 — 공개 키가 없는 배포는 화면에 스위치·홈 카드·가이드 절 「알림과 앱 설치」가 없고, Vault가 비면 DB는 요청을 보내지 않는다. **설치가 꼭 필요한 기기는 아이폰·아이패드뿐**(iOS 16.4+, 홈 화면에 추가한 앱 — 그 앱에서 다시 로그인) — 안드로이드·PC는 브라우저에서 받는다. [앱 설치]는 크롬이 설치 창을 줄 수 있는 기기에서만 보인다(`lib/pwa/install-prompt.ts` — 크롬의 첫 안내는 막지 않는다) |
| **알림** | "일어난 일" 19종(**언제·누구에게·휴대폰 여부의 정확한 표는 `docs/notifications.md`** — 타입이나 받는 사람을 바꾸면 함께 고친다. 나중의 알림 설정 화면(스위치)은 그 표의 묶음을 쓴다) — 매칭에 추가됨·참가·나감·확정·삭제·내일 매칭 / **매칭 변경**(0135 — 일시·코트, `payload.changed`) · **경기 종료**(0135·0137 — 끝나고 1시간 뒤, 스코어 없으면 기록 입력 안내, 매칭마다 1번) / **참가 신청(호스트)·승인·거절·내보내짐** / **새 댓글 · 정산**(시작·정산 완료 — `payload.event`) / 게임 기록·수정·삭제 / **내 글의 새 댓글**(`post_commented` — 글마다 안 읽은 1건, `payload.postId`) · **새 쪽지**(`message_received` — 대화마다 1건, 링크는 `actor_user_id`). 독촉 알림은 없다. 비회원이 명단에 오른 것도 「참가」다(`match_joined` + `payload.guestName` — 타입을 늘리지 않는다, 0108). 문구는 `labels.ts`가 type·스냅샷에서 만든다(금지어: 수락·강퇴 — 내보낼 때는 「내보내기」). **그림은 `visuals.ts`** — 줄 앞의 사건 아이콘(`EventIcon`): 타입마다 아이콘 하나, 색은 넷뿐(주의 = 내가 볼 일 · 완료 = 기다리던 일이 됐다 · 빠짐 = 없어졌거나 빠졌다 · 중립). 이모지는 쓰지 않는다(`docs/design-system.md` §6.4) |
| **아이디 / 이메일** | **로그인은 아이디만**(`login_id`, 0113 — 로그인 칸에 이메일을 넣으면 「아이디로 로그인합니다」로 바로잡는다, `classifyLoginInput`). 이메일은 가입 때 받되 확인하지 않고, **아이디·비밀번호 찾기 메일을 받는 주소**로만 쓴다(본인에게만 보인다 — 내 정보의 「로그인 정보」 카드). 비밀번호 8자 + 영문 + 숫자 + 특수(`password-policy.ts`) |
| **계정 메일** | 12-11부터 늘 나간다(Resend `noreply@ntrp.me`, Supabase dev·prod 커스텀 SMTP — 설정 절차는 `docs/setup-and-release.md` §7.6. 꺼 두던 스위치 `AUTH_MAIL_ENABLED`는 운영 수신을 확인하고 걷었다). 메일로 하는 일은 셋: 비밀번호 찾기 폼 · 아이디 찾기의 [메일로 전체 아이디 받기] · 내 정보의 [이메일 변경](새 주소로 확인 메일). **메일은 한 종류**(Supabase의 재설정 메일) — 링크를 열면 `/reset-password`가 전체 아이디와 새 비밀번호 칸을 함께 보인다. 운영자 문의 주소는 `lib/auth/admin-contact.ts` |
| **재설정 세션** | `/reset-password`와 `resetPasswordAction`은 **재설정 링크로 들어온 세션만** 받는다(서명된 JWT `amr`에 메일 링크 검증 기록 `otp`가 30분 안 — `lib/auth/recovery-session.ts`·`recovery-guard.ts`. ⚠ `token_hash` 검증은 `recovery`가 아니라 `otp`로 기록된다, dev 실측). 평소 로그인 세션은 내 정보의 비밀번호 변경(현재 비밀번호 확인)으로 보낸다. 저장하면 모든 기기에서 로그아웃. 평소 [로그아웃]은 **이 기기만**(`scope: 'local'`, 착지는 랜딩), 내 정보의 비밀번호 변경은 **다른 기기만** 끊는다 |
| **탈퇴 회원** | `delete_my_account`(0115) — `users` 행은 익명화해 남기고(`deleted_at`, 이름 「탈퇴한 회원」 — 이 말은 이름·닉네임으로 쓸 수 없다) **로그인 계정은 지운다**. 같은 이메일·같은 소셜 계정으로 **다시 가입할 수 있고**(오너 결정 12-01) 새 계정이라 기록은 이어지지 않는다. 비밀번호 계정은 탈퇴할 때 현재 비밀번호를 받는다. 내가 연 매칭은 삭제(스코어 없음)되거나 모집 마감(스코어 있음)된다. 게임에는 스냅샷 이름 + `탈퇴` 배지(`DeletedBadge`), 랭킹 제외 |
| **소셜 provider** | 목록의 단일 출처는 `lib/auth/account-providers.ts`의 `SOCIAL_PROVIDERS`(버튼 · 액션의 허용 검사 · 문장용 이름. 순서 = 버튼 순서). 지금 켜진 것은 구글, **카카오는 `enabled: false`로 자리만**(ROADMAP 「카카오 붙이는 날」). 마크·브랜드색은 `components/auth/provider-marks.tsx`. 이메일을 주지 않는 계정의 자리 채움 주소(`@no-email.local`)는 화면에 「이메일 없음」(`isPlaceholderEmail`). 앱 안 브라우저(카카오톡 등)에서는 구글이 로그인을 막아 버튼 대신 안내를 그린다(`lib/auth/in-app-browser.ts`). **가입 이메일은 확인하지 않는다**(오너 12-11) — 그 대신 소셜 콜백이 **아이디(비밀번호) 계정에 붙은 소셜 로그인을 거절**한다(`isSocialOnPasswordAccount` → `/login?error=id_account`. 남의 이메일로 만든 아이디 계정에 그 이메일 주인의 구글 로그인이 자동으로 합쳐지는 구멍) |
| **`next`** | 로그인·가입 뒤 돌아갈 곳. 검사는 `lib/auth/safe-next.ts`의 `isSafeNext` 하나 — 내부 경로만(역슬래시·제어문자 거절 + 실제로 풀어 본 출처 확인). 손으로 `startsWith('/')`를 적지 않는다 |

## 코딩 규칙
- TypeScript strict, `any` 금지. named export만(Next 규약 파일 제외). 파일 kebab-case, 컴포넌트 PascalCase
- 컴포넌트는 100줄 안팎 — **150줄을 넘으면 나눈다**(몇 줄 넘는다고 쪼개 파일과 prop만 늘리지 않는다. 계산이 길면 `lib/`의 순수 함수로 뺀다). shadcn/ui 우선
- **화면 규칙은 `docs/design-system.md` 하나**(색·크기·글자·버튼·칸·칩·팝업·피드백·목록). 요약:
  - **색은 역할 이름만** — hex는 `globals.css`의 L1 팔레트(`--palette-*`)에만, 컴포넌트는 L2 역할(`primary`·`spot-solid`·`self`·`selected`·`win`…)·L3 도메인(`match-*`·`surface-*`·`tier-*`)만 쓴다. Tailwind 팔레트·`bg-[#hex]`·`dark:` 분기·`cat-N` 금지(`colors.test.ts`). 「내 것」은 `self`, 「고른 것」은 `selected`/`selected-solid` — 지금 값이 `primary`·`spot`과 같아도 바꿔 쓰지 않는다
  - **글자색 두 단계** — 기본(`text-foreground`) = 값, 보조(`text-muted-foreground`) = 값이 아닌 것. 위계는 굵기로, 알파·`opacity`로 흐리지 않는다
  - **손가락 누름 영역은 44px** — 작은 버튼·탭·세그먼트·칩은 보이는 크기를 키우지 않고 `TOUCH_Y`(`action-button-class.ts`, `pointer-coarse`)로 누름 영역만 넓힌다
  - **크기는 한 표**(`PRESS_HEIGHT`) — 버튼 xs 28 · sm 32(행·카드) · md 36(페이지 헤더) · lg 44(폼·팝업) · xl 56, 칸 lg 44 · md 36, 칩 micro 18 · chip 24 · sm 32(`chipClass`). 한 줄에 버튼 높이 하나
  - **글자는 자리가 단계를 정한다**(`TYPO`·`TYPO_SCALE`) — 페이지 h1 · 섹션 h3 · 카드·팝업 h4 · 표의 행 body2. 한 줄에 크기 하나
  - **팝업은 셋** — 확인 `ConfirmButton` · 짧은 입력 `AppDialog` · 메뉴. 버튼 줄은 주 행동 왼쪽 · 취소 오른쪽(`FormActions`와 같다). 네이티브 `confirm()` 금지
  - **피드백** — 화면이 그대로인 성공은 `notify.success`(토스트), 오류는 그 자리의 한 줄·`Notice`(토스트 금지), 페이지 이동이 따르면 알리지 않는다. 서버 액션은 `ActionResult`
- **회원을 넣는 두 모양**(`components/common/member-search`): **고르기**(체크 토글 + 고른 칩 — 초대처럼 보내기 전에 고르는 일, `MemberMultiPicker`) / **넣기**(줄 끝 [추가] → 「추가됨」, `MemberResultRow`의 `actionLabel` — 명단에 올리는 일, 경기 기록의 참가자). 넣은 사람은 **한 목록**에 같은 모양으로 보인다(넣는 방법이 여럿이어도 들어가는 곳은 하나)
- **성별 표시**: 이름 옆 '남'/'여' 글자 칩(`GenderChip` — micro 칩, 색 없음: 색에는 이미 종목·코트 자리의 뜻이 있다). 개인정보처리방침 2조가 다른 회원에게 보이는 항목으로 적는다. **포/백**: 보드의 복식 팀 칸은 첫 자리 = 포(듀스)·둘째 자리 = 백(애드), [⇄]로 바꾸고 저장하면 세트마다 `t1Ad = t2Ad = 2`
- **모바일 기준**: 입력 화면은 모달이 아니라 **전체 화면 페이지**로, 의미를 `title` 툴팁에 싣지 않는다. input은 16px(iOS 줌 방지). PC는 같은 화면을 넓게 — 본문은 `PageContainer`의 `max-w-7xl`(1280px)로 묶는다 — 목록·대시보드·가이드 화면은 모두 이 폭 하나(12-10, 홈·가이드도), 좁히는 것은 입력 폼(`max-w-2xl`)뿐 — **매칭 만들기·수정·게임 기록하기는 1280px 이상에서 두 단**(12-10, `FORM_PAGE_WIDE`·`FORM_TWO_COL`: 「정보 │ 누구와」, 게임 줄·버튼 줄은 `FORM_SPAN`으로 전폭). **사이드바는 1280px 미만에서 rail만 자리를 차지하고, 펼치면 본문 위에 겹쳐 뜬다**(본문을 밀면 목록의 자리가 896px 아래로 내려가 표가 카드로 접힌다 — `sidebar-context.tsx`). 셸 `<main>`은 스크롤 막대 자리를 늘 비운다(`scrollbar-gutter: stable`)
- **목록은 `DataList` 안에 한 줄에 하나**(다단 카드 그리드 금지). 놓인 자리가 넓으면(컨테이너 896px 이상, `@4xl:` container query) **열 제목이 있는 표**, 좁으면 카드로 접힌다 — 화면 폭이 아니라 자리의 폭을 본다. **표의 밀도는 `data-list.tsx` 한 곳**(`ROW_BOX` 행 56px · `ROW_PAD` 좌우 20px · `ROW_GRID` 칸 사이 16px · 좁은 자리의 2줄 줄 `ROW_COMPACT`)에서 읽고 행마다 손으로 적지 않는다. **`DataList compact`**(12-16 — 매칭 리스트·커뮤니티 글 목록)는 좁은 자리에서도 카드로 띄우지 않고 한 상자 안의 2줄 줄로 세운다. **`DataList table label`**은 행이 `role="row"`·`role="cell"`을 달 때만 켠다(그릇 `role="table"` + 이름, 칸은 `@4xl:row-start-1`로 한 줄에 묶고, 카드에서만 쓰는 감싸개는 `role="presentation"`). **열 최소 폭의 합 + 칸 사이 + 좌우 여백은 896px 안**이다 — 넘으면 896~합 사이 자리(맥 1024px 화면 = 912px)에서 마지막 칸이 잘린다(12-16 매칭 표 940px). `table-cols.test.ts`가 소스의 `@4xl:grid-cols-[…]`를 모두 센다. 행(`MatchCard`·`GameRow`·`MatchMemberRow`·랭킹 행)은 행마다 독립 grid라 **열 폭은 전부 고정값 또는 fr**(`auto`를 쓰면 행마다 칸이 어긋난다)이고, 열 제목 줄과 같은 열 상수(`MATCH_COLS`·`GAME_COLS`…)를 읽는다. 좁은 표에서 숨는 열은 칸과 열 제목에 **같은 범위 변형**을 건다. 같은 값이 줄마다 반복되면 열이 아니라 **묶음 머리 줄**로 올린다(경기 결과 — 일시·경기장·종목·구분은 `GameSessionBlock`의 머리가 한 번만 말한다). 카드 전용 장식(테두리·행동 줄 위 구분선)은 **`@max-4xl:`로만** 건다("걸었다가 지우는" 쌍 금지). 표의 행은 한 줄(메모는 칸 안에서 말줄임), 행동 칸은 세 칸 grid(확정 │ 수정 │ 삭제)라 버튼 수가 달라도 세로로 맞는다. **자식이 줄이 아니라 묶음이면 `DataList grouped`**(경기 결과·홈의 최근 경기) — 넓은 자리에서도 한 테두리로 붙이지 않고 묶음마다 카드로 띄우며, 열 제목 줄을 두지 않고(값이 스스로 뜻을 말한다), 묶음들을 가르는 이름표는 카드 밖의 `DataListGroupLabel`(월). 거르기는 주소가 상태인 **밑줄 탭 + 세그먼트 토글**(`LinkTabs`의 `trailing`에 `LinkSegments` — 화면을 가르는 한 축은 탭, 같은 목록을 거르는 축은 토글, 토글의 첫 칸이 축 이름 「종목 전체」)
- 순수 규칙은 `lib/`의 순수 함수 + vitest. 앱 술어는 DB RPC 가드의 거울
- ⚠ 한 이벤트에서 같은 state를 두 번 고칠 수 있는 자리는 **함수형 갱신**(`prev => …`)으로 — 뒤의 갱신이 앞의 것을 덮어 지운다
- ⚠ **`(main)` 안의 `notFound()`는 HTTP 200이다** — `(main)/loading.tsx`가 스트리밍을 먼저 시작해 상태 코드가 정해진 뒤라 404 화면만 그려진다(noindex는 붙는다). 늦은 `redirect()`도 클라이언트 이동이 된다. 상태 코드가 중요하면 미들웨어에서 막는다 — `/admin*`은 `lib/supabase/middleware.ts`가 관리자가 아니면 진짜 404로 rewrite한다. `/games/[id]/edit`·`/profile/[userId]`의 404는 200인 채로 둔다(로그인 뒤 화면 + noindex)
- ⚠ **스크롤 그릇에 `items-center`·`justify-center`를 직접 걸지 않는다** — 내용이 그릇보다 길면 위쪽이 스크롤로도 닿지 않는다. 스크롤 그릇 안에 `min-h-full` 가운데 정렬 그릇을 따로 둔다. **사용자가 적은 글(제목·메모)에는 `break-keep`과 `wrap-anywhere`를 함께** — 공백 없는 긴 글이 화면을 가로로 넘긴다. 기기별 점검 기록은 `docs/e2e/responsive-audit-2026-12.md`
- ⚠ **스크롤 그릇(`overflow-y-auto`)에는 `relative`를 함께** — 문서(페이지 전체)는 스크롤되지 않고 `<main>`만 스크롤한다. 그릇이 `static`이면 안의 `sr-only`(= `position: absolute`)가 `<body>`를 기준으로 잡혀 문서 높이를 늘리고, 페이지 전체가 스크롤되어 헤더가 화면 밖으로 밀린다. 확인은 `documentElement.scrollHeight === innerHeight`(`docs/e2e/rebuild-scenarios.md` H15)
- ⚠ **서버 오류 뒤에도 남아야 하는 칸은 controlled로** — React 19는 form action이 끝나면 uncontrolled 칸을 리셋한다(로그인 실패에 아이디가 지워졌다, 12-01). 비밀번호 칸은 `PasswordField`(보기 토글), 폼의 오류 한 줄은 `FormError`. ⚠ **controlled checkbox·radio도 리셋된다** — DOM의 기본값은 처음 그릴 때의 `checked`라 reset이 그리로 돌리고, state는 그대로라 React가 다시 맞추지 않는다(가입 동의 체크가 서버 거절 뒤 풀렸다, 12-15). `<form action>` 안의 체크는 결과마다 다시 맞춘다(`ConsentCheckbox` 참고)
- ⚠ **`globals.css`(토큰)를 고치면 dev 서버를 다시 띄운다** — 떠 있던 dev 서버가 12-11 `--holiday`를 반영하지 못해 로컬 달력의 빨간날이 칠해지지 않았다(운영은 정상, 12-15 E2E). E2E 0단계가 내준 CSS에 최근 토큰이 있는지 본다
- ⚠ **서버 액션의 `redirect()`를 라우트 핸들러 주소로 보내지 않는다** — 클라이언트 내비게이션이라 핸들러의 307을 따라가 화면은 바뀌는데 주소창에는 핸들러 주소가 남는다(새로 그리면 핸들러가 다시 돈다). 로그인·가입 뒤의 초대 링크 착지는 액션이 직접 참가시키고 매칭 주소로 보낸다(`lib/matches/invite-landing.ts`)
- Supabase: 읽기는 Server Component, 쓰기는 Server Action → RPC. `service_role`은 `lib/supabase/admin.ts`로만 — 쓰는 곳은 셋: ① 방금 성공한 쓰기의 뒷정리(레이팅 캐시) ② 로그인 전 조회(`lib/auth/server-lookup.ts` — service_role 전용 RPC만 `.rpc()`로, `.from()` 금지) ③ 웹 푸시 발송(`lib/notifications/push-send.ts` — 같은 규칙). 정책식의 `auth.uid()`는 `(select auth.uid())`. pg_cron 잡은 `cron.unschedule` 선행. RLS/RPC 검증은 롤백 스모크(`set_config('request.jwt.claims', …)`)

## 자주 쓰는 커맨드
```bash
npm run check          # 타입(tsconfig.check.json) · 린트 · 테스트(지킴이 포함) — push 전 훅과 Vercel 빌드가 같은 검사를 돈다
npm run dev · npm run build · npm run docs:html(setup-and-release.md → .html) · npm run db:backfill-personal-ntrp
npm run db:reset-dev   # dev 초기화만(계정 53개). 그 뒤 scripts/seed-dev.sql 실행 → npm run db:backfill-personal-ntrp 를 따로 돌린다. dev 서버가 도는 동안 build를 돌리지 않는다(dev 서버가 깨진다)
```

## 절대 하지 말 것
- `any`, default export, `console.log` 커밋, `components/ui/` 직접 수정, 환경변수 하드코딩, `NEXT_PUBLIC_`에 비밀값
- 테이블 직접 INSERT/UPDATE/DELETE(쓰기는 RPC), 게임을 쓰는 문을 늘리기(직접 = `record_game`, 매칭 = `save_match_games` — 선수 검증은 `insert_game_players` 하나), 한 줄에 스코어를 둘 이상 담기(한 게임 = 한 줄)
- **prod**에 `execute_sql`로 데이터 쓰기·E2E·시드. 히스토리 밖 DDL
- 지킴이에 막힌 것을 넘기기 — `git push --no-verify` · `eslint-disable` · 테스트의 예외 표 늘리기 · 지킴이 테스트를 지우거나 약하게 고치기. 규칙이 틀렸으면 **오너에게 묻는다**(아래 「규칙 지킴이」)
- 확인·승인·수락처럼 **기다리게 하는 단계**를 더 늘리기(공개 매칭 참가 승인은 오너가 정한 예외), 매칭 상태를 셋 이상으로 늘리기 — 오너가 걷어낸 복잡도다(되살릴 근거가 생기면 먼저 묻는다)

## 작업 완료 후 체크리스트
- [ ] `npm run check` 통과 + `npm run build`(dev 서버가 돌고 있으면 작업 트리 사본에서). push 전 훅이 check를 다시 돌리고, Vercel은 lint · test · build를 통과한 커밋만 배포한다
- [ ] **바꾼 것에 따라 함께 고칠 문서**(지킴이가 일부를 잡지만 문장의 뜻까지는 못 본다):

  | 바꾼 것 | 함께 고칠 것 |
  |---|---|
  | 화면 · 버튼 이름 · 조건(기간·개수) | `docs/screens.md`의 그 화면 줄 · `lib/guide/content.ts` · 공지 초안(`docs/notices/`) |
  | 흐름(사용자가 누르는 순서) | `docs/e2e/rebuild-scenarios.md`의 시나리오를 돌리고 `runs.md`에 한 줄 |
  | DB(마이그레이션) | 롤백 스모크 → dev 적용 → `types/supabase.generated.ts` 재생성(nullable은 `supabase.ts`의 표) → `supabase/history` → `docs/db-rpc.md` · 이 문서의 DB 표 |
  | 알림 타입 · 받는 사람 · 휴대폰 여부 | `lib/notifications/labels.ts` · `visuals.ts` · `push.ts` ↔ DB · `docs/notifications.md` · 공지 초안 |
  | 화면 규칙(토큰 · 공통 컴포넌트) | `docs/design-system.md` — 새 규칙이면 지킴이도 더한다 |
  | 세팅 · 배포 절차 | `docs/setup-and-release.md` → `npm run docs:html` |
  | 릴리스 | `ROADMAP.md`의 절 제목(「다음 릴리스」 → 「…로 나갔다」) · 이 문서의 「다음 할 일」 |
- [ ] git commit (conventional commits) — **`dev` 브랜치에서**

## 규칙 지킴이
**규칙은 사람·세션의 기억에 맡기지 않는다**(12-17 오너 결정 — 12-16 하루에 표 폭 · 150줄 · 「님」 · 링크 토큰 · 생성 타입 · 문서 숫자가 새어 나갔다). 문장으로만 있는 규칙을 더하면 지킴이도 더한다. 실패 메시지는 어느 규칙 · 어느 문서인지 말한다.

| 어디서 | 무엇을 막나 |
|---|---|
| `eslint.config.mjs` | `console.log` · default export(Next 규약 파일 밖) · 테이블 직접 쓰기(`users` 본인 UPDATE만 예외) · `users`의 `select('*')` · `confirm()` · service_role import(세 파일 밖) · `ui/button`·`ui/badge`·`sonner` · `any` · 쓰이지 않는 `eslint-disable` |
| `src/lib/guards/code-rules.test.ts` | 150줄 넘는 컴포넌트 · 손으로 붙인 「님」 · 밑줄 링크 클래스 · HTML 요소의 정적 `title` · 기준 상자 없는 스크롤 그릇 · 제어 문자 · 비밀값 모양 · 지킴이 규칙을 끄는 `eslint-disable` · `startsWith('/')` · root canonical |
| `src/lib/guards/docs-sync.test.ts` | 화면 주소 ↔ `screens.md` · 앱이 부르는 RPC ↔ `db-rpc.md` · 테이블 ↔ DB 표·개수 · 알림 타입 ↔ `notifications.md` · 문서의 「N종」 · 문서가 가리키는 파일 · 문서의 `[버튼]` · HTML 사본 |
| `src/lib/guards/db-rules.test.ts` | 새 함수의 `revoke … from public` · `set search_path` · 정책의 `(select auth.uid())` · 생성 타입 누락 · `supabase/history` 사본 누락 |
| 화면 규칙 테스트(색 · 글자 · 칩 · 버튼 · 칸 · 표 열 폭 · 이모지) | `docs/design-system.md` 「강제」 표 |
| 문(門) | **push 전 훅** `.githooks/pre-push`(= `npm run check`, `npm install`의 `prepare`가 켠다) · **Vercel 빌드** `vercel.json`의 `buildCommand`(lint · test · build — 실패한 커밋은 배포되지 않고 직전 배포가 그대로 서비스된다) |

예외는 그 테스트 파일 안의 표에 **이유와 함께** 둔다. 막히면 규칙을 따르고, 규칙이 틀렸다고 생각되면 넘기지 말고 오너에게 묻는다.

## 다음 할 일
`ROADMAP.md`가 정본이다(단계 P0~P8 · 오너 결정 · 후보 · 릴리스 기록). 지금 맨 앞:
1. **다음 릴리스(아직 dev에만)** — 12-16 오후 작업(모바일 2줄 목록 · 표 역할·글자 링크 누름 영역 · Pretendard dynamic subset · robots·sitemap·보안 헤더 · 열리지 않는 초대 링크 화면 · 날짜 표기 · 하단 기록 탭 라이브 표시 · **0137** 알림 조건 — 경기 종료 1시간 뒤·개인 기록·매칭 첫 스코어) + 12-16 밤 보완(로그인 회원의 초대 실패 화면 · 매칭 표 1024px 넘침 · 「님」 한 번 · 보호 경로 한 벌 · canonical) + **12-17 규칙 지킴이**(린트 · 지킴이 테스트 · push 전 훅 · Vercel 빌드 게이트 — 배포 검사가 처음 도는 릴리스라 프리뷰 빌드 로그에서 lint · test 단계를 먼저 본다). **0137은 더하기만 하는 변경이라 prod DB 먼저** → `main` 병합(`docs/setup-and-release.md` 6장)
2. **12-16 릴리스까지 운영에 나갔다**(`main` = ce13512, prod 0129 기록 복구 + 0130~0136 — 비회원 자리 승계 · 매칭 자동 확정 종료 + 24시간 고정 · 빠진 사람의 예정 게임 삭제 · 알림 「매칭 변경」·「경기 종료」 + 매칭룸 알림 경고 · 이름 「닉네임(김*수)」 전면 · 12-15 E2E 결함(보호 칸 넷 · 쪽지 하루 한도 문구 등) · 약관·방침 시행 12-16). 남은 것: **오너 공지**(`docs/notices/2026-12-guest-claim.md`) · 운영 화면 확인. 그 앞: 12-15 2차(3f69265 — 휴대폰 알림 · 앱 설치 · 하단 탭 다섯) · 12-14(eec5edf) · 12-13(6279e8d, prod 0128 — 커뮤니티 · 쪽지 · 차단 · 신고) · 12-11 4차(4f98a46)
3. **정리 계획(12-11 점검)은 끝났다** — 메일 스위치의 꺼짐 분기를 걷었고 DB 잔재 `close_match_settlement`는 0124로 지웠다
4. **오너의 일**: 실서비스에서 댓글·정산 눌러 보기 · 실기기 사파리의 `Load failed` 확인
5. **커뮤니티 + 쪽지(12-12 순서 변경 — P7을 먼저)** — 12-13에 단계 A~D의 코드 · dev DB(0125~0128) · E2E(C·T·S) · 가이드 · 문서 · 시드까지 끝났고 **12-13에 운영에 나갔다**(글쓰기 한 장 · 이름 메뉴 포함. 약관·방침은 오너가 초안 그대로 확정). 남은 것: 오너가 운영에서 글쓰기 · 쪽지 · 신고 관리를 눌러 보기. 오너 결정 표는 `ROADMAP.md`
6. 그 뒤: **P4의 남은 것**(이용 제한 · 약관 재동의 · 대화 모델의 매칭·클럽 갈래 · Realtime) → **P5 매칭룸 대화** → P6(쪽지에 실시간 얹기) → P8 클럽(추후 오픈)
