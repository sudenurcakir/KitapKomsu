import { state, conversations, deleteConversation, saveConversations, conversationQuery, currentUser, loadHistoryFromServer } from './state.js';
import {
    fetchMessages as apiFetchMessages,
    sendMessage as apiSendMessage,
    acceptConversation as apiAcceptConversation,
    rejectConversation as apiRejectConversation,
    setDeliveryDate as apiSetDeliveryDate,
    shareLocation as apiShareLocation,
    markDelivered as apiMarkDelivered,
    startReturn as apiStartReturn,
    completeReturn as apiCompleteReturn,
    rateConversation as apiRateConversation,
    hideConversation as apiHideConversation,
    markConversationReadApi
} from './api.js';
import { esc, toast, modalRoot, content } from './utils.js';
import { bookModal, mapUrl } from './bookCard.js';
import { addBaseTiles } from './mapTiles.js';

function normalizeMessage(m) {
    let sender;
    if (m.sender_id === null || m.sender_id === undefined) {
        sender = "system";
    } else if (m.sender_id === currentUser.id) {
        sender = "me";
    } else {
        sender = "them";
    }

    return {
        id: m.id,
        sender,
        senderId: m.sender_id,
        type: m.type,
        text: m.text,
        timestamp: m.created_at,
        promptAction: m.extra_data?.action || null,
        dateLabel: m.extra_data?.dateLabel || null,
        lat: m.extra_data?.lat,
        lon: m.extra_data?.lon
    };
}

export function normalizeMessages(rawMessages) {
    return rawMessages.map(normalizeMessage);
}

export const conversationStatusLabels = {
    pending: { text: "Ödünç Bekleniyor", color: "#e8763f", dot: "🟠" },
    rejected: { text: "Reddedildi", color: "#9b4a29", dot: "🔴" },
    planned: { text: "Teslim Planlanıyor", color: "#3c6e8c", dot: "🔵" },
    delivered: { text: "Kitap Teslim Edildi", color: "#3c6e8c", dot: "📦" },
    returning: { text: "İade Bekleniyor", color: "#e8763f", dot: "🔁" },
    completed: { text: "Tamamlandı", color: "#2e7d32", dot: "🟢" }
};

