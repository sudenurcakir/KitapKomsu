CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    city TEXT,
    district TEXT,
    bio TEXT,
    avatar_seed TEXT,
    genres TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    category TEXT,
    owner_id INTEGER NOT NULL REFERENCES users(id),
    location TEXT,
    lat REAL,
    lon REAL,
    description TEXT,
    color TEXT,
    is_available INTEGER DEFAULT 1,
    cover TEXT,
    rating INTEGER DEFAULT 5,
    view_count INTEGER DEFAULT 0,
    favorite_count INTEGER DEFAULT 0,
    borrow_count INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER REFERENCES books(id),
    owner_id INTEGER NOT NULL REFERENCES users(id),
    requester_id INTEGER NOT NULL REFERENCES users(id),
    status TEXT DEFAULT 'pending',
    hidden_by_owner INTEGER DEFAULT 0,
    hidden_by_requester INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000),
    updated_at INTEGER DEFAULT (strftime('%s','now') * 1000),
        unread_owner INTEGER DEFAULT 0,
    unread_requester INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    actor_name TEXT,
    initials TEXT,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    related_conversation_id INTEGER REFERENCES conversations(id),
    related_book_id INTEGER REFERENCES books(id),
    read INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000)
);


CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000),
    UNIQUE(user_id, book_id)
);
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id),
    sender_id INTEGER REFERENCES users(id),
    type TEXT DEFAULT 'text',
    text TEXT,
    extra_data TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now') * 1000)
);
CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    notif_loan_requests INTEGER DEFAULT 1,
    notif_return_reminders INTEGER DEFAULT 1,
    notif_ratings INTEGER DEFAULT 1,
    notif_messages INTEGER DEFAULT 1,
    privacy_share_location INTEGER DEFAULT 1,
    privacy_show_distance INTEGER DEFAULT 1,
    privacy_profile_visibility TEXT DEFAULT 'everyone',
    account_language TEXT DEFAULT 'tr',
    account_email_digest INTEGER DEFAULT 0
);