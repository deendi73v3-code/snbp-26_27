async function simpanData(data) {
  if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_KEY) {
    const lama = JSON.parse(localStorage.getItem("nilai_demo") || "[]");
    lama.push(data);
    localStorage.setItem("nilai_demo", JSON.stringify(lama));
    return "Tersimpan di browser ini saja (mode demo).";
  }
  const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/siswa_nilai", {
    method: "POST",
    headers: { apikey: CONFIG.SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(data)
  });
  if (res.status === 409) throw new Error("NISN ini sudah pernah dikirim. Hubungi admin untuk perbaikan.");
  if (!res.ok) throw new Error("Gagal menyimpan (kode " + res.status + "). Periksa config.js dan schema.sql.");
  return "Data berhasil disimpan ke database.";
}