export function timeAgo(timestamp) {
    const diffMs = Date.now() - timestamp;
    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 1) return "Az önce";
    if (minutes < 60) return `${minutes} dakika önce`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} saat önce`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Dün";
    if (days < 7) return `${days} gün önce`;
    return new Date(timestamp).toLocaleDateString("tr-TR");
}
export function clockTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}
export function dateLabel(timestamp) {
    const d = new Date(timestamp);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    if (isToday) return "Bugün";
    if (isYesterday) return "Dün";
    return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export function groupMessagesByDate(messages) {
    const groups = [];
    let lastLabel = null;
    messages.forEach((m, idx) => {
        const label = dateLabel(m.timestamp);
        if (label !== lastLabel) {
            groups.push({ type: "divider", label });
            lastLabel = label;
        }
        groups.push({ type: "message", data: m, index: idx });
    });
    return groups;
}
export function conversationCardHtml(c, extraClass = "") {
    const statusInfo = conversationStatusLabels[c.status] || conversationStatusLabels.pending;
    return `
    <div class="msg-item ${c.unreadCount > 0 ? 'unread' : ''} ${extraClass}" data-conversation-id="${c.id}">
        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(c.initials)}&background=245c4d&color=fff" class="msg-avatar">
        <div class="msg-text">
            <div class="msg-top-row">
                <span class="msg-user">${esc(c.personName)}</span>
                <span class="msg-time">${timeAgo(c.timestamp)}</span>
            </div>
            <div class="msg-book-tag">📖 ${esc(c.bookTitle)}</div>
            <div class="msg-snippet">${esc(c.lastMessage)}</div>
            <div class="msg-status-tag" style="color:${statusInfo.color}">${statusInfo.dot} ${statusInfo.text}</div>
        </div>
        ${c.unreadCount > 0 ? `<span class="msg-unread-badge">${c.unreadCount}</span>` : ''}
    </div>`;
}
export function renderConversations() {
    const listEl = document.getElementById("conversation-list");
    if (listEl) {
        const q = conversationQuery.trim().toLocaleLowerCase("tr");
        const filtered = conversations.filter(c =>
            !q || c.personName.toLocaleLowerCase("tr").includes(q) || c.bookTitle.toLocaleLowerCase("tr").includes(q)
        );

        listEl.innerHTML = filtered.length
            ? filtered.slice().sort((a, b) => b.timestamp - a.timestamp).map(c => conversationCardHtml(c)).join("")
            : `<div class="notification-empty">${q ? 'Sonuç bulunamadı.' : 'Henüz mesajın yok.'}</div>`;
    }

    // Sohbet Merkezi (tam sayfa) sol listesi ayrı bir eleman, o da güncellensin
    const hubListEl = document.getElementById("hub-conversation-list");
    if (hubListEl) {
        hubListEl.innerHTML = conversations.length
            ? conversations.slice().sort((a, b) => b.timestamp - a.timestamp)
                .map(c => conversationCardHtml(c, c.id === activeHubConversationId ? 'active-hub' : '')).join('')
            : `<div class="notification-empty">Henüz mesajın yok.</div>`;
    }

    const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    const headerDot = document.querySelector("#chat-btn .msg-soft-dot");
    if (headerDot) {
        if (totalUnread > 0) {
            headerDot.textContent = totalUnread > 9 ? "9+" : totalUnread;
            headerDot.classList.remove("hidden");
        } else {
            headerDot.classList.add("hidden");
        }
    }
}
export function tickHtml(status) {
    if (status === "read") return `<span class="chat-tick chat-tick-blue">✓✓</span>`;
    if (status === "delivered") return `<span class="chat-tick">✓✓</span>`;
    return `<span class="chat-tick">✓</span>`;
}
export async function sendConversationMessage(conv, text, refreshUI) {
    try {
        await apiSendMessage(conv.id, text);
        await refreshConversationFromServer(conv);
        refreshUI();
        renderConversations();
    } catch (err) {
        toast("Mesaj gönderilemedi: " + err.message);
    }
}
export function sendConversationLocation(conv, lat, lon, refreshUI) {
    conv.messages = conv.messages || [];
    const newMessage = { sender: "me", type: "location", lat, lon, timestamp: Date.now(), status: "sent" };
    conv.messages.push(newMessage);
    const msgIndex = conv.messages.length - 1;
    conv.lastMessage = "📍 Konum paylaşıldı";
    conv.timestamp = Date.now();

    saveConversations();
    refreshUI();
    renderConversations();

    setTimeout(() => {
        newMessage.status = "delivered";
        saveConversations();
        document.querySelectorAll(`[data-tick="${conv.id}-${msgIndex}"]`).forEach(el => el.innerHTML = tickHtml("delivered"));
    }, 1000);

    setTimeout(() => {
        newMessage.status = "read";
        saveConversations();
        document.querySelectorAll(`[data-tick="${conv.id}-${msgIndex}"]`).forEach(el => el.innerHTML = tickHtml("read"));
    }, 2500);
}
export function addSystemMessage(conv, text, refreshUI, promptAction = null) {
    conv.messages = conv.messages || [];
    conv.messages.push({
        sender: "system",
        type: promptAction ? "prompt" : "system",
        text,
        promptAction,
        timestamp: Date.now()
    });
    conv.lastMessage = text;
    conv.timestamp = Date.now();

    saveConversations();
    refreshUI();
    renderConversations();
}
export function chatBubbleHtml(conv, m, idx) {
    const convId = conv.id;
    if (m.type === 'system') {
        return `<div class="chat-system-message">${esc(m.text)}</div>`;
    }
    if (m.type === 'prompt') {
        if (m.promptAction === 'respond_request') {
            if (conv.status !== 'pending') {
                return '';
            }
            if (currentUser.id === conv.ownerId) {
                return `
                <div class="chat-action-card">
                    <div class="chat-action-icon">📚</div>
                    <div class="chat-action-text">${esc(m.text)}</div>
                    <div class="chat-action-buttons">
                        <button type="button" class="chat-action-btn chat-action-accept" data-respond-type="accept">Kabul Et</button>
                        <button type="button" class="chat-action-btn chat-action-reject" data-respond-type="reject">Reddet</button>
                    </div>
                </div>`;
            }
            return `<div class="chat-system-message">${esc(m.text)} (Yanıt bekleniyor)</div>`;
        }
        return `<button type="button" class="chat-prompt-chip" data-prompt-action="${esc(m.promptAction)}" data-prompt-id="${convId}-${idx}">${esc(m.text)}</button>`;
    }
    if (m.type === 'delivery_date') {
        return `
        <div class="chat-action-card">
            <div class="chat-action-icon">📅</div>
            <div class="chat-action-text">Teslim Tarihi<br><strong>${esc(m.dateLabel)}</strong></div>
        </div>`;
    }

    const tickPart = m.sender === 'me'
        ? `<span data-tick="${convId}-${idx}">${tickHtml(m.status || 'read')}</span>`
        : '';
    if (m.type === 'system') {
        return `<div class="chat-system-message">${esc(m.text)}</div>`;
    }
    if (m.type === 'location') {
        const mapId = `loc-map-${convId}-${idx}`;
        return `
        <div class="chat-bubble-row ${m.sender === 'me' ? 'chat-bubble-row-me' : ''}">
            <div class="chat-bubble chat-bubble-location ${m.sender === 'me' ? 'chat-bubble-me' : 'chat-bubble-them'}">
                <div class="chat-location-label">📍 Konum paylaşıldı</div>
                <div class="chat-location-map" id="${mapId}"></div>
                <span class="chat-bubble-time">${clockTime(m.timestamp)} ${tickPart}</span>
            </div>
        </div>`;
    }

    return `
    <div class="chat-bubble-row ${m.sender === 'me' ? 'chat-bubble-row-me' : ''}">
        <div class="chat-bubble ${m.sender === 'me' ? 'chat-bubble-me' : 'chat-bubble-them'}">
            ${esc(m.text)}
            <span class="chat-bubble-time">${clockTime(m.timestamp)} ${tickPart}</span>
        </div>
    </div>`;
}
export async function respondToRequest(conv, decision, refreshUI) {
    try {
        if (decision === 'accept') {
            await apiAcceptConversation(conv.id);
        } else {
            await apiRejectConversation(conv.id);
        }
        await refreshConversationFromServer(conv);
        refreshUI();
        renderConversations();
    } catch (err) {
        toast("İşlem başarısız: " + err.message);
    }
}

export async function refreshConversationFromServer(conv) {
    const { fetchConversations } = await import('./api.js');
    const all = await fetchConversations();
    const fresh = all.find(c => c.id === conv.id);
    if (fresh) {
        conv.status = fresh.status;
        conv.lastMessage = fresh.last_message;
        conv.timestamp = fresh.updated_at;
    }
    const rawMessages = await apiFetchMessages(conv.id);
    conv.messages = normalizeMessages(rawMessages);
}
export async function handlePromptAction(conv, action, refreshUI) {
    if (action === "set_delivery_date") {
        openDeliveryDateModal(conv, refreshUI);
    } else if (action === "mark_delivered") {
        try {
            await apiMarkDelivered(conv.id);
            await refreshConversationFromServer(conv);
            refreshUI();
            renderConversations();
        } catch (err) {
            toast("İşlem başarısız: " + err.message);
        }
    } else if (action === "start_return") {
        try {
            await apiStartReturn(conv.id);
            await refreshConversationFromServer(conv);
            refreshUI();
            renderConversations();
        } catch (err) {
            toast("İşlem başarısız: " + err.message);
        }
    } else if (action === "complete_return") {
        try {
            await apiCompleteReturn(conv.id);
            await refreshConversationFromServer(conv);
            refreshUI();
            renderConversations();
            await loadHistoryFromServer();
            if (state.view === "profile" && typeof window.renderProfile === 'function') window.renderProfile();
        } catch (err) {
            toast("İşlem başarısız: " + err.message);
        }
    } else if (action === "rate_person") {
        openConversationRatingModal(conv, refreshUI);
    }
}
export function addDeliveryDateMessage(conv, dateLabel, refreshUI) {
    conv.messages = conv.messages || [];
    conv.messages.push({ sender: "system", type: "delivery_date", dateLabel, timestamp: Date.now() });
    conv.lastMessage = `📅 Teslim tarihi: ${dateLabel}`;
    conv.timestamp = Date.now();

    saveConversations();
    refreshUI();
    renderConversations();
}
export function markDelivered(conv, refreshUI) {
    conv.status = 'delivered';
    addSystemMessage(conv, "📦 Kitap teslim edildi.", refreshUI);
    addSystemMessage(conv, "🔁 İade Sürecini Başlat", refreshUI, "start_return");
}

export function startReturn(conv, refreshUI) {
    conv.status = 'returning';
    addSystemMessage(conv, "İade süreci başladı.", refreshUI);
    addSystemMessage(conv, "✅ İadeyi Tamamla", refreshUI, "complete_return");
}

export function completeReturn(conv, refreshUI) {
    conv.status = 'completed';
    addSystemMessage(conv, "İşlem tamamlandı. Şimdi birbirinizi puanlayabilirsiniz.", refreshUI);
    addSystemMessage(conv, "⭐ Puan Ver", refreshUI, "rate_person");
}
export function openConversationRatingModal(conv, refreshUI) {
    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()" style="max-width:400px;">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">Deneyimini Değerlendir</span>
            <h2>${esc(conv.personName)}'ı puanla</h2>
            <div id="conv-star-picker" style="display:flex; gap:8px; margin-top:14px;">
                ${[1, 2, 3, 4, 5].map(n => `
                    <button type="button" class="conv-star-pick" data-star-value="${n}" style="cursor:pointer; background:none; border:none; padding:4px;">
                        <i data-lucide="star" style="width:28px;height:28px;color:var(--muted); pointer-events:none;"></i>
                    </button>
                `).join('')}
            </div>
            <button class="button primary small" id="conv-save-rating-btn" style="margin-top:16px;" disabled>Puanı Kaydet</button>
        </section>
    </div>`;

    lucide.createIcons();

    let selectedValue = 0;
    const picker = document.getElementById("conv-star-picker");
    const saveBtn = document.getElementById("conv-save-rating-btn");

    function paintStars(upTo) {
        picker.querySelectorAll(".conv-star-pick").forEach(s => {
            const icon = s.querySelector("i, svg");
            if (!icon) return;
            const active = Number(s.dataset.starValue) <= upTo;
            icon.style.color = active ? "var(--orange)" : "var(--muted)";
            icon.style.fill = active ? "var(--orange)" : "none";
        });
    }

    picker.addEventListener("mouseover", (e) => {
        const star = e.target.closest(".conv-star-pick");
        if (star) paintStars(Number(star.dataset.starValue));
    });
    picker.addEventListener("mouseleave", () => paintStars(selectedValue));
    picker.addEventListener("click", (e) => {
        const star = e.target.closest(".conv-star-pick");
        if (!star) return;
        selectedValue = Number(star.dataset.starValue);
        paintStars(selectedValue);
        saveBtn.disabled = false;
    });

    saveBtn.addEventListener("click", async () => {
        closeModal();
        try {
            await apiRateConversation(conv.id, selectedValue);
            await refreshConversationFromServer(conv);
            refreshUI();
            renderConversations();
            await loadHistoryFromServer();
            if (state.view === "profile" && typeof window.renderProfile === 'function') window.renderProfile();
            toast("Puanın kaydedildi!");
        } catch (err) {
            toast("Puan kaydedilemedi: " + err.message);
        }
    });
}
export function openDeliveryDateModal(conv, refreshUI) {
    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()" style="max-width:400px;">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">Teslim Planla</span>
            <h2>Teslim Tarihi Belirle</h2>
            <form class="form" id="delivery-date-form">
                <div class="two">
                    <label>Tarih
                        <input type="date" name="date" required>
                    </label>
                    <label>Saat
                        <input type="time" name="time" required value="15:00">
                    </label>
                </div>
                <div class="modal-actions">
                    <button type="button" class="button secondary" onclick="closeModal()">Vazgeç</button>
                    <button type="submit" class="button primary">Kaydet</button>
                </div>
            </form>
        </section>
    </div>`;

    lucide.createIcons();

    document.getElementById("delivery-date-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const dateVal = formData.get("date");
        const timeVal = formData.get("time");
        if (!dateVal || !timeVal) return;

        const dateObj = new Date(`${dateVal}T${timeVal}`);
        const dateLabel = dateObj.toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) + `, ${timeVal}`;

        closeModal();
        try {
            await apiSetDeliveryDate(conv.id, dateLabel);
            await refreshConversationFromServer(conv);
            refreshUI();
            renderConversations();
        } catch (err) {
            toast("Teslim tarihi kaydedilemedi: " + err.message);
        }
    });
}

export function initLocationBubbles(conv) {
    (conv.messages || []).forEach((m, idx) => {
        if (m.type !== 'location') return;

        const mapId = `loc-map-${conv.id}-${idx}`;
        const el = document.getElementById(mapId);
        if (!el || el.dataset.mapInitialized) return;

        el.dataset.mapInitialized = "1";
        const miniMap = L.map(mapId, {
            zoomControl: false,
            dragging: false,
            scrollWheelZoom: false,
            doubleClickZoom: false,
            attributionControl: false
        }).setView([m.lat, m.lon], 15);

        addBaseTiles(miniMap);
        L.marker([m.lat, m.lon]).addTo(miniMap);

        miniMap.on('click', () => {
            openLocationMapModal(m.lat, m.lon);
        });
    });
}
export function openLocationMapModal(lat, lon) {
    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()" style="max-width:520px;">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">Paylaşılan Konum</span>
            <h2>Harita</h2>
            <div id="location-modal-map" style="width:100%; height:360px; border-radius:14px; overflow:hidden; margin-top:14px; border:1px solid var(--line);"></div>
            <div class="modal-actions">
                <a class="button primary wide" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}" style="text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px;">
                    <i data-lucide="compass" style="margin-right:0; stroke:white;"></i> Yol Tarifi Al
                </a>
            </div>
        </section>
    </div>`;

    lucide.createIcons();

    const modalMap = L.map('location-modal-map').setView([lat, lon], 16);
    addBaseTiles(modalMap);
    L.marker([lat, lon]).addTo(modalMap);

    setTimeout(() => modalMap.invalidateSize(), 100);
}
let chatOpenSeq = 0;

