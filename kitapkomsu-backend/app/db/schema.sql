CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    city TEXT,
    district TEXT,
    bio TEXT,
    avatar_seed TEXT,
    genres TEXT,
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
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
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    book_id INTEGER REFERENCES books(id),
    owner_id INTEGER NOT NULL REFERENCES users(id),
    requester_id INTEGER NOT NULL REFERENCES users(id),
    status TEXT DEFAULT 'pending',
    hidden_by_owner INTEGER DEFAULT 0,
    hidden_by_requester INTEGER DEFAULT 0,
    unread_owner INTEGER DEFAULT 0,
    unread_requester INTEGER DEFAULT 0,
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
    updated_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    actor_name TEXT,
    initials TEXT,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    related_conversation_id INTEGER REFERENCES conversations(id),
    related_book_id INTEGER REFERENCES books(id),
    read INTEGER DEFAULT 0,
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);


CREATE TABLE IF NOT EXISTS favorites (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    book_id INTEGER NOT NULL REFERENCES books(id),
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
    UNIQUE(user_id, book_id)
);
CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id),
    sender_id INTEGER REFERENCES users(id),
    type TEXT DEFAULT 'text',
    text TEXT,
    extra_data TEXT,
    created_at BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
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