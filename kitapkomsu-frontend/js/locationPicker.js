// 📍 Kitap ekle / düzenle formundaki küçük harita: kitabın yaklaşık yerini seçmek için.
//
// Eskiden konum izni verilmezse kitap sessizce İstanbul'un ortasına konuyordu. Artık:
//  - haritaya tıklayarak (ya da "Konumumu kullan" ile) konum seçilir, iğne sürüklenerek düzeltilir
//  - konum seçilmezse kitap yine eklenir ama haritada görünmez
// Başkalarına tam konum değil, sunucuda ~500 m'ye yuvarlanmış bölge gösterilir.
import { addBaseTiles } from './mapTiles.js';

const TURKEY_VIEW = { center: [39.0, 35.2], zoom: 5 };
const PICKED_ZOOM = 15;

const MESSAGES = {
    empty: "Haritaya tıklayarak kitabın yaklaşık yerini seç. Seçmezsen kitap haritada görünmez.",
    picked: "✓ Konum seçildi. İğneyi sürükleyerek düzeltebilirsin. Başkaları tam yerini değil, ~500 m'lik bölgeyi görür.",
    locating: "Konumun alınıyor...",
    denied: "Konumun alınamadı. Haritaya tıklayarak seçebilirsin.",
};

export function locationPickerHtml() {
    return `
    <div class="location-picker wide">
        <div class="location-picker-head">
            <span>Haritadaki yeri</span>
            <small class="location-picker-status">${MESSAGES.empty}</small>
        </div>
        <div class="location-picker-map"></div>
        <div class="location-picker-actions">
            <button type="button" class="button secondary small" data-location-mine>📍 Konumumu kullan</button>
            <button type="button" class="button secondary small" data-location-clear hidden>Konumu kaldır</button>
        </div>
    </div>`;
}

/**
 * Formdaki harita seçiciyi başlatır.
 * Dönen nesnenin get() metodu {lat, lon} ya da (seçilmediyse) null verir.
 */
export function initLocationPicker(form, { lat = null, lon = null } = {}) {
    const root = form.querySelector(".location-picker");
    const status = root.querySelector(".location-picker-status");
    const mineBtn = root.querySelector("[data-location-mine]");
    const clearBtn = root.querySelector("[data-location-clear]");

    let point = lat !== null && lon !== null ? { lat, lon } : null;
    let marker = null;

    const map = L.map(root.querySelector(".location-picker-map"), { scrollWheelZoom: false })
        .setView(point ? [point.lat, point.lon] : TURKEY_VIEW.center, point ? PICKED_ZOOM : TURKEY_VIEW.zoom);
    addBaseTiles(map);
    // Pencere açılırken harita kutusunun boyutu henüz belli olmayabiliyor
    setTimeout(() => map.invalidateSize(), 60);

    function setPoint(next, { zoom = false } = {}) {
        point = next;
        if (!point) {
            marker?.remove();
            marker = null;
        } else if (marker) {
            marker.setLatLng([point.lat, point.lon]);
        } else {
            marker = L.marker([point.lat, point.lon], { draggable: true }).addTo(map);
            marker.on("dragend", () => {
                const ll = marker.getLatLng();
                point = { lat: ll.lat, lon: ll.lng };
            });
        }
        if (point && zoom) map.setView([point.lat, point.lon], PICKED_ZOOM);
        status.textContent = point ? MESSAGES.picked : MESSAGES.empty;
        clearBtn.hidden = !point;
    }

    function useMyLocation() {
        if (!navigator.geolocation) {
            status.textContent = MESSAGES.denied;
            return;
        }
        status.textContent = MESSAGES.locating;
        navigator.geolocation.getCurrentPosition(
            pos => setPoint({ lat: pos.coords.latitude, lon: pos.coords.longitude }, { zoom: true }),
            () => { status.textContent = point ? MESSAGES.picked : MESSAGES.denied; },
            { timeout: 10000 }
        );
    }

    map.on("click", e => setPoint({ lat: e.latlng.lat, lon: e.latlng.lng }));
    mineBtn.addEventListener("click", useMyLocation);
    clearBtn.addEventListener("click", () => setPoint(null));

    setPoint(point);

    // Konum izni daha önce verildiyse ve henüz konum yoksa sormadan doldur (izin penceresi açmaz)
    if (!point && navigator.permissions?.query) {
        navigator.permissions.query({ name: "geolocation" })
            .then(result => { if (result.state === "granted" && !point) useMyLocation(); })
            .catch(() => {});
    }

    return {
        get: () => point
            ? { lat: Number(point.lat.toFixed(6)), lon: Number(point.lon.toFixed(6)) }
            : null,
    };
}
