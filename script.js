
/* WebGIS Sekolah dan Pariwisata - UI refresh */

const map = L.map("map").setView([3.5, 125.5], 8);

const osm = L.tileLayer(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }
).addTo(map);

const WARNA = {
  Sekolah: "#2563eb",
  Pariwisata: "#f97316"
};

const FIELD = {
  nama: ["NAMA_OBJ"],
  kategori: ["KATEGORI"],
  subkat: ["SUB_KAT", "SUBKAT"],
  alamat: ["ALAMAT"],
  desa: ["DESA_KEL", "DESA", "KELURAHAN"],
  kecamatan: ["KECAMATAN", "KEC"],
  kabupaten: ["KABUPATEN", "KAB_KOTA", "KAB"]
};

let semuaFitur = [];
let layerSekolah, layerWisata, layerControl;
let legendEl;

function ambil(props, key) {
  for (const field of FIELD[key] || []) {
    const value = props?.[field];

    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    ) {
      return String(value).trim();
    }
  }

  return "Tidak tersedia";
}

function aman(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buatPopup(props) {
  return `
    <div class="popup-detail">
      <h3>${aman(ambil(props, "nama"))}</h3>
      <p><b>Kategori:</b> ${aman(ambil(props, "kategori"))}</p>
      <p><b>Subkategori:</b> ${aman(ambil(props, "subkat"))}</p>
      <p><b>Alamat:</b> ${aman(ambil(props, "alamat"))}</p>
      <p><b>Desa/Kelurahan:</b> ${aman(ambil(props, "desa"))}</p>
      <p><b>Kecamatan:</b> ${aman(ambil(props, "kecamatan"))}</p>
      <p><b>Kabupaten:</b> ${aman(ambil(props, "kabupaten"))}</p>
    </div>
  `;
}

function buatLayer(data, kategori) {
  return L.geoJSON(data, {
    filter: feature =>
      ambil(feature.properties, "kategori") === kategori,

    pointToLayer: (feature, latlng) =>
      L.circleMarker(latlng, {
        radius: 7,
        fillColor: WARNA[kategori],
        color: "#fff",
        weight: 1.5,
        fillOpacity: 0.92
      }),

    onEachFeature: (feature, layer) => {
      layer.bindPopup(
        buatPopup(feature.properties || {})
      );
    }
  });
}

function buatLayerControl() {
  layerControl = L.control.layers(
    { "OpenStreetMap": osm },
    {},
    { collapsed: false }
  ).addTo(map);
}

function hitungStatistik() {
  const sekolah = semuaFitur.filter(
    f => ambil(f.properties, "kategori") === "Sekolah"
  ).length;

  const wisata = semuaFitur.filter(
    f => ambil(f.properties, "kategori") === "Pariwisata"
  ).length;

  document.getElementById("countSekolah").textContent = sekolah;
  document.getElementById("countWisata").textContent = wisata;
  document.getElementById("countTotal").textContent = semuaFitur.length;

  document.getElementById("filterAll").textContent = semuaFitur.length;
  document.getElementById("filterSchool").textContent = sekolah;
  document.getElementById("filterTourism").textContent = wisata;
}

function aktifkanFilter() {
  document.querySelectorAll("#filter button").forEach(button => {
    button.addEventListener("click", () => {

      document.querySelectorAll("#filter button")
        .forEach(b => b.classList.remove("active"));

      button.classList.add("active");

      const choice = button.dataset.kategori;

      if (choice === "Semua" || choice === "Sekolah") {
        layerSekolah.addTo(map);
      } else {
        map.removeLayer(layerSekolah);
      }

      if (choice === "Semua" || choice === "Pariwisata") {
        layerWisata.addTo(map);
      } else {
        map.removeLayer(layerWisata);
      }
    });
  });
}

function aktifkanPencarian() {
  const input = document.getElementById("search");
  const results = document.getElementById("searchResult");

  input.addEventListener("input", () => {
    const keyword = input.value.trim().toLowerCase();

    results.innerHTML = "";

    if (keyword.length < 2) return;

    semuaFitur
      .filter(f =>
        ambil(f.properties, "nama")
          .toLowerCase()
          .includes(keyword)
      )
      .slice(0, 15)
      .forEach(feature => {

        const li = document.createElement("li");

        li.textContent =
          `${ambil(feature.properties, "nama")} — ${ambil(feature.properties, "kategori")}`;

        li.addEventListener("click", () => {
          const coords = feature.geometry?.coordinates;

          if (!coords || coords.length < 2) return;

          const [lng, lat] = coords;

          map.setView([lat, lng], 16);

          L.popup()
            .setLatLng([lat, lng])
            .setContent(buatPopup(feature.properties || {}))
            .openOn(map);

          results.innerHTML = "";
        });

        results.appendChild(li);
      });
  });
}

function muatBatas(
  url,
  nama,
  color,
  weight,
  dashArray = null
) {
  fetch(url)
    .then(response => {
      if (!response.ok) {
        throw new Error(
          `${nama}: HTTP ${response.status}`
        );
      }

      return response.json();
    })
    .then(data => {
      const layer = L.geoJSON(data, {
        style: {
          color,
          weight,
          opacity: 1,
          fill: false,
          dashArray
        },
        interactive: false
      });

      if (!layer.getBounds().isValid()) {
        throw new Error(
          `${nama}: geometri/koordinat tidak valid`
        );
      }

      layer.addTo(map);
      layerControl.addOverlay(layer, nama);

      if (legendEl) {
        const row = legendEl.querySelector(".boundary-row");

        if (row) row.hidden = false;
      }

      console.info(`${nama} berhasil dimuat.`);
    })
    .catch(error => {
      console.warn(`Tidak dapat memuat ${nama}:`, error);
    });
}

function buatLegenda() {
  const legend = L.control({
    position: "bottomright"
  });

  legend.onAdd = () => {
    const div = L.DomUtil.create("div", "legend");

    div.style.cssText =
      "background:white;padding:9px 12px;border-radius:8px;box-shadow:0 1px 6px #0003;font:12px/1.8 Arial";

    div.innerHTML = `
      <b>Legenda</b>

      <div>
        <span style="
          display:inline-block;
          width:9px;
          height:9px;
          border-radius:50%;
          background:#2563eb;
          margin-right:7px">
        </span>
        Sekolah
      </div>

      <div>
        <span style="
          display:inline-block;
          width:9px;
          height:9px;
          border-radius:50%;
          background:#f97316;
          margin-right:7px">
        </span>
        Pariwisata
      </div>

      <div class="boundary-row" hidden>
        — Batas administrasi
      </div>
    `;

    legendEl = div;

    return div;
  };

  legend.addTo(map);
}

function aktifkanUI() {
  const themeButton = document.getElementById("themeToggle");

  themeButton.addEventListener("click", () => {
    document.body.classList.toggle("dark");

    const dark = document.body.classList.contains("dark");

    document.getElementById("themeIcon").textContent =
      dark ? "☀" : "☾";

    document.getElementById("themeText").textContent =
      dark ? "Mode terang" : "Mode gelap";

    themeButton.setAttribute(
      "aria-label",
      dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"
    );
  });

  document.getElementById("menuToggle")
    .addEventListener("click", () => {
      document.getElementById("sidebar")
        .classList.toggle("open");
    });

  document.querySelectorAll(".nav-link")
    .forEach(link => {
      link.addEventListener("click", () => {

        document.querySelectorAll(".nav-link")
          .forEach(item => item.classList.remove("active"));

        link.classList.add("active");

        document.getElementById("sidebar")
          .classList.remove("open");
      });
    });

  document.getElementById("locateButton")
    .addEventListener("click", () => {

      if (!navigator.geolocation) {
        return alert(
          "Browser tidak mendukung geolocation."
        );
      }

      navigator.geolocation.getCurrentPosition(
        position => {
          const latlng = [
            position.coords.latitude,
            position.coords.longitude
          ];

          map.setView(latlng, 15);

          L.circleMarker(latlng, {
            radius: 8,
            color: "#fff",
            weight: 2,
            fillColor: "#16a34a",
            fillOpacity: 1
          })
            .addTo(map)
            .bindPopup("Lokasi perangkat saat ini")
            .openPopup();
        },

        () => alert(
          "Lokasi tidak dapat diakses. Izinkan akses lokasi pada browser."
        )
      );
    });
}

// Inisialisasi aplikasi
buatLayerControl();
buatLegenda();
aktifkanUI();

// Memuat data utama GeoJSON
fetch("data/sekolah_pariwisata.geojson")
  .then(response => {
    if (!response.ok) {
      throw new Error(
        `Gagal memuat data sekolah_pariwisata.geojson (HTTP ${response.status}). Periksa folder data.`
      );
    }

    return response.json();
  })
  .then(data => {

    if (
      data.type !== "FeatureCollection" ||
      !Array.isArray(data.features)
    ) {
      throw new Error(
        "Dataset objek harus berupa GeoJSON FeatureCollection."
      );
    }

    semuaFitur = data.features;

    layerSekolah = buatLayer(data, "Sekolah").addTo(map);
    layerWisata = buatLayer(data, "Pariwisata").addTo(map);

    layerControl.addOverlay(layerSekolah, "Sekolah");
    layerControl.addOverlay(layerWisata, "Pariwisata");

    const all = L.featureGroup([
      layerSekolah,
      layerWisata
    ]);

    if (all.getBounds().isValid()) {
      map.fitBounds(
        all.getBounds(),
        { padding: [25, 25] }
      );
    }

    hitungStatistik();
    aktifkanFilter();
    aktifkanPencarian();

    // Memuat batas administrasi
    muatBatas(
      "batas_kabupaten.geojson",
      "Batas kabupaten",
      "#dc2626",
      2.5
    );

    muatBatas(
      "batas_kecamatan.geojson",
      "Batas kecamatan",
      "#2563eb",
      1.5,
      "5,4"
    );
  })
  .catch(error => {
    console.error(error);
    alert(error.message);
  });
