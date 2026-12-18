-- 1. Daftar akun yang boleh membaca data
create table admin (user_id uuid primary key references auth.users on delete cascade);
alter table admin enable row level security;
grant select on admin to authenticated;
create policy "lihat diri sendiri" on admin for select to authenticated using (user_id = auth.uid());

-- 2. Hanya admin yang bisa membaca data siswa
grant select on siswa_nilai to authenticated;
create policy "admin membaca" on siswa_nilai for select to authenticated
  using (exists (select 1 from admin where admin.user_id = auth.uid()));

-- 3. Ganti email di bawah dengan email admin yang dibuat di Authentication > Users
insert into admin select id from auth.users where email = 'admin@sekolah.sch.id';
