# 🗄️ Database Setup & Schema Guide

This document provides the complete, production-ready database schema and step-by-step setup instructions for **Chatbox** using **MySQL / MariaDB**.

---

## 📋 Table of Contents
1. [Prerequisites](#-prerequisites)
2. [Quick Start (One-Click SQL Script)](#-quick-start-one-click-sql-script)
3. [Schema Details & Table Structures](#-schema-details--table-structures)
   - [1. `user` Table](#1-user-table)
   - [2. `message` Table](#2-message-table)
   - [3. `reaction` Table](#3-reaction-table)
   - [4. `announcement` Table](#4-announcement-table)
4. [Setup Methods](#-setup-methods)
   - [Method A: MySQL Command Line (CLI)](#method-a-mysql-command-line-cli)
   - [Method B: phpMyAdmin / XAMPP / WAMP](#method-b-phpmyadmin--xampp--wamp)
   - [Method C: MySQL Workbench](#method-c-mysql-workbench)
   - [Method D: Docker Container](#method-d-docker-container)
5. [Environment Configuration (`.env`)](#-environment-configuration-env)
6. [Architectural Design Principles](#-architectural-design-principles)
   - [In-Memory Arcade Game States](#in-memory-arcade-game-states)
   - [Ephemeral Server Messages](#ephemeral-server-messages)
   - [Smart In-Memory Fallback Engine](#smart-in-memory-fallback-engine)
7. [Helpful Administrative SQL Queries](#-helpful-administrative-sql-queries)
8. [Backup & Restore (`mysqldump`)](#-backup--restore-mysqldump)

---

## ⚙️ Prerequisites
- **MySQL 8.0+** (or MySQL 5.7+ / MariaDB 10.3+)
- Character set: `utf8mb4` (supports full Unicode and emojis: 😊, 🔥, 🏆, etc.)
- Collation: `utf8mb4_unicode_ci` or `utf8mb4_general_ci`

---

## 🚀 Quick Start (One-Click SQL Script)

Copy and execute the entire script below in your MySQL client to create the database, tables, indexes, and initial seed data:

```sql
-- 1. Create the Database if it doesn't already exist
CREATE DATABASE IF NOT EXISTS `chatbox`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `chatbox`;

-- 2. User Table: Stores registered users and usernames
CREATE TABLE IF NOT EXISTS `user` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(50) NOT NULL UNIQUE,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Message Table: Stores room conversations, thread replies, and pinned items
CREATE TABLE IF NOT EXISTS `message` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `user_id` INT(11) NOT NULL,
  `room_code` INT(11) NOT NULL,
  `msg` TEXT NOT NULL,
  `reply_to_id` INT(11) DEFAULT NULL,
  `is_pinned` TINYINT(1) DEFAULT 0,
  `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_room_code` (`room_code`),
  KEY `idx_reply_to_id` (`reply_to_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Reaction Table: Stores live message emoji reactions
CREATE TABLE IF NOT EXISTS `reaction` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `message_id` INT(11) NOT NULL,
  `user_id` INT(11) NOT NULL,
  `emoji` VARCHAR(16) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_user_emoji` (`message_id`, `user_id`, `emoji`),
  KEY `idx_message_id` (`message_id`),
  KEY `idx_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Announcement Table: Stores admin global platform broadcast banners
CREATE TABLE IF NOT EXISTS `announcement` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `type` VARCHAR(50) DEFAULT 'info',
  `is_active` TINYINT(1) DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_is_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Initial Seed Data (Optional)
INSERT IGNORE INTO `user` (`id`, `name`) VALUES
  (1, 'SystemAdmin'),
  (2, 'PlayerOne');

INSERT INTO `announcement` (`title`, `message`, `type`, `is_active`) VALUES
  ('Welcome to Chatbox!', 'Enjoy ultra-fast chat rooms and 7 arcade games with 10 difficulty tiers.', 'info', 1);
```

---

## 📊 Schema Details & Table Structures

### 1. `user` Table
Stores unique user identities. User authentication and session persistence are managed via secure HTTP cookies.

| Column | Data Type | Nullable | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT(11)` | No | Auto Increment | Primary key identifying the user |
| `name` | `VARCHAR(50)` | No | None | Unique display username |

- **Indexes**: `PRIMARY KEY (id)`, `UNIQUE KEY (name)`

---

### 2. `message` Table
Stores persistent chat messages across rooms. Supports message replies / quoting and pinned messages.

| Column | Data Type | Nullable | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT(11)` | No | Auto Increment | Primary key identifying the message |
| `user_id` | `INT(11)` | No | None | ID of the author user |
| `room_code` | `INT(11)` | No | None | Room code where the message was sent |
| `msg` | `TEXT` | No | None | Message content (supports Markdown & emojis) |
| `reply_to_id` | `INT(11)` | Yes | `NULL` | ID of parent message being quoted/replied to |
| `is_pinned` | `TINYINT(1)`| Yes | `0` | Boolean flag (1 = pinned, 0 = normal) |
| `timestamp` | `TIMESTAMP` | Yes | `CURRENT_TIMESTAMP` | Creation timestamp |

- **Indexes**: `PRIMARY KEY (id)`, `KEY (user_id)`, `KEY (room_code)`, `KEY (reply_to_id)`

---

### 3. `reaction` Table
Tracks real-time emoji reactions (e.g. 👍, ❤️, 🔥, 🚀, 💡, 👏) per message and user.

| Column | Data Type | Nullable | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT(11)` | No | Auto Increment | Primary key |
| `message_id` | `INT(11)` | No | None | Target message ID |
| `user_id` | `INT(11)` | No | None | User who reacted |
| `emoji` | `VARCHAR(16)` | No | None | Unicode emoji string |
| `created_at` | `TIMESTAMP` | Yes | `CURRENT_TIMESTAMP` | Reaction timestamp |

- **Indexes**: `PRIMARY KEY (id)`, `UNIQUE KEY (message_id, user_id, emoji)` (prevents duplicate reactions by same user), `KEY (message_id)`

---

### 4. `announcement` Table
Platform-wide notices dispatched from the Secret Admin Dashboard (`/secret-admin-portal`). These are surfaced in real-time to users logging in or entering room codes.

| Column | Data Type | Nullable | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT(11)` | No | Auto Increment | Primary key |
| `title` | `VARCHAR(200)`| No | None | Heading of announcement |
| `message` | `TEXT` | No | None | Announcement details |
| `type` | `VARCHAR(50)` | Yes | `'info'` | Category: `info`, `warning`, `alert`, `success` |
| `is_active` | `TINYINT(1)` | Yes | `1` | Visibility toggle (1 = visible, 0 = archived) |
| `created_at` | `TIMESTAMP` | Yes | `CURRENT_TIMESTAMP` | Creation timestamp |

---

## 🛠️ Setup Methods

### Method A: MySQL Command Line (CLI)
1. Open terminal or command prompt.
2. Connect to MySQL:
   ```bash
   mysql -u root -p
   ```
3. Enter your password when prompted.
4. Run the script directly or load it from a file:
   ```sql
   source /path/to/schema.sql;
   ```
   *(Or paste the [Quick Start SQL Script](#-quick-start-one-click-sql-script) directly into the prompt)*.

---

### Method B: phpMyAdmin / XAMPP / WAMP
1. Start Apache and MySQL modules in your XAMPP or WAMP Control Panel.
2. Navigate to `http://localhost/phpmyadmin` in your browser.
3. Click on the **SQL** tab at the top.
4. Paste the SQL script from [Quick Start](#-quick-start-one-click-sql-script).
5. Click **Go**. The `chatbox` database and all 4 tables will be created automatically.

---

### Method C: MySQL Workbench
1. Open MySQL Workbench and open your local connection.
2. Press `Ctrl + T` to open a new SQL query tab.
3. Paste the [Quick Start SQL Script](#-quick-start-one-click-sql-script).
4. Click the yellow lightning bolt icon (`Execute`) to run.
5. In the left *Schemas* panel, right-click and click **Refresh All** to verify `chatbox`.

---

### Method D: Docker Container
To run MySQL in an isolated Docker container with automated database initialization:

```bash
docker run -d \
  --name chatbox-mysql \
  -e MYSQL_ROOT_PASSWORD=rootpassword \
  -e MYSQL_DATABASE=chatbox \
  -p 3306:3306 \
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

---

## 🔒 Environment Configuration (`.env`)

Configure the database credentials in `server/.env`:

```env
# Server Port
PORT=8000

# Database Settings
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=chatbox

# CORS & Client Origin
CLIENT_ORIGIN=http://localhost:5173

# Admin Secret Dashboard Password
ADMIN_PASSWORD=admin123
```

---

## 🧠 Architectural Design Principles

### In-Memory Arcade Game States
- All 7 arcade games (**Minesweeper, Chess, Snake, Tetris, Sudoku, Connect 4, Tic-Tac-Toe**) execute **100% In-Memory** on the server & client via Socket.io.
- **Why?** Rapid moves (Snake 40ms updates, Tetris piece drops, live duel races) would introduce unacceptable disk I/O bottlenecks and database bloat if persisted to disk. Game states are ephemeral by design.

### Ephemeral Server Messages
- Server notifications (e.g. *"Player joined room"*, *"Server rebooting in 10 minutes"*) carry `isSystem: true` and are **NEVER** inserted into the MySQL database.
- This prevents cluttering chat logs while ensuring instant delivery over WebSockets.

### Smart In-Memory Fallback Engine
- The backend features a seamless fallback engine (`MemoryDatabase` in `server/database/db.js`).
- If MySQL is stopped or experiencing maintenance, the server automatically routes queries to high-speed in-memory maps without crashing or dropping active client connections.

---

## 🔍 Helpful Administrative SQL Queries

### List Most Active Rooms
```sql
SELECT room_code, COUNT(*) AS total_messages, MAX(timestamp) AS last_active
FROM message
GROUP BY room_code
ORDER BY total_messages DESC;
```

### Search Messages by Keyword
```sql
SELECT m.id, u.name AS sender, m.room_code, m.msg, m.timestamp
FROM message m
LEFT JOIN user u ON m.user_id = u.id
WHERE m.msg LIKE '%keyword%'
ORDER BY m.id DESC;
```

### Clean Up Inactive Room Messages
```sql
-- Remove all messages from a specific test or temporary room
DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE room_code = 9999);
DELETE FROM message WHERE room_code = 9999;
```

---

## 💾 Backup & Restore (`mysqldump`)

### Create a Backup
```bash
mysqldump -u root -p chatbox > chatbox_backup.sql
```

### Restore from Backup
```bash
mysql -u root -p chatbox < chatbox_backup.sql
```
