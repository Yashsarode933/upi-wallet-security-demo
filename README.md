# 🔐 UPI Wallet Security Demo v2.0

> Cybersecurity demonstration project: Vulnerable vs Secure Node.js backend with real attack testing, AI/ML fraud detection, Docker containerization, and cloud deployment.

---

## 📁 Project Structure

```
upi-project/
 ├── server-vuln.js        🔴 Vulnerable backend (port 3000)
 ├── server-secure.js      🟢 Secure backend with AI fraud detection (port 4000)
 ├── index.html            Login page (both servers)
 ├── dashboard.html        Transfer UI + attack demos
 ├── admin.html            Admin panel comparison
 ├── package.json          Dependencies
 ├── Dockerfile            Container build
 ├── docker-compose.yml    Full stack (MySQL + both servers)
 ├── db-init.sql           Auto DB setup for Docker
 └── README.md             This file
```

---

## 🔐 SECURITY SETUP (IMPORTANT)

### Environment Variables
Copy `.env.example` to `.env` and update with secure values:

```bash
cp .env.example .env
```

**Required Variables:**
- `DB_PASS`: Strong database password
- `JWT_SECRET`: Random 32+ character string
- `MYSQL_ROOT_PASSWORD`: MySQL root password

**Generate Secure Secrets:**
```bash
# Generate JWT secret
openssl rand -base64 32

# Generate DB password
openssl rand -base64 16
```

⚠️ **Never commit `.env` files** - they're already in `.gitignore`

---

## ⚙️ PART 1 — Local Setup (Without Docker)

### 1. Install Node.js
```bash
node -v    # should be v18+
npm -v
```

### 2. Install Dependencies
```bash
npm install
```

### 3. MySQL Setup
```sql
CREATE DATABASE wallet;
USE wallet;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50),
  password VARCHAR(50),
  balance INT,
  role VARCHAR(20)
);

INSERT INTO users (username, password, balance, role) VALUES
('alice', '123', 1000, 'USER'),
('bob', '123', 1000, 'USER'),
('admin', 'admin', 5000, 'ADMIN');
```

### 4. Run Servers
```bash
# Terminal 1 — Vulnerable
node server-vuln.js

# Terminal 2 — Secure
node server-secure.js

# Or both together:
npm run both
```

### 5. Open Frontend
Open `index.html` in browser (or use Live Server in VS Code).

---

## 🐳 PART 2 — Docker Setup (Recommended for Demo)

### Build & Run Everything
```bash
# Start all services (MySQL + both servers)
docker-compose up --build

# In background
docker-compose up -d --build

# Stop
docker-compose down
```

### Access
- 🔴 Vulnerable: http://localhost:3000
- 🟢 Secure: http://localhost:4000
- 🗄️ MySQL: localhost:3306

### Individual Docker Commands
```bash
# Build image
docker build -t upi-demo .

# Run vulnerable server
docker run -p 3000:3000 upi-demo node server-vuln.js

# Run secure server
docker run -p 4000:4000 upi-demo node server-secure.js

# Check running containers
docker ps

# View logs
docker logs upi_vuln
docker logs upi_secure
```

---

## ☁️ PART 3 — Cloud Deployment (Ngrok)

### Expose Local Servers
```bash
# Expose vulnerable server
ngrok http 3000

# Expose secure server
ngrok http 4000
```

### Copy the public URL shown by ngrok, e.g.:
```
https://abc123.ngrok.io  →  http://localhost:3000
```

---

## 🛠️ PART 4 — Attack Testing

### 1. SQL Injection (Manual)
```bash
# Dump all users
curl "http://localhost:3000/user?id=1 OR 1=1"

# Get user by injection
curl "http://localhost:3000/user?id=1; DROP TABLE users--"
```

