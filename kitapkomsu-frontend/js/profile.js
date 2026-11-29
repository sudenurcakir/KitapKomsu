// 👤 Profil sayfası: profil kartı, kitaplarım, verdiğim/aldığım ödünçler, favoriler
// ve bunlara ait pencereler (ödünç detayı, aldığım kitabı puanlama, profili düzenle).
//
// Tıklamalar satır içi onclick yerine data-* etiketleri ve tek bir dinleyiciyle
// yönetilir; böylece her zaman güncel veri kullanılır (eski window kopyaları yerine).
import { state, currentUser, loanHistory, borrowedBooks, saveUser, loadHistoryFromServer } from './state.js';
import { openBadgesModal, computeBadgeContext, badgeIsEarned, badgeCatalog, getBadgeTierInfo, genreIcons } from './badges.js';
import { esc, modalRoot, toast, content, appEvents } from './utils.js';
import { bookModal, editBookModal, deleteBookConfirm, toggleFavorite } from './bookCard.js';
import { coverImgHtml, safeColor } from './covers.js';
import { rateConversation as apiRateConversation } from './api.js';

const closeModal = () => { modalRoot.innerHTML = ""; };

function memberSinceHtml() {
    if (!currentUser.createdAt) return "";
    const since = new Date(currentUser.createdAt).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
    return `<span><i data-lucide="calendar"></i> ${esc(since)} tarihinden beri üye</span>`;
}

