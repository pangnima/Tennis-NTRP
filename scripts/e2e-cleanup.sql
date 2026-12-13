-- E2E 정리 SQL — 테스트 서버(dev, xiwwbgltkbvxdzxxxoba)에서만 돌린다. prod에서는 절대 실행하지 않는다.
-- 실행: Supabase MCP `execute_sql`에 이 파일 전체를 그대로 보낸다(한 트랜잭션). 마지막 SELECT가 전부 0이어야 한다.
--
-- 태그 규약(docs/e2e/README.md): E2E가 만드는 매칭은 코트명 'E2E-%', 매칭 없는 게임은 메모 'E2E-%' 또는 코트명 'E2E-%',
-- 신규 계정은 이메일 '%@e2e.test'. 게임이 있는 매칭은 delete_match RPC가 막으므로(전적 보호) 여기서 SQL로 지운다.

begin;

create temp table e2e_matches on commit drop as
  select id from public.matches where court_name like 'E2E-%';

-- 수정 기록(game_edits)은 game_id에 FK가 없어 게임을 지워도 남는다 — 게임보다 먼저, 그리고 코트명 태그로도 지운다.
-- 그래서 매칭 없는 직접 기록도 **코트명**에 `E2E-…` 태그를 단다(메모만 달면 지워진 게임의 기록은 못 찾는다)
delete from public.game_edits
 where game_id in (select id from public.games where match_id in (select id from e2e_matches) or notes like 'E2E-%' or court_name like 'E2E-%')
    or court_name like 'E2E-%';

-- 매칭 없는 게임의 알림(기록·수정)은 match_id가 없어 아래 매칭 기준 삭제에 안 걸린다 — game_id로 먼저
delete from public.notifications
 where game_id in (select id from public.games where notes like 'E2E-%' or court_name like 'E2E-%');

-- 게임 먼저(games.match_id FK가 매칭 삭제를 막는다). game_players는 cascade
delete from public.games
 where match_id in (select id from e2e_matches) or notes like 'E2E-%' or court_name like 'E2E-%';
delete from public.notifications where match_id in (select id from e2e_matches);
delete from public.matches where id in (select id from e2e_matches);   -- match_members·match_secrets cascade

-- 관리자 코트명 정리(M1j)가 만든 공식 코트 — 별칭은 cascade
delete from public.courts where name like 'E2E-%';

-- 커뮤니티 · 쪽지 · 신고(0125~0128) — 태그: 글 제목 'E2E%', 쪽지 본문에 'E2E'(초안으로 보낸 「E2E …」 포함).
-- 글의 본문·댓글·비밀번호·연 사람은 cascade. 대화는 **모든 쪽지가 E2E인 것만** 통째로 지운다(쪽지·읽음 cascade)
create temp table e2e_posts on commit drop as
  select id from public.posts where title like 'E2E%';
create temp table e2e_conversations on commit drop as
  select c.id from public.conversations c
   where exists (select 1 from public.messages m where m.conversation_id = c.id)
     and not exists (select 1 from public.messages m where m.conversation_id = c.id and m.body not like '%E2E%');
delete from public.reports
 where (target_kind = 'post' and target_id in (select id from e2e_posts))
    or (target_kind = 'post_comment' and target_id in (select id from public.post_comments where post_id in (select id from e2e_posts)))
    or (target_kind = 'message' and target_id in (select id from public.messages where conversation_id in (select id from e2e_conversations)))
    or snapshot->>'title' like 'E2E%' or snapshot->>'body' like '%E2E%' or note like 'E2E%';
delete from public.notifications
 where dedupe_key in (select 'post_commented:' || id from e2e_posts)
    or dedupe_key in (select 'message_received:' || id from e2e_conversations);
delete from public.posts where id in (select id from e2e_posts);
delete from public.conversations where id in (select id from e2e_conversations);

-- 신규 가입 계정(탈퇴 시나리오용) — public.users와 auth.users 둘 다.
-- 아직 탈퇴하지 않은 계정은 auth.users의 이메일로 잡는다 — public.users.email은 탈퇴하면 deleted+<uid>@deleted.local로 바뀐다.
-- 탈퇴한 계정은 0115부터 auth.users 행이 지워져 이메일로 못 찾는다 → 「탈퇴했고 auth 행이 없는」 public.users 행을 함께 잡는다.
-- dev의 시드 계정 53개는 탈퇴 행이 없으므로(12-09 확인) 이 조건에 걸리는 것은 E2E가 남긴 탈퇴 계정뿐이다
create temp table e2e_users on commit drop as
  select id from auth.users where email like '%@e2e.test'
  union
  select u.id from public.users u where u.deleted_at is not null and not exists (select 1 from auth.users a where a.id = u.id);
delete from public.notifications where user_id in (select id from e2e_users);
delete from public.users where id in (select id from e2e_users);
delete from auth.users where id in (select id from e2e_users);

commit;

select
  (select count(*) from public.matches where court_name like 'E2E-%') as matches,
  (select count(*) from public.games where notes like 'E2E-%' or court_name like 'E2E-%') as games,
  (select count(*) from public.courts where name like 'E2E-%') as courts,
  (select count(*) from public.posts where title like 'E2E%') as posts,
  (select count(*) from public.messages where body like '%E2E%') as messages,
  (select count(*) from public.reports where snapshot->>'title' like 'E2E%' or snapshot->>'body' like '%E2E%') as reports,
  (select count(*) from auth.users where email like '%@e2e.test') as users,
  (select count(*) from public.users u where u.deleted_at is not null and not exists (select 1 from auth.users a where a.id = u.id)) as withdrawn_users;
