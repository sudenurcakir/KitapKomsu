import { state, currentUser, loanHistory, borrowedBooks, conversations } from './state.js';
import { esc, parseTurkishDate, modalRoot } from './utils.js';

export const genreIcons = {
    "Roman": "book-open",
    "Klasik": "landmark",
    "Bilim Kurgu": "rocket",
    "Polisiye": "search",
    "Tarih": "scroll",
    "Çocuk": "smile"
};
export const categoryIcons = {
    "Kitap Paylaşımı": "book-open",
    "Komşuluk": "handshake",
    "Puan": "star",
    "Okuma": "book-marked",
    "Favoriler": "heart",
    "Sosyal": "trophy",
    "Özel Rozetler": "sparkles"
};
export const tierMeta = {
    bronze: { name: "Bronz", className: "tier-bronze" },
    silver: { name: "Gümüş", className: "tier-silver" },
    gold: { name: "Altın", className: "tier-gold" },
    diamond: { name: "Elmas", className: "tier-diamond" }
};
export const badgeCatalog = [
    // 📚 Kitap Paylaşımı
    {
        id: "first_share", category: "Kitap Paylaşımı", rarity: "normal", color: "blue", icon: "book-open",
        text: () => "İlk Paylaşım", desc: () => "İlk kitabını paylaştın.",
        requirement: "İlk kitabını paylaş.",
        earned: (ctx) => ctx.myBooks.length >= 1
    },
    {
        id: "book_lover", category: " Kitap Paylaşımı", rarity: "normal",color: "blue", icon: "library",
        text: () => "Kitap Sever", desc: () => "Rafındaki kitap sayısına göre seviye atlar.",
        tiers: [{ name: "Bronz", tierClass: "tier-bronze", target: 10 }, { name: "Gümüş", tierClass: "tier-silver", target: 30 }, { name: "Altın", tierClass: "tier-gold", target: 50 }, { name: "Elmas", tierClass: "tier-diamond", target: 100 }],
        progressValue: (ctx) => ctx.myBooks.length
    },
    {
        id: "generous_neighbor", category: "Kitap Paylaşımı", rarity: "rare",color: "blue", icon: "package",
        text: () => "Cömert Komşu", desc: () => "Aynı anda 10 kitabın ödünçte olduğu için kazanıldı.",
        requirement: "Aynı anda 10 kitabın ödünçte olsun.",
        earned: (ctx) => ctx.activeLends >= 10,
        progress: (ctx) => ({ current: Math.min(ctx.activeLends, 10), target: 10 })
    },

    // 🤝 Komşuluk
    {
        id: "kind_neighbor", category: " Komşuluk", rarity: "rare", color: "green", icon: "smile",
        text: () => "Kibar Komşu", desc: () => "5 farklı komşuna kitap ödünç verdiğin için kazanıldı.",
        requirement: "5 farklı kişiye kitap ödünç ver.",
        earned: (ctx) => ctx.uniqueBorrowerCount >= 5,
        progress: (ctx) => ({ current: Math.min(ctx.uniqueBorrowerCount, 5), target: 5 })
    },
    {
        id: "trusted_neighbor", category: " Komşuluk", rarity: "rare",color: "green", icon: "shield-check",
        text: () => "Güvenilir Komşu", desc: () => "Başarılı ödünç işlemlerine göre seviye atlar.",
        tiers: [{ name: "Bronz", tierClass: "tier-bronze", target: 1 }, { name: "Gümüş", tierClass: "tier-silver", target: 10 }, { name: "Altın", tierClass: "tier-gold", target: 20 }, { name: "Elmas", tierClass: "tier-diamond", target: 50 }],
        progressValue: (ctx) => ctx.totalBorrows
    },
    {
        id: "neighborhood_favorite", category: " Komşuluk", rarity: "epic",color: "green", icon: "heart-handshake",
        text: () => "Mahallenin Gözdesi", desc: () => "10 farklı kullanıcıdan 5 yıldız aldığın için kazanıldı.",
        requirement: "10 farklı kullanıcıdan 5 yıldız al.",
        earned: (ctx) => ctx.fiveStarPersons >= 10,
        progress: (ctx) => ({ current: Math.min(ctx.fiveStarPersons, 10), target: 10 })
    },
    {
        id: "neighborhood_legend", category: " Komşuluk", rarity: "legendary",color: "green", icon: "crown",
        text: () => "Mahallenin Efsanesi", desc: () => "500 başarılı ödünç işlemi tamamladığın için kazanıldı.",
        requirement: "500 başarılı ödünç işlemi tamamla.",
        earned: (ctx) => ctx.totalBorrows >= 500,
        progress: (ctx) => ({ current: Math.min(ctx.totalBorrows, 500), target: 500 })
    },

    // ⭐ Puan
    {
        id: "first_five_stars", category: " Puan", rarity: "normal", color: "yellow", icon: "star",
        text: () => "İlk Beş Yıldız", desc: () => "İlk 5 yıldızını aldığın için kazanıldı.",
        requirement: "Bir komşundan 5 yıldız al.",
        earned: (ctx) => ctx.ratedLoans.some(l => l.rating === 5)
    },
    {
        id: "flawless_neighbor", category: " Puan", rarity: "epic",color: "yellow", icon: "crown",
        text: () => "Kusursuz Komşu", desc: () => "30 işlem boyunca 5 yıldız ortalamasını koruduğun için kazanıldı.",
        requirement: "30 değerlendirmede 5.0 ortalama tut.",
        earned: (ctx) => ctx.ratedLoans.length >= 30 && ctx.avgRating >= 5,
        progress: (ctx) => ({ current: Math.min(ctx.ratedLoans.length, 30), target: 30 })
    },
    {
        id: "legendary_reader", category: " Puan", rarity: "legendary",color: "yellow", icon: "gem",
        text: () => "Efsane Okur", desc: () => "100 değerlendirme sonunda 4.9 üzeri ortalama tuttuğun için kazanıldı.",
        requirement: "100 değerlendirmede 4.9+ ortalama tut.",
        earned: (ctx) => ctx.ratedLoans.length >= 100 && ctx.avgRating >= 4.9,
        progress: (ctx) => ({ current: Math.min(ctx.ratedLoans.length, 100), target: 100 })
    },

    // 📖 Okuma
    {
        id: "fast_reader", category: " Okuma", rarity: "normal", color: "orange", icon: "zap",
        text: () => "Hızlı Okuyucu", desc: () => "Bir kitabı 1 hafta içinde iade ettiğin için kazanıldı.",
        requirement: "Bir kitabı 7 gün veya daha kısa sürede iade et.",
        earned: (ctx) => ctx.hasFastReturn
    },

    // ❤️ Favoriler
    {
        id: "book_explorer", category: " Favoriler", rarity: "normal", color: "pink", icon: "compass",
        text: () => "Kitap Kaşifi", desc: () => "İlk favorini eklediğin için kazanıldı.",
        requirement: "Bir kitabı favorilerine ekle.",
        earned: (ctx) => ctx.favorites.length >= 1
    },
    {
        id: "collector", category: " Favoriler", rarity: "rare",color: "pink", icon: "heart",
        text: () => "Koleksiyoncu", desc: () => "25 kitabı favorilerine eklediğin için kazanıldı.",
        requirement: "25 kitabı favorilerine ekle.",
        earned: (ctx) => ctx.favorites.length >= 25,
        progress: (ctx) => ({ current: Math.min(ctx.favorites.length, 25), target: 25 })
    },
    {
        id: "genre_hunter", category: " Favoriler", rarity: "rare",color: "pink", icon: "layers",
        text: () => "Tür Avcısı", desc: () => "Farklı türlerden kitapları favorilediğin için kazanıldı.",
        requirement: "5 farklı türde kitabı favorile.",
        earned: (ctx) => ctx.uniqueFavoriteCategories >= 5,
        progress: (ctx) => ({ current: Math.min(ctx.uniqueFavoriteCategories, 5), target: 5 })
    },

    // 🏆 Sosyal
    {
        id: "start_chat", category: " Sosyal", rarity: "normal", color: "purple", icon: "message-circle",
        text: () => "Sohbet Başlat", desc: () => "İlk mesajını gönderdiğin için kazanıldı.",
        requirement: "Bir sohbette ilk mesajını gönder.",
        earned: (ctx) => ctx.hasStartedChat
    },
    {
        id: "communication_master", category: " Sosyal", rarity: "epic",color: "purple", icon: "send",
        text: () => "İletişim Ustası", desc: () => "100 mesaj gönderdiğin için kazanıldı.",
        requirement: "Toplam 100 mesaj gönder.",
        earned: (ctx) => ctx.totalMeMessages >= 100,
        progress: (ctx) => ({ current: Math.min(ctx.totalMeMessages, 100), target: 100 })
    },
    {
        id: "first_neighbor", category: " Sosyal", rarity: "normal",color: "purple", icon: "users",
        text: () => "İlk Komşu", desc: () => "İlk başarılı sohbetini tamamladığın için kazanıldı.",
        requirement: "Bir ödünç sürecini baştan sona tamamla.",
        earned: (ctx) => ctx.hasCompletedChat
    },

    // 🎁 Özel Rozetler
    {
        id: "night_owl", category: " Özel Rozetler", rarity: "rare", color: "teal", icon: "moon",
        text: () => "Gece Okuru", desc: () => "Gece 00.00-05.00 arasında kitap paylaştığın için kazanıldı.",
        requirement: "Gece 00.00-05.00 arasında kitap paylaş.",
        earned: (ctx) => ctx.hasNightShare
    },
    {
        id: "weekend_bookseller", category: " Özel Rozetler", rarity: "normal",color: "teal", icon: "coffee",
        text: () => "Hafta Sonu Kitapçısı", desc: () => "Hafta sonu kitap paylaştığın için kazanıldı.",
        requirement: "Cumartesi veya Pazar günü kitap paylaş.",
        earned: (ctx) => ctx.hasWeekendShare
    },
    {
        id: "new_year_share", category: " Özel Rozetler", rarity: "rare",color: "teal", icon: "party-popper",
        text: () => "Yılbaşı Paylaşımı", desc: () => "Yılbaşı haftasında kitap paylaştığın için kazanıldı.",
        requirement: "25-31 Aralık arasında kitap paylaş.",
        earned: (ctx) => ctx.hasNewYearShare
    }
];
export const rarityLabels = { normal: "Normal", rare: "Nadir", epic: "Epik", legendary: "Efsanevi" };
export function getBadgeTierInfo(badge, ctx) {
    if (!badge.tiers) return null;
    const value = badge.progressValue(ctx);
    let currentTierIndex = -1;
    for (let i = 0; i < badge.tiers.length; i++) {
        if (value >= badge.tiers[i].target) currentTierIndex = i;
    }
    const nextTier = currentTierIndex + 1 < badge.tiers.length ? badge.tiers[currentTierIndex + 1] : null;
    return { value, currentTierIndex, currentTier: currentTierIndex >= 0 ? badge.tiers[currentTierIndex] : null, nextTier };
}
export function badgeIsEarned(badge, ctx) {
    if (badge.tiers) return getBadgeTierInfo(badge, ctx).currentTierIndex >= 0;
    return badge.earned(ctx);
}
export function computeBadgeContext() {
    const myBooks = state.books.filter(book => book.owner === currentUser.name);
    const favorites = state.books.filter(b => b.isFavorite);
    const totalBorrows = myBooks.reduce((sum, b) => sum + (b.borrowCount || 0), 0);
    const uniqueBorrowerCount = new Set(loanHistory.map(l => l.person)).size;
    const activeLends = myBooks.filter(b => !b.isAvailable).length;

    const hasFastReturn = borrowedBooks.some(item => {
        if (item.status !== "returned") return false;
        const start = parseTurkishDate(item.date);
        const end = parseTurkishDate(item.returnDate);
        if (!start || !end) return false;
        const diffDays = Math.abs((end - start) / (1000 * 60 * 60 * 24));
        return diffDays > 0 && diffDays <= 7;
    });

    const ratedLoans = loanHistory.filter(l => l.rating);
    const avgRating = ratedLoans.length ? ratedLoans.reduce((s, l) => s + l.rating, 0) / ratedLoans.length : 0;
    const fiveStarPersons = new Set(loanHistory.filter(l => l.rating === 5).map(l => l.person)).size;

    const totalMeMessages = conversations.reduce((sum, c) => sum + (c.messages || []).filter(m => m.sender === "me").length, 0);
    const hasStartedChat = conversations.some(c => (c.messages || []).some(m => m.sender === "me"));
    const hasCompletedChat = conversations.some(c => c.status === "completed");

    const uniqueFavoriteCategories = new Set(favorites.map(f => f.category)).size;

    const withDates = myBooks.filter(b => b.createdAt);
    const hasNightShare = withDates.some(b => { const h = new Date(b.createdAt).getHours(); return h >= 0 && h < 5; });
    const hasWeekendShare = withDates.some(b => { const d = new Date(b.createdAt).getDay(); return d === 0 || d === 6; });
    const hasNewYearShare = withDates.some(b => { const d = new Date(b.createdAt); return d.getMonth() === 11 && d.getDate() >= 25; });

    return {
        myBooks, favorites, totalBorrows, uniqueBorrowerCount, activeLends, hasFastReturn,
        ratedLoans, avgRating, fiveStarPersons, totalMeMessages, hasStartedChat, hasCompletedChat,
        uniqueFavoriteCategories, hasNightShare, hasWeekendShare, hasNewYearShare
    };
}
export function openBadgesModal(highlightId) {
    const ctx = computeBadgeContext();
    const grouped = {};
    badgeCatalog.forEach(b => { (grouped[b.category] = grouped[b.category] || []).push(b); });

    modalRoot.innerHTML = `
    <div class="backdrop" onclick="closeModal()">
        <section class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">
            <button class="close" onclick="closeModal()" aria-label="Kapat"><i data-lucide="x"></i></button>
            <span class="eyebrow">Rozet Galerisi</span>
            <h2>Rozetlerim</h2>

            ${Object.entries(grouped).map(([category, badges]) => `
                <h3 class="badge-category-title"><i data-lucide="${categoryIcons[category] || 'award'}"></i>${esc(category)}</h3>
                <div class="badge-gallery">
                    ${badges.map(b => {
        const earned = badgeIsEarned(b, ctx);
        let bodyHtml = "";

        if (b.tiers) {
            const info = getBadgeTierInfo(b, ctx);
            const tierTag = info.currentTier
                ? `<span class="tier-tag ${info.currentTier.tierClass}"><i data-lucide="award"></i>${esc(info.currentTier.name)}</span>`
                : `<span class="tier-tag tier-locked"><i data-lucide="lock"></i>Kilitli</span>`;
            bodyHtml = `
                                <strong>${esc(b.text())}</strong>
                                ${tierTag}
                                <p>${esc(b.desc())}</p>
                                ${info.nextTier ? `
                                    <div class="badge-progress-bar"><div class="badge-progress-fill" style="width:${Math.min(100, Math.round((info.value / info.nextTier.target) * 100))}%"></div></div>
                                    <small>${info.value} / ${info.nextTier.target} — sıradaki: ${esc(info.nextTier.name)}</small>
                                ` : `<small>En yüksek seviyeye ulaştın!</small>`}
                            `;
        } else {
            const text = b.text(), desc = b.desc();
            let extraHtml = "";
            if (!earned && b.progress) {
                const p = b.progress(ctx);
                const pct = Math.min(100, Math.round((p.current / p.target) * 100));
                extraHtml = `<div class="badge-progress-bar"><div class="badge-progress-fill" style="width:${pct}%"></div></div><small>${p.current} / ${p.target}</small>`;
            } else if (!earned) {
                extraHtml = `<small>${esc(b.requirement)}</small>`;
            }
            bodyHtml = `
                                <strong>${esc(text)}</strong>
                                <p>${esc(desc)}</p>
                                ${extraHtml}
                            `;
        }

        return `
                        <div class="badge-gallery-item ${earned ? 'earned' : 'locked'}" id="badge-item-${b.id}">
                            <div class="badge-gallery-icon ${earned ? `color-${b.color}` : ''}">
                                <i data-lucide="${earned ? b.icon : 'lock'}"></i>
                            </div>
                            <div class="badge-gallery-body">
                                <span class="rarity-tag rarity-tag-${b.rarity}">${rarityLabels[b.rarity]}</span>
                                ${bodyHtml}
                            </div>
                        </div>`;
    }).join('')}
                </div>
            `).join('')}
        </section>
    </div>`;

    if (typeof lucide !== 'undefined') lucide.createIcons();
    if (typeof lucide !== 'undefined') lucide.createIcons();

    if (highlightId) {
        requestAnimationFrame(() => {
            const target = document.getElementById(`badge-item-${highlightId}`);
            if (target) {
                target.scrollIntoView({ behavior: "smooth", block: "center" });
                target.classList.add("badge-highlight-pulse");
                setTimeout(() => target.classList.remove("badge-highlight-pulse"), 1600);
            }
        });
    }
}