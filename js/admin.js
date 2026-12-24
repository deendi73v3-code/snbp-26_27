const $ = id => document.getElementById(id);
const UKURAN = 15;
const LIVE = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);
let semua = [], tampilan = [], urut = { k: "dibuat", arah: -1 }, hal = 1, catatanKosong = "";

function el(tag, props = {}, ...anak) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...anak);
  return e;
}
const idDari = s => s.id ?? s.nisn;
// Dibaca berdasarkan NAMA mapel (bukan urutan) agar data lama tetap benar saat daftar mapel bertambah
const nilaiDari = (s, i, sem) => {
  const nama = MAPEL[i][0];
  const m = s.nilai?.find(x => x.mapel === nama) || s.nilai?.find(x => x.mapel?.startsWith(nama));
  return m?.semester?.[sem] ?? "";
};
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
const JURUSAN_ADMIN = ["Teknik Mesin", "Teknik Otomotif", "Teknik Pengelasan dan Fabrikasi Logam", "Pengembangan Perangkat Lunak dan Gim",
  "Teknik Jaringan Komputer dan Telekomunikasi", "Akuntansi dan Keuangan Lembaga", "Desain Komunikasi Visual", "Desain Produksi Busana"];
const KUOTA_DEFAULT = null;    // null = belum ada batas kuota (isi angka, misalnya 40, jika kuota resmi sudah ada)
const KUOTA = {};              // kuota khusus per jurusan, contoh: { "Teknik Mesin": 36 }
const MEDALI = ["🥇", "🥈", "🥉"];
const samar = n => n && n.length === 10 ? n.slice(0, 3) + "•••••" + n.slice(-2) : n;
const semAktif = () => $("fSemester").value;
const nilaiSem = (s, sem) => { const a = MAPEL.map((_, i) => nilaiDari(s, i, sem)).filter(v => v !== "").map(Number); return a.length ? a.reduce((x, y) => x + y) / a.length : null; };
const rataTampil = s => semAktif() === "semua" ? rata(s) : nilaiSem(s, SEMESTER[Number(semAktif()) - 1]);
const jmlSem = s => SEMESTER.filter(sem => MAPEL.some((_, i) => nilaiDari(s, i, sem) !== "")).length;
const daftarJurusan = () => [...new Set([...JURUSAN_ADMIN, ...semua.map(s => s.jurusan).filter(Boolean)])];

function isiPilihan(id, daftar, label) {
  const lama = $(id).value;
  $(id).replaceChildren(...(label ? [el("option", { value: "", textContent: label })] : []), ...daftar.map(v => el("option", { value: v, textContent: v })));
  if (daftar.includes(lama)) $(id).value = lama;
}

function saring() {
  const q = $("nama").value.trim().toLowerCase();
  tampilan = semua.filter(s => ((s.nama || "").toLowerCase().includes(q) || (s.nisn || "").includes(q))
    && (!$("fJurusan").value || s.jurusan === $("fJurusan").value));
  hal = 1; render();
}

function urutkan() {
  const { k, arah } = urut;
  const nilai = s => k === "rata" ? (rataTampil(s) ?? -1) : k === "sem" ? jmlSem(s) : (s[k] ?? "");
  tampilan.sort((a, b) => {
    const x = nilai(a), y = nilai(b);
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "id", { numeric: true })) * arah;
  });
}

function render() {
  urutkan();
  const total = Math.max(1, Math.ceil(tampilan.length / UKURAN));
  hal = Math.min(hal, total);
  const baris = tampilan.slice((hal - 1) * UKURAN, hal * UKURAN);
  $("jumlah").textContent = "Menampilkan " + tampilan.length + " pengajuan";
  $("infoHal").textContent = hal + " / " + total;
  $("prev").disabled = hal <= 1; $("next").disabled = hal >= total;
  document.querySelectorAll("th[data-k]").forEach(th => th.setAttribute("aria-sort", th.dataset.k === urut.k ? (urut.arah > 0 ? "ascending" : "descending") : "none"));
  $("daftar").replaceChildren(...baris.map(s => {
    const lihat = el("button", { type: "button", className: "tautan", textContent: "Lihat detail ›", onclick: () => rincian(s) });
    lihat.setAttribute("aria-label", "Lihat detail " + s.nama);
    const n = jmlSem(s);
    return el("tr", {}, el("td", {}, el("strong", { textContent: s.nama }), ...(hariIni(s) ? [el("span", { className: "baru", textContent: "Baru" })] : [])),
      el("td", { textContent: s.nisn }),
      el("td", {}, el("strong", { textContent: s.sekolah || "-" }), el("small", { className: "baris2", textContent: s.jurusan })),
      el("td", { className: n < SEMESTER.length ? "kurang" : "", textContent: n + "/" + SEMESTER.length + " semester" }),
      el("td", {}, el("strong", { textContent: fmt(rataTampil(s)) })), el("td", {}, lihat));
  }));
}

