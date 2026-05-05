-- Auto-initialized by Docker on first run
CREATE DATABASE IF NOT EXISTS wallet;
USE wallet;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(100) NOT NULL,
  balance INT DEFAULT 1000,
  role VARCHAR(20) DEFAULT 'USER'
);

INSERT IGNORE INTO users (username, password, balance, role) VALUES
('alice', '123', 1000, 'USER'),
('bob', '123', 1000, 'USER'),
('admin', 'admin', 5000, 'ADMIN');