### 2. SQLMap (Automated SQL Injection)
```bash
# Basic scan
sqlmap -u "http://localhost:3000/user?id=1" --dbs

# Dump specific table
sqlmap -u "http://localhost:3000/user?id=1" -D wallet -T users --dump

# With level and risk
sqlmap -u "http://localhost:3000/user?id=1" --level=3 --risk=3
```

### 3. Burp Suite
1. Open Burp Suite → Proxy → Intercept ON
2. Open browser → go to dashboard → click Transfer
3. In Burp, intercept the POST /transfer request
4. Change `"amount": 500` to `"amount": -99999`
5. Forward → observe server accepts (vulnerable) or rejects (secure)

### 4. Access Control
```bash
# Should expose all data (vulnerable — no auth)
curl http://localhost:3000/admin

# Should return 401 (secure — token required)
curl http://localhost:4000/admin
```

### 5. Nmap (Port Scanning)
```bash
# Scan localhost
nmap localhost

# Scan with service detection
nmap -sV localhost

# Scan specific ports
nmap -p 3000,4000 localhost
```

### 6. Wireshark
1. Open Wireshark
2. Start capture on loopback (lo or Loopback)
3. Filter: `http`
4. Make a transfer from the dashboard
5. Observe: Vulnerable server shows plaintext password; secure uses JWT

### 7. OWASP ZAP
1. Open OWASP ZAP
2. Quick Start → Automated Scan
3. URL: `http://localhost:3000`
4. Attack → View alerts
5. Compare with scan of `http://localhost:4000` → fewer alerts

---

## 🧠 PART 5 — AI Fraud Detection (Secure Server)

The secure server includes a multi-factor ML-style risk scoring engine.

### Risk Factors Analyzed:
| Factor | Weight |
|--------|--------|
| Amount > 90% of balance | +35 |
| Amount > ₹10,000 | +25 |
| 4+ transactions in 60 seconds | +30 |
| Deviation from historical average | +20 |
| Late night transaction (11pm–5am IST) | +10 |
| Previously flagged account | +10 |

### Decisions:
- **Score 0–39**: `ALLOW` ✅
- **Score 40–69**: `WARN` ⚠
- **Score 70+**: `BLOCK` 🚫

### Test AI Detection:
```bash
# Test high-risk transaction (login first to get token)
curl -X POST http://localhost:4000/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-token>" \
  -d '{"to":"bob","amount":9500}'

# Analyze risk without sending
curl -X POST http://localhost:4000/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-token>" \
  -d '{"amount":9500}'
```

---

## 🔬 PART 6 — Demo Flow (For Presentation)

### Phase 1 — Vulnerable Server
1. `node server-vuln.js`
2. Open `index.html` — login with `alice / 123`
3. Go to dashboard → try SQL injection attack
4. Access admin without login
5. Send negative transfer amount
6. Run SQLMap / ZAP against port 3000

### Phase 2 — Secure Server
1. `node server-secure.js`
2. Login with `alice / 123` → JWT token issued
3. Same SQL injection → **fails**
4. Admin without token → **401**
5. Negative amount → **400 error**
6. Large transfer → AI detects, returns risk score
7. Run ZAP against port 4000 → fewer alerts

### Phase 3 — Docker + Cloud
1. `docker-compose up --build`
2. Show both servers in Docker containers
3. `ngrok http 3000` → share public URL
4. Demo attacks from outside the network

---

## 🏆 Features Summary

| Feature | Vulnerable | Secure |
|---------|-----------|--------|
| SQL Injection | ❌ Exposed | ✅ Parameterized |
| Authentication | ❌ None | ✅ JWT (15min expiry) |
| Admin Access | ❌ Open | ✅ Role-based |
| Input Validation | ❌ None | ✅ Full validation |
| Rate Limiting | ❌ None | ✅ 5/min login |
| AI Fraud Detection | ❌ None | ✅ Multi-factor scoring |
| Docker Support | ✅ | ✅ |
| Cloud Ready | ✅ | ✅ |