# ⚡ Chatbox: Real-Time Chat & Arcade Gaming Platform

> A high-performance, mobile-responsive web platform combining **low-latency real-time chat rooms**, a **Secret Admin Dashboard with live socket streams**, and an **Arcade Gaming Hub** featuring 11 games with a universal **Level 1 to 10** difficulty engine.

---

## 🌟 Key Highlights & Features

### 💬 1. Real-Time Chat & Room System
- **Ephemeral & Persistent Rooms**: Join or create rooms instantly via room codes (e.g., `1001`, `9901`).
- **Seamless Session Continuity**: Cookie-based user identification preserves credentials across browser refreshes and reconnects.
- **Message Quoting & Thread Replies**: Quote any previous message directly with clickable references.
- **Pinned Messages**: Pin important announcements or tactical discussions to the top of the room.
- **Live Emoji Reactions**: Toggle animated emoji reactions (👍, ❤️, 🔥, 🚀, 💡, 👏) in real-time.
- **In-Room Search**: Filter message history instantly by keyword.
- **Sound Synthesis (SFX)**: Web Audio API sound synthesis for outgoing/incoming messages, joins, and reactions.

---

### 🛡️ 2. Secret Admin Portal (`/secret-admin-portal`)
- **Secure Access Control**: Protected by an administrative security password verified through signed session tokens.
- **Live Zero-Refresh Socket Stream**: Online users, live socket counters, and active rooms update in real-time via dedicated admin WebSocket channels without requiring manual page reloads.
- **Platform Announcement Broadcaster**:
  - Broadcast system-wide announcements categorized by `info`, `warning`, `alert`, or `event`.
  - Announcements are surfaced live to users on the Login and Room Join screens.
- **Room & User Oversight**: Inspect message volumes, active participants, and room states.

---

### 🕹️ 3. Arcade Hub with Universal Level 1 to 10 System
All games run **100% In-Memory** over WebSockets for zero latency, instant response times, and zero disk overhead.

| Game | Levels | Key Features |
| :--- | :--- | :--- |
| **💣 Minesweeper** | **1 – 10** | **100% First-Click Safe**, recursive flood-fill for empty pockets, mobile 🚩 flag toggle switch, live mine counter, stopwatch, and win confetti. |
| **♟️ Chess** | **1 – 10** | Full chess rules via `chess.js` (castling, en passant, pawn promotion), AI minimax search depth scaling, blunder rate controls, board rotation, and legal move indicators. |
| **🐍 Snake** | **1 – 10** | Dynamic speeds from 160ms (Chill) down to 42ms (Hyperspace) with 1.0x to 5.0x score multipliers, collision detection, and mobile on-screen D-pad. |
| **🧱 Tetris** | **1 – 10** | Gravity rates from 850ms down to 75ms with score multipliers, ghost piece projection, soft/hard drop, and line clear audio/visual effects. |
| **🔢 Sudoku** | **1 – 10** | Procedural puzzle generator scaling from 52 clues (Novice) down to 22 clues (Diabolical), pencil note-taking mode, mistake counter, and hint assistance. |
| **🔴 Connect 4** | **1 – 10** | Lookahead tactical AI scaling from casual blunders up to strategic blocking, center-column control, and victory line highlights. |
| **❌ Tic-Tac-Toe** | **1 – 10** | Minimax AI scaling from beginner blunders up to 100% mathematically unbeatable play. |
| **🔥 2048** | 4×4 / 5×5 / 6×6 | Swipe or arrow-key slide-and-merge, 20-step undo, win celebration, best score saved per board size. |
| **🧠 Memory Match** | **1 – 10** | 3 → 20 emoji pairs, 3D card flips, shrinking peek time, fewest-moves record saved per level. |
| **🧱 Breakout** | **1 – 10** | Canvas arcade with angle-based paddle bounces, shrinking paddle, faster ball, 3 lives, touch-drag control. |
| **🎵 Neon Echo** | **1 – 10** | Simon-style pattern memory with synthesized tones, keyboard (Q W A S) + touch support. |

---

