-- Mengizinkan admin menghapus data siswa
grant delete on siswa_nilai to authenticated;
drop policy if exists "admin menghapus" on siswa_nilai;
create policy "admin menghapus" on siswa_nilai for delete to authenticated
  using (exists (select 1 from admin where admin.user_id = auth.uid()));
