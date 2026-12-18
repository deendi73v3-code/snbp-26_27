-- Jalankan HANYA jika tabel siswa_nilai sudah pernah dibuat
alter table siswa_nilai add column if not exists kelas text;
