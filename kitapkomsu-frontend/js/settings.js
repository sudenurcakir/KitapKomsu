import { content, toast } from './utils.js';
import { fetchSettings, updateSettingsApi, deleteAccountApi, changePasswordApi } from './api.js';
import { logout } from './session.js';

const defaultSettings = {
    notifications: {
        loanRequests: true,
        returnReminders: true,
        ratings: true,
        messages: true
    },
    privacy: {
        shareLocation: true,
        showDistanceToOthers: true,
        profileVisibility: "everyone" // "everyone" | "neighbors" | "private"
    },
    account: {
        language: "tr",
        emailDigest: false
    }
};

let settings = JSON.parse(JSON.stringify(defaultSettings));

export async function loadSettingsFromServer() {
    try {
        settings = await fetchSettings();
        return settings;
    } catch (err) {
        console.error("Ayarlar yüklenemedi:", err);
        return settings;
    }
}

const apiFieldMap = {
    'notif-loan': 'notif_loan_requests',
    'notif-return': 'notif_return_reminders',
    'notif-rating': 'notif_ratings',
    'notif-message': 'notif_messages',
    'privacy-location': 'privacy_share_location',
    'privacy-distance': 'privacy_show_distance',
    'account-digest': 'account_email_digest'
};

function toggleRow(id, label, checked, description) {
    return `
    <div class="settings-row">
        <div class="settings-row-text">
            <strong>${label}</strong>
            ${description ? `<p>${description}</p>` : ''}
        </div>
        <label class="switch-mini">
            <input type="checkbox" data-settings-toggle="${id}" ${checked ? 'checked' : ''}>
            <span class="slider-mini"></span>
        </label>
    </div>`;
}

const toggleFieldMap = {
    'notif-loan': ['notifications', 'loanRequests'],
    'notif-return': ['notifications', 'returnReminders'],
    'notif-rating': ['notifications', 'ratings'],
    'notif-message': ['notifications', 'messages'],
    'privacy-location': ['privacy', 'shareLocation'],
    'privacy-distance': ['privacy', 'showDistanceToOthers'],
    'account-digest': ['account', 'emailDigest']
};

