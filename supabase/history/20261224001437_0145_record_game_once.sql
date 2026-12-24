-- 20261224001437 0145_record_game_once
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0145 직접 기록의 중복 저장 방지 (12-24)
--
-- 왜: [경기 저장]이 서버에는 닿아 저장됐는데 응답이 돌아오다 끊기면 화면은 「연결이 끊겨 처리하지 못했습니다. 다시 눌러 주세요」를
--     보인다. 그대로 다시 누르면 `record_game`이 같은 게임들을 한 번 더 넣었다 — 참가 회원 전원의 전적 · NTRP · 알림에 두 번 반영된다
--     (신호가 약한 코트에서 나는 일이다. 12-24 점검).
-- 결정: 폼이 **요청 키**를 만들어 함께 보낸다. 같은 회원의 같은 키는 한 번만 저장되고, 두 번째부터는 처음의 결과를 그대로 돌려준다
--       (`duplicate: true`). 키는 폼의 내용이 바뀌면 새로 만든다(앱) — 고쳐서 다시 저장하는 것은 새 기록이다.
--       기존 `record_game`은 그대로 둔다(떠 있는 옛 앱이 부른다 · 더하기만 하는 변경). 하루 지난 키는 다음 저장 때 지운다.
--
-- 테이블 1개(32 → 33). 정책 0개(RPC 전용).

create table public.request_keys (
    user_id uuid not null references public.users(id) on delete cascade,
    key text not null,
    result jsonb,
    created_at timestamptz not null default now(),
    primary key (user_id, key),
    constraint request_keys_key_check check (char_length(key) between 8 and 64)
);
comment on table public.request_keys is '요청 키(0145) — 응답만 끊긴 쓰기를 다시 눌러도 한 번만 저장되게 한다. result = 처음 저장의 결과. 하루 뒤 지운다. 정책 0개(RPC 전용).';
create index request_keys_created_idx on public.request_keys (created_at);
alter table public.request_keys enable row level security;
revoke all on public.request_keys from anon, authenticated;

create or replace function public.record_game_once(
    p_request_key text,
    p_match_type text,
    p_played_at date,
    p_played_time time,
    p_duration_minutes integer,
    p_surface text,
    p_court_name text,
    p_court_no text,
    p_notes text,
    p_games jsonb
)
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

    -- 키를 먼저 잡는다 — 같은 키의 요청이 동시에 오면 뒤의 것은 앞의 트랜잭션이 끝날 때까지 여기서 기다린다
    insert into public.request_keys (user_id, key) values (v_uid, v_key) on conflict do nothing;
    get diagnostics v_claimed = row_count;
    if v_claimed = 0 then
        select k.result into v_result from public.request_keys k where k.user_id = v_uid and k.key = v_key;
        return coalesce(v_result, '{}'::jsonb) || jsonb_build_object('duplicate', true);
    end if;

    -- 검증에 걸려 raise하면 위의 키도 함께 되돌려진다(같은 키로 고쳐 다시 보낼 수 있다)
    v_result := public.record_game(p_match_type, p_played_at, p_played_time, p_duration_minutes, p_surface, p_court_name, p_court_no, p_notes, p_games);
    update public.request_keys set result = v_result where user_id = v_uid and key = v_key;
    return v_result;
end;
$$;
revoke execute on function public.record_game_once(text, text, date, time, integer, text, text, text, text, jsonb) from public, anon;
grant execute on function public.record_game_once(text, text, date, time, integer, text, text, text, text, jsonb) to authenticated;

