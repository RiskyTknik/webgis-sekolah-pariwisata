
/* =====================================================
   WEBGIS SEKOLAH DAN PARIWISATA
   Leaflet + OpenStreetMap + GeoJSON + OSRM
===================================================== */

/* =====================================================
   1. INISIALISASI PETA
===================================================== */

const map = L.map("map").setView([3.5, 125.5], 8);

const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);


/* =====================================================
   2. KONFIGURASI WARNA
===================================================== */

const WARNA = {
    Sekolah: "#2563eb",
    Pariwisata: "#f97316"
};

function getMarkerColor(kategori) {
    return WARNA[kategori] || "#6b7280";
}


/* =====================================================
   3. KONFIGURASI FIELD GEOJSON
===================================================== */

const FIELD = {
    nama: ["NAMA_OBJ"],
    kategori: ["KATEGORI"],
    subkat: ["SUB_KAT", "SUBKAT"],
    alamat: ["ALAMAT"],
    desa: ["DESA_KEL", "DESA", "KELURAHAN"],
    kecamatan: ["KECAMATAN", "KEC"],
    kabupaten: ["KABUPATEN", "KAB_KOTA", "KAB"]
};

function ambil(props, kunci) {
    for (const nama of FIELD[kunci]) {
        const nilai = props[nama];

        if (
            nilai !== undefined &&
            nilai !== null &&
            String(nilai).trim() !== ""
        ) {
            return String(nilai).trim();
        }
    }

    return "Tidak tersedia";
}


/* =====================================================
   4. FUNGSI KEAMANAN HTML
===================================================== */