export function renderProfile() {
    // Ada göre değil kimliğe göre: aynı adlı iki kullanıcı birbirinin kitabını görmesin
    const myBooks = state.books.filter(book => book.ownerId === currentUser.id);
    const favorites = state.books.filter(b => b.isFavorite);

    //DİNAMİK ROZET HESAPLAMA
    const badgeContext = computeBadgeContext();
    const totalBorrows = badgeContext.totalBorrows;

    const ratedLoans = loanHistory.filter(l => l.rating);
    const userRating = ratedLoans.length
        ? (ratedLoans.reduce((sum, l) => sum + l.rating, 0) / ratedLoans.length).toFixed(1)
        : "—";

    const earnedBadges = badgeCatalog
        .filter(b => badgeIsEarned(b, badgeContext))
        .map(b => {
            if (b.tiers) {
                const info = getBadgeTierInfo(b, badgeContext);
                return { id: b.id, color: b.color, icon: b.icon, tierClass: info.currentTier.tierClass, text: `${b.text()} (${info.currentTier.name})` };
            }
            return { id: b.id, color: b.color, icon: b.icon, tierClass: null, text: b.text() };
        });

    content.innerHTML = `

    <div class="profile-wrapper">
<nav class="top-nav">
    <div class="nav-links">
        <span class="nav-item" data-scroll-to="profile-hero">Profilim</span>
        <span class="nav-item" data-scroll-to="my-books-section">Kitaplarım</span>
        <span class="nav-item" data-scroll-to="loan-history-section">Verdiğim Ödünçler</span>
<span class="nav-item" data-scroll-to="borrowed-section">Aldığım Ödünçler</span>
        <span class="nav-item" data-scroll-to="favorites-section">Favoriler</span>
    </div>
</nav>

        <div class="pcard" id="profile-hero">
        <div style="display:flex; justify-content:flex-end; margin-bottom:10px;">
    <button class="button secondary small" data-profile-action="edit-profile">
        <i data-lucide="pencil"></i> Profili Düzenle
    </button>
</div>
<div class="profile-hero-head">
    <img class="profile-hero-avatar" src="https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.avatarSeed)}&background=245c4d&color=fff" alt="Profil">
    <div>
        <h1 class="profile-hero-name">${esc(currentUser.name)}</h1>
        <p class="profile-hero-meta">Mahalle Okuru · ⭐ ${userRating}</p>
        <div class="profile-info-row">
            <span><i data-lucide="map-pin"></i> ${esc(currentUser.district ? currentUser.district + ', ' : '')}${esc(currentUser.city)}</span>
            ${memberSinceHtml()}
        </div>
    </div>
</div>
            <p class="profile-bio">${esc(currentUser.bio)}</p>

${currentUser.genres && currentUser.genres.length ? `
<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:12px;">
    ${currentUser.genres.map(g => `
        <span class="chip" style="display:inline-flex; align-items:center; gap:4px;">
            <i data-lucide="${genreIcons[g] || 'tag'}" style="width:12px;height:12px;margin-right:0;"></i>
            ${esc(g)}
        </span>
    `).join('')}
</div>` : ''}

<div class="stats-grid">
    <div class="stat-card" data-scroll-to="my-books-section">
        <i data-lucide="book-open" style="width:20px;height:20px;margin:0 0 6px;color:var(--green);"></i>
        <strong>${myBooks.length}</strong><span>Kitabım</span>
    </div>
    <div class="stat-card" data-scroll-to="favorites-section">
        <i data-lucide="heart" style="width:20px;height:20px;margin:0 0 6px;color:var(--orange);"></i>
        <strong>${favorites.length}</strong><span>Favori</span>
    </div>
    <div class="stat-card" data-scroll-to="my-books-section">
        <i data-lucide="handshake" style="width:20px;height:20px;margin:0 0 6px;color:var(--green);"></i>
        <strong>${myBooks.filter(b => !b.isAvailable).length}</strong><span>Ödünçte</span>
    </div>
</div>

<div class="badges-section">
    <div class="badges-section-head">
        <span>🏆 Son Kazanılan Rozetler</span>
        <button type="button" class="badges-see-all" data-profile-action="badges">Tümünü Gör →</button>
    </div>
    <div class="badges-row-compact">
        ${earnedBadges.length
            ? earnedBadges.slice(-5).reverse().map(b => `
                <span class="badge-icon-chip color-${b.color} ${b.tierClass || ''}" title="${esc(b.text)}" data-profile-action="badges" data-badge-id="${b.id}">
                    <i data-lucide="${b.icon}"></i>
                </span>
            `).join('')
            : `<span class="badges-empty-note">Henüz rozet kazanmadın, keşfetmek için tıkla.</span>`}
    </div>
</div>
        </div>


<div class="pcard" id="my-books-section">
    <h2 class="section-title">Kitaplarım (${myBooks.length})</h2>
${myBooks.length ? myBooks.map(book => `
<div class="item-row" style="cursor:pointer" data-profile-action="open-book" data-id="${book.id}">
    <div style="display:flex; align-items:center; gap:12px;">
        <div class="row-cover" style="--cover:${safeColor(book.color)}">
            📖
            ${coverImgHtml(book.cover)}
        </div>
        <div>
            <div class="book-title">${esc(book.title)}</div>
            <div class="book-author">${esc(book.author)}</div>
        </div>
    </div>
    <div style="display:flex; align-items:center; gap:10px;">
        <span class="status-pill ${book.isAvailable ? 'green' : 'red'}">
            ${book.isAvailable ? 'Uygun' : 'Ödünçte'}
        </span>
        <button type="button" class="chat-icon-btn" style="width:32px;height:32px;" title="Düzenle" data-profile-action="edit-book" data-id="${book.id}">
            <i data-lucide="pencil" style="width:15px;height:15px;margin-right:0;"></i>
        </button>
        <button type="button" class="chat-icon-btn" style="width:32px;height:32px;" title="Sil" data-profile-action="delete-book" data-id="${book.id}">
            <i data-lucide="trash-2" style="width:15px;height:15px;margin-right:0;"></i>
        </button>
        <i data-lucide="chevron-right" class="row-arrow"></i>
    </div>
</div>
    `).join('') : `<p class="empty-note">Henüz paylaştığın bir kitap yok.</p>`}
</div>

<div class="pcard" id="loan-history-section">
    <h2 class="section-title">Verdiğim Ödünçler</h2>
${loanHistory.length ? loanHistory.map((loan, index) => `
    <div class="item-row" style="cursor:pointer" data-profile-action="open-loan" data-id="${loan.id}">
        <div style="display:flex; align-items:center; gap:12px;">
            <div class="row-cover" style="--cover:#dce8d8">📖</div>
            <div>
                <div class="book-title">${esc(loan.title)}</div>
                <div class="book-author">${esc(loan.person)} · ${esc(loan.date)}</div>
            </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
            <span class="status-pill ${loan.status === 'returned' ? 'green' : 'red'}">
                ${loan.status === 'returned' ? 'İade Edildi' : 'Şu An Ödünçte'}
            </span>
            <i data-lucide="chevron-right" class="row-arrow"></i>
        </div>
    </div>
`).join('') : `<p class="empty-note">Henüz ödünç geçmişin yok.</p>`}
</div>

<div class="pcard" id="borrowed-section">
    <h2 class="section-title">Aldığım Ödünçler</h2>
    ${borrowedBooks.length ? borrowedBooks.map(item => `
        <div class="item-row" style="cursor:pointer" data-profile-action="open-borrowed" data-id="${item.id}">
            <div style="display:flex; align-items:center; gap:12px;">
                <div class="row-cover" style="--cover:${safeColor(item.color)}">📖</div>
                <div>
                    <div class="book-title">${esc(item.title)}</div>
                    <div class="book-author">${esc(item.owner)} · ${esc(item.date)}</div>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
                <span class="status-pill ${item.status === 'returned' ? 'green' : 'red'}">
                    ${item.status === 'returned' ? 'İade Edildi' : 'Sende'}
                </span>
                <i data-lucide="chevron-right" class="row-arrow"></i>
            </div>
        </div>
    `).join('') : `<p class="empty-note">Henüz kimseden kitap almadın.</p>`}
</div>


<div class="pcard" id="favorites-section">
            <h2 class="section-title">Favorilerim (${favorites.length})</h2>
            ${favorites.length ? `<div class="favorites-grid">
                ${favorites.map(book => `
                    <div class="book-card-small" style="cursor:pointer" data-profile-action="open-book" data-id="${book.id}">
                        <div class="cover" style="--cover:${safeColor(book.color)}">
    📖
    ${coverImgHtml(book.cover, { className: "cover-img fill" })}
</div>
                        <div class="body">
                            <div class="book-title">${esc(book.title)}</div>
                            <div class="book-author">${esc(book.author)}</div>
                            <button class="btn-remove" data-profile-action="unfavorite" data-id="${book.id}">
                                Favorilerden Çıkar
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>` : `<p class="empty-note">Henüz favori kitabın yok.</p>`}
        </div>
    </div>
    `;
}

export function loanDetailModal(loan) {
    const starsDisplay = loan.rating
        ? "★".repeat(loan.rating) + "☆".repeat(5 - loan.rating)
        : "Henüz değerlendirilmedi";

    modalRoot.innerHTML = `
    <div class="backdrop" data-backdrop-close>
        <section class="modal" role="dialog" aria-modal="true">
            <button class="close" data-close aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">${loan.status === 'returned' ? 'İade Edildi' : 'Şu An Ödünçte'}</span>
            <h2>Ödünç Bilgileri</h2>

            <div class="book-info-grid">
                <div><span><i data-lucide="book-open"></i> Kitap</span><strong>${esc(loan.title)}</strong></div>
                <div><span><i data-lucide="user"></i> Alan Kişi</span><strong>${esc(loan.person)}</strong></div>
                <div><span><i data-lucide="calendar"></i> Teslim Tarihi</span><strong>${esc(loan.date)}</strong></div>
                <div><span><i data-lucide="calendar-check"></i> İade Tarihi</span><strong>${esc(loan.returnDate || "Henüz iade edilmedi")}</strong></div>
                <div class="wide"><span><i data-lucide="star"></i> ${esc(loan.person)}'in Sana Verdiği Puan</span><strong>${starsDisplay}</strong></div>
            </div>

            ${loan.comment ? `
            <div class="note wide" style="margin-top:16px;">
                <i data-lucide="message-circle" style="width:14px;height:14px;"></i>
                "${esc(loan.comment)}"
            </div>` : ''}
        </section>
    </div>`;

    lucide.createIcons();
}

export function borrowedDetailModal(item) {
    const starsDisplay = item.myRating
        ? "★".repeat(item.myRating) + "☆".repeat(5 - item.myRating)
        : null;

    modalRoot.innerHTML = `
    <div class="backdrop" data-backdrop-close>
        <section class="modal" role="dialog" aria-modal="true">
            <button class="close" data-close aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">${item.status === 'returned' ? 'İade Edildi' : 'Şu An Sende'}</span>
            <h2>Ödünç Aldığın Kitap</h2>

            <div class="book-info-grid">
                <div><span><i data-lucide="book-open"></i> Kitap</span><strong>${esc(item.title)}</strong></div>
                <div><span><i data-lucide="user"></i> Sahibi</span><strong>${esc(item.owner)}</strong></div>
                <div><span><i data-lucide="calendar"></i> Alma Tarihi</span><strong>${esc(item.date)}</strong></div>
                <div><span><i data-lucide="calendar-check"></i> İade Tarihi</span><strong>${esc(item.returnDate || "Henüz iade edilmedi")}</strong></div>
            </div>

            ${starsDisplay ? `
            <div class="book-info-grid">
                <div class="wide"><span><i data-lucide="star"></i> ${esc(item.owner)}'a Verdiğin Puan</span><strong>${starsDisplay}</strong></div>
            </div>` : `
            <div style="margin-top:18px;">
                <p style="font-weight:700; margin-bottom:8px;">${esc(item.owner)}'ı puanla:</p>
<div id="star-picker" style="display:flex; gap:6px;">
    ${[1, 2, 3, 4, 5].map(n => `
        <span class="star-pick" data-star-value="${n}" style="cursor:pointer; display:inline-flex;">
            <i data-lucide="star" style="width:26px;height:26px;color:var(--muted); pointer-events:none;"></i>
        </span>
    `).join('')}
</div>
                <button class="button primary small" id="save-rating-btn" style="margin-top:14px;" disabled>Puanı Kaydet</button>
            </div>
            `}
        </section>
    </div>`;

    lucide.createIcons();

    if (!item.myRating) {
        let selectedValue = 0;
        const stars = document.querySelectorAll("#star-picker .star-pick");
        const saveBtn = document.getElementById("save-rating-btn");

        function paintStars(upTo) {
            stars.forEach(s => {
                const icon = s.querySelector("i, svg");
                if (!icon) return;
                const active = Number(s.dataset.starValue) <= upTo;
                icon.style.color = active ? "var(--orange)" : "var(--muted)";
                icon.style.fill = active ? "var(--orange)" : "none";
            });
        }

        stars.forEach(star => {
            star.addEventListener("mouseenter", () => paintStars(Number(star.dataset.starValue)));
            star.addEventListener("mouseleave", () => paintStars(selectedValue));
            star.addEventListener("click", () => {
                selectedValue = Number(star.dataset.starValue);
                paintStars(selectedValue);
                saveBtn.disabled = false;
            });
        });

        saveBtn.addEventListener("click", async () => {
            saveBtn.disabled = true;
            try {
                await apiRateConversation(item.id, selectedValue);
                await loadHistoryFromServer();
                const updated = borrowedBooks.find(b => b.id === item.id);
                toast(`${item.owner} için puanın kaydedildi!`);
                if (updated) borrowedDetailModal(updated);
                if (state.view === "profile") renderProfile();
            } catch (err) {
                toast("Puan kaydedilemedi: " + err.message);
                saveBtn.disabled = false;
            }
        });
    }
}

export function openEditProfileModal() {
    const allGenres = ["Roman", "Klasik", "Bilim Kurgu", "Polisiye", "Tarih", "Çocuk"];

    modalRoot.innerHTML = `
    <div class="backdrop" data-backdrop-close>
        <section class="modal" role="dialog" aria-modal="true">
            <button class="close" data-close aria-label="Kapat">×</button>
            <span class="eyebrow">Profilini güncelle</span>
            <h2>Profili Düzenle</h2>
            <form class="form" id="edit-profile-form">
                <label>İsim Soyisim
                    <input required name="name" value="${esc(currentUser.name)}" />
                </label>

                <div class="two">
                    <label>Şehir
                        <input required name="city" value="${esc(currentUser.city)}" />
                    </label>
                    <label>İlçe
                        <input required name="district" value="${esc(currentUser.district || '')}" />
                    </label>
                </div>

                <label>Biyografi
                    <textarea name="bio">${esc(currentUser.bio)}</textarea>
                </label>

                <label class="wide">Favori Türler
                    <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:6px;">
                        ${allGenres.map(genre => `
                            <label style="display:flex; align-items:center; gap:6px; border:1px solid var(--line); border-radius:999px; padding:6px 12px; font-weight:600; font-size:.85rem; cursor:pointer;">
                                <input type="checkbox" name="genres" value="${genre}"
                                    ${currentUser.genres?.includes(genre) ? 'checked' : ''}
                                    style="margin:0;">
                                ${genre}
                            </label>
                        `).join('')}
                    </div>
                </label>

                <p class="note wide" style="margin-top:4px;">
                    Adın ve profil bilgilerin diğer kullanıcılara görünür.
                </p>

                <div class="modal-actions">
                    <button type="button" class="button secondary" data-close>Vazgeç</button>
                    <button class="button primary">Kaydet</button>
                </div>
            </form>
        </section>
    </div>`;

    document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", closeModal));

    document.querySelector("#edit-profile-form").addEventListener("submit", async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);

        currentUser.name = formData.get("name");
        currentUser.city = formData.get("city");
        currentUser.district = formData.get("district");
        currentUser.bio = formData.get("bio");
        currentUser.genres = formData.getAll("genres");

        try {
            await saveUser();
            closeModal();
            renderProfile();
            lucide.createIcons();
            toast("✓ Profil başarıyla güncellendi.");
        } catch (err) {
            toast("Profil güncellenemedi: " + err.message);
        }
    });
}

// Profil içindeki tüm tıklamalar (tek dinleyici)
document.addEventListener("click", event => {
    const el = event.target.closest("[data-scroll-to], [data-profile-action]");
    if (!el || !el.closest(".profile-wrapper")) return;

    if (el.dataset.scrollTo) {
        document.getElementById(el.dataset.scrollTo)?.scrollIntoView({ behavior: "smooth" });
        return;
    }

    const id = Number(el.dataset.id);
    switch (el.dataset.profileAction) {
        case "edit-profile": return openEditProfileModal();
        case "badges": return openBadgesModal(el.dataset.badgeId);
        case "open-book": return bookModal(state.books.find(b => b.id === id));
        case "edit-book": return editBookModal(state.books.find(b => b.id === id));
        case "delete-book": return deleteBookConfirm(id);
        case "open-loan": return loanDetailModal(loanHistory.find(l => l.id === id));
        case "open-borrowed": return borrowedDetailModal(borrowedBooks.find(b => b.id === id));
        case "unfavorite": return toggleFavorite(el, id);
    }
});

// Başka bir modül kitapları ya da ödünç geçmişini değiştirdiğinde profil açıksa yenile
function refreshIfOnProfile() {
    if (state.view === "profile") {
        renderProfile();
        if (typeof lucide !== "undefined") lucide.createIcons();
    }
}
appEvents.addEventListener("books-changed", refreshIfOnProfile);
appEvents.addEventListener("history-changed", refreshIfOnProfile);
