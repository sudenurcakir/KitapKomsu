
import {
    initialBooks, categories, state, defaultUser,
    saveBooks, saveUser, currentUser,
    initialLoanHistory, initialBorrowedBooks, initialConversations,
    loadBorrowedBooks, saveBorrowedBooks, borrowedBooks,
    loadLoanHistory, saveLoanHistory, loanHistory,
    loadConversations, saveConversations, conversations,
    conversationQuery,
    notifications, loadNotificationsFromServer,
    loadBooksFromServer, loadCurrentUserFromServer, loadConversationsFromServer,
    loadHistoryFromServer
} from './state.js';
import { openBadgesModal, computeBadgeContext, badgeIsEarned, badgeCatalog, getBadgeTierInfo, genreIcons, categoryIcons, tierMeta, rarityLabels } from './badges.js';
import { esc, parseTurkishDate, modalRoot, toast, content } from './utils.js';
import { bookCard, bookModal, renderBookModal, toggleFavorite, addModal, mapUrl, editBookModal, deleteBookConfirm } from './bookCard.js';
import { coverImgHtml, safeColor } from './covers.js';
import { renderMap } from './mapView.js';
import {
    timeAgo, clockTime, dateLabel, groupMessagesByDate,
    conversationStatusLabels, conversationCardHtml, renderConversations,
    tickHtml, sendConversationMessage, sendConversationLocation,
    addSystemMessage, chatBubbleHtml, respondToRequest,
    handlePromptAction, addDeliveryDateMessage, markDelivered,
    startReturn, completeReturn, openConversationRatingModal,
    openDeliveryDateModal, initLocationBubbles, openLocationMapModal,
    openChatModal, hubChatPaneHtml, wireHubChatForm, renderMessagesHub,
    activeHubConversationId, refreshOpenChat
} from './chat.js';
import { startLiveUpdates } from './live.js';
window.renderConversations = renderConversations;
import { renderSettings, loadSettingsFromServer } from './settings.js';
import { isLoggedIn, logout } from './session.js';
import { renderLoginScreen } from './login.js';
import {
    rateConversation as apiRateConversation2,
    markNotificationRead as apiMarkNotificationRead,
    deleteNotificationApi,
    clearNotificationsApi
} from './api.js';

const toastRoot = document.querySelector("#toast-root");

function renderDiscover() {
    const visible = state.books.filter(book => {
        const text = `${book.title} ${book.author} ${book.category}`.toLocaleLowerCase("tr");
        return text.includes(state.query.toLocaleLowerCase("tr")) && (state.category === "Tümü" || book.category === state.category);
    });
    content.innerHTML = `<section class="hero"><div><span class="eyebrow">Mahallendeki hikâyeler</span><h1>Kitaplar raflarda değil, <em>komşularda</em> yaşasın.</h1><p>Yakınındaki okurların paylaşmak istediği kitapları bul, ödünç iste ve okuma çevreni büyüt.</p><button class="button primary" data-add>Kitap paylaş</button></div><div class="hero-card"><img src="img/hero-komsular.webp" width="1080" height="720" alt="Bir komşu penceresinden diğerine kitap uzatıyor; yanda mahalle kitaplığı ve küçük bir masa" /></div></section><section class="section-head"><div><h2>Yakınındaki kitaplar</h2><p>${visible.length} kitap bulundu</p></div><button class="link-button" data-view="map">Konumları gör →</button></section><section class="filters"><label class="search"><span>⌕</span><input id="search" value="${esc(state.query)}" placeholder="Kitap adı, yazar veya kategori ara" /></label><div class="pills">${categories.map(category => `<button class="${state.category === category ? "selected" : ""}" data-category="${category}">${category}</button>`).join("")}</div></section><section class="books">${visible.length ? visible.map(bookCard).join("") : `<div class="empty">🔎<b>Aradığın kitap bulunamadı</b>Başka bir arama veya kategori deneyebilirsin.</div>`}</section>`;
    document.querySelector("#search").addEventListener("input", event => { state.query = event.target.value; renderDiscover(); });
}

