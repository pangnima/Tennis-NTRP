# 알림 목록 — 언제 · 누구에게 · 휴대폰으로도

> 알림 19종이 **어떤 상황에서 누구에게 가는지** 한 표로 모은다(12-15 dev DB 함수에서 뽑았다 — 0135 기준).
> 나중에 만들 **알림 설정 화면**(스위치 켜기/끄기)은 이 표의 「묶음」을 기준으로 삼는다(ROADMAP 후보).
> 단일 출처는 코드다: 문구 `src/lib/notifications/labels.ts` · 그림 `visuals.ts` · 휴대폰 대상 `push.ts`의 `PUSH_TYPES` ↔ DB `is_push_type` ·
> 보내는 곳은 DB 함수 안의 `send_notifications(…)` 호출. **타입을 더하거나 받는 사람을 바꾸면 이 문서도 함께 고친다.**

## 공통 규칙

- **그 일을 한 사람 본인은 받지 않는다**(`send_notifications`의 `p_actor` 제외). 탈퇴한 회원도 받지 않는다(`is_active_member`).
- **비회원은 받지 않는다** — 계정이 없다.
- **문구의 이름은 「닉네임(김*수)」**(12-15 밤 — 이름 표기 규칙). 행위자는 `actor_user_id`의 **지금 라벨**로 바꿔 그린다(`lib/notifications/actor-label.ts` `withActorLabel` — payload의 `actorName`은 넣을 때의 실명·닉네임 스냅샷이라 그대로 내보내지 않는다, 모르면 가린다). 목록·종(클라이언트로 가는 값)·**휴대폰 알림(잠금 화면)** 모두 같다. 쓰이지 않던 `payload.hostName`(실명)은 빼고 보낸다. 비회원 이름(`guestName`·`claimedGuest`)은 그대로.
- 모든 알림은 **알림 목록**(헤더의 종 · `/me/notifications`)에 쌓인다. 「휴대폰」 ✓인 13종은 알림을 켠 기기로도 울린다(웹 푸시, 0129).
- 「반복」이 빈칸이면 일이 생길 때마다 한 건이다. **매칭마다 1번**은 한 번 보내면 다시 보내지 않는다(멱등 키). **안 읽은 1건**은 읽기 전까지 한 줄로 묶이고, 읽은 뒤 새 일이 생기면 다시 한 건이다.
- 누르면 가는 곳: 매칭 알림은 그 매칭(댓글은 `#comments` · 정산은 `#settlement`), 글 댓글은 그 글의 댓글 자리, 쪽지는 보낸 사람과의 대화, 매칭 없는 경기 기록은 `/games`(`notificationHref`).
- 휴대폰 알림의 글자는 목록과 같다. 쪽지 본문은 싣지 않는다. 앱 아이콘 숫자 뱃지는 없다.

## 19종