export async function openChatModal(conversationId, preloadedMessages = null) {
    const conv = conversations.find(c => c.id === conversationId);
    if (!conv) return;

    if (preloadedMessages) {
        // Canlı güncellemeden geliyor: mesajlar zaten çekildi, beklemeden çiz
        conv.messages = preloadedMessages;
    } else {
        // Mesajlar beklenirken:
        //  - açık olan sohbet penceresi kapatıldıysa geç gelen cevap onu yeniden açmasın
        //  - bu arada başka bir sohbet açılmak istendiyse en son istenen kazansın
        const windowBefore = modalRoot.firstElementChild;
        const mySeq = ++chatOpenSeq;
        let rawMessages = [];
        try {
            rawMessages = await apiFetchMessages(conversationId);
        } catch (err) {
            console.error("Mesajlar yüklenemedi:", err);
            toast("Mesajlar yüklenemedi: " + err.message);
        }
        conv.messages = normalizeMessages(rawMessages);
        if (windowBefore && !windowBefore.isConnected) return;
        if (mySeq !== chatOpenSeq) return;
    }

    if (conv.unreadCount > 0) {
        conv.unreadCount = 0;
        markConversationReadApi(conversationId).catch(err => console.error("Okundu işaretlenemedi:", err));
        renderConversations();
    }
    const messages = conv.messages;
    const statusInfo = conversationStatusLabels[conv.status] || conversationStatusLabels.pending;

    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal chat-modal" role="dialog" aria-modal="true" data-conversation-id="${conv.id}" onclick="event.stopPropagation()">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>

            <div class="chat-header">
                <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(conv.initials)}&background=245c4d&color=fff" class="chat-header-avatar">
                <div>
                    <h2 class="chat-header-name">${esc(conv.personName)}</h2>
                    <div class="chat-header-book">📖 ${esc(conv.bookTitle)}</div>
                </div>
                <span class="chat-header-status" style="color:${statusInfo.color}">${statusInfo.dot} ${statusInfo.text}</span>
            </div>

            <div class="chat-messages" id="chat-messages">
