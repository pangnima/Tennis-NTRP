/**
 * **클럽(P8)의 오픈 스위치** — 오너 결정 12-24: 환경 스위치로 닫아 두고, 다 지은 뒤 한 번에 연다.
 *
 * `NEXT_PUBLIC_CLUBS_OPEN=1`인 배포에서만 클럽이 열린다(로컬 · Vercel Preview). 운영은 이 값이 없어 지금까지와 같다:
 *   · `/clubs/*`는 랜딩으로 돌아간다(`next.config.ts`의 옛 리다이렉트가 그대로 남는다)
 *   · 사이드바 · 서랍에 「클럽」 메뉴가 없다(`lib/nav-items.ts`)
 *   · 클럽의 서버 액션은 거절한다(`lib/actions/clubs.ts` — 화면만 숨기면 액션은 열려 있다)
 *   · 매칭 만들기의 `?club=` · 글쓰기의 `?club=`는 없는 것으로 본다
 * DB는 스위치와 따로 닫혀 있다 — 오픈 전의 `create_club`은 관리자만 부를 수 있다(0151).
 *
 * `NEXT_PUBLIC_` 값은 빌드할 때 코드에 박힌다 — 바꾸면 다시 배포해야 한다. 비밀값이 아니다.
 */
export const CLUBS_OPEN = process.env.NEXT_PUBLIC_CLUBS_OPEN === '1'
