create table siswa_nilai (
  id bigint generated always as identity primary key,
  dibuat timestamptz not null default now(),
  sekolah text not null,
  no_hp text not null check (no_hp ~ '^08[0-9]{8,12}$'),
  kelas text not null,
  jurusan text not null,
  nama text not null,
  nisn text not null unique check (nisn ~ '^[0-9]{10}$'),
  nilai jsonb not null
);

-- Keamanan: pengunjung hanya boleh MENGIRIM, tidak bisa membaca data siswa lain
alter table siswa_nilai enable row level security;
grant insert on siswa_nilai to anon;
create policy "boleh kirim" on siswa_nilai for insert to anon with check (true);
