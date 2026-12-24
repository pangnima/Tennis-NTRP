-- 20261224003427 0148_write_once
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0148 글 · 댓글 · 답글 · 쪽지의 중복 제출 방지 (12-24)
--
-- 왜: 0145가 직접 기록에 한 것과 같은 일이다 — 저장은 됐는데 응답만 끊기면 화면은 「연결이 끊겨 처리하지 못했습니다. 다시 눌러 주세요」를
--     보이고, 그대로 다시 누르면 같은 글 · 댓글 · 쪽지가 한 번 더 들어갔다(상대에게 알림도 두 번).
-- 결정: 폼이 **요청 키**를 함께 보낸다. 같은 회원의 같은 키는 한 번만 저장하고, 두 번째부터는 처음에 만든 것의 id를 그대로 돌려준다.
--       키는 서버가 답하면(성공이든 거절이든) 폼이 버린다 — 같은 글자의 댓글을 일부러 두 번 다는 것은 막지 않는다. 연결이 끊겼을 때만 같은 키로 다시 온다.
--       기존 함수(`create_post` 등)는 그대로 둔다(떠 있는 옛 앱이 부른다 · 더하기만 하는 변경). 새 함수는 그 함수를 부르는 얇은 겉이다 —
--       자격 · 검증 · 알림은 한 곳 그대로다. 키 테이블은 0145의 `request_keys`를 함께 쓴다.

-- ─── 1. 키 잡기(내부) — 처음이면 null, 이미 쓴 키면 처음의 결과 ───────────────
create or replace function public.claim_request_key(p_request_key text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_key text := btrim(coalesce(p_request_key, ''));
    v_claimed integer;
    v_result jsonb;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if char_length(v_key) not between 8 and 64 then raise exception 'invalid_request_key'; end if;
    delete from public.request_keys where user_id = v_uid and created_at < now() - interval '1 day';
    -- 같은 키의 요청이 동시에 오면 뒤의 것은 앞의 트랜잭션이 끝날 때까지 여기서 기다린다
    insert into public.request_keys (user_id, key) values (v_uid, v_key) on conflict do nothing;
    get diagnostics v_claimed = row_count;
    if v_claimed > 0 then return null; end if;
    select k.result into v_result from public.request_keys k where k.user_id = v_uid and k.key = v_key;
    return coalesce(v_result, '{}'::jsonb);
end;
$$;
revoke all on function public.claim_request_key(text) from public, anon, authenticated;

create or replace function public.keep_request_result(p_request_key text, p_id uuid)
returns void
language sql volatile security definer
set search_path = public
as $$
    update public.request_keys set result = jsonb_build_object('id', p_id)
    where user_id = auth.uid() and key = btrim(p_request_key);
$$;
revoke all on function public.keep_request_result(text, uuid) from public, anon, authenticated;

-- ─── 2. 겉 다섯 — 키를 잡고 → 본래 함수를 부르고 → id를 적어 둔다 ────────────
-- 본래 함수가 raise하면 잡은 키도 함께 되돌려진다(같은 키로 고쳐 다시 보낼 수 있다)
create or replace function public.create_post_once(
    p_request_key text, p_category text, p_title text, p_body text, p_match_id uuid default null, p_password text default null
)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.create_post(p_category, p_title, p_body, p_match_id, p_password);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.create_post_once(text, text, text, text, uuid, text) from public, anon;
grant execute on function public.create_post_once(text, text, text, text, uuid, text) to authenticated;

create or replace function public.add_post_comment_once(p_request_key text, p_post_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.add_post_comment(p_post_id, p_body);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.add_post_comment_once(text, uuid, text) from public, anon;
grant execute on function public.add_post_comment_once(text, uuid, text) to authenticated;

create or replace function public.add_post_reply_once(p_request_key text, p_parent_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.add_post_reply(p_parent_id, p_body);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.add_post_reply_once(text, uuid, text) from public, anon;
grant execute on function public.add_post_reply_once(text, uuid, text) to authenticated;

create or replace function public.add_match_comment_once(p_request_key text, p_match_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.add_match_comment(p_match_id, p_body);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.add_match_comment_once(text, uuid, text) from public, anon;
grant execute on function public.add_match_comment_once(text, uuid, text) to authenticated;

create or replace function public.send_message_once(p_request_key text, p_to uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.send_message(p_to, p_body);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.send_message_once(text, uuid, text) from public, anon;
grant execute on function public.send_message_once(text, uuid, text) to authenticated;

