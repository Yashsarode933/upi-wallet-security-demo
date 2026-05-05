const express = require('express');
const mysql = require('mysql2');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const app = express();
app.use(express.json());
app.use(cors());

// ✅ Load secret from environment
const SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development';

// ✅ Rate Limiting — max 5 login attempts per minute
const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: '⚠ Too many login attempts. Try after 1 minute.' }
});

const transferLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: '⚠ Too many transfer requests.' }
});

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

// ─────────────────────────────────────────
// 🧠 AI / ML FRAUD DETECTION ENGINE
// ─────────────────────────────────────────

// In-memory transaction history per user (for demo)
const userTxHistory = {};

function getOrInitHistory(userId) {
  if (!userTxHistory[userId]) {
    userTxHistory[userId] = {
      txTimes: [],        // timestamps of recent txns
      amounts: [],        // recent txn amounts
      flaggedCount: 0     // how many times flagged
    };
  }
  return userTxHistory[userId];
}

/**
 * AI Risk Scoring Model:
 * Uses a weighted multi-factor scoring approach (simulates ML inference)
 * 
 * Features used:
 * 1. Transaction amount vs balance ratio
 * 2. Transaction velocity (frequency in last 60s)
 * 3. Deviation from historical average amount
 * 4. Time of transaction (night = higher risk)
 * 5. Repeated flagging history
 * 
 * Returns: { score: 0-100, reasons: [], decision: 'ALLOW'|'WARN'|'BLOCK' }
 */
function aiRiskScore(user, amount) {
  const history = getOrInitHistory(user.id);
  const now = Date.now();
  let score = 0;
  const reasons = [];

  // Feature 1: Amount-to-balance ratio
  const balanceRatio = amount / (user.balance || 1);
  if (balanceRatio > 0.9) {
    score += 35;
    reasons.push(`High balance drain: ${(balanceRatio * 100).toFixed(0)}% of balance`);
  } else if (balanceRatio > 0.6) {
    score += 15;
    reasons.push(`Moderate balance usage: ${(balanceRatio * 100).toFixed(0)}% of balance`);
  }

  // Feature 2: Absolute large amount threshold
  if (amount > 10000) {
    score += 25;
    reasons.push(`Large transaction: ₹${amount}`);
  } else if (amount > 5000) {
    score += 10;
    reasons.push(`Above-average transaction: ₹${amount}`);
  }

  // Feature 3: Transaction velocity (last 60 seconds)
  const recentTxns = history.txTimes.filter(t => now - t < 60000);
  if (recentTxns.length >= 4) {
    score += 30;
    reasons.push(`High velocity: ${recentTxns.length} txns in last 60s`);
  } else if (recentTxns.length >= 2) {
    score += 15;
    reasons.push(`Moderate velocity: ${recentTxns.length} txns in last 60s`);
  }

  // Feature 4: Deviation from historical average
  if (history.amounts.length >= 3) {
    const avg = history.amounts.reduce((a, b) => a + b, 0) / history.amounts.length;
    const deviation = amount / avg;
    if (deviation > 5) {
      score += 20;
      reasons.push(`Unusual amount: ${deviation.toFixed(1)}x above your average`);
    }
  }

  // Feature 5: Night-time transaction (11 PM – 5 AM IST)
  const hourIST = (new Date().getUTCHours() + 5.5) % 24;
  if (hourIST >= 23 || hourIST <= 5) {
    score += 10;
    reasons.push(`Late night transaction (${Math.floor(hourIST)}:00 IST)`);
  }

  // Feature 6: Previously flagged user
  if (history.flaggedCount > 0) {
    score += 10;
    reasons.push(`Account flagged ${history.flaggedCount} time(s) previously`);
  }

  // Cap at 100
  score = Math.min(score, 100);

  // Update history
  history.txTimes.push(now);
  history.amounts.push(amount);
  if (history.txTimes.length > 20) history.txTimes.shift();
  if (history.amounts.length > 20) history.amounts.shift();

  // ML Decision boundary
  let decision;
  if (score >= 70) {
    decision = 'BLOCK';
    history.flaggedCount++;
  } else if (score >= 40) {
    decision = 'WARN';
  } else {
    decision = 'ALLOW';
  }

  return { score, reasons, decision };
}

