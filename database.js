const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./chat.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        username TEXT PRIMARY KEY,
        ip_address TEXT,
        last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT,
        content TEXT,
        type TEXT,
        is_private INTEGER,
        timestamp TEXT 
    )`);
});

const Database = {
    addUser: (username, ip) => {
        const stmt = db.prepare("INSERT OR REPLACE INTO users (username, ip_address) VALUES (?, ?)");
        stmt.run(username, ip);
        stmt.finalize();
    },

    removeUser: (username) => {
        const stmt = db.prepare("DELETE FROM users WHERE username = ?");
        stmt.run(username);
        stmt.finalize();
    },

    // UPDATED: Now accepts 'timestamp' to ensure ISO format
    saveMessage: (username, content, type, isPrivate, timestamp) => {
        const stmt = db.prepare("INSERT INTO messages (username, content, type, is_private, timestamp) VALUES (?, ?, ?, ?, ?)");
        stmt.run(username, content, type, isPrivate ? 1 : 0, timestamp, function(err) {
            if (!err) Database.cleanupMessages();
        });
        stmt.finalize();
    },

    cleanupMessages: () => {
        // Delete older than 5 minutes (Using SQLite modifier to read the ISO string)
        db.run("DELETE FROM messages WHERE datetime(timestamp) <= datetime('now', '-5 minutes')");
    },

    getRecentMessages: (callback) => {
        // STRICT FILTER: Last 20 messages AND newer than 5 mins
        const sql = `
            SELECT * FROM (
                SELECT * FROM messages 
                WHERE is_private = 0 
                AND datetime(timestamp) >= datetime('now', '-5 minutes')
                ORDER BY id DESC 
                LIMIT 20
            ) 
            ORDER BY id ASC
        `;

        db.all(sql, [], (err, rows) => {
            callback(rows || []);
        });
    }
};

module.exports = Database;