import sqlite3

conn = sqlite3.connect("app/db/kitapkomsu.db")
cursor = conn.cursor()

cursor.execute("""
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
)
""")

conn.commit()
conn.close()
print("user_settings tablosu oluşturuldu.")