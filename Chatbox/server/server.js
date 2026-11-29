const express = require("express");
const http = require("http");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { Server } = require("socket.io");

const config = require("./database/config");
const db = require("./database/db");
const { initSocket } = require("./socket/socketHandler");

// Routers
const userRouter = require("./routes/userRoute");
const messageRouter = require("./routes/messageRoute");
const adminRouter = require("./routes/adminRoute");
const { getActiveAnnouncement } = require("./controllers/admin");

const app = express();
const server = http.createServer(app);

// Behind Netlify/Render/Railway/etc. proxies: required for Secure cookies & correct client IPs
app.set("trust proxy", 1);

// Configure Socket.IO with CORS & Credentials for Cookies
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => callback(null, true),
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// Attach io instance to express app for controllers
app.set("io", io);

// Initialize socket event handlers
initSocket(io);

// ───── Security Middleware (Helmet) ─────
app.use(
  helmet({
    contentSecurityPolicy: false, // Ensure local Vite development & WebSockets are never blocked
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false,
  })
);

// ───── Security Rate Limiters ─────
// General API rate limiter (15 min window, up to 1200 requests)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP address, please try again in a few minutes.",
  },
});
app.use("/api/", generalLimiter);

// Stricter limiter on sensitive authentication routes to prevent brute-force attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication requests, please try again in 15 minutes.",
  },
});
app.use("/api/admin/login", authLimiter);
app.use("/api/user/login", authLimiter);

// Middlewares
app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use("/api/user", userRouter);
app.use("/api/users", userRouter);
app.use("/api/message", messageRouter);
app.use("/api/messages", messageRouter);
app.use("/api/admin", adminRouter);
app.get("/api/announcement/active", getActiveAnnouncement);

// Health check / root endpoint
app.get("/", async (req, res) => {
  try {
    const rows = await db.query("SELECT id, name FROM user LIMIT 10");
    res.json({
      success: true,
      message: "Chatbox Server is running with Socket.IO integration 🚀",
      cookiesReceived: req.cookies || {},
      data: rows,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Server is running, but database connection encountered an issue",
      error: err.message,
    });
  }
});

app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: db.getDatabaseStatus(),
  });
});

// Error handler middleware
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

// Start server if run directly
const port = config.port || 8000;
if (require.main === module) {
  server.listen(port, "0.0.0.0", async () => {
    const os = require("os");
    const nets = os.networkInterfaces();
    let lanIp = null;
    for (const ifaces of Object.values(nets)) {
      for (const iface of ifaces || []) {
        if (iface.family === "IPv4" && !iface.internal) {
          lanIp = iface.address;
          break;
        }
      }
      if (lanIp) break;
    }
    console.log(`Server listening at http://localhost:${port}${lanIp ? ` (LAN: http://${lanIp}:${port})` : ""} 🚀`);
    await db.testConnection();
  });
}

module.exports = { app, server, io };
