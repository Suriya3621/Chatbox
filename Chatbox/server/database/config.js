require("dotenv").config();

const hasDevFlag = process.argv.includes("--dev");
const hasProdFlag = process.argv.includes("--prod");

// Mode resolution:
// - `npm run dev` (--dev) or NODE_ENV=development -> Local MySQL
// - `npm run prod` (--prod) or NODE_ENV=production -> Supabase PostgreSQL
const mode = hasProdFlag
  ? "prod"
  : hasDevFlag
  ? "dev"
  : process.env.NODE_ENV === "production"
  ? "prod"
  : process.env.NODE_ENV === "development"
  ? "dev"
  : process.env.DATABASE_URL
  ? "prod"
  : "dev";

const isProd = mode === "prod";
const isLocalHost =
  process.env.DB_HOST &&
  !process.env.DB_HOST.includes("supabase.co") &&
  Number(process.env.DB_PORT) !== 5432;

const config = {
  mode,
  isProd,
  // In dev mode, ignore DATABASE_URL so db.js uses local MySQL.
  // In prod mode, use Supabase DATABASE_URL.
  databaseUrl: isProd ? process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL || "" : "",
  strictDb: isProd ? process.env.DB_STRICT !== "false" : process.env.LOCAL_DB_STRICT === "true",
  db: {
    host: process.env.LOCAL_DB_HOST || (isLocalHost ? process.env.DB_HOST : "127.0.0.1"),
    port: Number(process.env.LOCAL_DB_PORT) || (isLocalHost ? Number(process.env.DB_PORT) : 3306),
    user: process.env.LOCAL_DB_USER || (isLocalHost ? process.env.DB_USER : "root"),
    password:
      process.env.LOCAL_DB_PASSWORD !== undefined
        ? process.env.LOCAL_DB_PASSWORD
        : isLocalHost
        ? process.env.DB_PASSWORD || ""
        : "",
    database: process.env.LOCAL_DB_NAME || (isLocalHost ? process.env.DB_NAME : "chatbox"),
  },
  port: Number(process.env.PORT) || 8000,
  clientOrigin: process.env.CLIENT_ORIGIN || "*",
  adminPassword: process.env.ADMIN_PASSWORD || "admin123",
  listPerPage: 100,
};

console.log(
  `[Database] Mode: ${isProd ? "PROD (Supabase PostgreSQL)" : "DEV (Local MySQL)"}`
);

module.exports = config;
