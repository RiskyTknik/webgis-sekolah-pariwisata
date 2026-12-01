/* =====================================================
   WebGIS Sekolah dan Pariwisata
   Bagian: 1 Peta | 2 Atribut | 3 Cluster & render | 4 Memuat data
           5 Statistik & grafik | 6 Filter | 7 Pencarian | 8 UI (tema, menu, lokasi)
   ===================================================== */

/* ===== 1. Peta, basemap, layer control ===== */
const map = L.map("map").setView([3.5, 125.5], 8); // diatur ulang oleh fitBounds

const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const satelit = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 18, attribution: "Tiles &copy; Esri" }
);

const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxZoom: 17,
    attribution: "&copy; OpenTopoMap, &copy; OpenStreetMap contributors"
});

const WARNA = { Sekolah: "#2563eb", Pariwisata: "#f97316" };
const getMarkerColor = k => WARNA[k] || "#6b7280";

/* ===== 2. Helper atribut ===== */
// Jika nama field di GeoJSON berbeda, tambahkan di daftar ini.
const FIELD = {
    nama: ["NAMA_OBJ"],
    kategori: ["KATEGORI"],
    subkat: ["SUB_KAT", "SUBKAT"],
    alamat: ["ALAMAT"],
    desa: ["DESA_KEL", "DESA", "KELURAHAN"],
    kecamatan: ["KECAMATAN", "KEC"],
    kabupaten: ["KABUPATEN", "KAB_KOTA", "KAB"]
};
const KOSONG = "Tidak tersedia";

function ambil(props, kunci) {
    for (const nama of FIELD[kunci]) {
        const v = props[nama];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
    }
    return KOSONG;
}

function aman(teks) {
    return String(teks)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buatPopup(f) {
    const p = f.properties;
    const [lng, lat] = f.geometry.coordinates;
    return `
        <h3>${aman(ambil(p, "nama"))}</h3>
        <p><b>Kategori:</b> ${aman(ambil(p, "kategori"))}</p>
        <p><b>Subkategori:</b> ${aman(ambil(p, "subkat"))}</p>
        <p><b>Alamat:</b> ${aman(ambil(p, "alamat"))}</p>
        <p><b>Desa/Kelurahan:</b> ${aman(ambil(p, "desa"))}</p>
        <p><b>Kecamatan:</b> ${aman(ambil(p, "kecamatan"))}</p>
        <p><b>Kabupaten:</b> ${aman(ambil(p, "kabupaten"))}</p>
        <a class="nav-link-map" target="_blank" rel="noopener"
           href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}">Rute ke lokasi</a>
    `;
}

/* ===== 3. Cluster dan render ===== */
function buatCluster(kelas) {
    return L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 45,
        iconCreateFunction: c => L.divIcon({
            html: `<div class="cluster-icon ${kelas}" style="width:36px;height:36px">${c.getChildCount()}</div>`,
            className: "",
            iconSize: [36, 36]
        })
    });
}

const grupSekolah = buatCluster("school").addTo(map);
const grupWisata = buatCluster("tourism").addTo(map);
let layerControl;
let semuaFitur = [];
const state = { kategori: "Semua", kecamatan: "" };

function buatMarker(f) {
    const [lng, lat] = f.geometry.coordinates;
    const kat = ambil(f.properties, "kategori");
    return L.circleMarker([lat, lng], {
        radius: 8,
        fillColor: getMarkerColor(kat),
        color: "#ffffff",
        weight: 1.5,
        fillOpacity: 0.95
    }).bindPopup(buatPopup(f));
}

function fiturTerpilih() {
    return semuaFitur.filter(f =>
        (state.kecamatan === "" || ambil(f.properties, "kecamatan") === state.kecamatan)
    );
}