function tampilKuota() {
  const jml = j => semua.filter(s => s.jurusan === j).length;
  const terbanyak = Math.max(1, ...daftarJurusan().map(jml));
  $("kuota").replaceChildren(...daftarJurusan().map(j => {
    const n = jml(j), k = KUOTA[j] ?? KUOTA_DEFAULT;
    if (k == null) return el("div", { className: "batang" }, el("span", { textContent: j }),
      el("i", {}, el("b", { style: "width:" + (n / terbanyak * 100) + "%" })), el("em", { textContent: n + " siswa" }));
    return el("div", { className: "batang" }, el("span", { textContent: j }),
      el("i", {}, el("b", { style: "width:" + Math.min(100, n / k * 100) + "%" })),
      el("em", { className: n >= k ? "penuh" : "", textContent: n + " / " + k + (n >= k ? " ✓ Terpenuhi" : "") }));
  }));
}

const urutanRanking = () => semua.filter(s => s.jurusan === $("fRank").value).map(s => [s, rata(s)]).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));

function eksporRanking() {
  const urutan = urutanRanking(), jurusan = $("fRank").value;
  if (!urutan.length) return toast("Belum ada siswa di jurusan ini.", true);
  if (!window.XLSX) return toast("Pustaka Excel gagal dimuat. Periksa internet.", true);
  const baris = urutan.map(([s, r], i) => [i + 1, s.nama, String(s.nisn), s.kelas || "", s.sekolah || "", s.no_hp || "",
    jmlSem(s) + "/" + SEMESTER.length + " semester", r == null ? "" : Number(r.toFixed(2))]);
  const ws = XLSX.utils.aoa_to_sheet([["Peringkat", "Nama siswa", "NISN", "Kelas", "Sekolah", "No. HP", "Nilai rapor", "Rata-rata"], ...baris]);
  ws["!cols"] = [10, 28, 14, 14, 26, 16, 16, 12].map(wch => ({ wch }));
  const buku = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(buku, ws, jurusan.replace(/[\\/?*\[\]:]/g, " ").slice(0, 31));
  XLSX.writeFile(buku, "ranking-" + jurusan.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".xlsx");
  toast("Ranking " + urutan.length + " siswa diekspor");
}

function tampilRanking() {
  const urutan = urutanRanking();
  $("rank").replaceChildren(...(urutan.length ? urutan.map(([s, r], i) => el("tr", {}, el("td", { textContent: MEDALI[i] || i + 1 }),
    el("td", {}, el("strong", { textContent: s.nama })), el("td", { textContent: s.kelas || "-" }),
    el("td", { textContent: jmlSem(s) + "/" + SEMESTER.length + " semester" }), el("td", {}, el("strong", { textContent: fmt(r) }))))
    : [el("tr", {}, el("td", { colSpan: 5, textContent: "Belum ada siswa di jurusan ini." }))]));
}

const NAMA_V = { vData: "Dashboard", vKuota: "Kuota Terpenuhi", vRanking: "Ranking Siswa" };
function lihatTampilan(v) {
  ["vData", "vKuota", "vRanking"].forEach(id => $(id).hidden = id !== v);
  document.querySelectorAll(".mn").forEach(b => b.classList.toggle("aktif", b.dataset.v === v));
  $("remah").textContent = NAMA_V[v];
  if (v === "vKuota") tampilKuota();
  if (v === "vRanking") tampilRanking();
}

function mulai(data) {
  semua = data;
  isiPilihan("fJurusan", daftarJurusan(), "Semua jurusan");
  isiPilihan("fRank", daftarJurusan());
  $("login").hidden = true; $("panel").hidden = false; $("samping").hidden = false; $("keluar").hidden = !LIVE;
  $("pesan").textContent = data.length ? "" : catatanKosong;
  $("diperbarui").textContent = "Diperbarui " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  $("total").textContent = data.length;
  saring();
  lihatTampilan(!$("vKuota").hidden ? "vKuota" : !$("vRanking").hidden ? "vRanking" : "vData");
}