function renderAbout() {
    content.innerHTML = `
    <section class="nasıl-calisir-container">
        <div class="container">
            <!-- Ana Başlık -->
            <h2 class="section-title">Nasıl çalışır?</h2>
            
            <!-- Seçtiğin cümle (Stil sınıfı: section-subtitle) -->
            <p class="section-subtitle">Mahallendeki kitaplara ulaşmak artık çok kolay.</p>
            
        <div class="how-it-works-grid">
    <!-- 01 -->
    <div class="step-card step-green">
        <i data-lucide="book" class="step-icon"></i>
        <div class="step-number">01</div>
        <h3>Kitabını Paylaş</h3>
        <p>Kitabını, yazarını ve konumunu ekleyerek topluluğa dahil ol.</p>
    </div>
    <div class="step-arrow"><i data-lucide="arrow-right"></i></div>
    <!-- 02 -->
    <div class="step-card step-orange">
        <i data-lucide="search" class="step-icon"></i>
        <div class="step-number">02</div>
        <h3>Yakınında Ara</h3>
        <p>Mahalledeki kitapları başlık, yazar veya kategoriyle bul.</p>
    </div>
    <div class="step-arrow"><i data-lucide="arrow-right"></i></div>
    <!-- 03 -->
    <div class="step-card step-brown">
        <i data-lucide="handshake" class="step-icon"></i>
        <div class="step-number">03</div>
        <h3>Ödünç İste</h3>
        <p>Kitap sahibine not gönder ve güvenli buluşmanı planla.</p>
    </div>
</div>

            <!-- Eylem Butonu -->
            <div class="cta-box" style="text-align: center; margin-top: 50px;">
                <button class="button primary" style="display: inline-flex; align-items: center; justify-content: center; gap: 8px;" onclick="state.view='discover'; render();">
    Okumaya Başla <i data-lucide="arrow-right" style="width: 16px; margin-right: 0 !important;"></i>
</button>
            </div>
        </div>
    </section>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();

}

function renderProfile() {
    const myBooks = state.books.filter(book => book.owner === currentUser.name);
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
    <style>
        .profile-wrapper { max-width: 860px; margin: 0 auto; padding: 40px 0 80px; }

        .top-nav {
    display: flex; justify-content: space-between; align-items: center;
    margin-bottom: 32px; border-bottom: 1px solid var(--line); padding-bottom: 16px;
    position: sticky;
    top: 71px;
    z-index: 4;
    background: var(--cream);
    padding-top: 12px;
}
        .nav-links { display: flex; gap: 22px; }
        .nav-item {
            cursor: pointer; color: var(--muted); font-weight: 700; font-size: .9rem;
            transition: color .2s;
        }
        .nav-item:hover { color: var(--green); }

        .pcard {
            background: var(--paper); border: 1px solid var(--line); border-radius: 18px;
            padding: 28px; margin-bottom: 22px; box-shadow: 0 10px 26px rgba(24,51,45,.05);
        }
        .pcard h2.section-title {
            font-family: Georgia, serif; font-size: 1.25rem; margin: 0 0 18px;
            color: var(--ink); border-bottom: 1px solid var(--line); padding-bottom: 12px;
        }

        .profile-hero-head { display: flex; align-items: center; gap: 20px; }
        .profile-hero-avatar {
            width: 72px; height: 72px; border-radius: 50%; border: 3px solid var(--sage);
        }
        .profile-hero-name { font-family: Georgia, serif; font-size: 1.5rem; margin: 0; color: var(--ink); }
        .profile-hero-meta { color: var(--muted); font-size: .9rem; margin: 4px 0 0; }
        .profile-bio { margin-top: 18px; line-height: 1.6; color: #49665d; }

        .profile-info-row {
    display: flex; flex-wrap: wrap; gap: 14px; margin-top: 8px;
}
.profile-info-row span {
    display: flex; align-items: center; gap: 5px;
    font-size: .8rem; color: var(--muted); font-weight: 600;
}
.profile-info-row i, .profile-info-row svg { width: 14px; height: 14px; margin-right: 0; }

        .stats-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 14px; margin-top: 22px; }
        .stat-card {
            border: 1px solid var(--line); border-radius: 14px; padding: 16px; text-align: center;
            background: var(--cream);
        }
        .stat-card strong { display: block; font-size: 1.4rem; font-family: Georgia, serif; color: var(--ink); }
        .stat-card span { font-size: .75rem; color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }

        .badges-row {
    display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px;
    padding-top: 18px; border-top: 1px solid var(--line);
}

#profile-hero .button.secondary.small:hover {
    background: var(--green);
    color: white;
    border-color: var(--green);
} 

.badge-chip {
    display: flex; align-items: center; gap: 6px;
    background: var(--cream); border: 1px solid var(--line);
    padding: 6px 12px; border-radius: 999px;
    font-size: .78rem; font-weight: 700; color: var(--ink);
    cursor: pointer;
    transition: transform .15s, box-shadow .15s;
}
.badge-chip:hover {
    transform: translateY(-2px) scale(1.03);
    box-shadow: 0 6px 14px rgba(24,51,45,.1);
}
.badge-chip i { width: 13px; height: 13px; margin-right: 0; color: var(--green); }

        .item-row {
            display: flex; justify-content: space-between; align-items: center;
            padding: 13px 0; border-bottom: 1px solid var(--line);
        }
        .item-row:last-child { border-bottom: none; }
        .book-title { font-weight: 700; color: var(--ink); }
        .book-author { font-size: .84rem; color: var(--muted); }

        .status-pill { font-size: .72rem; font-weight: 700; padding: 5px 10px; border-radius: 999px; }
        .status-pill.green { background: #edf8ec; color: #356846; }
        .status-pill.red { background: #f8ece7; color: #9b4a29; }

        .favorites-grid { display: grid; grid-template-columns: repeat(auto-fill,minmax(180px,1fr)); gap: 14px; margin-top: 4px; }
.book-card-small {
            border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--paper);
            transition: transform .15s, box-shadow .15s, border-color .15s;
        }
        .book-card-small:hover {
            transform: translateY(-3px);
            box-shadow: 0 10px 22px rgba(24,51,45,.09);
            border-color: var(--green);
        }
        .book-card-small .cover { height: 100px; font-size: 2rem; }
        .book-card-small .body { padding: 12px; }
        .book-card-small .cover { height: 100px; font-size: 2rem; }
        .book-card-small .body { padding: 12px; }
        .btn-remove {
            margin-top: 10px; width: 100%; border: 1px solid var(--line); background: var(--cream);
            color: #9b4a29; padding: 7px; border-radius: 8px; font-size: .78rem; font-weight: 700; cursor: pointer;
        }
        .btn-remove:hover { background: #f8ece7; }
        .empty-note { color: var(--muted); font-size: .9rem; }

        #my-books-section,
#loan-history-section,
#borrowed-section,
#favorites-section,
#profile-hero {
    scroll-margin-top: 90px;
}
    </style>

    <div class="profile-wrapper">
<nav class="top-nav">
    <div class="nav-links">
        <span class="nav-item" onclick="document.getElementById('profile-hero').scrollIntoView({behavior:'smooth'})">Profilim</span>
        <span class="nav-item" onclick="document.getElementById('my-books-section').scrollIntoView({behavior:'smooth'})">Kitaplarım</span>
        <span class="nav-item" onclick="document.getElementById('loan-history-section').scrollIntoView({behavior:'smooth'})">Verdiğim Ödünçler</span>
<span class="nav-item" onclick="document.getElementById('borrowed-section').scrollIntoView({behavior:'smooth'})">Aldığım Ödünçler</span>
        <span class="nav-item" onclick="document.getElementById('favorites-section').scrollIntoView({behavior:'smooth'})">Favoriler</span>
    </div>
</nav>

        <div class="pcard" id="profile-hero">
        <div style="display:flex; justify-content:flex-end; margin-bottom:10px;">
    <button class="button secondary small" onclick="openEditProfileModal()">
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
            <span><i data-lucide="calendar"></i> Haziran 2026'dan beri üye</span>
            <span><i data-lucide="clock"></i> Son aktif: Bugün</span>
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
    <div class="stat-card" onclick="document.getElementById('my-books-section').scrollIntoView({behavior:'smooth'})">
        <i data-lucide="book-open" style="width:20px;height:20px;margin:0 0 6px;color:var(--green);"></i>
        <strong>${myBooks.length}</strong><span>Kitabım</span>
    </div>
    <div class="stat-card" onclick="document.getElementById('favorites-section').scrollIntoView({behavior:'smooth'})">
        <i data-lucide="heart" style="width:20px;height:20px;margin:0 0 6px;color:var(--orange);"></i>
        <strong>${favorites.length}</strong><span>Favori</span>
    </div>
    <div class="stat-card" onclick="document.getElementById('my-books-section').scrollIntoView({behavior:'smooth'})">
        <i data-lucide="handshake" style="width:20px;height:20px;margin:0 0 6px;color:var(--green);"></i>
        <strong>${myBooks.filter(b => !b.isAvailable).length}</strong><span>Ödünçte</span>
    </div>
</div>

<div class="badges-section">
    <div class="badges-section-head">
        <span>🏆 Son Kazanılan Rozetler</span>
        <button type="button" class="badges-see-all" onclick="openBadgesModal()">Tümünü Gör →</button>
    </div>
    <div class="badges-row-compact">
        ${earnedBadges.length
            ? earnedBadges.slice(-5).reverse().map(b => `
                <span class="badge-icon-chip color-${b.color} ${b.tierClass || ''}" title="${esc(b.text)}" onclick="openBadgesModal('${b.id}')">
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
<div class="item-row" style="cursor:pointer" onclick="bookModal(state.books.find(b => b.id === ${book.id}))">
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
        <button type="button" class="chat-icon-btn" style="width:32px;height:32px;" title="Düzenle" onclick="event.stopPropagation(); editBookModal(state.books.find(b => b.id === ${book.id}))">
            <i data-lucide="pencil" style="width:15px;height:15px;margin-right:0;"></i>
        </button>
        <button type="button" class="chat-icon-btn" style="width:32px;height:32px;" title="Sil" onclick="event.stopPropagation(); deleteBookConfirm(${book.id})">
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
    <div class="item-row" style="cursor:pointer" onclick="loanDetailModal(loanHistory.find(l => l.id === ${loan.id}))">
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
        <div class="item-row" style="cursor:pointer" onclick="borrowedDetailModal(borrowedBooks.find(b => b.id === ${item.id}))">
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
                    <div class="book-card-small" style="cursor:pointer" onclick="bookModal(state.books.find(b => b.id === ${book.id}))">
                        <div class="cover" style="--cover:${safeColor(book.color)}">
    📖
    ${coverImgHtml(book.cover, { className: "cover-img fill" })}
</div>
                        <div class="body">
                            <div class="book-title">${esc(book.title)}</div>
                            <div class="book-author">${esc(book.author)}</div>
                            <button class="btn-remove" onclick="event.stopPropagation(); toggleFavorite(this, '${esc(book.title)}'); renderProfile();">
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

function renderNotifications() {
    const listEl = document.getElementById("notification-list");
    if (!listEl) return;

    listEl.innerHTML = notifications.length
        ? notifications
            .slice()
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(n => `
                <div class="notification-card ${n.read ? '' : 'unread'}" data-notif-id="${n.id}">
                    <div class="notification-icon">${esc(n.initials)}</div>
                    <div>
                        <strong>${esc(n.actor)}${n.read ? '' : '<span class="unread-dot"></span>'}</strong>
                        <p>${esc(n.message)}</p>
                        <small>${timeAgo(n.createdAt)}</small>
                    </div>
                    <button class="notif-delete-btn" data-notif-delete="${n.id}" aria-label="Bildirimi sil">×</button>
                </div>
            `).join("")
        : `<div class="notification-empty">Henüz bildirimin yok.</div>`;

    const unreadCount = notifications.filter(n => !n.read).length;
    const dot = document.querySelector("#notification-btn .notif-soft-dot");
    if (dot) dot.classList.toggle("hidden", unreadCount === 0);
}

function render() {
    document.querySelectorAll(".nav button").forEach(button => button.classList.toggle("active", button.dataset.view === state.view));

    if (state.view === "map") renderMap();
    else if (state.view === "about") renderAbout();
    else if (state.view === "profile") renderProfile();
    else if (state.view === "messages") renderMessagesHub();
    else if (state.view === "settings") renderSettings();
    else renderDiscover();

    if (typeof lucide !== 'undefined') lucide.createIcons();
    // Header avatarını da güncel tut
    const headerAvatar = document.querySelector("#profile-btn img");
    if (headerAvatar) {
        headerAvatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.avatarSeed)}&background=245c4d&color=fff`;
    }
}

// Artık tek bir closeModal fonksiyonumuz var ve her şeyi temizliyor
function closeModal() {
    modalRoot.innerHTML = "";
}

function loanDetailModal(loan) {
    const starsDisplay = loan.rating
        ? "★".repeat(loan.rating) + "☆".repeat(5 - loan.rating)
        : "Henüz değerlendirilmedi";

    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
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

function borrowedDetailModal(item) {
    const starsDisplay = item.myRating
        ? "★".repeat(item.myRating) + "☆".repeat(5 - item.myRating)
        : null;

    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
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
                await apiRateConversation2(item.id, selectedValue);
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

function openEditProfileModal() {
    const allGenres = ["Roman", "Klasik", "Bilim Kurgu", "Polisiye", "Tarih", "Çocuk"];

    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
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
                    Profil bilgileriniz yalnızca diğer kullanıcılara gösterilir.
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
document.addEventListener("click", event => {
    console.log("TIKLANAN ELEMENT:", event.target, "data-book-id var mı:", event.target.closest("[data-book-id]"));
    // Navigasyon (Sayfa geçişleri)
    const view = event.target.closest("[data-view]")?.dataset.view;
    if (view) {
        state.view = view;
        render();
        document.querySelector(".nav")?.classList.remove("mobile-open");
        profileDropdown?.classList.remove("active");
        markPanelClosed("profile");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }
    // Kategori filtresi (discover sayfasındaki pilller)
    const category = event.target.closest("[data-category]")?.dataset.category;
    if (category) {
        state.category = category;
        render();
        return;
    }

    // Profil Sayfasına Git
    if (event.target.closest("#profile-btn")) {
        state.view = "profile";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }

    // Kitap Ekleme Modalı
    if (event.target.closest("[data-add]") || event.target.id === "add-button") {
        addModal();
        return;
    }

    // Kitap Detay Modalı
    const id = event.target.closest("[data-book-id]")?.dataset.bookId;
    if (id) {
        bookModal(state.books.find(book => String(book.id) === id));
    }
});
document.querySelector("#brand").addEventListener("click", () => { state.view = "discover"; render(); });

// 🌙 Temayı Uygulama ve Checkbox'a Eşitleme Mantığı

function applyTheme() {
    const dark = localStorage.getItem("kk-theme") === "dark";

    // CSS kodundaki body.dark-mode sınıfıyla tam eşleşmesi için güncellendi 🎯
    document.body.classList.toggle("dark-mode", dark);

    const themeToggleCheckbox = document.getElementById('theme-toggle-checkbox');
    if (themeToggleCheckbox) {
        themeToggleCheckbox.checked = dark;
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

applyTheme();

document.addEventListener("click", (event) => {
    if (event.target.closest("#theme-btn")) {
        const dark = document.body.classList.contains("dark-mode");
        localStorage.setItem("kk-theme", dark ? "light" : "dark");
        applyTheme();
    }
});

document.addEventListener("change", (event) => {
    if (event.target.id === "theme-toggle-checkbox") {
        localStorage.setItem("kk-theme", event.target.checked ? "dark" : "light");
        applyTheme();
    }
});

function bringToFront(panel) {
    notificationDropdown.classList.remove("on-top");
    profileDropdown.classList.remove("on-top");
    panel.classList.add("on-top");
}
let openPanelStack = []; // en sonda duran = en üstteki/en son açılan panel

function markPanelOpened(name) {
    openPanelStack = openPanelStack.filter(p => p !== name);
    openPanelStack.push(name);
}
function markPanelClosed(name) {
    openPanelStack = openPanelStack.filter(p => p !== name);
}
const notificationBtn = document.getElementById("notification-btn");
const notificationDropdown = document.getElementById("notificationDropdown");

renderNotifications();
renderConversations();
const conversationSearchInput = document.getElementById("conversation-search-input");
if (conversationSearchInput) {
    conversationSearchInput.addEventListener("input", (e) => {

        renderConversations();
    });
}

if (notificationBtn && notificationDropdown) {

    // Bildirim butonu
    notificationBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !notificationDropdown.classList.contains("active");
        notificationDropdown.classList.toggle("active");
        if (willOpen) markPanelOpened("notification");
        else markPanelClosed("notification");
    });

    // Panelin içine tıklayınca kapanmasın
    notificationDropdown.addEventListener("click", (e) => {
        e.stopPropagation();
    });
}

notificationDropdown.addEventListener("click", (event) => {

    const deleteBtn = event.target.closest("[data-notif-delete]");

    if (deleteBtn) {
        event.stopPropagation();
        const deleteId = Number(deleteBtn.dataset.notifDelete);
        const idx = notifications.findIndex(n => n.id === deleteId);
        if (idx !== -1) notifications.splice(idx, 1);
        renderNotifications();
        deleteNotificationApi(deleteId).catch(err => toast("Bildirim silinemedi: " + err.message));
        return;
    }

    const card = event.target.closest("[data-notif-id]");
    if (!card) return;
    event.stopPropagation();
    const id = Number(card.dataset.notifId);
    const notif = notifications.find(n => n.id === id);
    if (!notif) return;
    notif.read = true;

    renderNotifications();
    apiMarkNotificationRead(id).catch(err => console.error("Bildirim okundu işaretlenemedi:", err));

    if (notif.relatedBookId) {
        notificationDropdown.classList.remove("active");
        markPanelClosed("notification");
        const book = state.books.find(b => b.id === notif.relatedBookId);
        if (book) bookModal(book);
    } else if (notif.type === "rating") {
        notificationDropdown.classList.remove("active");
        markPanelClosed("notification");
        state.view = "profile";
        render();
        requestAnimationFrame(() => {
            document.getElementById("loan-history-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }

});

// "Temizle" — tüm bildirimleri kaldırır
const clearNotificationsBtn = document.getElementById("clearNotifications");
if (clearNotificationsBtn) {
    clearNotificationsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        notifications.length = 0;
        renderNotifications();
        clearNotificationsApi().catch(err => toast("Bildirimler temizlenemedi: " + err.message));
    });
}

// 🎛️ Profesyonel Yan Panel Etkileşimi
const chatBtn = document.getElementById('chat-btn');
const msgSidebar = document.getElementById('message-sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const closeSidebarBtn = document.getElementById('close-sidebar-btn');

if (chatBtn && msgSidebar && sidebarOverlay && closeSidebarBtn) {
    chatBtn.addEventListener('click', (e) => {
        e.preventDefault();
        msgSidebar.classList.add('active');
        sidebarOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    });

    closeSidebarBtn.addEventListener('click', () => {
        msgSidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = '';
    });

    sidebarOverlay.addEventListener('click', () => {
        msgSidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = '';
    });
}
const goToFullChatBtn = document.getElementById("go-to-full-chat");
if (goToFullChatBtn) {
    goToFullChatBtn.addEventListener("click", () => {
        msgSidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = '';
        state.view = "messages";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}
// Bir konuşmaya tıklayınca okundu işaretle
const conversationList = document.getElementById("conversation-list");
if (conversationList) {
    conversationList.addEventListener("click", (e) => {
        const card = e.target.closest("[data-conversation-id]");
        if (!card) return;

        const id = Number(card.dataset.conversationId);
        const conv = conversations.find(c => c.id === id);
        if (!conv) return;

        conv.unreadCount = 0;
        saveConversations();
        renderConversations();

        msgSidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = '';
        openChatModal(id);
    });
}

// 👤 Profil Dropdown Etkileşimi
const profileBtn = document.getElementById('profile-btn');
const profileDropdown = document.getElementById('profile-dropdown');

if (profileDropdown) document.body.appendChild(profileDropdown);

if (profileBtn && profileDropdown) {
    profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !profileDropdown.classList.contains('active');
        if (willOpen) {
            const rect = profileBtn.getBoundingClientRect();
            profileDropdown.style.top = (rect.bottom + 8) + "px";
            profileDropdown.style.right = (window.innerWidth - rect.right) + "px";
        }
        profileDropdown.classList.toggle('active');
        if (willOpen) markPanelOpened("profile");
        else markPanelClosed("profile");
    });
}
document.addEventListener("click", async (event) => {
    const logoutBtn = event.target.closest(".logout-item");
    if (!logoutBtn) return;
    event.preventDefault();

    profileDropdown.classList.remove("active");
    markPanelClosed("profile");

    if (confirm("Oturumu kapatmak istediğine emin misin?")) {
        await logout();
        toast("Oturum kapatıldı.");
        renderLoginScreen(async () => {
            await loadCurrentUserFromServer();
            await loadBooksFromServer();
            await loadConversationsFromServer();
            await loadHistoryFromServer();
            await loadNotificationsFromServer();
            await loadSettingsFromServer();
            renderConversations();
            renderNotifications();
            render();
            toast(`Tekrar hoş geldin, ${currentUser.name.split(" ")[0]}!`);
        });
    }
});
// 🎯 Açık panelleri sırayla kapat: üstteki (bildirimler) önce, sonraki tıklamada alttaki (profil)
document.addEventListener("click", (e) => {
    if (!openPanelStack.length) return;
    const topPanel = openPanelStack[openPanelStack.length - 1];

    if (topPanel === "notification") {
        if (!notificationDropdown.contains(e.target) && e.target !== notificationBtn && !notificationBtn.contains(e.target)) {
            notificationDropdown.classList.remove("active");
            markPanelClosed("notification");
        }
    } else if (topPanel === "profile") {
        if (!profileDropdown.contains(e.target) && e.target !== profileBtn && !profileBtn.contains(e.target)) {
            profileDropdown.classList.remove("active");
            markPanelClosed("profile");
        }
    }
});

// İlk Çalıştırma
async function startApp() {
    if (!isLoggedIn()) {
        renderLoginScreen(async () => {
            await loadCurrentUserFromServer();
            await loadBooksFromServer();
            await loadConversationsFromServer();
            await loadHistoryFromServer();
            await loadNotificationsFromServer();
            await loadSettingsFromServer();
            renderConversations();
            renderNotifications();
            render();
        });
    } else {
        await loadCurrentUserFromServer();
        await loadBooksFromServer();
        await loadConversationsFromServer();
        await loadHistoryFromServer();
        await loadNotificationsFromServer();
        await loadSettingsFromServer();
        renderConversations();
        renderNotifications();
        render();
    }

    // Giriş yapılmamışsa canlı güncelleme token gelene kadar bekler
    startLiveUpdates({ onChange: handleLiveChange });
}

// 🔴 Sunucuda yeni bir şey olduğunda (mesaj, istek, bildirim) ekranı güncelle
async function handleLiveChange({ conversationsChanged, notificationsChanged }) {
    if (conversationsChanged) {
        const previousUnread = new Map(conversations.map(c => [c.id, c.unreadCount || 0]));
        await loadConversationsFromServer();
        renderConversations();

        try {
            await refreshOpenChat();
        } catch (err) {
            console.warn("Açık sohbet yenilenemedi:", err.message);
        }

        // Ekranda açık olmayan bir sohbete yeni mesaj geldiyse haber ver
        conversations.forEach(c => {
            if ((c.unreadCount || 0) > (previousUnread.get(c.id) || 0)) {
                toast(`💬 ${c.personName} sana yeni mesaj gönderdi.`);
            }
        });
    }

    if (notificationsChanged) {
        await loadNotificationsFromServer();
        renderNotifications();
    }
}
startApp();
// 👤 Menüden Profile ve Detaylarına Erişim Mantığı
document.addEventListener("click", (event) => {
    const dropdownItem = event.target.closest(".dropdown-item[data-target]");
    if (!dropdownItem) return;

    state.view = "profile";
    render();
    profileDropdown.classList.remove("active"); // menüyü kapat

    // sayfa render olduktan hemen sonra ilgili bölüme kaydır
    requestAnimationFrame(() => {
        const target = document.getElementById(dropdownItem.dataset.target);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
});

const mobileMenuBtn = document.getElementById("mobile-menu-btn");
if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", () => {
        document.querySelector(".nav").classList.toggle("mobile-open");
    });
}

function scrollToSection(id) {
    const element = document.getElementById(id);
    if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
    }
}
window.closeModal = closeModal;
window.bookModal = bookModal;
window.editBookModal = editBookModal;
window.deleteBookConfirm = deleteBookConfirm;
window.toggleFavorite = toggleFavorite;
window.openEditProfileModal = openEditProfileModal;
window.loanDetailModal = loanDetailModal;
window.borrowedDetailModal = borrowedDetailModal;
window.openBadgesModal = openBadgesModal;
window.renderProfile = renderProfile;
window.render = render;
window.state = state;
window.loanHistory = loanHistory;
window.borrowedBooks = borrowedBooks;
window.conversations = conversations;
window.renderNotifications = renderNotifications;
window.openChatModal = openChatModal;
window.renderMessagesHub = renderMessagesHub;
window.saveConversations = saveConversations;