function aman(teks) {
    return String(teks)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =====================================================
   5. POPUP INFORMASI
===================================================== */

function buatPopup(props) {
    return `
        <div class="popup-content">
            <h3>${aman(ambil(props, "nama"))}</h3>

            <p>
                <b>Kategori:</b>
                ${aman(ambil(props, "kategori"))}
            </p>

            <p>
                <b>Subkategori:</b>
                ${aman(ambil(props, "subkat"))}
            </p>

            <p>
                <b>Alamat:</b>
                ${aman(ambil(props, "alamat"))}
            </p>

            <p>
                <b>Desa/Kelurahan:</b>
                ${aman(ambil(props, "desa"))}
            </p>

            <p>
                <b>Kecamatan:</b>
                ${aman(ambil(props, "kecamatan"))}
            </p>

            <p>
                <b>Kabupaten:</b>
                ${aman(ambil(props, "kabupaten"))}
            </p>
        </div>
    `;
}


/* =====================================================
   6. VARIABEL GLOBAL
===================================================== */

let semuaFitur = [];

let layerSekolah;
let layerWisata;
let layerControl;

let selectedFeature = null;

let currentUserLocation = null;

let locationLayer = L.layerGroup().addTo(map);
let routeLayer = L.layerGroup().addTo(map);

let legendEl;


/* =====================================================
   7. MEMBUAT MARKER GEOJSON
===================================================== */

function buatLayer(data, kategori) {

    return L.geoJSON(data, {

        filter: function(feature) {
            return ambil(feature.properties, "kategori") === kategori;
        },

        pointToLayer: function(feature, latlng) {

            return L.circleMarker(latlng, {
                radius: 7,
                fillColor: getMarkerColor(kategori),
                color: "#ffffff",
                weight: 1.5,
                fillOpacity: 0.9
            });
        },

        onEachFeature: function(feature, layer) {

            layer.bindPopup(buatPopup(feature.properties));

            layer.on("click", function() {

                selectedFeature = feature;

                tampilkanTujuan(feature);

            });
        }
    });
}


/* =====================================================
   8. MEMUAT DATA GEOJSON
===================================================== */

fetch("data/sekolah_pariwisata.geojson")

    .then(function(response) {

        if (!response.ok) {
            throw new Error(
                "Gagal memuat GeoJSON. Periksa folder data."
            );
        }

        return response.json();
    })

    .then(function(data) {

        semuaFitur = data.features || [];

        layerSekolah = buatLayer(data, "Sekolah");

        layerWisata = buatLayer(data, "Pariwisata");

        layerSekolah.addTo(map);

        layerWisata.addTo(map);

        const semuaLayer = L.featureGroup([
            layerSekolah,
            layerWisata
        ]);

        if (semuaLayer.getBounds().isValid()) {

            map.fitBounds(
                semuaLayer.getBounds(),
                { padding: [30, 30] }
            );
        }

        hitungStatistik();

        buatLayerControl();

        aktifkanFilter();

        aktifkanPencarian();

        muatBatas(
            "data/batas_kecamatan.geojson",
            "Batas kecamatan",
            "#8fa0a5",
            1
        );

        muatBatas(
            "data/batas_kabupaten.geojson",
            "Batas kabupaten",
            "#5b6b70",
            1.6
        );

    })

    .catch(function(error) {

        console.error(error);

        alert(
            error.message +
            "\nJalankan menggunakan Live Server atau GitHub Pages."
        );
    });


/* =====================================================
   9. STATISTIK OBJEK
===================================================== */

function hitungStatistik() {

    const jumlahSekolah = semuaFitur.filter(function(feature) {
        return ambil(feature.properties, "kategori") === "Sekolah";
    }).length;

    const jumlahWisata = semuaFitur.filter(function(feature) {
        return ambil(feature.properties, "kategori") === "Pariwisata";
    }).length;

    const total = semuaFitur.length;

    // Statistik dashboard
    document.getElementById("countSekolah").textContent = jumlahSekolah;
    document.getElementById("countWisata").textContent = jumlahWisata;
    document.getElementById("countTotal").textContent = total;

    // Statistik filter sidebar
    const filterAll = document.getElementById("filterAll");
    const filterSchool = document.getElementById("filterSchool");
    const filterTourism = document.getElementById("filterTourism");

    if (filterAll) filterAll.textContent = total;
    if (filterSchool) filterSchool.textContent = jumlahSekolah;
    if (filterTourism) filterTourism.textContent = jumlahWisata;
}


/* =====================================================
   10. LAYER CONTROL
===================================================== */

function buatLayerControl() {

    layerControl = L.control.layers(

        {
            "OpenStreetMap": osm
        },

        {
            "Sekolah": layerSekolah,
            "Pariwisata": layerWisata
        },

        {
            collapsed: false
        }

    ).addTo(map);
}


/* =====================================================
   11. BATAS ADMINISTRASI
===================================================== */

function muatBatas(url, nama, warna, tebal) {

    fetch(url)

        .then(function(response) {

            if (!response.ok) {
                throw new Error("File batas tidak ditemukan");
            }

            return response.json();
        })

        .then(function(data) {

            const layer = L.geoJSON(data, {

                style: {
                    color: warna,
                    weight: tebal,
                    fill: false
                },

                interactive: false

            }).addTo(map);

            layer.bringToBack();

            if (layerControl) {
                layerControl.addOverlay(layer, nama);
            }

            if (legendEl) {
                const batas = legendEl.querySelector(".baris-batas");

                if (batas) batas.style.display = "block";
            }
        })

        .catch(function(error) {

            console.warn(nama + " tidak dimuat:", error.message);

        });
}


/* =====================================================
   12. LEGENDA PETA
===================================================== */

const legend = L.control({
    position: "bottomright"
});

legend.onAdd = function() {

    const div = L.DomUtil.create("div", "legend");

    div.innerHTML = `
        <h4>Legenda</h4>

        <div>
            <span class="dot dot-sekolah"></span>
            Sekolah
        </div>

        <div>
            <span class="dot dot-wisata"></span>
            Pariwisata
        </div>

        <div class="baris-batas" style="display:none">
            <span class="line"></span>
            Batas wilayah
        </div>
    `;

    legendEl = div;

    return div;
};

legend.addTo(map);


/* =====================================================
   13. FILTER KATEGORI
===================================================== */

function aktifkanFilter() {

    const tombol = document.querySelectorAll("#filter button");

    tombol.forEach(function(btn) {

        btn.addEventListener("click", function() {

            tombol.forEach(function(b) {
                b.classList.remove("active");
            });

            btn.classList.add("active");

            const pilihan = btn.dataset.kategori;

            const tampilSekolah =
                pilihan === "Semua" ||
                pilihan === "Sekolah";

            const tampilWisata =
                pilihan === "Semua" ||
                pilihan === "Pariwisata";

            if (tampilSekolah) {
                layerSekolah.addTo(map);
            } else {
                map.removeLayer(layerSekolah);
            }

            if (tampilWisata) {
                layerWisata.addTo(map);
            } else {
                map.removeLayer(layerWisata);
            }
        });
    });
}


/* =====================================================
   14. PENCARIAN OBJEK
===================================================== */

function aktifkanPencarian() {

    const input = document.getElementById("search");

    const daftar = document.getElementById("searchResult");

    if (!input || !daftar) return;

    input.addEventListener("input", function() {

        const kata = input.value.trim().toLowerCase();

        daftar.innerHTML = "";

        if (kata.length < 2) return;

        semuaFitur

            .filter(function(feature) {

                return ambil(
                    feature.properties,
                    "nama"
                ).toLowerCase().includes(kata);

            })

            .slice(0, 15)

            .forEach(function(feature) {

                const li = document.createElement("li");

                const kategori = ambil(
                    feature.properties,
                    "kategori"
                );

                li.innerHTML = `
                    <span
                        class="dot"
                        style="background:${getMarkerColor(kategori)}">
                    </span>
                    ${aman(ambil(feature.properties, "nama"))}
                `;

                li.addEventListener("click", function() {

                    const koordinat = getLatLng(feature);

                    selectedFeature = feature;

                    map.setView(koordinat, 16);

                    L.popup()
                        .setLatLng(koordinat)
                        .setContent(buatPopup(feature.properties))
                        .openOn(map);

                    tampilkanTujuan(feature);

                    daftar.innerHTML = "";
                });

                daftar.appendChild(li);

            });
    });
}


/* =====================================================
   15. MENGAMBIL KOORDINAT OBJEK
===================================================== */

function getLatLng(feature) {

    const koordinat = feature.geometry.coordinates;

    return L.latLng(
        koordinat[1],
        koordinat[0]
    );
}


/* =====================================================
   16. MEMBUAT PANEL PENGUKURAN RUTE
===================================================== */

function buatPanelRute() {

    if (document.getElementById("routePanel")) return;

    const panel = document.createElement("section");

    panel.id = "routePanel";

    panel.innerHTML = `
        <div class="route-heading">
            <h3>Pengukuran Jarak dan Rute</h3>

            <p>
                Pilih marker sekolah atau wisata,
                kemudian ukur jarak dari lokasi Anda.
            </p>
        </div>

        <div id="selectedDestination">
            Belum ada tujuan yang dipilih.
        </div>

        <button id="routeButton" type="button">
            Ukur Jarak & Tampilkan Rute
        </button>

        <button id="clearRouteButton" type="button">
            Hapus Rute
        </button>

        <div id="routeResult" aria-live="polite">
            Hasil pengukuran akan ditampilkan di sini.
        </div>
    `;

    const style = document.createElement("style");

    style.textContent = `
        #routePanel {
            margin: 15px 0;
            padding: 18px;
            background: var(--panel-bg, #ffffff);
            border: 1px solid #dbe2ea;
            border-radius: 12px;
            color: var(--text-color, #1f2937);
        }

        #routePanel h3 {
            margin: 0 0 8px;
        }

        #routePanel p {
            font-size: 13px;
            line-height: 1.5;
        }

        #selectedDestination {
            margin: 12px 0;
            padding: 10px;
            background: #f1f5f9;
            border-radius: 8px;
            font-size: 13px;
        }

        #routePanel button {
            padding: 10px 14px;
            margin: 4px 4px 4px 0;
            border: none;
            border-radius: 7px;
            cursor: pointer;
            background: #2563eb;
            color: white;
            font-weight: 600;
        }

        #routePanel button:hover {
            opacity: 0.85;
        }

        #clearRouteButton {
            background: #64748b !important;
        }

        #routeResult {
            margin-top: 12px;
            padding: 12px;
            background: #eff6ff;
            border-radius: 8px;
            font-size: 13px;
            line-height: 1.8;
        }
    `;

    document.head.appendChild(style);

    const mapPanel = document.querySelector(".map-panel");

    const mapElement = document.getElementById("map");

    if (mapPanel && mapElement) {

        mapElement.insertAdjacentElement("afterend", panel);

    } else {

        document.body.appendChild(panel);

    }

    document.getElementById("routeButton")
        .addEventListener("click", runRoute);

    document.getElementById("clearRouteButton")
        .addEventListener("click", hapusRute);
}

buatPanelRute();


/* =====================================================
   17. MENAMPILKAN TUJUAN TERPILIH
===================================================== */

function tampilkanTujuan(feature) {

    const tujuan = document.getElementById("selectedDestination");

    if (!tujuan) return;

    tujuan.innerHTML = `
        <b>Tujuan:</b>
        ${aman(ambil(feature.properties, "nama"))}
        <br>
        <b>Kategori:</b>
        ${aman(ambil(feature.properties, "kategori"))}
        <br>
        <small>
            Tekan tombol ukur jarak untuk menghitung perjalanan.
        </small>
    `;
}


/* =====================================================
   18. MENDAPATKAN LOKASI PENGGUNA
===================================================== */

function getUserLocation() {

    return new Promise(function(resolve, reject) {

        if (!navigator.geolocation) {

            reject(
                new Error("Browser tidak mendukung GPS.")
            );

            return;
        }

        navigator.geolocation.getCurrentPosition(

            function(position) {

                resolve(
                    L.latLng(
                        position.coords.latitude,
                        position.coords.longitude
                    )
                );

            },

            function(error) {

                let pesan = "Gagal mendapatkan lokasi.";

                if (error.code === 1) {
                    pesan = "Izin lokasi ditolak. Aktifkan izin lokasi browser.";
                } else if (error.code === 2) {
                    pesan = "Lokasi perangkat tidak tersedia.";
                } else if (error.code === 3) {
                    pesan = "Waktu pencarian lokasi habis. Coba lagi.";
                }

                reject(new Error(pesan));

            },

            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0
            }

        );
    });
}


