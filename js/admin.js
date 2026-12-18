const $ = id => document.getElementById(id);
let semua = [], tampilan = [];

function el(tag, props = {}, ...anak) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...anak);
  return e;
}

// Boleh ketik "admin" saja, atau email lengkap
function emailDari(teks) {
  const t = teks.trim().toLowerCase();
  return t.includes("@") ? t : t + "@sekolah.sch.id";
}

let catatanKosong = "";
// Jika daftar kosong, cari tahu apakah akun ini terdaftar sebagai admin
async function periksaAdmin(token) {
  const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/admin?select=user_id",
    { headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token } });
  const baris = res.ok ? await res.json() : [];
  catatanKosong = baris.length
    ? "Belum ada data siswa yang masuk."
    : "Akun ini belum terdaftar sebagai admin, jadi data tidak ditampilkan. Jalankan perbaikan di SQL Editor Supabase (lihat panduan).";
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

function isiPilihan(id, kunci, label) {
  const unik = [...new Set(semua.map(s => s[kunci]).filter(Boolean))].sort();
  $(id).replaceChildren(el("option", { value: "", textContent: label }),
    ...unik.map(v => el("option", { value: v, textContent: v })));
}

function mulai(data) {
  semua = data;
  isiPilihan("fKelas", "kelas", "Semua kelas");
  isiPilihan("fJurusan", "jurusan", "Semua jurusan");
  $("login").hidden = true;
  $("pesan").textContent = data.length ? "" : catatanKosong;
  $("panel").hidden = false;
  saring();
}

function saring() {
  const q = $("nama").value.trim().toLowerCase();
  tampilan = semua.filter(s => (s.nama || "").toLowerCase().includes(q)
    && (!$("fKelas").value || s.kelas === $("fKelas").value)
    && (!$("fJurusan").value || s.jurusan === $("fJurusan").value));
  $("jumlah").textContent = tampilan.length + " dari " + semua.length + " siswa";
  $("daftar").replaceChildren(...tampilan.map((s, i) => {
    return el("tr", {}, ...[i + 1, s.nama, s.nisn, s.kelas || "-", s.jurusan].map(v => el("td", { textContent: v })), el("td", {}, menuAksi(s)));
  }));
}

// Menu titik tiga per baris
function menuAksi(siswa) {
  const lihat = el("button", { type: "button", textContent: "Lihat nilai", onclick: () => { tutupMenu(); rincian(siswa); } });
  const hapus = el("button", { type: "button", className: "bahaya", textContent: "Hapus", onclick: () => { tutupMenu(); hapusSiswa(siswa); } });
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

async function hapusSiswa(siswa) {
  if (!confirm("Hapus data " + siswa.nama + " (NISN " + siswa.nisn + ")?\nData di database ikut terhapus dan tidak bisa dikembalikan.")) return;
  $("pesan").textContent = "";
  try {
    if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY) {
      const token = bacaSesi();
      if (!token) throw new Error("Sesi berakhir, silakan muat ulang lalu masuk lagi.");
      const res = await fetch(CONFIG.SUPABASE_URL + "/rest/v1/siswa_nilai?id=eq." + encodeURIComponent(siswa.id),
        { method: "DELETE", headers: { apikey: CONFIG.SUPABASE_KEY, Authorization: "Bearer " + token, Prefer: "return=representation" } });
      if (!res.ok) throw new Error("Gagal menghapus (kode " + res.status + ").");
      if (!(await res.json()).length) throw new Error("Tidak ada yang terhapus. Jalankan database/hapus.sql di SQL Editor Supabase.");
    } else {
      const sisa = JSON.parse(localStorage.getItem("nilai_demo") || "[]").filter(d => d.nisn !== siswa.nisn);
      localStorage.setItem("nilai_demo", JSON.stringify(sisa));
    }
    semua = semua.filter(d => d !== siswa);
    isiPilihan("fKelas", "kelas", "Semua kelas");
    isiPilihan("fJurusan", "jurusan", "Semua jurusan");
    saring();
    $("pesan").textContent = "";
  } catch (err) {
    $("pesan").textContent = err.message;
  }
}