${groupMessagesByDate(messages).map(item => {
        if (item.type === "divider") {
            return `<div class="chat-date-divider"><span>${item.label}</span></div>`;
        }
        return chatBubbleHtml(conv, item.data, item.index);
    }).join('')}
            </div>

            <form class="chat-input-row" id="chat-input-form">
                <button type="button" class="chat-icon-btn" id="chat-location-btn" title="Konum paylaş">
                    <i data-lucide="map-pin"></i>
                </button>
                <input type="text" id="chat-input" placeholder="Mesaj yaz..." autocomplete="off" required>
                <button type="submit" class="button primary small">Gönder</button>
            </form>
        </section>
    </div>`;

    lucide.createIcons();
    initLocationBubbles(conv);

    const messagesEl = document.getElementById("chat-messages");
    messagesEl.scrollTop = messagesEl.scrollHeight;

    // Bir işlem (mesaj, konum, kabul/ret) sunucudan dönene kadar kullanıcı pencereyi
    // kapattıysa, dönüşte sohbet kendiliğinden yeniden açılmasın
    const refreshIfStillOpen = () => {
        if (document.querySelector(`.chat-modal[data-conversation-id="${conversationId}"]`)) {
            openChatModal(conversationId);
        }
    };

    messagesEl.addEventListener("click", (e) => {
        const promptBtn = e.target.closest("[data-prompt-action]");
        if (promptBtn) {
            handlePromptAction(conv, promptBtn.dataset.promptAction, refreshIfStillOpen);
            return;
        }
        const respondBtn = e.target.closest("[data-respond-type]");
        if (respondBtn) {
            respondToRequest(conv, respondBtn.dataset.respondType, refreshIfStillOpen);
        }
    });

    document.getElementById("chat-input-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.getElementById("chat-input");
        const text = input.value.trim();
        if (!text) return;

        sendConversationMessage(conv, text, refreshIfStillOpen);
    });

    const locationBtn = document.getElementById("chat-location-btn");
    if (locationBtn) {
        locationBtn.addEventListener("click", () => {
            if (!navigator.geolocation) {
                toast("Tarayıcın konum özelliğini desteklemiyor.");
                return;
            }
            toast("Konumun alınıyor...");
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    try {
                        await apiShareLocation(conv.id, latitude, longitude);
                        await refreshConversationFromServer(conv);
                        renderConversations();
                        refreshIfStillOpen();
                    } catch (err) {
                        toast("Konum paylaşılamadı: " + err.message);
                    }
                },
                () => toast("Konum alınamadı, izin verdiğinden emin ol.")
            );
        });
    }
}
export function hubChatPaneHtml(conv) {
    const messages = conv.messages || [];
    const statusInfo = conversationStatusLabels[conv.status] || conversationStatusLabels.pending;
    return `
