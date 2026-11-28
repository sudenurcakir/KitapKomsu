import { getToken } from './session.js';
import { API_BASE } from './config.js';

async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `İstek başarısız (${res.status})`);
    }

    return res.json();
}

export async function fetchBooks() {
    return apiFetch("/api/books");
}

export async function createBook(bookData) {
    return apiFetch("/api/books", {
        method: "POST",
        body: JSON.stringify(bookData)
    });
}

export async function fetchBook(bookId) {
    return apiFetch(`/api/books/${bookId}`);
}

export async function updateBook(bookId, updates) {
    return apiFetch(`/api/books/${bookId}`, {
        method: "PATCH",
        body: JSON.stringify(updates)
    });
}
export async function registerBookView(bookId) {
    return apiFetch(`/api/books/${bookId}/view`, { method: "POST" });
}

export async function toggleBookFavorite(bookId) {
    return apiFetch(`/api/books/${bookId}/favorite`, {
        method: "POST"
    });
}

export async function fetchMyProfile() {
    return apiFetch("/api/auth/me");
}

export async function updateMyProfile(updates) {
    return apiFetch("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify(updates)
    });
}
// ---- Conversations ----

export async function fetchConversations() {
    return apiFetch("/api/conversations");
}

export async function fetchConversationHistory() {
    return apiFetch("/api/conversations/history");
}

export async function createConversation(bookId, initialMessage) {
    return apiFetch("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ book_id: bookId, initial_message: initialMessage })
    });
}

export async function fetchMessages(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/messages`);
}

export async function sendMessage(conversationId, text) {
    return apiFetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text })
    });
}

export async function acceptConversation(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/accept`, {
        method: "POST"
    });
}

export async function rejectConversation(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/reject`, {
        method: "POST"
    });
}

export async function setDeliveryDate(conversationId, dateLabel) {
    return apiFetch(`/api/conversations/${conversationId}/delivery-date`, {
        method: "POST",
        body: JSON.stringify({ date_label: dateLabel })
    });
}

export async function shareLocation(conversationId, lat, lon) {
    return apiFetch(`/api/conversations/${conversationId}/location`, {
        method: "POST",
        body: JSON.stringify({ lat, lon })
    });
}

export async function markDelivered(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/mark-delivered`, {
        method: "POST"
    });
}

export async function startReturn(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/start-return`, {
        method: "POST"
    });
}

export async function completeReturn(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/complete-return`, {
        method: "POST"
    });
}

export async function rateConversation(conversationId, rating) {
    return apiFetch(`/api/conversations/${conversationId}/rate`, {
        method: "POST",
        body: JSON.stringify({ rating })
    });
}
export async function hideConversation(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/hide`, {
        method: "POST"
    });
}

// ---- Notifications ----

export async function fetchNotifications() {
    return apiFetch("/api/notifications");
}

export async function markNotificationRead(notificationId) {
    return apiFetch(`/api/notifications/${notificationId}/read`, {
        method: "POST"
    });
}

export async function deleteNotificationApi(notificationId) {
    return apiFetch(`/api/notifications/${notificationId}`, {
        method: "DELETE"
    });
}

export async function clearNotificationsApi() {
    return apiFetch("/api/notifications/clear", {
        method: "POST"
    });
}

// ---- Settings ----

export async function fetchSettings() {
    return apiFetch("/api/settings");
}

export async function updateSettingsApi(updates) {
    return apiFetch("/api/settings", {
        method: "PUT",
        body: JSON.stringify(updates)
    });
}

export async function deleteAccountApi() {
    return apiFetch("/api/auth/me", {
        method: "DELETE"
    });
}
export async function fetchLiveStatus() {
    return apiFetch("/api/live");
}

export async function changePasswordApi(currentPassword, newPassword) {
    return apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
    });
}
export async function deleteBookApi(bookId) {
    return apiFetch(`/api/books/${bookId}`, {
        method: "DELETE"
    });
}
export async function markConversationReadApi(conversationId) {
    return apiFetch(`/api/conversations/${conversationId}/mark-read`, {
        method: "POST"
    });
}