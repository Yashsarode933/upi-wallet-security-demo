const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const db = mysql.createConnection({
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'root',
  database: process.env.DB_NAME || 'wallet'
});

db.connect(err => {
  if (err) console.error('DB Error:', err);
  else console.log('DB connected');
});

// 🔴 VULNERABILITY 1: SQL Injection Login (no parameterized query)
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const query = `SELECT * FROM users WHERE username='${username}' AND password='${password}'`;
  console.log('[VULN] Login query:', query);
  db.query(query, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.length > 0) {
      res.json({ success: true, user: result[0] });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });
});

// 🔴 VULNERABILITY 2: SQL Injection via query param
app.get('/user', (req, res) => {
  const id = req.query.id;
  const query = `SELECT * FROM users WHERE id=${id}`;
  console.log('[VULN] User query:', query);
  db.query(query, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(result);
  });
});

// 🔴 VULNERABILITY 3: No authentication on admin endpoint
app.get('/admin', (req, res) => {
  db.query("SELECT * FROM users", (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(result);
  });
});

// 🔴 VULNERABILITY 4: No validation, no auth on transfer
app.post('/transfer', (req, res) => {
  const { from, to, amount } = req.body;
  console.log('[VULN] Transfer:', from, '->', to, 'Amount:', amount);
  // No check: negative amounts, no balance check, no auth
  res.json({ message: "Transfer successful", from, to, amount });
});

// 🔴 VULNERABILITY 5: Sensitive data exposed
app.get('/debug', (req, res) => {
  res.json({
    dbConfig: { host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: '***HIDDEN***', database: process.env.DB_NAME || 'wallet' },
    serverVersion: process.version,
    env: process.env
  });
});

app.listen(3000, () => console.log('🔴 Vulnerable server running on http://localhost:3000'));