function render() {
    grupSekolah.clearLayers();
    grupWisata.clearLayers();

    const data = fiturTerpilih();
    data.forEach(f => {
        const kat = ambil(f.properties, "kategori");
        if (state.kategori !== "Semua" && state.kategori !== kat) return;
        if (kat === "Sekolah") grupSekolah.addLayer(buatMarker(f));
        else if (kat === "Pariwisata") grupWisata.addLayer(buatMarker(f));
    });

    perbaruiStatistik(data);
}

/* ===== 4. Memuat GeoJSON ===== */
fetch("data/sekolah_pariwisata.geojson")
    .then(res => {
        if (!res.ok) throw new Error("Gagal memuat GeoJSON (cek nama file dan folder data/)");
        return res.json();
    })
    .then(data => {
        // validasi: hanya titik yang punya koordinat angka
        semuaFitur = (data.features || []).filter(f =>
            f.geometry && f.geometry.type === "Point" &&
            f.geometry.coordinates.length >= 2 &&
            f.geometry.coordinates.every(n => typeof n === "number" && isFinite(n))
        );
        if (semuaFitur.length !== (data.features || []).length) {
            console.warn("Ada fitur yang dilewati karena bukan titik valid.");
        }

        isiFilterKecamatan();
        render();

        layerControl = L.control.layers(
            { "OpenStreetMap": osm, "Satelit": satelit, "Topografi": topo },
            { "Sekolah": grupSekolah, "Pariwisata": grupWisata },
            { collapsed: true }
        ).addTo(map);

        const semua = L.featureGroup([grupSekolah, grupWisata]);
        if (semua.getBounds().isValid()) map.fitBounds(semua.getBounds(), { padding: [30, 30] });

        muatBatas("batas_kabupaten.geojson", "Batas kabupaten/kota", "#5b6b70", 1.6);
        muatBatas("batas_kecamatan.geojson", "Batas kecamatan", "#8fa0a5", 0.8);
    })
    .catch(err => {
        console.error(err);
        alert(err.message + "\nJalankan lewat Live Server atau GitHub Pages, bukan klik dua kali index.html.");
    });

// Batas administrasi (opsional): dilewati jika file tidak ada.
function muatBatas(url, nama, warna, tebal) {
    fetch(url)
        .then(res => { if (!res.ok) throw new Error("tidak ada"); return res.json(); })
        .then(data => {
            const layer = L.geoJSON(data, {
                style: { color: warna, weight: tebal, fill: false },
                interactive: false
            }).addTo(map);
            layer.bringToBack();
            layerControl.addOverlay(layer, nama);
        })
        .catch(() => {});
}

/* ===== 5. Statistik dan grafik ===== */
function hitung(data, kat) {
    return data.filter(f => ambil(f.properties, "kategori") === kat).length;
}

function perbaruiStatistik(data) {
    const s = hitung(data, "Sekolah");
    const w = hitung(data, "Pariwisata");
    document.getElementById("countSekolah").textContent = s;
    document.getElementById("countWisata").textContent = w;
    document.getElementById("countTotal").textContent = data.length;
    document.getElementById("filterAll") && (document.getElementById("filterAll").textContent = data.length);
    document.getElementById("filterSchool") && (document.getElementById("filterSchool").textContent = s);
    document.getElementById("filterTourism") && (document.getElementById("filterTourism").textContent = w);
}