/* =====================================================
   19. MENGHITUNG JARAK GARIS LURUS
===================================================== */

function distanceMeters(lokasiAwal, lokasiTujuan) {

    const R = 6371000;

    const lat1 = lokasiAwal.lat * Math.PI / 180;

    const lat2 = lokasiTujuan.lat * Math.PI / 180;

    const deltaLat =
        (lokasiTujuan.lat - lokasiAwal.lat) * Math.PI / 180;

    const deltaLng =
        (lokasiTujuan.lng - lokasiAwal.lng) * Math.PI / 180;

    const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLng / 2) ** 2;

    const c = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );

    return R * c;
}


/* =====================================================
   20. FORMAT JARAK
===================================================== */

function formatDistance(meter) {

    if (meter >= 1000) {

        return (meter / 1000).toFixed(2) + " km";

    }

    return Math.round(meter) + " meter";
}


/* =====================================================
   21. FORMAT WAKTU
===================================================== */

function formatDuration(seconds) {

    const totalMenit = Math.round(seconds / 60);

    const jam = Math.floor(totalMenit / 60);

    const menit = totalMenit % 60;

    if (jam > 0) {

        return jam + " jam " + menit + " menit";

    }

    return menit + " menit";
}


/* =====================================================
   22. MENGHITUNG DAN MENAMPILKAN RUTE
===================================================== */