### 🎨 4. Design & Mobile Ergonomics
- **Multiple Visual Themes**: Switch between **13 themes** (Cyber Violet, Matrix Emerald, Crimson Dusk, Abyssal Cyan, Royal Purple, OLED Stealth, Solar Gold, Lava Flow, Sakura Bloom, Arctic Ice, Toxic Lime, Midnight Blue, Mocha Latte). Each theme re-tints the whole app, including games.
- **Touch Ergonomics**: All interactive elements utilize `touch-action: manipulation` and responsive scaling.
- **Full-Screen Arcade View**: Toggle non-scrolling, distraction-free gaming on both mobile devices and desktop monitors.

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: React 19 + Vite 8
- **Styling**: Tailwind CSS v4 + PostCSS
- **Animations**: Framer Motion & GSAP
- **Real-Time Client**: Socket.io Client
- **Chess Engine**: `chess.js`
- **Markdown & Highlighting**: `react-markdown`, `remark-gfm`, `rehype-highlight`, `highlight.js`
- **Icons & Effects**: `react-icons`, `canvas-confetti`, `react-hot-toast`

### Backend
- **Runtime**: Node.js & Express 5
- **WebSockets**: Socket.io 4 (multiplexed rooms, admin event channels)
- **Database**: MySQL2 (with connection pooling)
- **Fallback Engine**: Automatic In-Memory DB engine (keeps app operational if MySQL is offline)
- **Security & Middleware**: `helmet`, `express-rate-limit`, `cookie-parser`, `cors`

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18.0.0 or higher)
- **npm** (v9.0.0 or higher)
- **MySQL Server** (v8.0+ or MariaDB 10.3+) — *Optional: Backend includes an automatic in-memory fallback engine if MySQL is not running!*

---

### 1. Database Setup
Follow the complete instructions in **[`DATABASE.md`](DATABASE.md)** or run the one-click SQL script in your MySQL client:

```sql
CREATE DATABASE IF NOT EXISTS `chatbox` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

### 2. Backend Setup
1. Open a terminal in the `server` directory:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure environment variables in `server/.env` (or copy from `.env.example`):
   ```env
   PORT=8000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=chatbox
   CLIENT_ORIGIN=http://localhost:5173
   ADMIN_PASSWORD=admin123
   ```
4. Start the server:
   ```bash
   # Development mode with hot-reload:
   npm run dev

   # Production mode:
   npm start
   ```

---

### 3. Frontend Setup
1. Open a new terminal in the `client` directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

### 4. Running Automated Tests
The repository includes an extensive test suite verifying database queries, cookie sessions, message deletions, and real-time socket events:

```bash
cd server
npm test
```

---

## 📂 Project Architecture

```
Chatbox/
├── .gitignore                    # Root Git ignore rules
├── README.md                     # Project documentation & guide
├── DATABASE.md                   # Complete database setup & SQL schema
│
├── client/                       # React 19 + Vite Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── games/            # Arcade game implementations (100% In-Memory)
│   │   │   │   ├── MinesweeperGame.jsx  # Minesweeper (Levels 1-10, Safe Click)
│   │   │   │   ├── ChessGame.jsx        # Chess with chess.js & AI Minimax
│   │   │   │   ├── SnakeGame.jsx        # Snake (Levels 1-10)
│   │   │   │   ├── TetrisGame.jsx       # Tetris (Levels 1-10)
│   │   │   │   ├── SudokuGame.jsx       # Sudoku (Levels 1-10 procedural)
│   │   │   │   ├── ConnectFour.jsx      # Connect 4 (Levels 1-10)
│   │   │   │   ├── TicTacToe.jsx        # Tic-Tac-Toe (Levels 1-10)
│   │   │   │   └── ChallengeManager.jsx # Duel invitations & matches
│   │   │   ├── Header.jsx        # App header & status indicators
│   │   │   ├── ChatRoom.jsx      # Main room chat interface
│   │   │   ├── MessageItem.jsx   # Message rendering, replies, reactions
│   │   │   └── ThemeSelector.jsx # Visual theme switcher
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx     # User entry & announcement banner
│   │   │   ├── RoomJoinPage.jsx  # Room code selection & active alerts
│   │   │   ├── GamesPage.jsx     # Arcade hub, rule directory & arena
│   │   │   └── AdminPortal.jsx   # Secret Admin Dashboard
│   │   ├── context/
│   │   │   └── ChatContext.jsx   # Global state, theme & socket context
│   │   └── utils/
│   │       └── soundEffects.js   # Web Audio API sound synthesizer
│   ├── package.json
│   └── vite.config.js
│
└── server/                       # Node.js + Express + Socket.io Backend
    ├── database/
    │   ├── config.js             # MySQL connection pool settings
    │   └── db.js                 # Schema initializer & in-memory fallback
    ├── controllers/
    │   ├── messageController.js  # Message queries & deletions
    │   ├── userController.js     # User identity & cookies
    │   └── adminController.js    # Admin authentication & stats
    ├── routes/                   # REST API routes
    ├── socket/                   # WebSocket handlers & duel rooms
    ├── server.js                 # Express server & socket orchestrator
    ├── test-socket.js            # Socket integration test runner
    ├── test-admin.js             # Admin endpoint & socket push tests
    └── package.json