<div class="chat-header">
    <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(conv.initials)}&background=245c4d&color=fff" class="chat-header-avatar">
    <div style="flex:1;">
        <h2 class="chat-header-name">${esc(conv.personName)}</h2>
        <div class="chat-header-book">📖 ${esc(conv.bookTitle)}</div>
    </div>
    <span class="chat-header-status" style="color:${statusInfo.color}">${statusInfo.dot} ${statusInfo.text}</span>
    <div style="position:relative;">
        <button type="button" class="chat-icon-btn" id="hub-chat-menu-btn" style="width:32px;height:32px;">
            <i data-lucide="more-vertical" style="width:18px;height:18px;"></i>
        </button>
   <div class="chat-menu-dropdown" id="hub-chat-menu-dropdown">
            <button type="button" data-menu-action="open-map"><i data-lucide="map"></i>Haritada Aç</button>
            <button type="button" data-menu-action="delete-chat" class="chat-menu-danger"><i data-lucide="trash-2"></i>Sohbeti Sil</button>
        </div>
    </div>
</div>
<div class="chat-messages" id="hub-chat-messages" style="flex:1;">
${groupMessagesByDate(messages).map(item => {
        if (item.type === "divider") {
            return `<div class="chat-date-divider"><span>${item.label}</span></div>`;
        }
        return chatBubbleHtml(conv, item.data, item.index);
    }).join('')}
    </div>