async function runRoute() {

    const hasil = document.getElementById("routeResult");

    if (!selectedFeature) {

        hasil.textContent =
            "Pilih marker sekolah atau wisata terlebih dahulu.";

        return;
    }

    hasil.textContent = "Sedang mengambil lokasi perangkat...";

    try {

        // Mengambil lokasi GPS pengguna
        currentUserLocation = await getUserLocation();

        // Mengambil koordinat tujuan
        const destination = getLatLng(selectedFeature);

        // Menghitung jarak garis lurus
        const straightDistance = distanceMeters(
            currentUserLocation,
            destination
        );

        // Menampilkan marker lokasi pengguna
        locationLayer.clearLayers();

        L.marker(currentUserLocation)
            .bindPopup("<b>Lokasi Anda</b>")
            .addTo(locationLayer);

        hasil.textContent = "Sedang menghitung rute perjalanan...";

        // Menghapus rute lama
        routeLayer.clearLayers();

        // Menghubungi layanan OSRM
        const url =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${currentUserLocation.lng},${currentUserLocation.lat};` +
            `${destination.lng},${destination.lat}` +
            `?overview=full&geometries=geojson`;

        const response = await fetch(url);

        if (!response.ok) {

            throw new Error(
                "Layanan penghitungan rute tidak dapat dihubungi."
            );
        }

        const data = await response.json();

        if (
            data.code !== "Ok" ||
            !data.routes ||
            data.routes.length === 0
        ) {

            throw new Error(
                "Rute menuju lokasi tersebut tidak ditemukan."
            );
        }

        const route = data.routes[0];

        // Membuat garis rute pada peta
        const garisRute = L.geoJSON({

            type: "Feature",

            properties: {},

            geometry: route.geometry

        }, {

            style: {
                color: "#7c3aed",
                weight: 5,
                opacity: 0.85
            }

        }).addTo(routeLayer);

        // Marker lokasi awal
        L.circleMarker(currentUserLocation, {

            radius: 9,
            color: "#ffffff",
            weight: 2,
            fillColor: "#16a34a",
            fillOpacity: 1

        })
            .bindPopup("<b>Lokasi awal Anda</b>")
            .addTo(routeLayer);

        // Marker tujuan
        L.marker(destination)
            .bindPopup(
                "<b>Tujuan:</b> " +
                aman(ambil(selectedFeature.properties, "nama"))
            )
            .addTo(routeLayer);

        // Zoom agar seluruh rute terlihat
        map.fitBounds(
            garisRute.getBounds(),
            { padding: [40, 40] }
        );

        // Menampilkan hasil pengukuran
        hasil.innerHTML = `

            <h4>Hasil Pengukuran Jarak</h4>

            <b>Tujuan:</b>
            ${aman(ambil(selectedFeature.properties, "nama"))}
            <br>

            <b>Jarak garis lurus:</b>
            ${formatDistance(straightDistance)}
            <br>

            <b>Jarak perjalanan melalui jalan:</b>
            ${(route.distance / 1000).toFixed(2)} km
            <br>

            <b>Estimasi waktu perjalanan:</b>
            ${formatDuration(route.duration)}
            <br>

            <small>
                Rute menggunakan layanan OSRM.
                Estimasi waktu bukan kondisi lalu lintas langsung.
                Hasil bergantung pada ketersediaan jaringan jalan.
            </small>
        `;

    } catch (error) {

        console.error(error);

        hasil.textContent = error.message;

    }
}


/* =====================================================
   23. MENGHAPUS RUTE
===================================================== */

function hapusRute() {

    routeLayer.clearLayers();

    locationLayer.clearLayers();

    currentUserLocation = null;

    const hasil = document.getElementById("routeResult");

    if (hasil) {

        hasil.textContent =
            "Rute telah dihapus. Pilih tujuan untuk mengukur kembali.";

    }
}


/* =====================================================
   24. TOMBOL LOKASI SAYA
===================================================== */

const locateButton = document.getElementById("locateButton");

if (locateButton) {

    locateButton.addEventListener("click", async function() {

        try {

            locateButton.textContent = "Mencari lokasi...";

            const lokasi = await getUserLocation();

            currentUserLocation = lokasi;

            locationLayer.clearLayers();

            L.marker(lokasi)
                .bindPopup("<b>Lokasi Anda</b>")
                .addTo(locationLayer)
                .openPopup();

            map.setView(lokasi, 15);

            locateButton.textContent = "Lokasi saya";

        } catch (error) {

            alert(error.message);

            locateButton.textContent = "Lokasi saya";

        }
    });
}


/* =====================================================
   SELESAI
===================================================== */

console.log(
    "WebGIS Sekolah dan Pariwisata berhasil diinisialisasi."
);
