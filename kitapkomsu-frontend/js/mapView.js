import { state, categories } from './state.js';
import { esc, toast, content } from './utils.js';
import { mapUrl, bookModal } from './bookCard.js';

export function renderMap() {
    content.innerHTML = `
    <style>
      .map-page-container { display: flex; flex-direction: column; gap: 16px; }
      .map-header { margin-bottom: 8px; }
      .map-title { font-size: 1.8rem; font-family: Georgia, serif; color: var(--ink); margin: 4px 0 0 0; font-weight: 700; }

      #leaflet-map-container {
        width: 100%;
        height: 520px;
        border-radius: 20px;
        border: 1px solid var(--line);
        box-shadow: 0 10px 30px rgba(24,51,45,0.02);
        z-index: 1;
      }

      .leaflet-popup-content-wrapper {
        background: var(--paper) !important;
        border: 1px solid var(--line) !important;
        border-radius: 16px !important;
        box-shadow: 0 20px 40px rgba(24,51,45,0.08) !important;
        padding: 8px;
      }
      .leaflet-popup-tip { background: var(--paper) !important; border: 1px solid var(--line); }
      .leaflet-popup-close-button { color: var(--muted) !important; padding: 10px !important; font-size: 16px !important; }

      .book-popup { font-family: system-ui, -apple-system, sans-serif; width: 220px; color: var(--ink); padding: 4px; }
      .popup-title { font-size: 1.15rem; font-family: Georgia, serif; font-weight: 700; margin: 0 0 2px 0; color: var(--ink); line-height: 1.3; letter-spacing: -0.01em; }
      .popup-author { font-size: 0.85rem; color: var(--muted); margin: 0 0 12px 0; font-weight: 500; }

      .status-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.75rem;
        font-weight: 600;
        padding: 5px 12px;
        border-radius: 999px;
        margin-bottom: 16px;
        letter-spacing: -0.01em;
      }
      .status-pill.pill-available {
        background: rgba(46, 125, 50, 0.05);
        border: 1px solid rgba(46, 125, 50, 0.15);
        color: #2e7d32;
      }
      .status-pill.pill-unavailable {
        background: rgba(239, 108, 0, 0.05);
        border: 1px solid rgba(239, 108, 0, 0.15);
        color: #d86000;
      }
      .status-pill svg { width: 12px; height: 12px; stroke: currentColor; stroke-width: 2; fill: none; }
      .popup-distance { font-size: .78rem; color: var(--muted); margin: 0 0 10px 0; }
      .popup-rating { display: flex; align-items: center; gap: 2px; margin-bottom: 14px; color: var(--orange); }
      .popup-star { width: 13px; height: 13px; fill: currentColor; stroke: currentColor; stroke-width: 1; }

      .popup-actions { display: flex; gap: 8px; width: 100%; }
      .popup-btn {
        flex: 1;
        padding: 9px 12px;
        border-radius: 10px;
        font-size: 0.8rem;
        font-weight: 600;
        text-align: center;
        cursor: pointer;
        transition: all 0.2s;
        border: 1px solid var(--line);
        background: var(--paper);
        color: var(--ink);
      }
      .popup-btn.primary { background: var(--green); color: #fff; border-color: var(--green); box-shadow: 0 4px 12px rgba(36,92,77,0.15); }
      .popup-directions { margin-top: 8px; }
      .popup-directions-toggle {
        width: 100%;
        padding: 9px 12px;
        border-radius: 10px;
        font-size: 0.78rem;
        font-weight: 600;
        text-align: center;
        cursor: pointer;
        border: 1px solid var(--line);
        background: var(--paper);
        color: var(--ink);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }
      .popup-directions-toggle:hover { opacity: 0.9; }
      .popup-directions-options {
        display: none;
        gap: 6px;
        margin-top: 6px;
      }
      .popup-directions-options.open { display: flex; }
      .popup-directions-options a {
        flex: 1;
        text-align: center;
        padding: 7px 4px;
        border-radius: 8px;
        border: 1px solid var(--line);
        background: var(--cream);
        color: var(--ink);
        font-size: 0.72rem;
        font-weight: 600;
        text-decoration: none;
      }
      .popup-directions-options a:hover { background: var(--sage); }
      .popup-btn.disabled { background: var(--cream); color: var(--muted); border-color: var(--line); cursor: not-allowed; box-shadow: none; }
      .popup-btn:not(.disabled):hover { opacity: 0.9; transform: translateY(-1px); }

      .custom-map-pin {
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--paper);
        border: 2px solid var(--green);
        border-radius: 50%;
        box-shadow: 0 6px 16px rgba(24,51,45,0.12);
        color: var(--green);
      }

      .marker-highlighted {
        transform: scale(1.5);
        filter: drop-shadow(0 4px 14px rgba(232,118,63,.5));
        z-index: 1000 !important;
        animation: markerPulse 1.2s ease-in-out 2;
      }
      .marker-highlighted .custom-map-pin,
      .custom-map-pin.marker-pin-active {
        border-color: var(--orange) !important;
        color: var(--orange) !important;
      }
      @keyframes markerPulse {
        0%, 100% { transform: scale(1.5); }
        50% { transform: scale(1.7); }
      }

      .map-toolbar {
        display: flex;
        gap: 10px;
        align-items: stretch;
        margin-bottom: 4px;
        max-width: 640px;
      }

      .map-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
        gap: 8px;
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 10px 14px;
        background: var(--paper);
        flex: 1;
      }
      .map-search-wrap input {
        flex: 1;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: .95rem;
        color: var(--ink);
      }
      #map-search-results {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        margin-top: 6px;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 12px;
        box-shadow: 0 12px 28px rgba(24,51,45,.1);
        z-index: 20;
        overflow: hidden;
        display: none;
      }
      #map-search-results.open { display: block; }
      .map-search-item {
        padding: 10px 14px;
        cursor: pointer;
        font-size: .88rem;
        border-bottom: 1px solid var(--line);
      }
      .map-search-item:last-child { border-bottom: none; }
      .map-search-item:hover { background: var(--cream); }
      .map-search-item small { display: block; color: var(--muted); margin-top: 2px; }

      .map-tool-btn {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 0 16px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--paper);
        color: var(--ink);
        font-size: .85rem;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        transition: background .15s, border-color .15s;
      }
      .map-tool-btn:hover {
        background: var(--cream);
        border-color: var(--green);
      }

      .marker-tooltip {
        background: var(--ink) !important;
        color: white !important;
        border: none !important;
        border-radius: 8px !important;
        padding: 6px 12px !important;
        font-family: Georgia, serif !important;
        font-size: .85rem !important;
        font-weight: 700 !important;
        box-shadow: 0 6px 16px rgba(24,51,45,.25) !important;
      }
      .marker-tooltip::before {
        border-top-color: var(--ink) !important;
      }

      .user-location-marker {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .user-location-dot {
        width: 16px;
        height: 16px;
        background: #3c6e8c;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,.3);
        position: relative;
      }
      .user-location-pulse {
        position: absolute;
        top: 50%; left: 50%;
        width: 16px; height: 16px;
        background: rgba(60,110,140,.4);
        border-radius: 50%;
        transform: translate(-50%,-50%);
        animation: userPulse 1.8s ease-out infinite;
      }
      @keyframes userPulse {
        0% { transform: translate(-50%,-50%) scale(1); opacity: 1; }
        100% { transform: translate(-50%,-50%) scale(3); opacity: 0; }
      }

      .map-result-count {
        font-size: .85rem;
        font-weight: 700;
        color: var(--muted);
        margin-bottom: 2px;
      }
      .map-result-count span {
        color: var(--green);
        font-family: Georgia, serif;
        font-size: 1.1rem;
        display: inline-block;
        transition: transform .2s ease;
      }
      .map-result-count span.bump {
        transform: scale(1.3);
      }

      .map-filter-panel {
        display: none;
        margin-bottom: 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 12px 14px;
        background: var(--paper);
      }
      .map-filter-panel.open { display: block; }
      .map-filter-divider {
        height: 1px;
        background: var(--line);
        margin: 12px 0;
      }
      .map-filter-label {
        display: flex;
        align-items: center;
        font-size: .78rem;
        font-weight: 700;
        color: var(--muted);
        margin-bottom: 8px;
      }
      .map-filter-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .map-filter-pill {
        border: 1px solid var(--line);
        border-radius: 999px;
        padding: 7px 14px;
        background: var(--cream);
        color: var(--muted);
        font-size: .82rem;
        font-weight: 700;
        cursor: pointer;
        transition: background .15s, border-color .15s, color .15s;
      }
      .map-filter-pill:hover { border-color: var(--green); }
      .map-filter-pill.selected {
        background: var(--sage);
        border-color: var(--green);
        color: var(--ink);
      }

    </style>

    <section class="page map-page-container">
      <div class="map-header">
        <span class="eyebrow">Yakınındaki okurlar</span>
        <h1 class="map-title">Kitap Konumları</h1>
      </div>

      <div class="map-toolbar">
        <div class="map-search-wrap">
          <i data-lucide="search" style="width:18px;height:18px;color:var(--muted);margin-right:0;"></i>
          <input type="text" id="map-search-input" placeholder="Kitap veya yazar ara..." autocomplete="off">
          <div id="map-search-results"></div>
        </div>
        <button type="button" class="map-tool-btn" id="map-locate-btn">
          <i data-lucide="locate-fixed" style="width:16px;height:16px;margin-right:0;"></i> Konumum
        </button>
        <button type="button" class="map-tool-btn" id="map-filter-btn">
          <i data-lucide="sliders-horizontal" style="width:16px;height:16px;margin-right:0;"></i> Filtre
        </button>
      </div>

      <div class="map-result-count" id="map-result-count">
        <span id="map-result-number">${state.books.length}</span> kitap bulundu
      </div>

<div class="map-filter-panel" id="map-filter-panel">
  <div class="map-filter-label"><i data-lucide="book-open" style="width:14px;height:14px;margin-right:4px;"></i>Tür</div>
  <div class="map-filter-pills">
    ${categories.map(cat => `
        <button type="button" class="map-filter-pill ${cat === 'Tümü' ? 'selected' : ''}" data-cat="${cat}">${cat}</button>
    `).join('')}
  </div>

  <div class="map-filter-divider"></div>
  <div class="map-filter-label"><i data-lucide="check-circle" style="width:14px;height:14px;margin-right:4px;"></i>Durum</div>
  <div class="map-filter-pills">
    <button type="button" class="map-filter-pill selected" data-status="all">Tümü</button>
    <button type="button" class="map-filter-pill" data-status="available">Alınabilir</button>
    <button type="button" class="map-filter-pill" data-status="unavailable">Ödünçte</button>
    <button type="button" class="map-filter-pill" data-status="popular">Popüler</button>
  </div>

  <div class="map-filter-divider"></div>
  <div class="map-filter-label"><i data-lucide="map-pin" style="width:14px;height:14px;margin-right:4px;"></i>Yakınlık</div>
  <div class="map-filter-pills">
    <button type="button" class="map-filter-pill selected" data-dist="0">Tümü</button>
    <button type="button" class="map-filter-pill" data-dist="1">Yakınımda</button>
    <button type="button" class="map-filter-pill" data-dist="5">İlçemde</button>
    <button type="button" class="map-filter-pill" data-dist="15">Şehrimde</button>
  </div>

  <div class="map-filter-divider"></div>
  <div class="map-filter-label"><i data-lucide="star" style="width:14px;height:14px;margin-right:4px;"></i>Puan</div>
  <div class="map-filter-pills">
    <button type="button" class="map-filter-pill selected" data-rating="0">Tümü</button>
    <button type="button" class="map-filter-pill" data-rating="5">5★</button>
    <button type="button" class="map-filter-pill" data-rating="4">4+</button>
    <button type="button" class="map-filter-pill" data-rating="3">3+</button>
  </div>

  <div class="map-filter-divider"></div>
  <div class="map-filter-label"><i data-lucide="calendar" style="width:14px;height:14px;margin-right:4px;"></i>Son Eklenen</div>
  <div class="map-filter-pills">
    <button type="button" class="map-filter-pill selected" data-recent="0">Tümü</button>
    <button type="button" class="map-filter-pill" data-recent="1">Bugün</button>
    <button type="button" class="map-filter-pill" data-recent="7">Bu Hafta</button>
    <button type="button" class="map-filter-pill" data-recent="30">Bu Ay</button>
  </div>
</div>

      <div id="leaflet-map-container"></div>
    </section>
  `;

    // Konumu paylaşılmayan kitaplar haritada gösterilmez
    const mappableBooks = state.books.filter(b => b.hasLocation);
    const defaultCenter = mappableBooks.length ? [mappableBooks[0].lat, mappableBooks[0].lon] : [40.9913, 29.0282];
    const map = L.map('leaflet-map-container').setView(defaultCenter, 14);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const markerRefs = {};
    let mapCategoryFilters = new Set(["Tümü"]);
    let mapMinRating = 0;
    let mapMaxDistance = 0;
    let mapStatusFilter = new Set();
    let userLat = null;
    let userLon = null;
    let userLocationMarker = null;
    let highlightedMarker = null;

    function updateResultCount(count) {
        const el = document.getElementById("map-result-number");
        if (!el) return;
        el.textContent = count;
        el.classList.remove("bump");
        void el.offsetWidth;
        el.classList.add("bump");
    }

    let mapRecentDays = 0;

    function applyMapFilter() {
        let visibleCount = 0;

        Object.entries(markerRefs).forEach(([bookId, marker]) => {
            const book = state.books.find(b => b.id === Number(bookId));
            if (!book) return;

            const categoryMatches = mapCategoryFilters.has("Tümü") || mapCategoryFilters.size === 0 || mapCategoryFilters.has(book.category);
            const ratingMatches = (book.rating || 0) >= mapMinRating;

            const statusMatches =
                mapStatusFilter.size === 0 ||
                (mapStatusFilter.has("available") && book.isAvailable) ||
                (mapStatusFilter.has("unavailable") && !book.isAvailable) ||
                (mapStatusFilter.has("popular") && (book.borrowCount || 0) >= 1);

            let distanceMatches = true;
            if (mapMaxDistance > 0 && userLat !== null) {
                distanceMatches = distanceKm(userLat, userLon, book.lat, book.lon) <= mapMaxDistance;
            }

            let recentMatches = true;
            if (mapRecentDays > 0) {
                const ageInDays = book.createdAt ? (Date.now() - book.createdAt) / (1000 * 60 * 60 * 24) : Infinity;
                recentMatches = ageInDays <= mapRecentDays;
            }

            const matches = categoryMatches && ratingMatches && statusMatches && distanceMatches && recentMatches;
            if (matches) visibleCount++;

            const el = marker.getElement();
            if (el) el.style.display = matches ? "" : "none";
        });

        updateResultCount(visibleCount);
    }

    function locateUser() {
        if (!navigator.geolocation) {
            toast("Tarayıcın konum özelliğini desteklemiyor.");
            return;
        }

        toast("Konumun alınıyor...");

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                userLat = latitude;
                userLon = longitude;

                if (userLocationMarker) {
                    map.removeLayer(userLocationMarker);
                }

                const userIcon = L.divIcon({
                    html: `<div class="user-location-dot"><div class="user-location-pulse"></div></div>`,
                    className: 'user-location-marker',
                    iconSize: [22, 22],
                    iconAnchor: [11, 11]
                });

                userLocationMarker = L.marker([latitude, longitude], { icon: userIcon })
                    .addTo(map)
                    .bindTooltip("Sen Buradasın", { permanent: false, direction: "top", offset: [0, -12] });

                map.flyTo([latitude, longitude], 15, { animate: true, duration: 1 });
                toast("Konumun bulundu.");

                Object.entries(markerRefs).forEach(([bookId, m]) => {
                    const b = state.books.find(x => x.id === Number(bookId));
                    if (!b) return;
                    const popup = m.getPopup();
                    if (!popup || !b.showDistance) return;

                    const dHtml = `<p class="popup-distance">📍 Senden ~${distanceKm(latitude, longitude, b.lat, b.lon).toFixed(1)} km</p>`;
                    let current = popup.getContent();

                    if (current.includes('popup-distance')) {
                        current = current.replace(/<p class="popup-distance">.*?<\/p>/, dHtml);
                    } else {
                        current = current.replace('<div class="status-pill', dHtml + '<div class="status-pill');
                    }

                    popup.setContent(current);
                });

                findNearestBook(latitude, longitude);
                applyMapFilter();
            },
            (error) => {
                if (error.code === error.PERMISSION_DENIED) {
                    toast("Konum izni reddedildi.");
                } else {
                    toast("Konumun alınamadı, tekrar dene.");
                }
            }
        );
    }
    function distanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
    function findNearestBook(userLatArg, userLonArg) {
        if (!mappableBooks.length) return;

        let nearest = null;
        let minDist = Infinity;

        mappableBooks.forEach(book => {
            const d = distanceKm(userLatArg, userLonArg, book.lat, book.lon);
            if (d < minDist) {
                minDist = d;
                nearest = book;
            }
        });

        if (nearest) {
            toast(nearest.showDistance
                ? `En yakın kitap: "${nearest.title}" (~${minDist.toFixed(1)} km)`
                : `En yakın kitap: "${nearest.title}"`);
        }
    }

    function highlightMarker(marker) {
        if (highlightedMarker && highlightedMarker !== marker) {
            highlightedMarker.getElement()?.classList.remove("marker-highlighted");
            highlightedMarker.closeTooltip();
        }
        requestAnimationFrame(() => {
            const el = marker.getElement();
            if (el) el.classList.add("marker-highlighted");
        });
        marker.openTooltip();
        setTimeout(() => marker.closeTooltip(), 2500);
        highlightedMarker = marker;
    }

    mappableBooks.forEach(book => {
        // Konum zaten sunucuda yaklaşık hale getirildi. Aynı bölgedeki kitapların iğneleri
        // üst üste binmesin diye kitaba özgü (her açılışta aynı) küçük bir kaydırma ekliyoruz.
        const spread = (seed) => (((book.id * seed) % 97) / 97 - 0.5) * 0.002;
        const bookLat = book.lat + spread(7919);
        const bookLon = book.lon + spread(104729);

        const bookRating = book.rating || 5;
        const isAvailable = book.isAvailable !== false;
        const returnDate = book.returnDate || "15 Ağustos";

        const customIcon = L.divIcon({
            html: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`,
            className: 'custom-map-pin',
            iconSize: [36, 36],
            iconAnchor: [18, 18]
        });

        let starsHtml = '';
        for (let i = 1; i <= 5; i++) {
            starsHtml += `<svg class="popup-star" viewBox="0 0 24 24" style="opacity: ${i <= bookRating ? '1' : '0.2'}"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
        }

        const statusHtml = isAvailable
            ? `<div class="status-pill pill-available">
          <svg viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          Ödünç Alınabilir
         </div>`
            : `<div class="status-pill pill-unavailable">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
          ${returnDate}'de Dönecek
         </div>`;

        const actionButtonHtml = isAvailable
            ? `<button class="popup-btn primary" onclick="bookModal(state.books.find(b => b.id === ${book.id}))">Ödünç İste</button>`
            : `<button class="popup-btn disabled" disabled>Şu An Ödünçte</button>`;
        const distanceHtml = (userLat !== null && book.showDistance)
            ? `<p class="popup-distance">📍 Senden ~${distanceKm(userLat, userLon, book.lat, book.lon).toFixed(1)} km</p>`
            : '';

        const popupContent = `
      <div class="book-popup">
        <h3 class="popup-title">${esc(book.title)}</h3>
        <p class="popup-author">${esc(book.author)}</p>

        ${distanceHtml}
        ${statusHtml}

        <div class="popup-rating">${starsHtml}</div>
        <div class="popup-actions">
          <button class="popup-btn" onclick="bookModal(state.books.find(b => b.id === ${book.id}))">Detay</button>
          ${actionButtonHtml}
        </div>
        <div class="popup-directions">
          <button type="button" class="popup-directions-toggle" onclick="this.nextElementSibling.classList.toggle('open')">
            📍 Yol Tarifi
          </button>
          <div class="popup-directions-options">
            <a href="https://www.google.com/maps/dir/?api=1&destination=${bookLat},${bookLon}" target="_blank" rel="noopener">Google</a>
            <a href="https://maps.apple.com/?daddr=${bookLat},${bookLon}" target="_blank" rel="noopener">Apple</a>
            <a href="https://yandex.com/maps/?rtext=~${bookLat},${bookLon}" target="_blank" rel="noopener">Yandex</a>
          </div>
        </div>
      </div>
    `;


        const marker = L.marker([bookLat, bookLon], { icon: customIcon })
            .addTo(map)
            .bindPopup(popupContent)
            .bindTooltip(esc(book.title), {
                permanent: false,
                direction: "top",
                offset: [0, -20],
                className: "marker-tooltip"
            });
        markerRefs[book.id] = marker;
    });

    const searchInput = document.getElementById("map-search-input");
    const searchResults = document.getElementById("map-search-results");
    const filterBtn = document.getElementById("map-filter-btn");
    const filterPanel = document.getElementById("map-filter-panel");

    filterBtn.addEventListener("click", () => {
        filterPanel.classList.toggle("open");
    });

    searchInput.addEventListener("input", () => {
        const q = searchInput.value.trim().toLocaleLowerCase("tr");
        if (!q) {
            searchResults.classList.remove("open");
            searchResults.innerHTML = "";
            return;
        }

        const matches = state.books
            .filter(b =>
                b.title.toLocaleLowerCase("tr").includes(q) ||
                b.author.toLocaleLowerCase("tr").includes(q)
            )
            .sort((a, b) => {
                const aTitle = a.title.toLocaleLowerCase("tr");
                const bTitle = b.title.toLocaleLowerCase("tr");
                const aStarts = aTitle.startsWith(q);
                const bStarts = bTitle.startsWith(q);
                if (aStarts && !bStarts) return -1;
                if (!aStarts && bStarts) return 1;
                return aTitle.localeCompare(bTitle, "tr");
            });

        if (!matches.length) {
            searchResults.innerHTML = `<div class="map-search-item" style="color:var(--muted); cursor:default;">Sonuç bulunamadı</div>`;
            searchResults.classList.add("open");
            return;
        }

        searchResults.innerHTML = matches.map(b => `
            <div class="map-search-item" data-search-book-id="${b.id}">
                ${esc(b.title)}
                <small>${esc(b.author)}</small>
            </div>
        `).join("");
        searchResults.classList.add("open");
    });

    searchResults.addEventListener("click", (e) => {
        const item = e.target.closest("[data-search-book-id]");
        if (!item) return;
        const bookId = Number(item.dataset.searchBookId);
        const marker = markerRefs[bookId];
        if (marker) {
            map.flyTo(marker.getLatLng(), 17, { animate: true, duration: 1 });
            setTimeout(() => highlightMarker(marker), 300);
        }
        searchResults.classList.remove("open");
        searchInput.value = "";
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".map-search-wrap")) {
            searchResults.classList.remove("open");
        }
    });

    document.getElementById("map-locate-btn").addEventListener("click", locateUser);

    // Tür (kategori) filtresi
    filterPanel.addEventListener("click", (e) => {
        const pill = e.target.closest("[data-cat]");
        if (!pill) return;

        const cat = pill.dataset.cat;

        if (cat === "Tümü") {
            mapCategoryFilters = new Set(["Tümü"]);
        } else {
            mapCategoryFilters.delete("Tümü");
            if (mapCategoryFilters.has(cat)) {
                mapCategoryFilters.delete(cat);
            } else {
                mapCategoryFilters.add(cat);
            }
            if (mapCategoryFilters.size === 0) {
                mapCategoryFilters.add("Tümü");
            }
        }

        pill.parentElement.querySelectorAll(".map-filter-pill").forEach(p => {
            if (p.dataset.cat) p.classList.toggle("selected", mapCategoryFilters.has(p.dataset.cat));
        });

        applyMapFilter();
    });

    // Puan filtresi (tekli seçim)
    filterPanel.addEventListener("click", (e) => {
        const pill = e.target.closest("[data-rating]");
        if (!pill) return;

        mapMinRating = Number(pill.dataset.rating);

        pill.parentElement.querySelectorAll(".map-filter-pill").forEach(p => {
            p.classList.toggle("selected", p === pill);
        });

        applyMapFilter();
    });

    // Mesafe filtresi (tekli seçim)
    filterPanel.addEventListener("click", (e) => {
        const pill = e.target.closest("[data-dist]");
        if (!pill) return;

        const distValue = Number(pill.dataset.dist);
        if (distValue > 0 && userLat === null) {
            toast("Önce 'Konumum' butonuna basmalısın.");
            return;
        }

        mapMaxDistance = distValue;
        pill.parentElement.querySelectorAll(".map-filter-pill").forEach(p => {
            p.classList.toggle("selected", p === pill);
        });

        applyMapFilter();
    });

// Durum filtresi (çoklu seçim)
filterPanel.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-status]");
    if (!pill) return;

    const status = pill.dataset.status;

    if (status === "all") {
        mapStatusFilter = new Set();
    } else {
        if (mapStatusFilter.has(status)) {
            mapStatusFilter.delete(status);
        } else {
            mapStatusFilter.add(status);
        }
    }

    pill.parentElement.querySelectorAll(".map-filter-pill").forEach(p => {
        if (p.dataset.status === "all") {
            p.classList.toggle("selected", mapStatusFilter.size === 0);
        } else if (p.dataset.status) {
            p.classList.toggle("selected", mapStatusFilter.has(p.dataset.status));
        }
    });

    applyMapFilter();
});

// Son Eklenen filtresi (tekli seçim) — artık bağımsız, kendi başına
filterPanel.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-recent]");
    if (!pill) return;
    const alreadySelected = pill.classList.contains("selected");
    pill.parentElement.querySelectorAll(".map-filter-pill").forEach(p => p.classList.remove("selected"));
    if (alreadySelected) {
        mapRecentDays = 0;
    } else {
        pill.classList.add("selected");
        mapRecentDays = Number(pill.dataset.recent);
    }
    applyMapFilter();
});
}