export function renderSettings() {
    content.innerHTML = `
    <style>
        .settings-wrapper { max-width: 720px; margin: 0 auto; padding: 40px 0 80px; }
        .settings-wrapper .pcard {
            background: var(--paper); border: 1px solid var(--line); border-radius: 18px;
            padding: 26px; margin-bottom: 20px; box-shadow: 0 10px 26px rgba(24,51,45,.05);
        }
        .settings-wrapper .section-title {
            font-family: Georgia, serif; display:flex; align-items:center; gap:8px;
            color: var(--ink); margin:0 0 6px;
        }
        .settings-row {
            display:flex; justify-content:space-between; align-items:center;
            padding:14px 0; border-bottom:1px solid var(--line); gap:20px;
        }
        .settings-row:last-child { border-bottom:none; }
        .settings-row-text strong { display:block; font-size:.92rem; color:var(--ink); }
        .settings-row-text p { margin:4px 0 0; font-size:.8rem; color:var(--muted); line-height:1.4; }
        .settings-select {
            border:1px solid var(--line); border-radius:9px; padding:8px 10px;
            background:var(--paper); color:var(--ink); font-size:.85rem;
        }
        .settings-danger-card { border-color: rgba(155,74,41,.25); }
        .settings-danger-btn {
            border:1px solid rgba(155,74,41,.3); background:#f8ece7; color:#9b4a29;
            padding:9px 14px; border-radius:9px; font-weight:700; font-size:.82rem;
        }
        .settings-danger-btn:hover { background:#f3ded4; }
        .settings-password-form { display:grid; gap:12px; margin-top:14px; }
        .settings-password-form label { display:grid; gap:6px; font-size:.84rem; font-weight:700; color:#49665d; }
        .settings-password-form input {
            border:1px solid var(--line); border-radius:9px; padding:10px 12px;
            background:var(--paper); color:var(--ink); outline:0;
        }
        .settings-password-form input:focus { border-color: var(--green); }
        .settings-password-form .button { justify-self:start; }
        .settings-password-error {
            display:none; background:#f8ece7; border:1px solid rgba(155,74,41,.25);
            color:#9b4a29; font-size:.82rem; padding:9px 12px; border-radius:9px;
        }
        .settings-password-error.show { display:block; }
    </style>

    <div class="settings-wrapper">
        <div style="margin-bottom:26px;">
            <span class="eyebrow">Hesap Ayarları</span>
            <h1 style="margin:6px 0 0; font-family:Georgia, serif; font-size:2rem;">Ayarlar</h1>
            <p style="color:var(--muted); margin-top:6px;">Bildirim, gizlilik ve hesap tercihlerini buradan yönetebilirsin.</p>
        </div>

        <div class="pcard">
            <h2 class="section-title"><i data-lucide="bell"></i> Bildirimler</h2>
            ${toggleRow('notif-loan', 'Ödünç istekleri', settings.notifications.loanRequests, 'Biri kitabını ödünç almak istediğinde bildirim al.')}
            ${toggleRow('notif-return', 'İade hatırlatmaları', settings.notifications.returnReminders, 'Teslim tarihi yaklaşan kitaplar için hatırlatma al.')}
            ${toggleRow('notif-rating', 'Puanlamalar', settings.notifications.ratings, 'Biri seni puanladığında haberdar ol.')}
            ${toggleRow('notif-message', 'Mesajlar', settings.notifications.messages, 'Yeni mesaj geldiğinde bildirim al.')}
        </div>

        <div class="pcard">
            <h2 class="section-title"><i data-lucide="shield"></i> Gizlilik ve Konum</h2>
            ${toggleRow('privacy-location', 'Konumumu paylaş', settings.privacy.shareLocation, 'Kitaplarının yaklaşık konumu haritada görünsün.')}
            ${toggleRow('privacy-distance', 'Mesafemi göster', settings.privacy.showDistanceToOthers, 'Diğer kullanıcılar sana olan mesafeyi görebilsin.')}
            <div class="settings-row">
                <div class="settings-row-text">
                    <strong>Profil görünürlüğü</strong>
                    <p>Profilini kimlerin görebileceğini seç.</p>
                </div>
                <select class="settings-select" id="settings-visibility">
                    <option value="everyone" ${settings.privacy.profileVisibility === 'everyone' ? 'selected' : ''}>Herkes</option>
                    <option value="neighbors" ${settings.privacy.profileVisibility === 'neighbors' ? 'selected' : ''}>Sadece Komşularım</option>
                    <option value="private" ${settings.privacy.profileVisibility === 'private' ? 'selected' : ''}>Gizli</option>
                </select>
            </div>
        </div>
        <div class="pcard">
            <h2 class="section-title"><i data-lucide="user-cog"></i> Hesap Tercihleri</h2>
            ${toggleRow('account-digest', 'E-posta özeti', settings.account.emailDigest, 'Haftalık aktivite özetini e-posta ile al.')}
        </div>
        <div class="pcard">
            <h2 class="section-title"><i data-lucide="key-round"></i> Şifre Değiştir</h2>
            <form class="settings-password-form" id="settings-password-form">
                <div class="settings-password-error" id="settings-password-error"></div>
                <label>Mevcut şifre
                    <input type="password" name="current" required autocomplete="current-password">
                </label>
                <label>Yeni şifre
                    <input type="password" name="new" required minlength="6" autocomplete="new-password" placeholder="En az 6 karakter">
                </label>
                <label>Yeni şifre (tekrar)
                    <input type="password" name="confirm" required minlength="6" autocomplete="new-password">
                </label>
                <button type="submit" class="button primary" id="settings-password-btn">Şifreyi Değiştir</button>
            </form>
        </div>
        <div class="pcard settings-danger-card">
            <h2 class="section-title" style="color:#9b4a29;"><i data-lucide="alert-triangle"></i> Tehlikeli Bölge</h2>
            <div class="settings-row" style="border-bottom:none;">
                <div class="settings-row-text">
                    <strong>Hesabı Sil</strong>
                    <p>Bu işlem geri alınamaz, tüm verilerin silinir.</p>
                </div>
                <button type="button" class="settings-danger-btn" id="settings-delete-account">Hesabı Sil</button>
            </div>
        </div>
    </div>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();

    document.querySelectorAll('[data-settings-toggle]').forEach(input => {
        input.addEventListener('change', async () => {
            const toggleId = input.dataset.settingsToggle;
            const [group, field] = toggleFieldMap[toggleId] || [];
            if (!group) return;
            const apiField = apiFieldMap[toggleId];
            const previousValue = settings[group][field];
            settings[group][field] = input.checked;

            try {
                if (apiField) await updateSettingsApi({ [apiField]: input.checked });
                toast('Ayarların kaydedildi.');
            } catch (err) {
                settings[group][field] = previousValue;
                input.checked = previousValue;
                toast('Ayar kaydedilemedi: ' + err.message);
            }
        });
    });

    document.getElementById('settings-visibility')?.addEventListener('change', async (e) => {
        const previousValue = settings.privacy.profileVisibility;
        settings.privacy.profileVisibility = e.target.value;
        try {
            await updateSettingsApi({ privacy_profile_visibility: e.target.value });
            toast('Ayarların kaydedildi.');
        } catch (err) {
            settings.privacy.profileVisibility = previousValue;
            e.target.value = previousValue;
            toast('Ayar kaydedilemedi: ' + err.message);
        }
    });

    document.getElementById('settings-password-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const errorBox = document.getElementById('settings-password-error');
        const btn = document.getElementById('settings-password-btn');
        const current = form.elements.current.value;
        const next = form.elements.new.value;
        errorBox.classList.remove('show');

        if (next !== form.elements.confirm.value) {
            errorBox.textContent = 'Yeni şifreler birbiriyle eşleşmiyor.';
            errorBox.classList.add('show');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Değiştiriliyor...';
        try {
            await changePasswordApi(current, next);
            form.reset();
            toast('Şifren değiştirildi.');
        } catch (err) {
            errorBox.textContent = err.message;
            errorBox.classList.add('show');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Şifreyi Değiştir';
        }
    });

    document.getElementById('settings-delete-account')?.addEventListener('click', async () => {
        if (!confirm('Hesabını silmek istediğine emin misin? Bu işlem geri alınamaz.')) return;

        const btn = document.getElementById('settings-delete-account');
        btn.disabled = true;
        btn.textContent = 'Siliniyor...';

        try {
            await deleteAccountApi();
            await logout();
            toast('Hesabın silindi.');
            window.location.reload();
        } catch (err) {
            toast('Hesap silinemedi: ' + err.message);
            btn.disabled = false;
            btn.textContent = 'Hesabı Sil';
        }
    });
}