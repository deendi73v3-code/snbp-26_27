const $ = id => document.getElementById(id);
const UKURAN = 20;
const LIVE = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);
let semua = [], tampilan = [], urut = { k: "dibuat", arah: -1 }, hal = 1, pilih = new Set(), catatanKosong = "";

function el(tag, props = {}, ...anak) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...anak);
  return e;
}
const idDari = s => s.id ?? s.nisn;
const nilaiDari = (s, i, sem) => s.nilai?.[i]?.semester?.[sem] ?? "";
function rata(s) {
  const a = (s.nilai || []).flatMap(m => Object.values(m.semester || {})).filter(Number.isFinite);
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
}
const fmt = n => n == null ? "-" : n.toFixed(2);
const hariIni = s => s.dibuat && new Date(s.dibuat).toDateString() === new Date().toDateString();

function toast(teks, salah) {
  const t = $("toast");
  t.textContent = teks; t.className = "tampil" + (salah ? " salah" : "");
  clearTimeout(toast.w); toast.w = setTimeout(() => t.className = "", 3500);
}

/* ---------- Data ---------- */
function emailDari(teks) {
  const t = teks.trim().toLowerCase();
  return t.includes("@") ? t : t + "@sekolah.sch.id";
}
async function periksaAdmin(token) {
  const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/admin?select=user_id",
    { headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token } });
  const baris = res.ok ? await res.json() : [];
  catatanKosong = baris.length ? "Belum ada data siswa yang masuk."
    : "Akun ini belum terdaftar sebagai admin, jadi data tidak ditampilkan. Jalankan perbaikan di SQL Editor Supabase.";
}
async function ambilData(token) {
  const hasil = [];
  for (let awal = 0; ; awal += 1000) {
    const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/siswa_nilai?select=*&order=id.desc&limit=1000&offset=" + awal,
      { headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token } });
    if (!res.ok) throw new Error("Gagal mengambil data (kode " + res.status + "). Sudah menjalankan admin.sql?");
    const baris = await res.json();
    hasil.push(...baris);
    if (baris.length < 1000) {
      if (!hasil.length) await periksaAdmin(token);
      return hasil;
    }
  }
}
const dataDemo = () => JSON.parse(localStorage.getItem("nilai_demo") || "[]").reverse();

/* ---------- Tampilan ---------- */
function isiPilihan(id, kunci, label) {
  const lama = $(id).value;
  const unik = [...new Set(semua.map(s => s[kunci]).filter(Boolean))].sort();
  $(id).replaceChildren(el("option", { value: "", textContent: label }), ...unik.map(v => el("option", { value: v, textContent: v })));
  if (unik.includes(lama)) $(id).value = lama;
}

function statistik() {
  const rs = semua.map(rata).filter(r => r != null);
  const per = {};
  semua.forEach(s => per[s.jurusan] = (per[s.jurusan] || 0) + 1);
  const urutan = Object.entries(per).sort((a, b) => b[1] - a[1]);
  const kartu = [["Total siswa", semua.length], ["Rata-rata nilai", rs.length ? fmt(rs.reduce((a, b) => a + b) / rs.length) : "-"],
    ["Masuk hari ini", semua.filter(hariIni).length], ["Jurusan terbanyak", urutan[0] ? urutan[0][0] : "-"]];
  $("stat").replaceChildren(...kartu.map(([l, v]) => el("div", { className: "kartu angka" }, el("small", { textContent: l }), el("strong", { textContent: v }))));
  const maks = urutan[0] ? urutan[0][1] : 1;
  $("grafik").replaceChildren(...(urutan.length ? urutan.map(([j, n]) => el("div", { className: "batang" },
    el("span", { textContent: j }), el("i", {}, el("b", { style: "width:" + (n / maks * 100) + "%" })), el("em", { textContent: n })))
    : [el("p", { textContent: "Belum ada data." })]));
}

function saring() {
  const q = $("nama").value.trim().toLowerCase();
  tampilan = semua.filter(s => ((s.nama || "").toLowerCase().includes(q) || (s.nisn || "").includes(q))
    && (!$("fKelas").value || s.kelas === $("fKelas").value)
    && (!$("fJurusan").value || s.jurusan === $("fJurusan").value));
  hal = 1; render();
}

