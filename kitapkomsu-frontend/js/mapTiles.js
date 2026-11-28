// 🗺️ Harita altlığı tek yerde tanımlı (Keşfet haritası, sohbetteki konum balonu, konum penceresi).
//
// OpenStreetMap'in kendi karo sunucusu: anahtar istemez. Kullanım kuralı gereği
// "© OpenStreetMap katkıcıları" yazısının haritada görünmesi zorunludur.
// (Eskiden CARTO kullanılıyordu; artık anahtarsız isteklere "API KEY REQUIRED" karoları döndürüyor.)
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları';

export function addBaseTiles(map) {
    // Küçük önizleme haritalarında da kaynak yazısı görünsün (kural gereği)
    if (!map.attributionControl) {
        L.control.attribution({ prefix: false }).addTo(map);
    }
    return L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: ATTRIBUTION,
    }).addTo(map);
}
