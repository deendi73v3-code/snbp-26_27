const JURUSAN = ["Teknik Mesin", "Teknik Otomotif", "Teknik Pengelasan dan Fabrikasi Logam",
  "Pengembangan Perangkat Lunak dan Gim", "Teknik Jaringan Komputer dan Telekomunikasi",
  "Akuntansi dan Keuangan Lembaga", "Desain Komunikasi Visual", "Desain Produksi Busana"];
const CONTOH = { nama: "Contoh: Budi Santoso", nisn: "Contoh: 0012345678", sekolah: "Contoh: SMKN 1 Kota Bekasi",
  no_hp: "Contoh: 081234567890", kelas: "Contoh: X-XI-XII AK A" };
const GRUP = [
  ["Data siswa", [["nama", "Nama siswa"], ["nisn", "NISN", "\\d{10}"], ["no_hp", "Nomor HP", "08\\d{8,12}", "Nomor HP diawali 08, total 10 sampai 14 angka"]]],
  ["Data sekolah", [["sekolah", "Nama sekolah"], ["kelas", "Kelas"], ["jurusan", "Jurusan"]]]
];
const data = { biodata: {}, nilai: {} };
let sesi = 1, selesai = false;
const $ = id => document.getElementById(id);

function el(tag, props = {}, ...anak) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...anak);
  return e;
}

function biodata() {
  return GRUP.map(([judul, daftar]) => el("fieldset", {}, el("legend", { textContent: judul }),
    ...daftar.map(([id, label, pola, petunjuk]) => {
      const input = id === "jurusan"
        ? el("select", { required: true }, el("option", { value: "", textContent: "Pilih jurusan" }),
            ...JURUSAN.map(j => el("option", { value: j, textContent: j })))
        : el("input", { required: true, placeholder: CONTOH[id] });
      input.value = data.biodata[id] || "";
      if (pola) { input.pattern = pola; input.inputMode = "numeric"; input.title = petunjuk || (label + " berupa 10 angka"); }
      input.oninput = () => data.biodata[id] = input.value.trim();
      return el("label", { className: id === "jurusan" ? "lebar" : "" }, label, input);
    })));
}

function tabel() {
  const kepala = el("thead");
  kepala.innerHTML = '<tr><th rowspan="2">No</th><th rowspan="2">Mata pelajaran</th><th colspan="2">Kelas 10</th><th colspan="2">Kelas 11</th><th>Kelas 12</th></tr><tr><th>Sem. 1</th><th>Sem. 2</th><th>Sem. 1</th><th>Sem. 2</th><th>Sem. 1</th></tr>';
  const badan = el("tbody", {}, ...MAPEL.map(([nama, aktif], i) =>
    el("tr", {}, el("td", { className: "no", textContent: String(i + 1).padStart(2, "0") }), el("td", { className: "mapel", textContent: nama }),
      ...SEMESTER.map(s => {
        if (!aktif.includes(s)) return el("td", { className: "off" }, el("span", { className: "kosong", textContent: "—" }));
        const kunci = i + "_" + s;
        const input = el("input", { type: "number", min: 0, max: 100, step: "0.01", required: true, value: data.nilai[kunci] ?? "", placeholder: "0-100" });
        input.inputMode = "decimal"; input.enterKeyHint = "next"; input.onfocus = () => input.select();
        input.setAttribute("aria-label", nama + " semester " + s);
        input.oninput = () => data.nilai[kunci] = input.value;
        const [kls, sm] = s.split("-");
        return (() => { const td = el("td", {}, input); td.dataset.label = "Kelas " + kls + " • Sem " + sm; return td; })();
      }))));
  const tabelNilai = el("table", { className: "tabel-nilai" }, kepala, badan);
  const info = el("p", { className: "progres" });
  const hitung = () => {
    const semuaInput = [...tabelNilai.querySelectorAll("input")];
    info.textContent = "Terisi " + semuaInput.filter(i => i.value !== "").length + " dari " + semuaInput.length + " kolom";
  };
  const gulir = el("div", { className: "gulir" }, tabelNilai);
  gulir.addEventListener("input", hitung);
  hitung();
  return el("div", {}, info, gulir);
}

function tampil() {
  $("isi").replaceChildren(
    el("small", { textContent: "Sesi 0" + sesi }),
    el("h2", { textContent: sesi === 1 ? "Biodata siswa" : "Nilai rapor" }),
    el("p", { textContent: sesi === 1 ? "Cocokkan identitas siswa dan sekolah dengan data pada rapor." : "Isi nilai pada kolom semester yang sesuai, dari kelas 10 hingga kelas 12." }),
    ...(sesi === 1 ? biodata() : [tabel()]));
  $("nomor").textContent = "0" + sesi;
  $("maju").value = sesi;
  $("nav1").className = sesi === 1 ? "aktif" : "";
  $("nav2").className = sesi === 2 ? "aktif" : "";
  $("panduan").textContent = sesi === 1
    ? "Gunakan data di rapor atau dokumen sekolah. Periksa kembali NISN dan NPSN sebelum lanjut."
    : "Masukkan nilai 0 sampai 100. Tanda — berarti mata pelajaran tidak diambil di semester itu.";
  $("ringkas").hidden = sesi === 1;
  $("ringkas").replaceChildren(el("small", { textContent: "Data siswa" }),
    ...["nama", "sekolah", "kelas", "jurusan", "nisn"].map(k => el("div", { textContent: data.biodata[k] || "" })));
  $("kembali").hidden = sesi === 1;
  $("lanjut").textContent = sesi === 1 ? "Lanjut ke nilai rapor →" : "Simpan data";
  $("pesan").textContent = "";
}

function pindah(tujuan) {
  if (selesai || tujuan === sesi) return;
  if (tujuan === 2 && !$("form").reportValidity()) return;
  sesi = tujuan;
  tampil();
}
$("nav1").onclick = $("kembali").onclick = () => pindah(1);
$("nav2").onclick = () => pindah(2);

$("form").onsubmit = async e => {
  e.preventDefault();
  if (sesi === 1) return pindah(2);
  if (!e.target.reportValidity()) return;
  $("konfirmasi").showModal();
};
$("batal").onclick = () => $("konfirmasi").close();
$("ya").onclick = () => { $("konfirmasi").close(); kirim(); };

async function kirim() {
  $("lanjut").disabled = true;
  try {
    const nilai = MAPEL.map(([mapel, aktif], i) => ({
      mapel, semester: Object.fromEntries(aktif.map(s => [s, Number(data.nilai[i + "_" + s])]))
    }));
    const hasil = await simpanData({ ...data.biodata, nilai });
    selesai = true;
    $("isi").replaceChildren(el("h2", { textContent: "Selesai ✓" }), el("p", { textContent: hasil }));
    $("form").querySelector(".aksi").hidden = true;
  } catch (err) {
    $("pesan").textContent = err.message;
    $("lanjut").disabled = false;
  }
}

tampil();
