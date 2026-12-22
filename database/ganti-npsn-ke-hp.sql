-- Jalankan SEKALI jika tabel siswa_nilai sudah dibuat sebelumnya
alter table siswa_nilai drop constraint if exists siswa_nilai_npsn_check;
alter table siswa_nilai rename column npsn to no_hp;
alter table siswa_nilai add constraint siswa_nilai_no_hp_check
  check (no_hp ~ '^08[0-9]{8,12}$') not valid;
