-- 0114_users_email_sync.sql
-- 11-30 — 내 정보에서 이메일을 바꿀 수 있게 됐다(`changeEmailAction` → `auth.updateUser({ email })`).
--
-- 로그인·찾기의 정본은 `auth.users.email`이고 `public.users.email`은 가입 때 트리거(`handle_new_user`)가 한 번
-- 옮겨 적은 사본이다 — `get_my_account()`(0110)가 그 사본을 읽으므로 이메일이 바뀌면 사본도 따라 써야 한다.
-- 화면(authenticated)은 `public.users.email`을 고칠 수 없다(`guard_user_protected_columns`) — 이 트리거는
-- security definer(postgres)라 지나간다. 탈퇴 행은 익명화된 주소(`deleted+<id>@deleted.local`)를 그대로 둔다.

create or replace function public.sync_user_email()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
    update public.users
    set email = new.email
    where id = new.id
      and deleted_at is null
      and email is distinct from new.email;
    return new;
end;
$$;
revoke all on function public.sync_user_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
    after update of email on auth.users
    for each row
    when (old.email is distinct from new.email and new.email is not null)
    execute function public.sync_user_email();