const nilaiDari = (s, i, sem) => s.nilai?.[i]?.semester?.[sem] ?? "";

function rincian(s) {
  $("dNama").textContent = s.nama;
  $("dNilai").replaceChildren(el("table", {},
    el("tr", {}, ...["Mata pelajaran", ...SEMESTER].map(t => el("th", { textContent: t }))),
    ...MAPEL.map(([mapel], i) => el("tr", {}, el("td", { textContent: mapel }),
      ...SEMESTER.map(sem => el("td", { textContent: nilaiDari(s, i, sem) }))))));
  $("detail").showModal();
}

// Format default. Ubah bagian ini jika format Excel resmi sudah ada.
function ekspor() {
  if (!tampilan.length) return $("pesan").textContent = "Tidak ada data untuk diekspor.";
  if (!window.XLSX) return $("pesan").textContent = "Pustaka Excel gagal dimuat. Periksa internet.";
  const judul = ["No", "Nama", "NISN", "Kelas", "Jurusan", "Sekolah", "NPSN",
    ...MAPEL.flatMap(([mapel, aktif]) => aktif.map(sem => mapel + " (" + sem + ")"))];
  const baris = tampilan.map((s, n) => [n + 1, s.nama, s.nisn, s.kelas || "", s.jurusan, s.sekolah, s.npsn,
    ...MAPEL.flatMap(([, aktif], i) => aktif.map(sem => nilaiDari(s, i, sem)))]);
  const buku = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet([judul, ...baris]), "Nilai");
  XLSX.writeFile(buku, "data-nilai-siswa.xlsx");
}

$("cari").onsubmit = e => { e.preventDefault(); saring(); };
$("fKelas").onchange = $("fJurusan").onchange = saring;
$("ekspor").onclick = ekspor;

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
      const e = await res.json().catch(() => ({}));
      const alasan = e.error_description || e.msg || e.message || "";
      if (/invalid login/i.test(alasan)) throw new Error("Username atau password salah.");
      if (/not confirmed/i.test(alasan)) throw new Error("Akun belum dikonfirmasi. Aktifkan Auto Confirm di Supabase.");
      throw new Error("Login ditolak Supabase (kode " + res.status + "): " + alasan + " Periksa SUPABASE_KEY di config.js.");
    }
    const sesi = await res.json();
    simpanSesi(sesi.access_token, sesi.expires_in);
    mulai(await ambilData(sesi.access_token));
  } catch (err) {
    $("pesan").textContent = /fetch|network|load failed/i.test(err.message)
      ? "Tidak bisa terhubung ke Supabase. Periksa SUPABASE_URL di config.js dan koneksi internet."
      : err.message;
  }
};

// Sesi login disimpan di tab ini saja (hilang saat tab ditutup) dan kedaluwarsa otomatis.
const KUNCI_SESI = "sesi_admin";
function simpanSesi(token, detik) {
  try { sessionStorage.setItem(KUNCI_SESI, JSON.stringify({ token, habis: Date.now() + (detik - 60) * 1000 })); } catch {}
}
function bacaSesi() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KUNCI_SESI));
    return s && s.habis > Date.now() ? s.token : null;
  } catch { return null; }
}
function hapusSesi() { try { sessionStorage.removeItem(KUNCI_SESI); } catch {} }

$("keluar").onclick = () => { hapusSesi(); location.reload(); };

(async () => {
  if (!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY)) {
    $("pesan").textContent = "Mode demo: hanya menampilkan data yang diisi di browser ini.";
    $("keluar").hidden = true;
    return mulai(JSON.parse(localStorage.getItem("nilai_demo") || "[]").reverse());
  }
  const token = bacaSesi();
  if (token) {
    try { return mulai(await ambilData(token)); }
    catch { hapusSesi(); $("pesan").textContent = "Sesi berakhir, silakan masuk lagi."; }
  }
  $("login").hidden = false;
})();