<form class="chat-input-row" id="hub-chat-input-form">
<button type="button" class="chat-icon-btn" id="hub-chat-location-btn" title="Konum paylaş">
        <i data-lucide="map-pin"></i>
    </button>
    <input type="text" id="hub-chat-input" placeholder="Mesaj yaz..." autocomplete="off" required>
    <button type="submit" class="chat-icon-btn chat-send-btn" title="Gönder">
        <i data-lucide="send"></i>
    </button>
</form>`;
}
export function wireHubChatForm(conv) {
    const messagesEl = document.getElementById("hub-chat-messages");
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
    if (conv) initLocationBubbles(conv);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    if (messagesEl && conv) {
        const refresh = () => {
            const chatCol = document.getElementById("hub-chat-col");
            if (chatCol) chatCol.innerHTML = hubChatPaneHtml(conv);
            wireHubChatForm(conv);
        };

        messagesEl.addEventListener("click", (e) => {
            const promptBtn = e.target.closest("[data-prompt-action]");
            if (promptBtn) {
                handlePromptAction(conv, promptBtn.dataset.promptAction, refresh);
                return;
            }
            const respondBtn = e.target.closest("[data-respond-type]");
            if (respondBtn) {
                respondToRequest(conv, respondBtn.dataset.respondType, refresh);
            }
        });
    }

    const locationBtn = document.getElementById("hub-chat-location-btn");
    if (locationBtn && conv) {
        locationBtn.addEventListener("click", () => {
            if (!navigator.geolocation) {
                toast("Tarayıcın konum özelliğini desteklemiyor.");
                return;
            }
            toast("Konumun alınıyor...");
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    try {
                        await apiShareLocation(conv.id, latitude, longitude);
                        await refreshConversationFromServer(conv);
                        const chatCol = document.getElementById("hub-chat-col");
                        if (chatCol) chatCol.innerHTML = hubChatPaneHtml(conv);
                        wireHubChatForm(conv);
                        renderConversations();
                    } catch (err) {
                        toast("Konum paylaşılamadı: " + err.message);
                    }
                },
                () => toast("Konum alınamadı, izin verdiğinden emin ol.")
            );
        });
    }

    const form = document.getElementById("hub-chat-input-form");
    if (!form || !conv) return;

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.getElementById("hub-chat-input");
        const text = input.value.trim();
        if (!text) return;

        sendConversationMessage(conv, text, () => {
            const chatCol = document.getElementById("hub-chat-col");
            if (chatCol) chatCol.innerHTML = hubChatPaneHtml(conv);
            wireHubChatForm(conv);
        });
    });
    const menuBtn = document.getElementById("hub-chat-menu-btn");
    const menuDropdown = document.getElementById("hub-chat-menu-dropdown");
    if (menuBtn && menuDropdown) {
        menuBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            menuDropdown.classList.toggle("open");
        });
        document.addEventListener("click", () => menuDropdown.classList.remove("open"));

        menuDropdown.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-menu-action]");
            if (!btn) return;
            const action = btn.dataset.menuAction;

            if (action === "view-book") {
                const book = state.books.find(b => b.title === conv.bookTitle);
                if (book) bookModal(book);
                else toast("Kitap bulunamadı.");
            } else if (action === "open-map") {
                const book = state.books.find(b => b.title === conv.bookTitle);
                if (book && book.hasLocation) window.open(mapUrl(book), "_blank");
                else toast("Bu kitabın konumu paylaşılmıyor.");
            } else if (action === "delete-chat") {
                if (confirm(`${conv.personName} ile olan sohbeti silmek istediğine emin misin?`)) {
                    apiHideConversation(conv.id)
                        .then(() => {
                            const idx = conversations.findIndex(c => c.id === conv.id);
                            if (idx !== -1) conversations.splice(idx, 1);
                            activeHubConversationId = null;
                            renderMessagesHub();
                            renderConversations();
                        })
                        .catch(err => toast("Sohbet silinemedi: " + err.message));
                }
            }
            menuDropdown.classList.remove("open");
        });
    }
}
export async function renderMessagesHub() {
    if (!conversations.length) {
        activeHubConversationId = null;
    } else if (activeHubConversationId === null || !conversations.some(c => c.id === activeHubConversationId)) {
        activeHubConversationId = conversations.slice().sort((a, b) => b.timestamp - a.timestamp)[0].id;
    }

    const activeConv = conversations.find(c => c.id === activeHubConversationId);

    if (activeConv) {
        try {
            const rawMessages = await apiFetchMessages(activeConv.id);
            activeConv.messages = normalizeMessages(rawMessages);
        } catch (err) {
            console.error("Mesajlar yüklenemedi:", err);
            activeConv.messages = [];
        }

        if (activeConv.unreadCount > 0) {
            activeConv.unreadCount = 0;
            markConversationReadApi(activeConv.id).catch(err => console.error("Okundu işaretlenemedi:", err));
        }
    }

    content.innerHTML = `
    <section class="page hub-page">
       <div class="hub-title-row" style="display:flex; align-items:flex-start; justify-content:space-between;">
    <div>
        <span class="eyebrow">Sohbet Merkezi</span>
        <h1 style="margin:6px 0 0; font-size:2rem; font-family:Georgia, serif;">Mesajlar</h1>
    </div>
    <button type="button" class="button secondary small" onclick="state.view='discover'; render(); window.scrollTo({top:0,behavior:'smooth'});">
        <i data-lucide="arrow-left"></i>Geri
    </button>
