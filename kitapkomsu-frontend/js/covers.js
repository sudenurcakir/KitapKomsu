// 📚 Kitap kapakları: arama, seçme ve güvenli gösterme
//
// Kaynaklar:
//  1) Open Library  – anahtar istemez, Türkçe baskıları da var (ana kaynak)
//  2) Google Books  – anahtarsız kullanımda ortak kota sık sık doluyor (429),
//                     o yüzden sadece yedek; hata verirse sessizce atlanır.
import { esc } from './utils.js';

const MAX_CANDIDATES = 8;
const FETCH_TIMEOUT_MS = 12000; // Open Library zaman zaman 5-7 sn'de yanıt veriyor
const MIN_COVER_WIDTH = 40; // Open Library bazen 1x1 boş resim döner; bunları ele

async function fetchJson(url, onStatus) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        onStatus?.(res.status);
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

async function searchOpenLibrary(title, author) {
    const base = "https://openlibrary.org/search.json?limit=15&fields=cover_i,language";
    // Yazarlı ve yalnızca başlıklı aramalar aynı anda yapılır (sırayla yapmak, Open Library
    // yavaşken toplam süreyi ikiye katlıyordu). Yazar adı farklı yazılmışsa (ör. "P. Coelho")
    // yazarlı arama boş döner; o zaman başlıklı aramanın sonuçları kullanılır.
    const [withAuthor, titleOnly] = await Promise.all([
        author ? fetchJson(`${base}&title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}`) : null,
        fetchJson(`${base}&title=${encodeURIComponent(title)}`),
    ]);
    const data = withAuthor?.docs?.some(d => d.cover_i) ? withAuthor : titleOnly;
    const docs = (data?.docs || []).filter(d => d.cover_i);
    // Türkçe baskılar öne
    docs.sort((a, b) => (b.language?.includes("tur") ? 1 : 0) - (a.language?.includes("tur") ? 1 : 0));
    return docs.map(d => `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`);
}

// Google'ın anahtarsız ortak kotası dolunca (429) bir süre hiç sorma: gereksiz istek
// ve konsol hatası olmasın. Bilgi tarayıcıda saklanır, sayfa yenilense de geçerli kalır.
const GOOGLE_PAUSE_KEY = "kitap-komsu-google-books-paused-until";
const GOOGLE_PAUSE_MS = 6 * 60 * 60 * 1000;

function googleIsPaused() {
    return Number(localStorage.getItem(GOOGLE_PAUSE_KEY) || 0) > Date.now();
}