| 묶음(설정 화면 후보) | 타입 · 제목 | 언제 | 받는 사람 | 휴대폰 | 반복 | 보내는 곳(DB) |
|---|---|---|---|---|---|---|
| 참가 신청 | `match_applied` 참가 신청 | 공개 매칭에 [참가 신청] | 호스트 | ✓ | | `apply_match` |
| | `match_approved` 참가 확정 | 호스트가 [승인] | 신청자 | ✓ | | `decide_application` |
| | `match_declined` 참가 신청 거절·취소 | 호스트가 [거절] · [모집 마감](`reason: closed`) · 비공개로 전환(`reason: private`) | 대기 중이던 신청자 | ✓ | | `decide_application` · `clear_match_applications`(`set_match_closed`·`update_match`) |
| 명단 | `match_added` 매칭에 초대됐습니다 | 호스트가 회원을 초대(매칭 만들 때 고른 회원 · 참가자 표의 [회원 초대]) | 초대된 회원 | ✓ | | `create_match` · `add_match_members` |
| | `match_removed` 매칭에서 빠졌습니다 | 호스트가 [내보내기] | 내보내진 회원 | ✓ | | `remove_match_member` |
| | `match_joined` 새 참가자 | 회원이 초대 링크·비밀번호로 입장 · 참가자가 비회원 추가(`guestName`) · 비회원이 초대 링크로 등록(`viaLink`) · 회원이 비회원 자리 승계(`claimedGuest`) | 호스트 | | | `join_match` · `add_match_guest` · `join_match_as_guest` · `claim_match_guest` |
| | `match_left` 참가자 나감 | 회원이 [나가기] · 초대 링크로 등록한 비회원이 본인 [참가 취소](`guestName`) | 호스트 | | | `leave_match` · `leave_match_as_guest` |
| 일정 | `match_updated` 매칭 변경 **(0135)** | 호스트가 일시·길이(`changed: when`)나 코트 이름·번호(`court`)를 바꿈 | 참가 회원 | ✓ | | `update_match` |
| | `match_tomorrow` 내일 매칭 | 전날 20시 이후 점검(30분 주기) · 확정 전 | 참가 회원 전원(호스트 포함) | ✓ | 매칭마다 1번 | `run_match_jobs` |
| | `match_ended` 경기 종료 **(0135)** | 경기가 끝난 뒤 첫 점검(30분 안) · 확정 전 — 자동 확정 시각(종료 + 24시간)을 알린다 | 참가 회원 전원(호스트 포함) | ✓ | 매칭마다 1번 | `run_match_jobs` |
| | `match_deleted` 매칭 삭제 | 호스트가 [매칭 삭제] | 참가 회원 | ✓ | | `delete_match` |
| 확정·정산 | `match_confirmed` 매칭 확정 | 호스트가 [최종 확정] · 자동 확정(경기 종료 + 24시간, 스코어 있는 게임이 있을 때 — `auto`) | 참가 회원(자동이면 호스트 포함) | | | `set_match_confirmed` · `run_match_jobs` |
| | `match_settlement` 정산 시작 · 정산 완료 | 호스트가 [정산 시작](`event: started`) · 받는 사람이 그 회원을 [정산 완료]로 표시(`event: paid`) | 시작 = 다른 참가 회원 · 완료 = 표시된 회원 | ✓ | | `start_match_settlement` · `set_match_payment` |
| 댓글 | `match_commented` 새 댓글 | 매칭에 댓글 | 다른 참가 회원 | ✓ | 매칭마다 안 읽은 1건 | `add_match_comment` |
| | `post_commented` 내 글에 새 댓글 | 내 글에 댓글 | 글쓴이 | ✓ | 글마다 안 읽은 1건 | `add_post_comment` |
| 쪽지 | `message_received` 새 쪽지 | 쪽지가 옴 | 받는 사람 | ✓ | 대화마다 안 읽은 1건 | `send_message` |
| 경기 기록 | `game_recorded` 경기가 기록됐습니다 | 매칭 없이 직접 기록 저장 · 매칭 보드에 처음 스코어가 들어감 | 직접 기록 = 그 경기의 다른 회원 · 매칭 = 참가 회원 | | | `record_game` · `save_match_games` |
| | `game_updated` 경기가 수정됐습니다 | 직접 기록 = 게임 수정 · 매칭 보드 = 스코어가 있던 게임의 **스코어**를 바꾸거나 그 게임을 지움(선수만 바꾼 것은 수정 기록에만 남는다) | 직접 기록 = 그 게임의 회원 · 매칭 = 참가 회원 | | | `update_game` · `save_match_games` |
| | `game_deleted` 경기가 삭제됐습니다 | 매칭 없이 기록한 게임을 삭제 | 그 게임의 회원 | | | `delete_game` |

## 알림이 없는 일 (지금)

알림 설정 화면이나 다음 알림을 정할 때 참고한다. 일부러 알리지 않는 것은 그렇게 적었다.

- **경기 시작으로 대기 중 신청이 사라질 때** — 신청자에게 알림이 없다(`run_match_jobs`가 조용히 지운다).
- **매칭의 제목·메모·비용·정원·공개 여부 변경** — 「매칭 변경」은 일시·코트만 알린다.
- **날짜를 옮긴 뒤의 「내일 매칭」·「경기 종료」** — 매칭마다 1번이라 이미 받았으면 다시 오지 않는다(보완 후보).
- **정산 금액 변경 · 정산 완료 취소** — 매칭 댓글에 자동 댓글만 남는다.
- **빠진 사람이 든 예정 게임 삭제**(0134) · 예정 대진의 변경 · 비회원 명단 변동(호스트가 넣고 뺀 것) — 기록이 아니라 알리지 않는다.
- **매칭 보드에서 스코어 게임의 선수만 바꾼 것** — 수정 기록(`game_edits`)에는 남지만 알림은 없다.
- **새 글 · 공지 · 신고 처리 결과** — 알림이 없다.
- **차단** — 일부러 알리지 않는다(차단 사실이 드러나지 않게).

## 휴대폰으로 울리지 않는 6종의 이유

경기 기록·수정·삭제 · 새 참가자 · 참가자 나감 · 매칭 확정은 **알림 목록에만** 남는다(오너 결정 12-14). 코트에서 함께 있을 때 생기는 일이라, 함께 친 사람이 많으면 하루에 여러 번 울려 알림을 끄게 만든다.
