import { state, currentUser, categories } from './state.js';
import { esc, modalRoot, closeModal, toast, emitAppEvent } from './utils.js';
import { createBook, updateBook, createConversation, toggleBookFavorite, deleteBookApi, registerBookView } from './api.js';
import { coverImgHtml, safeColor, coverPickerHtml, initCoverPicker } from './covers.js';
import { locationPickerHtml, initLocationPicker } from './locationPicker.js';

export function bookCard(book) {
    const statusText = book.isAvailable ? "Ödünç Açık" : "Ödünçte";
    return `
    <article class="book">
        <div class="cover" style="--cover:${safeColor(book.color)}">
            <span class="available">${statusText}</span>
            📖
            ${coverImgHtml(book.cover, { alt: book.title, className: "cover-img" })}
        </div>
        <div class="book-main">
            <span class="chip">${esc(book.category)}</span>
            <h3>${esc(book.title)}</h3>
            <p class="author">${esc(book.author)}</p>
            <div class="owner">
                <span class="avatar">${esc(book.owner[0])}</span>
                <span>${esc(book.owner)}<small>⌖ ${esc(book.location)}</small></span>
            </div>
            <button class="button secondary small" 
        style="margin-top:14px;width:100%" 
        data-book-id="${book.id}">
    İncele
</button>
        </div>
    </article>`;
}
export function bookModal(book) {
    if (!book) {
        toast("Bu kitap artık mevcut değil.");
        return;
    }
    renderBookModal(book);
    // Sayacı sunucu artırır; dönen gerçek sayıyı ekrana yazarız
    registerBookView(book.id)
        .then(({ view_count }) => {
            book.viewCount = view_count;
            const el = document.querySelector(`[data-view-count-for="${book.id}"]`);
            if (el) el.textContent = view_count;
        })
        .catch(err => console.error("Görüntülenme sayısı güncellenemedi:", err));
}
export function renderBookModal(book) {
    const statusText = book.isAvailable ? "Ödünç Açık" : "Ödünçte";

    modalRoot.innerHTML = `
    <div class="backdrop" data-backdrop-close>
        <section class="modal" role="dialog" aria-modal="true">
            <button class="close" data-close aria-label="Kapat"><i data-lucide="x"></i></button>
            
            <span class="eyebrow">${statusText}</span>
            
            <div class="detail">
                <div class="cover" style="--cover:${safeColor(book.color)}">
                    <i data-lucide="book"></i>
                    ${coverImgHtml(book.cover, { alt: book.title, className: "cover-img" })}
                </div>
                <div>
                    <span class="chip">${esc(book.category)}</span>
                    <h2>${esc(book.title)}</h2>
                    
                    <div class="book-info-grid">
                        <div>
                            <span><i data-lucide="user"></i> Yazar</span>
                            <strong>${esc(book.author)}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="tag"></i> Kategori</span>
                            <strong>${esc(book.category)}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="building-2"></i> Yayınevi</span>
                            <strong>${esc(book.publisher || "Henüz yüklenmedi")}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="calendar"></i> Basım Yılı</span>
                            <strong>${esc(book.publishYear || "Henüz yüklenmedi")}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="globe"></i> Dil</span>
                            <strong>${esc(book.language || "Henüz yüklenmedi")}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="file-text"></i> Sayfa</span>
                            <strong>${esc(book.pageCount || "Henüz yüklenmedi")}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="hash"></i> ISBN</span>
                            <strong>${esc(book.isbn || "Henüz yüklenmedi")}</strong>
                        </div>
                        <div>
                            <span><i data-lucide="star"></i> Puan</span>
                            <strong>${book.rating || 0}</strong>
                        </div>
                    </div>
                    
                    <div class="book-stats">
                        <div>
                            <i data-lucide="eye"></i>
                            <strong data-view-count-for="${book.id}">${book.viewCount || 0}</strong>
                            <span>Görüntülenme</span>
                        </div>
                        <div>
                            <i data-lucide="heart"></i>
                            <strong>${book.favoriteCount || 0}</strong>
                            <span>Favori</span>
                        </div>
                        <div>
                            <i data-lucide="book-open"></i>
                            <strong>${book.borrowCount || 0}</strong>
                            <span>Ödünç</span>
                        </div>
                    </div>
                    
                    <button class="button secondary small ${book.isFavorite ? 'favorited' : ''}" 
                            id="favorite-toggle-btn">
                        ${book.isFavorite
            ? '<i data-lucide="heart" class="favorited-icon"></i> Favorilerden Çıkar'
            : '<i data-lucide="heart"></i> Favorilere Ekle'
        }
                    </button>
                </div>
            </div>

            ${book.description ? `<p>${esc(book.description)}</p>` : ""}

            <form class="form" id="loan-form">
                <label>İstek notun
                    <textarea name="note" placeholder="Örn. Bu kitabı çok merak ediyorum, iki hafta içinde geri getirebilirim."></textarea>
                </label>
                <div class="modal-actions">
                    ${book.hasLocation ? `<a class="button secondary" target="_blank" rel="noopener" href="${mapUrl(book)}" style="text-decoration:none">
                        <i data-lucide="map-pin"></i> Yaklaşık konumu aç
                    </a>` : ''}
                    <button class="button primary">Ödünç iste</button>
                </div>
            </form>
        </section>
    </div>`;

    // !!! ÖNEMLİ: Yeni eklenen HTML'deki ikonları aktif et
    lucide.createIcons();

    document.getElementById("favorite-toggle-btn").addEventListener("click", event => toggleFavorite(event.currentTarget, book.id));

    document.querySelector("#loan-form").onsubmit = async function (event) {
        event.preventDefault();

        const submitBtn = event.currentTarget.querySelector("button[type=submit], .button.primary");
        if (submitBtn.disabled) return;
        submitBtn.disabled = true;
        const originalLabel = submitBtn.textContent;
        submitBtn.textContent = "Gönderiliyor...";

        const formData = new FormData(event.currentTarget);
        const note = formData.get("note")?.trim() || `Merhaba, "${book.title}" kitabını ödünç alabilir miyim?`;

        try {
            await createConversation(book.id, note);
            closeModal();
            toast(`${book.owner} adlı kullanıcıya ödünç isteğin gönderildi.`);

            const { loadConversationsFromServer } = await import('./state.js');
            await loadConversationsFromServer();
            emitAppEvent("conversations-changed");
            emitAppEvent("books-changed");
        } catch (err) {
            toast("İstek gönderilemedi: " + err.message);
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
        }
    };
}
// Kitap başlığa göre değil kimliğe göre bulunur (aynı adlı iki kitap olabilir)
export async function toggleFavorite(btn, bookId) {
    const book = state.books.find(b => b.id === bookId);
    if (!book) return;

    if (btn) btn.disabled = true;

    try {
        const updated = await toggleBookFavorite(book.id);
        book.isFavorite = updated.is_favorite;
        book.favoriteCount = updated.favorite_count;

        toast(book.isFavorite
            ? `${book.title} favorilerine eklendi.`
            : `${book.title} favorilerden kaldırıldı.`
        );

        if (document.getElementById("loan-form")) {
            renderBookModal(book);
        }

        emitAppEvent("books-changed");
    } catch (err) {
        toast("Favori güncellenemedi: " + err.message);
    } finally {
        if (btn) btn.disabled = false;
    }
}
export function addModal() {
    modalRoot.innerHTML = `<div class="backdrop"><section class="modal" role="dialog" aria-modal="true"><button class="close" data-close aria-label="Kapat">×</button><span class="eyebrow">Kütüphanene ekle</span><h2>Bir kitabını paylaş</h2><p>Paylaştığın kitap mahallendeki okurlara görünür. Tam adresin değil, yalnızca yaklaşık konumun gösterilir.</p><form class="form two" id="add-form"><label>Kitabın adı<input required name="title" placeholder="Örn. Simyacı" /></label><label>Yazar<input required name="author" placeholder="Örn. Paulo Coelho" /></label>${coverPickerHtml()}<label>Kategori<select name="category">${categories.slice(1).map(category => `<option>${category}</option>`).join("")}</select></label><label>Yaklaşık konum<input required name="location" placeholder="Örn. Beşiktaş, İstanbul" /></label>${locationPickerHtml()}<label class="wide">Kısa açıklama<textarea name="description" placeholder="Kitap hakkında birkaç cümle..."></textarea></label><button class="button primary wide">Kitabı paylaş</button></form></section></div>`;
    document.querySelector("[data-close]").addEventListener("click", closeModal);
    const addForm = document.querySelector("#add-form");
    const coverPicker = initCoverPicker(addForm);
    const locationPicker = initLocationPicker(addForm);
    addForm.addEventListener("submit", async event => {
        event.preventDefault();
        const submitBtn = event.currentTarget.querySelector(".button.primary");
        if (submitBtn.disabled) return;
        submitBtn.disabled = true;
        submitBtn.textContent = "Ekleniyor...";
        const data = Object.fromEntries(new FormData(event.currentTarget));

        toast("Kitap ekleniyor...");

        // Kullanıcı kapak aramasının bitmesini beklemeden gönderdiyse aramayı tamamla
        await coverPicker.ready();
        const cover = coverPicker.getSelected();

        // Konum seçilmediyse kitap haritada görünmez (eskiden sessizce İstanbul'un ortasına konuyordu)
        const picked = locationPicker.get();
        const lat = picked ? picked.lat : null;
        const lon = picked ? picked.lon : null;

        try {
            const newBook = await createBook({
                title: data.title,
                author: data.author,
                category: data.category,
                location: data.location,
                lat,
                lon,
                description: data.description,
                color: "#c9d5e8",
                cover: cover
            });

            // Backend'den dönen kitabı frontend formatına çevirip listeye ekliyoruz
            state.books.unshift({
                id: newBook.id,
                title: newBook.title,
                author: newBook.author,
                category: newBook.category,
                owner: newBook.owner_name,
                ownerId: newBook.owner_id,
                location: newBook.location,
                lat: newBook.lat,
                lon: newBook.lon,
                hasLocation: newBook.lat !== null && newBook.lon !== null,
                showDistance: newBook.show_distance !== false,
                description: newBook.description,
                color: newBook.color,
                isAvailable: newBook.is_available,
                cover: newBook.cover,
                rating: newBook.rating,
                viewCount: newBook.view_count,
                favoriteCount: newBook.favorite_count,
                borrowCount: newBook.borrow_count,
                createdAt: newBook.created_at
            });

            closeModal();
            state.view = "discover";
            emitAppEvent("render-requested");
            toast(cover ? "Kitabın kapağıyla birlikte eklendi." : "Kitabın eklendi.");
        } catch (err) {
            toast("Kitap eklenemedi: " + err.message);
            submitBtn.disabled = false;
            submitBtn.textContent = "Kitabı paylaş";
        }
    });
}
export function mapUrl(book) { return `https://www.openstreetmap.org/?mlat=${book.lat}&mlon=${book.lon}#map=16/${book.lat}/${book.lon}`; }
export function editBookModal(book) {
    modalRoot.innerHTML = `<div class="backdrop"><section class="modal" role="dialog" aria-modal="true"><button class="close" data-close aria-label="Kapat">×</button><span class="eyebrow">Kitabını düzenle</span><h2>${esc(book.title)}</h2><form class="form two" id="edit-book-form"><label>Kitabın adı<input required name="title" value="${esc(book.title)}" /></label><label>Yazar<input required name="author" value="${esc(book.author)}" /></label>${coverPickerHtml()}<label>Kategori<select name="category">${categories.slice(1).map(category => `<option ${category === book.category ? 'selected' : ''}>${category}</option>`).join("")}</select></label><label>Yaklaşık konum<input required name="location" value="${esc(book.location)}" /></label>${locationPickerHtml()}<label class="wide">Kısa açıklama<textarea name="description">${esc(book.description || "")}</textarea></label><div class="modal-actions wide"><button type="button" class="button secondary" data-close>Vazgeç</button><button class="button primary">Kaydet</button></div></form></section></div>`;

    document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", closeModal));

    const editForm = document.querySelector("#edit-book-form");
    const coverPicker = initCoverPicker(editForm, { initialCover: book.cover });
    // Sahip kendi kitabının tam konumunu görür; harita o noktadan açılır
    const locationPicker = initLocationPicker(editForm, { lat: book.lat ?? null, lon: book.lon ?? null });

    editForm.addEventListener("submit", async event => {
        event.preventDefault();
        const submitBtn = event.currentTarget.querySelector(".button.primary");
        submitBtn.disabled = true;
        submitBtn.textContent = "Kaydediliyor...";

        const data = Object.fromEntries(new FormData(event.currentTarget));
        await coverPicker.ready();

        try {
            const updated = await updateBook(book.id, {
                title: data.title,
                author: data.author,
                category: data.category,
                location: data.location,
                description: data.description,
                cover: coverPicker.getSelected() || "",
                lat: locationPicker.get()?.lat ?? null,
                lon: locationPicker.get()?.lon ?? null
            });

            book.cover = updated.cover;
            book.title = updated.title;
            book.author = updated.author;
            book.category = updated.category;
            book.location = updated.location;
            book.description = updated.description;
            book.lat = updated.lat;
            book.lon = updated.lon;
            book.hasLocation = updated.lat !== null && updated.lon !== null;

            closeModal();
            toast("Kitap güncellendi.");
            emitAppEvent("books-changed");
        } catch (err) {
            toast("Kitap güncellenemedi: " + err.message);
            submitBtn.disabled = false;
            submitBtn.textContent = "Kaydet";
        }
    });
}

export async function deleteBookConfirm(bookId) {
    const book = state.books.find(b => b.id === bookId);
    if (!book) return;

    if (!confirm(`"${book.title}" kitabını silmek istediğine emin misin? Bu işlem geri alınamaz.`)) return;

    try {
        await deleteBookApi(bookId);
        const idx = state.books.findIndex(b => b.id === bookId);
        if (idx !== -1) state.books.splice(idx, 1);

        toast("Kitap silindi.");
        emitAppEvent("books-changed");
    } catch (err) {
        toast("Kitap silinemedi: " + err.message);
    }
}