</div>

        <div class="hub-layout">
            <div class="hub-list-col" id="hub-conversation-list">
                ${conversations.length
            ? conversations.slice().sort((a, b) => b.timestamp - a.timestamp)
                .map(c => conversationCardHtml(c, c.id === activeHubConversationId ? 'active-hub' : '')).join('')
            : `<div class="notification-empty">Henüz mesajın yok.</div>`}
            </div>
            <div class="hub-chat-col" id="hub-chat-col">
                ${activeConv ? hubChatPaneHtml(activeConv) : `<div class="hub-empty">Bir sohbet seç</div>`}
            </div>
        </div>
    </section>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();

    const listEl = document.getElementById("hub-conversation-list");
    if (listEl) {
        listEl.addEventListener("click", (e) => {
            const card = e.target.closest("[data-conversation-id]");
            if (!card) return;
            const id = Number(card.dataset.conversationId);
            const conv = conversations.find(c => c.id === id);
            if (!conv) return;
            conv.unreadCount = 0;
            saveConversations();
            activeHubConversationId = id;
            renderMessagesHub();
        });
    }

    wireHubChatForm(activeConv);
}

export let activeHubConversationId = null;

/**
 * Canlı güncelleme: ekranda açık bir sohbet varsa (pencere ya da Mesajlar sayfası)
 * yeni mesaj gelip gelmediğine bakar, geldiyse sohbeti yeniden çizer.
 * Yazılmakta olan mesaj, imleç ve kaydırma konumu korunur.
 */
