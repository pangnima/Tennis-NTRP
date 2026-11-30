-- dev 전용 — 테스트 계정에 로그인 아이디를 붙인다(11-30, 로그인은 아이디만 — 0113).
-- 남자NN → namjaNN · 여자NN → yeojaNN · 관리자 → admin. 이미 아이디가 있는 계정은 건드리지 않는다(여러 번 돌려도 같다).
-- ⚠ prod에서 돌리지 않는다(prod는 비밀번호 계정이 없다). MCP execute_sql(postgres)로 실행 — 보호 칸 트리거는
-- 화면(authenticated·anon)의 UPDATE만 막는다.

update public.users
set login_id = 'namja' || substr(name, 3)
where name ~ '^남자[0-9]{2}$' and login_id is null and deleted_at is null;

update public.users
set login_id = 'yeoja' || substr(name, 3)
where name ~ '^여자[0-9]{2}$' and login_id is null and deleted_at is null;

update public.users
set login_id = 'admin'
where role = 'admin' and login_id is null and deleted_at is null
  and not exists (select 1 from public.users where login_id = 'admin' and deleted_at is null);

-- 남은 것 — 비밀번호로 로그인하는데 아이디가 없는 계정(0이어야 아이디 로그인으로 모두 들어온다)
select u.name, u.login_id
from public.users u
join auth.users a on a.id = u.id
where u.deleted_at is null
  and u.login_id is null
  and a.raw_app_meta_data -> 'providers' ? 'email';
