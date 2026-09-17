import { currentUser } from './state.js';

const SESSION_KEY = "kitap-komsu-session";
const TOKEN_KEY = "kitap-komsu-token";
const API_BASE = "http://127.0.0.1:8000";

export function isLoggedIn() {
    return !!localStorage.getItem(TOKEN_KEY);
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export async function logout() {
    localStorage.removeItem(TOKEN_KEY);
    return { success: true };
}

export async function login(credentials) {
    try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(credentials)
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return { success: false, message: err.detail || "E-posta veya şifre hatalı." };
        }

        const data = await res.json();
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.removeItem(SESSION_KEY);
        return { success: true };
    } catch (err) {
        return { success: false, message: "Sunucuya bağlanılamadı. Backend çalışıyor mu?" };
    }
}

export async function register(data) {
    try {
        const res = await fetch(`${API_BASE}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return { success: false, message: err.detail || "Kayıt oluşturulamadı." };
        }

        const result = await res.json();
        localStorage.setItem(TOKEN_KEY, result.token);
        localStorage.removeItem(SESSION_KEY);
        return { success: true };
    } catch (err) {
        return { success: false, message: "Sunucuya bağlanılamadı. Backend çalışıyor mu?" };
    }
}

export async function resetPassword(email, newPassword) {
    try {
        const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, new_password: newPassword })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return { success: false, message: err.detail || "Şifre sıfırlanamadı." };
        }

        const data = await res.json();
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.removeItem(SESSION_KEY);
        return { success: true };
    } catch (err) {
        return { success: false, message: "Sunucuya bağlanılamadı. Backend çalışıyor mu?" };
    }
}