async function searchGoogleBooks(title, author) {
    if (googleIsPaused()) return [];
    const q = `intitle:${title}` + (author ? `+inauthor:${author}` : "");
    const data = await fetchJson(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=6&printType=books`,
        status => { if (status === 429) localStorage.setItem(GOOGLE_PAUSE_KEY, String(Date.now() + GOOGLE_PAUSE_MS)); },
    );
    return (data?.items || [])
        .map(item => item.volumeInfo?.imageLinks?.thumbnail)
        .filter(Boolean)
        .map(url => url.replace("http://", "https://").replace("&edge=curl", ""));
}

/** Başlık + yazara göre kapak adaylarını döner (en iyi tahmin başta). */
export async function searchCovers(title, author) {
    title = (title || "").trim();
    author = (author || "").trim();
    if (title.length < 2) return [];

    const [ol, google] = await Promise.all([
        searchOpenLibrary(title, author),
        searchGoogleBooks(title, author),
    ]);
    return [...new Set([...ol, ...google])].slice(0, MAX_CANDIDATES);
}

/** Sadece güvenli (https) kapak adreslerine izin ver. */
export function safeCoverUrl(url) {
    return typeof url === "string" && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}

/** Güvenli renk: sadece #abc / #aabbcc. */
export function safeColor(color) {
    return typeof color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "#c9d5e8";
}

/**
 * Kapak resmi HTML'i. Resim yüklenemezse (bozuk link, kaldırılmış kapak) kendini kaldırır
 * ve arkasındaki yedek (📖 / renkli kutu) görünür hale gelir.
 */
export function coverImgHtml(url, { alt = "", className = "", style = "", selfRemove = true } = {}) {
    const safe = safeCoverUrl(url);
    if (!safe) return "";
    const handlers = selfRemove
        ? ` onerror="this.remove()" onload="if (this.naturalWidth < ${MIN_COVER_WIDTH}) this.remove()"`
        : "";
    return `<img src="${esc(safe)}" alt="${esc(alt)}" class="${className}" style="${style}" loading="lazy" referrerpolicy="no-referrer"${handlers}>`;
}

// ---------------- Kapak seçici (kitap ekle / düzenle formları) ----------------

export function coverPickerHtml() {
    return `
    <div class="cover-picker wide" id="cover-picker">
        <div class="cover-picker-head">
            <span>Kapak</span>
            <small id="cover-picker-status">Kitabın adını ve yazarını yaz, kapakları bulalım.</small>
        </div>
        <div class="cover-picker-grid" id="cover-picker-grid" role="radiogroup" aria-label="Kapak seç"></div>
    </div>`;
}

/**
 * Formdaki başlık/yazar alanlarını dinler, kapak adaylarını gösterir.
 * Dönen nesnedeki getSelected() seçilen kapağı (ya da null) verir;
 * ready() devam eden arama bitene kadar bekler.
 */
export function initCoverPicker(form, { initialCover = null } = {}) {
    const grid = form.querySelector("#cover-picker-grid");
    const status = form.querySelector("#cover-picker-status");
    const titleInput = form.querySelector('input[name="title"]');
    const authorInput = form.querySelector('input[name="author"]');

    let selected = safeCoverUrl(initialCover);
    let userPicked = !!selected;  // kullanıcı bir şey seçtiyse otomatik seçimi ezme
    let candidates = [];          // sıralı aday listesi (en iyi tahmin başta)
    const loaded = new Set();     // resmi gerçekten yüklenmiş adaylar
    let lastQuery = "";
    let pending = Promise.resolve();
    let searchId = 0;
    let debounce;

    // Kullanıcı seçim yapmadıysa: yüklenmiş adaylar arasından en üst sıradakini seç
    function autoSelect() {
        if (userPicked) return;
        const best = candidates.find(url => loaded.has(url)) || null;
        if (best !== selected) select(best, false);
    }

    function render() {
        loaded.clear();
        const list = selected && !candidates.includes(selected) ? [selected, ...candidates] : candidates;
        grid.innerHTML = list.map(url => `
            <button type="button" class="cover-option loading ${url === selected ? "selected" : ""}" role="radio"
                    aria-checked="${url === selected}" data-cover="${esc(url)}" title="Bu kapağı seç">
                ${coverImgHtml(url, { selfRemove: false })}
            </button>`).join("") + `
            <button type="button" class="cover-option cover-none ${selected ? "" : "selected"}" role="radio"
                    aria-checked="${!selected}" data-cover="" title="Kapaksız">
                <span>📖</span><small>Kapaksız</small>
            </button>`;

        grid.querySelectorAll(".cover-option img").forEach(img => {
            const btn = img.closest(".cover-option");
            const url = btn.dataset.cover;
            // Open Library bazen birkaç saniye sürüyor; çok uzun sürerse adayı ele
            const timer = setTimeout(() => drop(), 12000);
            const drop = () => {
                clearTimeout(timer);
                if (!btn.isConnected) return;
                btn.remove();
                candidates = candidates.filter(c => c !== url);
                if (url === selected) {
                    select(null, false);
                    autoSelect();
                }
                updateStatus();
            };
            img.addEventListener("error", drop);
            img.addEventListener("load", () => {
                clearTimeout(timer);
                if (img.naturalWidth < MIN_COVER_WIDTH) return drop();
                btn.classList.remove("loading");
                loaded.add(url);
                autoSelect();
            });
        });
    }

    function updateStatus(searching = false) {
        if (searching) status.textContent = "Kapaklar aranıyor...";
        else status.textContent = grid.querySelector(".cover-option:not(.cover-none)")
            ? "Kitabının kapağını seç (en çok benzeyen başta)."
            : "Kapak bulunamadı. Kitap renkli bir kapakla gösterilecek.";
    }

    function select(url, byUser = true) {
        selected = url || null;
        if (byUser) userPicked = true;
        grid.querySelectorAll(".cover-option").forEach(btn => {
            const on = (btn.dataset.cover || null) === selected;
            btn.classList.toggle("selected", on);
            btn.setAttribute("aria-checked", on);
        });
    }

    grid.addEventListener("click", e => {
        const btn = e.target.closest(".cover-option");
        if (btn) select(btn.dataset.cover);
    });

    function search() {
        const title = titleInput.value.trim();
        const author = authorInput.value.trim();
        const query = `${title}|${author}`.toLowerCase();
        if (title.length < 2 || query === lastQuery) return pending;
        lastQuery = query;

        const id = ++searchId;
        updateStatus(true);
        pending = searchCovers(title, author).then(found => {
            if (id !== searchId) return; // daha yeni bir arama başladı
            candidates = found;
            if (!userPicked) selected = null; // resimler yüklendikçe en iyisi seçilecek
            render();
            updateStatus();
        });
        return pending;
    }

    const schedule = () => { clearTimeout(debounce); debounce = setTimeout(search, 700); };
    titleInput.addEventListener("input", schedule);
    authorInput.addEventListener("input", schedule);
    titleInput.addEventListener("change", search);
    authorInput.addEventListener("change", search);

    render();
    if (titleInput.value.trim()) search();

    return {
        // Hiçbir resim henüz yüklenmediyse en iyi tahmini (ilk aday) kullan
        getSelected: () => (userPicked || selected) ? selected : (candidates[0] || null),
        ready: () => { clearTimeout(debounce); return search(); },
    };
}
