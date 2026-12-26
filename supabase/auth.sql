-- รันใน Supabase Dashboard -> SQL Editor (หลังจาก calsnap_backup.sql)
create table if not exists public.calsnap_allowed (
  email text primary key check (email = lower(email))
);

create table if not exists public.calsnap_usage (
  user_key text not null,
  day date not null,
  count int not null default 0,
  primary key (user_key, day)
);

-- RLS ไม่มี policy: เข้าถึงได้เฉพาะ service role จากเซิร์ฟเวอร์
alter table public.calsnap_allowed enable row level security;
alter table public.calsnap_usage enable row level security;
revoke all on public.calsnap_allowed, public.calsnap_usage, public.calsnap_backup from public, anon, authenticated;
grant select, insert, update, delete on public.calsnap_allowed, public.calsnap_usage to service_role;

-- เพิ่มตัวนับแบบ atomic แล้วคืนค่าปัจจุบัน
create or replace function public.calsnap_use(p_user text, p_day date)
returns int
language sql
set search_path = public
as $$
  insert into public.calsnap_usage (user_key, day, count) values (p_user, p_day, 1)
  on conflict (user_key, day) do update set count = calsnap_usage.count + 1
  returning count;
$$;

revoke execute on function public.calsnap_use(text, date) from public, anon, authenticated;
grant execute on function public.calsnap_use(text, date) to service_role;

-- เพิ่มคนที่อนุญาต (อีเมลตัวพิมพ์เล็ก):
-- insert into public.calsnap_allowed (email) values ('friend@gmail.com');
