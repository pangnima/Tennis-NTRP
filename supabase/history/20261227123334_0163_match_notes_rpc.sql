-- 20261227123334 0163_match_notes_rpc
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-27
-- 0163 매칭 메모는 볼 수 있는 사람만 — 읽는 문 (12-27)
--
-- 왜: 매칭의 행은 로그인 회원 누구나 읽는다(0099 — 비공개 매칭도 목록에 자물쇠로 선다: 제목 · 일시 · 코트는 일부러 보인다).
--     그런데 행에는 **메모(`notes`)**도 들어 있다 — 호스트가 참가자에게 남기는 글(주차 · 준비물 · 연락 방법)이다.
--     화면은 비공개 매칭의 메모를 참가 전에는 그리지 않지만(`hideNotes`), 값은 응답에 실려 브라우저까지 간다.
--     「클럽 회원만」이 아닌 한 어떤 회원이든 API로 남의 비공개 매칭의 메모를 읽을 수 있었다.
-- 결정(오너 12-27 — 「보완해서 진행」): **메모 한 칸만 닫는다.** 행 정책(`matches_select`)은 그대로다 — 자물쇠 카드 · 커뮤니티의
--     붙인 매칭 · 쪽지 초안 · 경기 결과 머리가 모두 행을 읽는다. 닫는 방법은 `users`(0110) · `club_members`(0159)와 같은 컬럼 권한이고,
--     그 **좁히기는 0164**가 한다(앱이 메모를 이 함수로 읽게 된 뒤에 — 먼저 좁히면 떠 있는 옛 앱의 `select *`가 깨진다).
--     이 파일은 그 앞의 **더하기**다: 메모를 읽는 문 하나.
--   · 메모가 보이는 사람 = 명단 · 게임이 보이는 사람과 같다(`can_see_match` — 참가자 ∨ (공개 ∧ (「클럽 회원만」 아님 ∨ 클럽 회원))).
--   · 메모가 없는 매칭은 돌려주지 않는다. 한 번에 200건까지(앱이 나눠 부른다).
--   · 로그인한 회원에게만 준다(실행 권한도 authenticated뿐이다 — 공개 매칭의 `can_see_match`는 로그인을 보지 않아 한 줄 더 건다).
--
-- 더하기만 하는 변경이다(prod DB 먼저).

create or replace function public.get_match_notes(p_match_ids uuid[])
returns table (match_id uuid, notes text)
language sql stable security definer
set search_path = public
as $$
    select m.id, m.notes
    from public.matches m
    where (select auth.uid()) is not null
      and m.id = any (p_match_ids[1:200])
      and m.notes is not null
      and public.can_see_match(m.id);
$$;

revoke execute on function public.get_match_notes(uuid[]) from public, anon;
grant execute on function public.get_match_notes(uuid[]) to authenticated;
