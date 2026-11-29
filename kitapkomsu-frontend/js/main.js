import {
    categories,
    state,
    currentUser,
    saveConversations,
    conversations,
    notifications,
    loadNotificationsFromServer,
    loadBooksFromServer,
    loadCurrentUserFromServer,
    loadConversationsFromServer,
    loadHistoryFromServer
} from './state.js';

import { esc, modalRoot, closeModal, toast, content, appEvents } from './utils.js';
import { renderProfile } from './profile.js';
import { bookCard, bookModal, addModal } from './bookCard.js';

import { renderMap } from './mapView.js';
import { timeAgo, renderConversations, openChatModal, renderMessagesHub, refreshOpenChat } from './chat.js';
import { startLiveUpdates } from './live.js';
import { renderSettings, loadSettingsFromServer } from './settings.js';
import { isLoggedIn, logout } from './session.js';
import { renderLoginScreen } from './login.js';
import {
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
                <button class="button primary" style="display: inline-flex; align-items: center; justify-content: center; gap: 8px;" data-view="discover">
    Okumaya Başla <i data-lucide="arrow-right" style="width: 16px; margin-right: 0 !important;"></i>
</button>
            </div>
        </div>
    </section>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();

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

// Tüm pencereler için tek kapatma dinleyicisi:
//  - [data-close]: kapat (×) ve "Vazgeç" düğmeleri
//  - [data-backdrop-close]: pencerenin dışına (karartılmış arka plana) tıklanınca kapanır.
//    Form içeren pencerelerde (kitap ekle/düzenle) bu etiket yok; yanlışlıkla
//    dışarı tıklayınca yazılanlar kaybolmasın.
modalRoot.addEventListener("click", event => {
    if (event.target.closest("[data-close]") || event.target.matches("[data-backdrop-close]")) {
        closeModal();
    }
});

// Diğer modüller sohbetleri değiştirince yan paneldeki listeyi yenile
appEvents.addEventListener("conversations-changed", () => renderConversations());
// Diğer modüller sayfanın yeniden çizilmesini isteyebilir (ör. kitap eklendikten sonra Keşfet)
appEvents.addEventListener("render-requested", () => render());

document.addEventListener("click", event => {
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

    // Kitap Ekleme Modalı
    if (event.target.closest("[data-add], #add-button")) {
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
