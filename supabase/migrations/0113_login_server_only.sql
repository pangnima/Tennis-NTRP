-- 0113_login_server_only.sql
-- 11-30 — 로그인은 아이디만, 로그인 전 조회(아이디 → 이메일 · 아이디 찾기)는 서버 전용.
--
-- 왜: 0085·0093의 `resolve_login_email`은 anon이 부를 수 있어 anon 키만 있으면 아이디로 회원 이메일을 알아낼 수
-- 있었다(0110에서 이메일을 남에게 감춘 것과 어긋난다). 또 서버 액션이 부르는 탓에 시도 제한의 주체가 Vercel
-- 이그레스 IP 하나로 묶여 사실상 서비스 전체 한도였다(0093 머리말의 「다음 단계」). 이제 두 함수는
-- **service_role만** 부르고(`lib/auth/server-lookup.ts`), 주체는 서버가 요청 헤더에서 읽어 넘긴 접속 IP다.
--
-- `throttle_hit`은 주체를 받는 4인자판이 본문을 갖고, 3인자판은 `throttle_subject()`를 넘기는 래퍼가 된다 —
-- 기존 호출부(is_*_taken · 비밀번호 입장 · 초대 링크 비회원)는 그대로다.
-- 옛 시그니처는 drop한다 — create or replace로 인자를 바꾸면 오버로드가 생겨 anon EXECUTE가 남는다.

create or replace function public.throttle_hit(p_bucket text, p_limit integer, p_window interval, p_subject text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_subject text := left(coalesce(nullif(btrim(p_subject), ''), 'unknown'), 80);
    v_hits integer;
begin
    insert into public.rpc_rate_limits as r (bucket, subject, window_start, hits)
    values (p_bucket, v_subject, now(), 1)
    on conflict (bucket, subject) do update
        set hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
            window_start = case when r.window_start < now() - p_window then now() else r.window_start end
    returning hits into v_hits;

    if v_hits > p_limit then
        raise exception 'rate_limited';
    end if;

    -- 오래된 행은 가끔 치운다 — 별도 크론 없이 호출의 1%가 청소를 맡는다
    if random() < 0.01 then
        delete from public.rpc_rate_limits where window_start < now() - interval '1 day';
    end if;
end;
$$;
revoke all on function public.throttle_hit(text, integer, interval, text) from public, anon, authenticated;
-- 서버가 메일 주소마다 발송 횟수를 세는 데도 쓴다(`sendRecoveryMail` — bucket 'recovery_mail', 주체 'mail:<주소>')
grant execute on function public.throttle_hit(text, integer, interval, text) to service_role;

create or replace function public.throttle_hit(p_bucket text, p_limit integer, p_window interval)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
begin
    perform public.throttle_hit(p_bucket, p_limit, p_window, public.throttle_subject());
end;
$$;
revoke all on function public.throttle_hit(text, integer, interval) from public, anon, authenticated;

-- 아이디 → 로그인 이메일(로그인 · 비밀번호 재설정 요청). 형식은 앱이 먼저 본다
drop function if exists public.resolve_login_email(text);
create function public.resolve_login_email(p_login_id text, p_subject text)
returns text
language plpgsql volatile security definer
set search_path = public
as $$
begin
    perform public.throttle_hit('resolve_login_email', 10, interval '1 minute', p_subject);
    return (
        select a.email
        from public.users u
        join auth.users a on a.id = u.id
        where u.login_id = lower(btrim(p_login_id))
          and u.deleted_at is null
        limit 1
    );
end;
$$;
revoke execute on function public.resolve_login_email(text, text) from public, anon, authenticated;
grant execute on function public.resolve_login_email(text, text) to service_role;

-- 아이디 찾기 — 이름 + 이메일이 맞으면 가린 아이디(앞 2자) 또는 소셜 가입 표시. 원문 아이디는 DB 밖으로 나가지 않는다.
-- 「아이디 없이 이메일로 로그인하는 계정」(email_only)은 없어졌다 — 로그인은 아이디만이고 비밀번호 계정은 전부 아이디가 있다.
drop function if exists public.find_login_id(text, text);
create function public.find_login_id(p_name text, p_email text, p_subject text)
returns jsonb
language plpgsql volatile security definer
set search_path = public
as $$
begin
    perform public.throttle_hit('find_login_id', 10, interval '1 minute', p_subject);
    return (
        select case
            when u.login_id is not null then
                jsonb_build_object(
                    'kind', 'login_id',
                    'masked', left(u.login_id, 2) || repeat('*', char_length(u.login_id) - 2)
                )
            when not (coalesce(a.raw_app_meta_data->'providers', '[]'::jsonb) ? 'email') then
                jsonb_build_object('kind', 'social', 'provider', a.raw_app_meta_data->>'provider')
            else null
        end
        from public.users u
        join auth.users a on a.id = u.id
        where lower(btrim(u.name)) = lower(btrim(p_name))
          and lower(btrim(a.email)) = lower(btrim(p_email))
          and u.deleted_at is null
        limit 1
    );
end;
$$;
revoke execute on function public.find_login_id(text, text, text) from public, anon, authenticated;
grant execute on function public.find_login_id(text, text, text) to service_role;
