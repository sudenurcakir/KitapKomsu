import { content, toast } from './utils.js';

const SETTINGS_KEY = "kitap-komsu-settings";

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

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        if (!saved) return JSON.parse(JSON.stringify(defaultSettings));
        return {
            notifications: { ...defaultSettings.notifications, ...(saved.notifications || {}) },
            privacy: { ...defaultSettings.privacy, ...(saved.privacy || {}) },
            account: { ...defaultSettings.account, ...(saved.account || {}) }
        };
    } catch {
        return JSON.parse(JSON.stringify(defaultSettings));
    }
}

let settings = loadSettings();
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }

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
            <div class="settings-row">
                <div class="settings-row-text">
                    <strong>Dil</strong>
                    <p>Uygulama dilini seç.</p>
                </div>
                <select class="settings-select" id="settings-language">
                    <option value="tr" ${settings.account.language === 'tr' ? 'selected' : ''}>Türkçe</option>
                    <option value="en" ${settings.account.language === 'en' ? 'selected' : ''}>English</option>
                </select>
            </div>
            ${toggleRow('account-digest', 'E-posta özeti', settings.account.emailDigest, 'Haftalık aktivite özetini e-posta ile al.')}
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
        input.addEventListener('change', () => {
            const [group, field] = toggleFieldMap[input.dataset.settingsToggle] || [];
            if (!group) return;
            settings[group][field] = input.checked;
            saveSettings();
            toast('Ayarların kaydedildi.');
        });
    });

    document.getElementById('settings-visibility')?.addEventListener('change', (e) => {
        settings.privacy.profileVisibility = e.target.value;
        saveSettings();
        toast('Ayarların kaydedildi.');
    });

    document.getElementById('settings-language')?.addEventListener('change', (e) => {
        settings.account.language = e.target.value;
        saveSettings();
        toast('Dil tercihi kaydedildi.');
    });

    document.getElementById('settings-delete-account')?.addEventListener('click', () => {
        if (confirm('Hesabını silmek istediğine emin misin? Bu işlem geri alınamaz.')) {
            toast('Hesap silme isteği alındı.');
        }
    });
}