export async function refreshOpenChat() {
    const modal = document.querySelector(".chat-modal[data-conversation-id]");
    let target = null;
    let conversationId = null;

    if (modal) {
        target = "modal";
        conversationId = Number(modal.dataset.conversationId);
    } else if (state.view === "messages" && document.getElementById("hub-chat-col") && activeHubConversationId !== null) {
        target = "hub";
        conversationId = activeHubConversationId;
    } else {
        return;
    }

    const conv = conversations.find(c => c.id === conversationId);
    if (!conv) return;

    const fresh = normalizeMessages(await apiFetchMessages(conversationId));
    const old = conv.messages || [];
    const unchanged = old.length === fresh.length && old.at(-1)?.id === fresh.at(-1)?.id;
    if (unchanged && !conv.unreadCount) return;

    // Kullanıcı bu arada sohbeti kapattıysa ya da başka sohbete geçtiyse dokunma
    const stillOpen = target === "modal"
        ? document.querySelector(`.chat-modal[data-conversation-id="${conversationId}"]`)
        : state.view === "messages" && activeHubConversationId === conversationId && document.getElementById("hub-chat-col");
    if (!stillOpen) return;

    const inputId = target === "modal" ? "chat-input" : "hub-chat-input";
    const messagesId = target === "modal" ? "chat-messages" : "hub-chat-messages";
    const input = document.getElementById(inputId);
    const draft = input ? input.value : "";
    const hadFocus = input && document.activeElement === input;
    const caret = input ? input.selectionStart : null;
    const messagesEl = document.getElementById(messagesId);
    const wasNearBottom = !messagesEl || messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 80;
    const previousScroll = messagesEl ? messagesEl.scrollTop : 0;

    if (target === "modal") {
        // Mesajlar hazır; openChatModal okundu işaretler ve pencereyi yeniden çizer
        await openChatModal(conversationId, fresh);
    } else {
        conv.messages = fresh;
        if (conv.unreadCount > 0) {
            conv.unreadCount = 0;
            markConversationReadApi(conversationId).catch(err => console.error("Okundu işaretlenemedi:", err));
            renderConversations();
        }
        const chatCol = document.getElementById("hub-chat-col");
        chatCol.innerHTML = hubChatPaneHtml(conv);
        wireHubChatForm(conv);
    }

    const newInput = document.getElementById(inputId);
    if (newInput && draft) newInput.value = draft;
    if (newInput && hadFocus) {
        newInput.focus();
        if (caret !== null) newInput.setSelectionRange(caret, caret);
    }
    const newMessagesEl = document.getElementById(messagesId);
    if (newMessagesEl && !wasNearBottom) newMessagesEl.scrollTop = previousScroll;
}