```

---

## 📡 REST API & Socket Reference

### REST Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health status check |
| `POST` | `/api/user/login` | Log in user and issue signed session cookie |
| `GET` | `/api/user/me` | Retrieve authenticated user profile from cookie |
| `DELETE` | `/api/user/:id` | Delete user and cleanup messages |
| `GET` | `/api/message/room/:code` | Fetch message history for room |
| `DELETE` | `/api/message/:id` | Delete specific message |
| `POST` | `/api/admin/login` | Secret admin portal authentication |
| `GET` | `/api/admin/stats` | Retrieve platform counts (rooms, users, sockets) |
| `GET` | `/api/announcement/active` | Public active broadcast notice |
| `POST` | `/api/announcement` | Create new system-wide announcement |

### Key Socket Events

| Event Name | Direction | Payload Description |
| :--- | :--- | :--- |
| `join_room` | Client ➔ Server | `{ roomCode, userId, userName }` |
| `send_message` | Client ➔ Server | `{ roomCode, msg, replyToId }` |
| `receive_message`| Server ➔ Client | Full message object with author details |
| `toggle_reaction`| Client ➔ Server | `{ messageId, emoji }` |
| `reaction_updated`| Server ➔ Client | `{ messageId, emoji, action, count }` |
| `game_action` | Client ➔ Server | In-memory game move / state sync |
| `game_update` | Server ➔ Client | Broadcast game update to duel players |
| `admin_subscribe`| Client ➔ Server | Subscribe to live zero-refresh stats push |
| `admin_live_stats`| Server ➔ Client | Real-time push of active sockets & rooms |
| `global_announcement`| Server ➔ Client | System-wide broadcast banner update |

---

## 🛡️ Security & Performance Best Practices
- **Helmet Security**: HTTP response headers hardened with `helmet`.
- **DDoS / Rate Limiting**: REST endpoints protected by `express-rate-limit`.
- **Zero-Persist System Events**: Server maintenance messages do not touch the MySQL database.
- **In-Memory Arcade State**: Ephemeral game duels avoid disk write amplification.
- **Fallback Resilience**: The server never crashes if MySQL is briefly down; it gracefully falls back to an internal memory store.

---

## 📄 License
ISC License. Built with passion for responsive real-time web applications.


---

## ☁️ Deploying the client on Netlify

`client/netlify.toml` is the only Netlify config (nothing at the repo root).

1. New site from Git → set **Base directory** to `client` (build/publish come from the toml).
2. Add env var **`VITE_SERVER_URL`** = your deployed backend URL (e.g. `https://chatbox-api.example.com`).
3. On the backend set `NODE_ENV=production` so session cookies use `SameSite=None; Secure` (required for a different-origin client) and serve it over HTTPS.

The toml also adds the SPA fallback (`/room/...`, `/games/...`, `/admin` survive refresh), security headers and long-lived caching for hashed assets. Netlify can't host the Socket.io/MySQL server — deploy that on Render, Railway, Fly.io, a VPS, etc.

---

## 🐘 Using Supabase (Postgres) instead of MySQL

1. Supabase dashboard → **Connect** → copy the **Session pooler** connection string (works over IPv4).
2. Put it in `server/.env` (never commit it):
   ```env
   DATABASE_URL=postgresql://postgres.<project-ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
   DB_STRICT=true
   ```
3. `cd server && npm install && npm start` — tables are created automatically (or paste `supabase/schema.sql` into the SQL Editor).

When `DATABASE_URL` is set it replaces the MySQL settings; leave it empty to keep using MySQL. `DB_STRICT=true` makes the server fail loudly instead of silently dropping to the in-memory fallback. On Render/Railway/etc., set `DATABASE_URL`, `NODE_ENV=production`, `CLIENT_ORIGIN` and `ADMIN_PASSWORD` as environment variables.
