export const initialBooks = [
    {
        id: 1, title: "Kürk Mantolu Madonna", author: "Sabahattin Ali", category: "Klasik", owner: "Sudenur Çakır", location: "Moda, İstanbul", lat: 40.9867, lon: 29.0238, description: "İç dünyası güçlü, kısa ama etkileyici bir roman.", color: "#d8b8a4", rating: 5, isAvailable: true, publisher: null,
        publishYear: null,
        language: null,
        cover: null,

        pageCount: null,
        isbn: null,

        favoriteCount: 0,
        borrowCount: 0,
        isFavorite: false,
        viewCount: 0,

        googleBooksId: null,

        createdAt: Date.now()
    },
    {
        id: 2, title: "Dune", author: "Frank Herbert", category: "Bilim Kurgu", owner: "Sudenur Çakır", location: "Moda, İstanbul", lat: 40.9881, lon: 29.0296, description: "Çöl gezegeninde geçen unutulmaz bir bilim kurgu klasiği.", color: "#a7c2b4", rating: 4, isAvailable: false, returnDate: "5 Ağustos", publisher: null,
        publishYear: null,
        language: null,
        cover: null,

        pageCount: null,
        isbn: null,

        favoriteCount: 0,
        isFavorite: false,
        borrowCount: 0,
        viewCount: 0,

        googleBooksId: null,

        createdAt: null
    },
    {
        id: 3, title: "Saatleri Ayarlama Enstitüsü", author: "Ahmet Hamdi Tanpınar", category: "Roman", owner: "Deniz Arslan", location: "Kadıköy, İstanbul", lat: 40.9913, lon: 29.0282, description: "Zaman, modernleşme ve mizah üzerine benzersiz bir eser.", color: "#f0c581", rating: 5, isAvailable: true, publisher: null,
        publishYear: null,
        language: null,
        cover: null,

        pageCount: null,
        isbn: null,

        favoriteCount: 0,
        isFavorite: false,
        borrowCount: 0,
        viewCount: 0,

        googleBooksId: null,

        createdAt: null
    }
];
export const categories = ["Tümü", "Roman", "Klasik", "Bilim Kurgu", "Polisiye", "Tarih", "Çocuk"];
export const defaultUser = {
    name: "Sudenur Çakır",
    bio: "Bilgisayar mühendisliği öğrencisiyim. Düzce ve çevresinde kitap takası yapabilir, kahve eşliğinde yeni dünyalar keşfedebiliriz.",
    city: "İstanbul",
    district: "Atakent",
    genres: ["Roman", "Klasik"],
    avatarSeed: "SÇ",
    rating: 4.8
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


export function saveBooks() {
    // TODO(backend): Favoriler, view count, borrow count gibi alanlar
    // backend'e taşındığında burası ilgili PATCH/PUT isteğini atacak.
    // Şimdilik sadece localStorage'a yazmıyoruz (backend zaten kalıcı tutuyor),
    // bu fonksiyon geçici olarak boş bırakıldı ki eski çağrılar hata vermesin.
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
export const initialLoanHistory = [
    { id: 1, title: "Kürk Mantolu Madonna", person: "Ahmet Yılmaz", date: "10 Haziran", returnDate: "18 Haziran", status: "returned", rating: 5, comment: "Kitap çok temizdi." },
    { id: 2, title: "Dune", person: "Elif Demir", date: "Şu an onda", returnDate: null, status: "active", rating: null, comment: null }
];
export const initialBorrowedBooks = [
    { id: 1, title: "1984", author: "George Orwell", owner: "Deniz Arslan", date: "2 Temmuz", returnDate: "9 Temmuz", status: "returned", myRating: null, color: "#c9d5c0" },
    { id: 2, title: "Simyacı", author: "Paulo Coelho", owner: "Mert Kaya", date: "Şu an sende", returnDate: null, status: "active", myRating: null, color: "#e0c9a6" }
];
export const initialConversations = [
    {
        id: 1,
        personName: "Ahmet Yılmaz",
        initials: "AY",
        bookTitle: "Kürk Mantolu Madonna",
        lastMessage: "Kitabı bugün alabilir miyim?",
        timestamp: Date.now() - 2 * 60 * 1000,
        unreadCount: 3,
        status: "pending",
        messages: [
            { sender: "them", text: "Merhaba, kitabınız hâlâ müsait mi?", timestamp: Date.now() - 20 * 60 * 1000 },
            { sender: "me", text: "Merhaba, evet müsait!", timestamp: Date.now() - 15 * 60 * 1000 },
            { sender: "them", text: "Kitabı bugün alabilir miyim?", timestamp: Date.now() - 2 * 60 * 1000 }
        ]
    },
    {
        id: 2,
        personName: "Ayşe Kaya",
        initials: "AK",
        bookTitle: "Simyacı",
        lastMessage: "Teşekkür ederim, görüşmek üzere.",
        timestamp: Date.now() - 26 * 60 * 60 * 1000,
        unreadCount: 0,
        status: "completed",
        messages: [
            { sender: "them", text: "Kitabı iade etmek istiyorum, ne zaman uygun?", timestamp: Date.now() - 28 * 60 * 60 * 1000 },
            { sender: "me", text: "Yarın saat 5 gibi uyar mı?", timestamp: Date.now() - 27 * 60 * 60 * 1000 },
            { sender: "them", text: "Teşekkür ederim, görüşmek üzere.", timestamp: Date.now() - 26 * 60 * 60 * 1000 }
        ]
    }
];
export function loadBorrowedBooks() {
    try { return JSON.parse(localStorage.getItem("kitap-komsu-borrowed-books")) || initialBorrowedBooks; }
    catch { return initialBorrowedBooks; }
}
export function saveBorrowedBooks() { localStorage.setItem("kitap-komsu-borrowed-books", JSON.stringify(borrowedBooks)); }
export let borrowedBooks = loadBorrowedBooks();
export function loadLoanHistory() {
    try { return JSON.parse(localStorage.getItem("kitap-komsu-loan-history")) || initialLoanHistory; }
    catch { return initialLoanHistory; }
}
export function saveLoanHistory() { localStorage.setItem("kitap-komsu-loan-history", JSON.stringify(loanHistory)); }
export let loanHistory = loadLoanHistory();
export function loadConversations() {
    try { return JSON.parse(localStorage.getItem("kitap-komsu-conversations")) || initialConversations; }
    catch { return initialConversations; }
}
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