function buatGrafik() {
    const per = {};
    semuaFitur.forEach(f => {
        const kec = ambil(f.properties, "kecamatan");
        const kat = ambil(f.properties, "kategori");
        per[kec] = per[kec] || { Sekolah: 0, Pariwisata: 0 };
        if (per[kec][kat] !== undefined) per[kec][kat]++;
    });

    const baris = Object.entries(per)
        .map(([nama, v]) => ({ nama, s: v.Sekolah, t: v.Pariwisata, total: v.Sekolah + v.Pariwisata }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

    const maks = Math.max(1, ...baris.map(b => b.total));
    document.getElementById("chart").innerHTML = baris.map(b => `
        <div class="bar-row">
            <span class="bar-label" title="${aman(b.nama)}">${aman(b.nama)}</span>
            <div class="bar-track" style="width:${(b.total / maks) * 100}%">
                <i class="s" style="width:${b.total ? (b.s / b.total) * 100 : 0}%"></i>
                <i class="t" style="width:${b.total ? (b.t / b.total) * 100 : 0}%"></i>
            </div>
            <span class="bar-total">${b.total}</span>
        </div>`).join("");
}

/* ===== 6. Filter kategori dan kecamatan ===== */
function isiFilterKecamatan() {
    const select = document.getElementById("kecFilter");
    const daftar = [...new Set(semuaFitur.map(f => ambil(f.properties, "kecamatan")))].sort();
    daftar.forEach(k => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = k;
        select.appendChild(opt);
    });
    select.addEventListener("change", () => { state.kecamatan = select.value; render(); });
    buatGrafik();
}

const tombolFilter = document.querySelectorAll("#filter button");
tombolFilter.forEach(btn => {
    btn.addEventListener("click", () => {
        tombolFilter.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.kategori = btn.dataset.kategori;
        render();
    });
});

/* ===== 7. Pencarian nama objek ===== */
const inputCari = document.getElementById("search");
const daftarCari = document.getElementById("searchResult");

inputCari.addEventListener("input", () => {
    const kata = inputCari.value.trim().toLowerCase();
    daftarCari.innerHTML = "";
    if (kata.length < 2) return;

    semuaFitur
        .filter(f => ambil(f.properties, "nama").toLowerCase().includes(kata))
        .slice(0, 15)
        .forEach(f => {
            const li = document.createElement("li");
            const kat = ambil(f.properties, "kategori");
            li.innerHTML = `<i class="legend-dot" style="background:${getMarkerColor(kat)}"></i>${aman(ambil(f.properties, "nama"))}`;
            li.addEventListener("click", () => {
                const [lng, lat] = f.geometry.coordinates;
                map.setView([lat, lng], 16);
                L.popup().setLatLng([lat, lng]).setContent(buatPopup(f)).openOn(map);
                daftarCari.innerHTML = "";
            });
            daftarCari.appendChild(li);
        });
});

/* ===== 8. UI: tema gelap, menu mobile, lokasi saya ===== */
const body = document.body;
const temaTombol = document.getElementById("themeToggle");

function setTema(gelap) {
    body.classList.toggle("dark", gelap);
    document.getElementById("themeIcon").textContent = gelap ? "☀" : "☾";
    document.getElementById("themeText").textContent = gelap ? "Mode terang" : "Mode gelap";
    temaTombol.setAttribute("aria-label", gelap ? "Aktifkan mode terang" : "Aktifkan mode gelap");
    try { localStorage.setItem("tema", gelap ? "gelap" : "terang"); } catch (e) {}
}
let temaAwal = false;
try { temaAwal = localStorage.getItem("tema") === "gelap"; } catch (e) {}
setTema(temaAwal);
temaTombol.addEventListener("click", () => setTema(!body.classList.contains("dark")));

const sidebar = document.getElementById("sidebar");
document.getElementById("menuToggle").addEventListener("click", () => sidebar.classList.toggle("open"));
document.querySelectorAll(".nav-link").forEach(a =>
    a.addEventListener("click", () => sidebar.classList.remove("open")));

let penandaLokasi;
document.getElementById("locateButton").addEventListener("click", () => {
    map.locate({ setView: true, maxZoom: 15 });
});
map.on("locationfound", e => {
    if (penandaLokasi) map.removeLayer(penandaLokasi);
    penandaLokasi = L.circleMarker(e.latlng, {
        radius: 9, color: "#fff", weight: 3, fillColor: "#0ea5e9", fillOpacity: 1
    }).addTo(map).bindPopup("Lokasi kamu").openPopup();
});
map.on("locationerror", () => alert("Lokasi tidak dapat diakses. Izinkan akses lokasi di browser."));