/* ---------- Aksi ---------- */
async function hapusData(daftar) {
  const teks = daftar[0].nama + " (NISN " + daftar[0].nisn + ")";
  if (!confirm("Hapus " + teks + "?\nData di database ikut terhapus dan tidak bisa dikembalikan.")) return;
  try {
    if (LIVE) {
      const token = bacaSesi();
      if (!token) throw new Error("Sesi berakhir, silakan muat ulang lalu masuk lagi.");
      const ids = daftar.map(s => Number(s.id));
      const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/siswa_nilai?id=in.(" + ids.join(",") + ")",
        { method: "DELETE", headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token, Prefer: "return=representation" } });
      if (!res.ok) throw new Error("Gagal menghapus (kode " + res.status + "). Jalankan database/hapus.sql.");
      if ((await res.json()).length !== ids.length) throw new Error("Tidak ada yang terhapus. Jalankan database/hapus.sql.");
    } else {
      const nisn = new Set(daftar.map(s => s.nisn));
      localStorage.setItem("nilai_demo", JSON.stringify(JSON.parse(localStorage.getItem("nilai_demo") || "[]").filter(d => !nisn.has(d.nisn))));
    }
    $("detail").close();
    mulai(semua.filter(s => !daftar.includes(s)));
    toast("Data terhapus");
  } catch (err) { toast(err.message, true); }
}

function rincian(s) {
  $("dNama").textContent = s.nama;
  $("dInfo").textContent = [s.nisn, s.no_hp, s.kelas, s.jurusan, s.sekolah].filter(Boolean).join(" • ") + "  |  Rata-rata " + fmt(rata(s));
  const rataSem = SEMESTER.map(sem => { const r = nilaiSem(s, sem); return r == null ? "-" : r.toFixed(2); });
  $("dNilai").replaceChildren(el("table", {},
    el("tr", {}, ...["Mata pelajaran", ...SEMESTER].map(t => el("th", { textContent: t }))),
    ...MAPEL.map(([mapel], i) => el("tr", {}, el("td", { textContent: mapel }), ...SEMESTER.map(sem => el("td", { textContent: nilaiDari(s, i, sem) })))),
    el("tr", { className: "total" }, el("td", { textContent: "Rata-rata semester" }), ...rataSem.map(v => el("td", { textContent: v })))));
  $("dHapus").onclick = () => hapusData([s]);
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
  const sumber = tampilan;
  if (!sumber.length) return toast("Tidak ada data untuk diekspor.", true);
  if (!window.XLSX) return toast("Pustaka Excel gagal dimuat. Periksa internet.", true);
  const pilihan = semAktif();
  const daftar = pilihan === "semua" ? SEMESTER : [SEMESTER[Number(pilihan) - 1]];
  const buku = XLSX.utils.book_new();
  daftar.forEach(sem => XLSX.utils.book_append_sheet(buku, buatSheet(sumber, sem), "Semester " + (SEMESTER.indexOf(sem) + 1)));
  XLSX.writeFile(buku, pilihan === "semua" ? "nilai-semua-semester.xlsx" : "nilai-semester-" + pilihan + ".xlsx");
  toast(sumber.length + " siswa diekspor");
}

/* ---------- Pemasangan ---------- */
$("cari").onsubmit = e => { e.preventDefault(); saring(); };
$("nama").oninput = $("fJurusan").onchange = saring;
$("fSemester").onchange = render;
$("fRank").onchange = tampilRanking;
$("eksporRank").onclick = eksporRanking;
$("ekspor").onclick = ekspor;
$("prev").onclick = () => { hal--; render(); };
$("next").onclick = () => { hal++; render(); };
document.querySelectorAll(".mn").forEach(b => b.onclick = () => lihatTampilan(b.dataset.v));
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
    return mulai(dataDemo());
  }
  const token = bacaSesi();
  if (token) {
    try { return mulai(await ambilData(token)); }
    catch { hapusSesi(); $("pesan").textContent = "Sesi berakhir, silakan masuk lagi."; }
  }
  $("login").hidden = false;
})();
