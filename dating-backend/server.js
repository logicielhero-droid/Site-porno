const express = require('express');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));
app.use(express.static('../'));

if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

// Multer upload
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, './uploads'),
    filename: (req, file, cb) => {
        const name = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, name + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// DB
const db = new sqlite3.Database('./database.db');

// USERS
db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        age INTEGER,
        bio TEXT,
        image TEXT
    )
`);

// LIKES
db.run(`
    CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        liker_id INTEGER,
        liked_id INTEGER,
        status INTEGER
    )
`);

// MESSAGES
db.run(`
    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER,
        receiver_id INTEGER,
        content TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

// ------------------ ROUTES ------------------

// REGISTER
app.post('/api/register', upload.single('image'), (req, res) => {
    const { username, password, age, bio } = req.body;
    const image = req.file ? '/uploads/' + req.file.filename : null;

    if (!username || !password) {
        return res.status(400).json({ error: "Pseudo et mot de passe obligatoires." });
    }

    const sql = `INSERT INTO users (username, password, age, bio, image)
                 VALUES (?, ?, ?, ?, ?)`;

    db.run(sql, [username, password, age, bio, image], function(err) {
        if (err) return res.status(400).json({ error: "Ce pseudo existe déjà." });
        res.json({ id: this.lastID, username, image });
    });
});

// LOGIN
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    db.get(
        `SELECT id, username, image FROM users WHERE username = ? AND password = ?`, [username, password],
        (err, row) => {
            if (!row) return res.status(401).json({ error: "Identifiants incorrects" });
            res.json({ user: row });
        }
    );
});

// GET PROFILES
app.get('/api/profiles/:id', (req, res) => {
    const userId = req.params.id;

    db.all(
        `SELECT id, username, age, bio, image
         FROM users
         WHERE id != ?
         ORDER BY id DESC`, [userId],
        (err, rows) => {
            res.json({ profiles: rows });
        }
    );
});

// LIKE SYSTEM
app.post('/api/like', (req, res) => {
    const { liker_id, liked_id } = req.body;

    // enregistrer le like
    db.run(
        `INSERT INTO likes (liker_id, liked_id, status)
         VALUES (?, ?, 1)`, [liker_id, liked_id],
        function(err) {
            if (err) return res.json({ error: "Déjà liké" });

            // vérifier si match existant
            db.get(
                `SELECT * FROM likes
                 WHERE liker_id = ? AND liked_id = ?`, [liked_id, liker_id],
                (err, row) => {
                    if (row) {
                        return res.json({ match: true });
                    }
                    res.json({ match: false });
                }
            );
        }
    );
});

// GET MATCHES
app.get('/api/matches/:id', (req, res) => {
    const userId = req.params.id;

    db.all(
        `SELECT u.id, u.username, u.image
         FROM likes l1
         JOIN likes l2 ON l1.liker_id = l2.liked_id AND l1.liked_id = l2.liker_id
         JOIN users u ON u.id = l1.liked_id
         WHERE l1.liker_id = ?`, [userId],
        (err, rows) => {
            res.json({ matches: rows });
        }
    );
});

// SEND MESSAGE
app.post('/api/messages', (req, res) => {
    const { sender_id, receiver_id, content } = req.body;

    if (!content || !content.trim()) {
        return res.status(400).json({ error: "Message vide" });
    }

    const sql = `INSERT INTO messages (sender_id, receiver_id, content)
                 VALUES (?, ?, ?)`;

    db.run(sql, [sender_id, receiver_id, content], function(err) {
        if (err) return res.status(500).json({ error: "Erreur envoi message" });
        res.json({ id: this.lastID });
    });
});

// GET MESSAGES BETWEEN TWO USERS
app.get('/api/messages/:user1/:user2', (req, res) => {
    const user1 = req.params.user1;
    const user2 = req.params.user2;

    db.all(
        `SELECT m.id, m.sender_id, m.receiver_id, m.content, m.timestamp, u.username as sender_username
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
         ORDER BY m.timestamp ASC`, [user1, user2, user2, user1],
        (err, rows) => {
            if (err) return res.status(500).json({ error: "Erreur récupération messages" });
            res.json({ messages: rows });
        }
    );
});

app.listen(PORT, () => {
    console.log("🔥 Backend running on http://localhost:" + PORT);
});