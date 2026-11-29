export const categories = ["Tümü", "Roman", "Klasik", "Bilim Kurgu", "Polisiye", "Tarih", "Çocuk"];
// Profil sunucudan yüklenene kadar kullanılan boş değerler
export const defaultUser = {
    name: "",
    bio: "",
    city: "",
    district: "",
    genres: [],
    avatarSeed: "?",
};
export const state = { view: "discover", query: "", category: "Tümü", books: [] };

export async function loadBooksFromServer() {
    const { fetchBooks } = await import('./api.js');
    try {
        const books = await fetchBooks();
        // Backend alan adları frontend'in beklediğiyle uyuşsun diye küçük bir eşleme yapıyoruz
        state.books = books.map(b => ({
            id: b.id,
            title: b.title,
            author: b.author,
            category: b.category,
            owner: b.owner_name,
            ownerId: b.owner_id,
            location: b.location,
            lat: b.lat,          // başkasının kitabıysa yaklaşık konum; sahibi paylaşmıyorsa null
            lon: b.lon,
            hasLocation: b.lat !== null && b.lon !== null,
            showDistance: b.show_distance !== false,
            description: b.description,
            color: b.color,
            isAvailable: b.is_available,
            cover: b.cover,
            rating: b.rating,
            viewCount: b.view_count,
            favoriteCount: b.favorite_count,
            borrowCount: b.borrow_count,
            createdAt: b.created_at,
            isFavorite: b.is_favorite
        }));
        return state.books;
    } catch (err) {
        console.error("Kitaplar yüklenemedi:", err);
        state.books = [];
        return [];
    }
}
export async function loadConversationsFromServer() {
    const { fetchConversations } = await import('./api.js');
    try {
        const convs = await fetchConversations();
        // Daha önce yüklenmiş mesajları koru (canlı güncellemede açık sohbet karşılaştırması için)
        const previousMessages = new Map(conversations.map(c => [c.id, c.messages]));
        conversations = convs.map(c => {
            const isOwner = currentUser.id === c.owner_id;
            const personName = isOwner ? c.requester_name : c.owner_name;
            const initials = personName
                .split(" ")
                .filter(Boolean)
                .map(w => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

            return {
                id: c.id,
                bookId: c.book_id,
                bookTitle: c.book_title,
                ownerId: c.owner_id,
                requesterId: c.requester_id,
                personName,
                initials,
                status: c.status,
                lastMessage: c.last_message,
                timestamp: c.updated_at,
                unreadCount: c.unread_count || 0,
                messages: previousMessages.get(c.id)
            };
        });
        return conversations;
    } catch (err) {
        // Geçici bir bağlantı hatasında listeyi silme, eldeki veriyle devam et
        console.error("Konuşmalar yüklenemedi:", err);
        return conversations;
    }
}
export async function loadHistoryFromServer() {
    const { fetchConversationHistory } = await import('./api.js');
    try {
        const history = await fetchConversationHistory();
        loanHistory = history.loans.map(l => ({
            id: l.id,
            title: l.title,
            person: l.person,
            date: l.date,
            returnDate: l.return_date,
            status: l.status,
            rating: l.rating,
            comment: l.comment
        }));
        borrowedBooks = history.borrowed.map(b => ({
            id: b.id,
            title: b.title,
            author: b.author,
            owner: b.owner,
            date: b.date,
            returnDate: b.return_date,
            status: b.status,
            myRating: b.my_rating,
            color: b.color
        }));
        return { loanHistory, borrowedBooks };
    } catch (err) {
        console.error("Ödünç geçmişi yüklenemedi:", err);
        loanHistory = [];
        borrowedBooks = [];
        return { loanHistory, borrowedBooks };
    }
}


export let currentUser = { ...defaultUser };

export async function loadCurrentUserFromServer() {
    const { fetchMyProfile } = await import('./api.js');
    try {
        const profile = await fetchMyProfile();
        currentUser.id = profile.id;
        currentUser.name = profile.name;
        currentUser.city = profile.city || "";
        currentUser.district = profile.district || "";
        currentUser.bio = profile.bio || "";
        currentUser.genres = profile.genres || [];
        currentUser.avatarSeed = profile.avatar_seed || "?";
        currentUser.createdAt = profile.created_at || null;
        return currentUser;
    } catch (err) {
        console.error("Profil yüklenemedi:", err);
        return currentUser;
    }
}

export async function saveUser() {
    const { updateMyProfile } = await import('./api.js');
    try {
        const updated = await updateMyProfile({
            name: currentUser.name,
            city: currentUser.city,
            district: currentUser.district,
            bio: currentUser.bio,
            genres: currentUser.genres
        });
        currentUser.avatarSeed = updated.avatar_seed;
        return updated;
    } catch (err) {
        console.error("Profil kaydedilemedi:", err);
        throw err;
    }
}
// Ödünç geçmişi sunucudan gelir (loadHistoryFromServer)
export let borrowedBooks = [];
export let loanHistory = [];
export function saveConversations() { localStorage.setItem("kitap-komsu-conversations", JSON.stringify(conversations)); }
// Sohbetler sunucudan gelir (loadConversationsFromServer); localStorage'daki eski kayıtlar kullanılmaz
export let conversations = [];
export let conversationQuery = "";

export let notifications = [];

export async function loadNotificationsFromServer() {
    const { fetchNotifications } = await import('./api.js');
    try {
        const rows = await fetchNotifications();
        notifications.length = 0;
        rows.forEach(n => notifications.push({
            id: n.id,
            type: n.type,
            actor: n.actor_name,
            initials: n.initials,
            message: n.message,
            createdAt: n.created_at,
            read: n.read,
            relatedBookId: n.related_book_id,
            relatedConversationId: n.related_conversation_id
        }));
        return notifications;
    } catch (err) {
        // Geçici bir bağlantı hatasında listeyi silme, eldeki veriyle devam et
        console.error("Bildirimler yüklenemedi:", err);
        return notifications;
    }
}

export function deleteConversation(id) {
    const idx = conversations.findIndex(c => c.id === id);
    if (idx !== -1) conversations.splice(idx, 1);
    saveConversations();
}