function urutkan() {
  const { k, arah } = urut;
  const nilai = s => k === "rata" ? (rata(s) ?? -1) : (s[k] ?? "");
  tampilan.sort((a, b) => {
    const x = nilai(a), y = nilai(b);
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "id", { numeric: true })) * arah;
  });
}

function render() {
  urutkan();
  const total = Math.max(1, Math.ceil(tampilan.length / UKURAN));
  hal = Math.min(hal, total);
  const awal = (hal - 1) * UKURAN, baris = tampilan.slice(awal, awal + UKURAN);
  $("jumlah").textContent = tampilan.length + " dari " + semua.length + " siswa";
  $("infoHal").textContent = "Halaman " + hal + " dari " + total;
  $("prev").disabled = hal <= 1; $("next").disabled = hal >= total;
  document.querySelectorAll("th[data-k]").forEach(th => th.setAttribute("aria-sort", th.dataset.k === urut.k ? (urut.arah > 0 ? "ascending" : "descending") : "none"));
  $("daftar").replaceChildren(...baris.map((s, i) => {
    const cek = el("input", { type: "checkbox", checked: pilih.has(idDari(s)) });
    cek.setAttribute("aria-label", "Pilih " + s.nama);
    cek.onchange = () => { cek.checked ? pilih.add(idDari(s)) : pilih.delete(idDari(s)); status(); };
    const r = rata(s);
    const nama = el("td", {}, s.nama, ...(hariIni(s) ? [el("span", { className: "baru", textContent: "Baru" })] : []));
    const lencana = el("span", { className: "nilai " + (r == null ? "" : r >= 85 ? "tinggi" : r >= 75 ? "sedang" : "rendah"), textContent: fmt(r) });
    return el("tr", {}, el("td", {}, cek), el("td", { textContent: awal + i + 1 }), nama, el("td", { textContent: s.nisn }),
      el("td", { textContent: s.kelas || "-" }), el("td", { textContent: s.jurusan }), el("td", {}, lencana), el("td", {}, menuAksi(s)));
  }));
  status();
}

function status() {
  $("hapusPilih").hidden = !pilih.size;
  $("hapusPilih").textContent = "🗑 Hapus " + pilih.size + " terpilih";
  const ada = [...$("daftar").querySelectorAll('input[type="checkbox"]')];
  $("semua").checked = ada.length > 0 && ada.every(c => c.checked);
}

function mulai(data) {
  semua = data; pilih.clear();
  isiPilihan("fKelas", "kelas", "Semua kelas"); isiPilihan("fJurusan", "jurusan", "Semua jurusan");
  $("login").hidden = true; $("panel").hidden = false;
  $("pesan").textContent = data.length ? "" : catatanKosong;
  $("diperbarui").textContent = "Diperbarui " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  statistik(); saring();
}

/* ---------- Aksi ---------- */
function menuAksi(siswa) {
  const lihat = el("button", { type: "button", textContent: "Lihat nilai", onclick: () => { tutupMenu(); rincian(siswa); } });
  const hapus = el("button", { type: "button", className: "bahaya", textContent: "Hapus", onclick: () => { tutupMenu(); hapusData([siswa]); } });
  const isi = el("div", { className: "isi-menu" }, lihat, hapus);
  const ikon = el("summary", { textContent: "⋮", title: "Aksi" });
  ikon.setAttribute("aria-label", "Aksi untuk " + siswa.nama);
  const menu = el("details", { className: "menu" }, ikon, isi);
  menu.ontoggle = () => {
    if (!menu.open) return;
    document.querySelectorAll("details.menu[open]").forEach(m => { if (m !== menu) m.open = false; });
    const r = ikon.getBoundingClientRect();
    isi.style.left = Math.max(8, r.right - 150) + "px";
    isi.style.top = (r.bottom + 100 > innerHeight ? r.top - 90 : r.bottom + 4) + "px";
  };
  return menu;
}
function tutupMenu() { document.querySelectorAll("details.menu[open]").forEach(m => m.open = false); }
document.addEventListener("click", e => { if (!e.target.closest("details.menu")) tutupMenu(); });
addEventListener("scroll", tutupMenu, true);
addEventListener("resize", tutupMenu);