// ─────────────────────────────────────────
// ✅ AUTH MIDDLEWARE (JWT)
// ─────────────────────────────────────────
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// ─────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────

// ✅ Secure Login with JWT + Rate Limiting
app.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  // ✅ Parameterized query — no SQL injection
  db.query(
    'SELECT * FROM users WHERE username = ? AND password = ?',
    [username, password],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      if (result.length === 0) return res.status(401).json({ error: 'Invalid credentials' });

      const user = result[0];
      // ✅ JWT with expiry
      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role, balance: user.balance },
        SECRET,
        { expiresIn: '15m' }
      );
      res.json({ success: true, token, user: { id: user.id, username: user.username, role: user.role, balance: user.balance } });
    }
  );
});

// ✅ Secure User Fetch — no SQL injection
app.get('/user', authenticate, (req, res) => {
  db.query('SELECT id, username, balance, role FROM users WHERE id = ?', [req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json(result[0]);
  });
});

// ✅ Admin Panel — JWT + Role Check
app.get('/admin', authenticate, requireAdmin, (req, res) => {
  db.query('SELECT id, username, balance, role FROM users', (err, result) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ users: result, txHistory: userTxHistory });
  });
});

// ✅ Secure Transfer + AI Fraud Detection + Rate Limiting
app.post('/transfer', authenticate, transferLimiter, (req, res) => {
  const { to, amount } = req.body;

  // Input validation
  if (!to || typeof amount !== 'number' || amount <= 0) {
    return res.status(400).json({ error: 'Invalid input: recipient and positive amount required' });
  }

  if (amount > 100000) {
    return res.status(400).json({ error: 'Amount exceeds max transfer limit of ₹1,00,000' });
  }

  // Fetch fresh user data from DB
  db.query('SELECT * FROM users WHERE id = ?', [req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    const user = result[0];

    if (amount > user.balance) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }

    // 🧠 AI Risk Scoring
    const aiResult = aiRiskScore(user, amount);

    if (aiResult.decision === 'BLOCK') {
      return res.status(403).json({
        blocked: true,
        message: '🚫 Transaction BLOCKED by AI Fraud Detection',
        riskScore: aiResult.score,
        reasons: aiResult.reasons,
        decision: aiResult.decision
      });
    }

    // Perform transfer (deduct from sender, add to receiver in DB)
    db.query('UPDATE users SET balance = balance - ? WHERE id = ?', [amount, user.id], (err) => {
      if (err) return res.status(500).json({ error: 'Transfer failed' });

      db.query('UPDATE users SET balance = balance + ? WHERE username = ?', [amount, to], (err) => {
        if (err) return res.status(500).json({ error: 'Transfer partially failed' });

        res.json({
          success: true,
          message: aiResult.decision === 'WARN' ? '⚠ Transfer completed with warning' : '✅ Transfer successful',
          from: user.username,
          to,
          amount,
          riskScore: aiResult.score,
          reasons: aiResult.reasons,
          decision: aiResult.decision
        });
      });
    });
  });
});

// ✅ AI Fraud Analysis endpoint (standalone)
app.post('/analyze', authenticate, (req, res) => {
  const { amount } = req.body;
  db.query('SELECT * FROM users WHERE id = ?', [req.user.id], (err, result) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    const aiResult = aiRiskScore(result[0], amount);
    res.json({
      analysis: aiResult,
      message: `Risk Score: ${aiResult.score}/100 — Decision: ${aiResult.decision}`
    });
  });
});

app.listen(4000, () => console.log('🟢 Secure server running on http://localhost:4000'));