async function hapusData(daftar) {
  const teks = daftar.length === 1 ? daftar[0].nama + " (NISN " + daftar[0].nisn + ")" : daftar.length + " data siswa";
  if (!confirm("Hapus " + teks + "?\nData di database ikut terhapus dan tidak bisa dikembalikan.")) return;
  try {
    if (LIVE) {
      const token = bacaSesi();
      if (!token) throw new Error("Sesi berakhir, silakan muat ulang lalu masuk lagi.");
      const ids = daftar.map(s => Number(s.id));
      const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/siswa_nilai?id=in.(" + ids.join(",") + ")",
        { method: "DELETE", headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token, Prefer: "return=representation" } });
      if (!res.ok) throw new Error("Gagal menghapus (kode " + res.status + "). Jalankan database/hapus.sql.");
      if ((await res.json()).length !== ids.length) throw new Error("Sebagian data tidak terhapus. Jalankan database/hapus.sql.");
    } else {
      const nisn = new Set(daftar.map(s => s.nisn));
      localStorage.setItem("nilai_demo", JSON.stringify(JSON.parse(localStorage.getItem("nilai_demo") || "[]").filter(d => !nisn.has(d.nisn))));
    }
    const hapus = new Set(daftar);
    semua = semua.filter(s => !hapus.has(s)); pilih.clear();
    isiPilihan("fKelas", "kelas", "Semua kelas"); isiPilihan("fJurusan", "jurusan", "Semua jurusan");
    statistik(); saring(); toast(daftar.length + " data terhapus");
  } catch (err) { toast(err.message, true); }
}

function rincian(s) {
  $("dNama").textContent = s.nama;
  $("dInfo").textContent = [s.nisn, s.no_hp, s.kelas, s.jurusan, s.sekolah].filter(Boolean).join(" • ") + "  |  Rata-rata " + fmt(rata(s));
  const rataSem = SEMESTER.map(sem => {
    const a = MAPEL.map(([, ], i) => Number(nilaiDari(s, i, sem))).filter((v, i) => nilaiDari(s, i, sem) !== "");
    return a.length ? (a.reduce((x, y) => x + y) / a.length).toFixed(2) : "-";
  });
  $("dNilai").replaceChildren(el("table", {},
    el("tr", {}, ...["Mata pelajaran", ...SEMESTER].map(t => el("th", { textContent: t }))),
    ...MAPEL.map(([mapel], i) => el("tr", {}, el("td", { textContent: mapel }), ...SEMESTER.map(sem => el("td", { textContent: nilaiDari(s, i, sem) })))),
    el("tr", { className: "total" }, el("td", { textContent: "Rata-rata semester" }), ...rataSem.map(v => el("td", { textContent: v })))));
  $("detail").showModal();
}

// Format export mengikuti contoh template nilai (satu kolom per mata pelajaran, satu semester per sheet).
const WAJIB = new Set(["Pendidikan Agama", "Pendidikan Pancasila", "Bahasa Indonesia", "Bahasa Inggris", "Matematika"]);
const TANDA_TIDAK_DIAMBIL = "x";

function buatSheet(sumber, sem) {
  const judul = ["NISN Siswa", ...MAPEL.map(([m]) => WAJIB.has(m) ? m + "*" : m)];
  const baris = sumber.map(s => [String(s.nisn), ...MAPEL.map(([, aktif], i) => {
    if (!aktif.includes(sem)) return TANDA_TIDAK_DIAMBIL;
    const v = nilaiDari(s, i, sem);
    return v === "" ? "" : Number(v);
  })]);
  const ws = XLSX.utils.aoa_to_sheet([
    ["Jurusan Umum", "Nilai dari mata pelajaran yang tidak diambil oleh siswa tidak boleh kosong dan harus diisi dengan tanda 'X'"],
    judul, ...baris]);
  ws["!merges"] = [{ s: { r: 0, c: 1 }, e: { r: 0, c: judul.length - 1 } }];
  ws["!cols"] = judul.map((_, c) => ({ wch: c ? 20 : 14 }));
  return ws;
}

function ekspor() {
  const sumber = pilih.size ? semua.filter(s => pilih.has(idDari(s))) : tampilan;
  if (!sumber.length) return toast("Tidak ada data untuk diekspor.", true);
  if (!window.XLSX) return toast("Pustaka Excel gagal dimuat. Periksa internet.", true);
  const pilihan = $("semesterEkspor").value;
  const daftar = pilihan === "semua" ? SEMESTER : [SEMESTER[Number(pilihan) - 1]];
  const buku = XLSX.utils.book_new();
  daftar.forEach(sem => XLSX.utils.book_append_sheet(buku, buatSheet(sumber, sem), "Semester " + (SEMESTER.indexOf(sem) + 1)));
  XLSX.writeFile(buku, pilihan === "semua" ? "nilai-semua-semester.xlsx" : "nilai-semester-" + pilihan + ".xlsx");
  toast(sumber.length + " siswa diekspor");
}

/* ---------- Pemasangan ---------- */
$("cari").onsubmit = e => { e.preventDefault(); saring(); };
$("nama").oninput = $("fKelas").onchange = $("fJurusan").onchange = saring;
$("ekspor").onclick = ekspor;
$("hapusPilih").onclick = () => hapusData(semua.filter(s => pilih.has(idDari(s))));
$("prev").onclick = () => { hal--; render(); };
$("next").onclick = () => { hal++; render(); };
$("semua").onchange = e => {
  tampilan.slice((hal - 1) * UKURAN, hal * UKURAN).forEach(s => e.target.checked ? pilih.add(idDari(s)) : pilih.delete(idDari(s)));
  render();
};
document.querySelectorAll("th[data-k]").forEach(th => th.onclick = () => {
  urut = { k: th.dataset.k, arah: urut.k === th.dataset.k ? -urut.arah : 1 }; render();
});
document.addEventListener("keydown", e => {
  if (e.key === "/" && !/input|select|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); $("nama").focus(); }
});

const KUNCI_SESI = "sesi_admin";
function simpanSesi(token, detik) {
  try { sessionStorage.setItem(KUNCI_SESI, JSON.stringify({ token, habis: Date.now() + (detik - 60) * 1000 })); } catch {}
}
function bacaSesi() {
  try { const s = JSON.parse(sessionStorage.getItem(KUNCI_SESI)); return s && s.habis > Date.now() ? s.token : null; } catch { return null; }
}
function hapusSesi() { try { sessionStorage.removeItem(KUNCI_SESI); } catch {} }
$("keluar").onclick = () => { hapusSesi(); location.reload(); };
$("muat").onclick = async () => {
  try { mulai(LIVE ? await ambilData(bacaSesi()) : dataDemo()); toast("Data diperbarui"); }
  catch (err) { toast("Sesi berakhir, muat ulang halaman lalu masuk lagi.", true); }
};

$("login").onsubmit = async e => {
  e.preventDefault();
  $("pesan").textContent = "";
  try {
    const res = await fetch(CONFIG.SUPABASE_URL + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: CONFIG.SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: emailDari($("user").value), password: $("sandi").value })
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      const alasan = j.error_description || j.msg || j.message || "";
      if (/invalid login/i.test(alasan)) throw new Error("Username atau password salah.");
      if (/not confirmed/i.test(alasan)) throw new Error("Akun belum dikonfirmasi. Aktifkan Auto Confirm di Supabase.");
      throw new Error("Login ditolak Supabase (kode " + res.status + "): " + alasan + " Periksa SUPABASE_KEY di config.js.");
    }
    const sesi = await res.json();
    simpanSesi(sesi.access_token, sesi.expires_in);
    mulai(await ambilData(sesi.access_token));
  } catch (err) {
    $("pesan").textContent = /fetch|network|load failed/i.test(err.message)
      ? "Tidak bisa terhubung ke Supabase. Periksa SUPABASE_URL di config.js dan koneksi internet." : err.message;
  }
};

(async () => {
  if (!LIVE) {
    $("pesan").textContent = "Mode demo: hanya menampilkan data yang diisi di browser ini.";
    $("keluar").hidden = true;
    return mulai(dataDemo());
  }
  const token = bacaSesi();
  if (token) {
    try { return mulai(await ambilData(token)); }
    catch { hapusSesi(); $("pesan").textContent = "Sesi berakhir, silakan masuk lagi."; }
  }
  $("login").hidden = false;
})();
