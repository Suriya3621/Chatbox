const http = require("http");
const { io: Client } = require("socket.io-client");
const { server } = require("./server");
const db = require("./database/db");
const config = require("./database/config");

const PORT = config.port || 8000;
const SERVER_URL = `http://localhost:${PORT}`;

async function startServerIfNeeded() {
  return new Promise((resolve, reject) => {
    server.listen(PORT, async () => {
      console.log(`Test server running at ${SERVER_URL}`);
      await db.testConnection();
      resolve(true);
    });

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.log(`Port ${PORT} in use, using active server...`);
        resolve(false);
      } else {
        reject(err);
      }
    });
  });
}

function makeReq(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, SERVER_URL);
    const headers = { "Content-Type": "application/json" };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers,
    };
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runAdminTests() {
  console.log("=== Testing Secret Route Admin & Global Announcements ===\n");

  await startServerIfNeeded();

  // 1. Wrong Password Check
  console.log("Test 1: Admin login with invalid password...");
  const wrongRes = await makeReq("POST", "/api/admin/login", { password: "wrong_password_123" });
  if (wrongRes.status !== 401) throw new Error(`Expected 401, got ${wrongRes.status}`);
  console.log("✔ Rejected invalid password with 401 Unauthorized!\n");

  // 2. Correct Password
  console.log("Test 2: Admin login with correct password...");
  const loginRes = await makeReq("POST", "/api/admin/login", { password: "admin123" });
  if (loginRes.status !== 200 || !loginRes.body.token) {
    throw new Error(`Admin login failed: ${JSON.stringify(loginRes)}`);
  }
  const token = loginRes.body.token;
  console.log("✔ Admin login successful, token received!\n");

  // 3. Admin stats & live monitor
  console.log("Test 3: Fetch admin dashboard stats...");
  const statsRes = await makeReq("GET", "/api/admin/stats", null, token);
  if (statsRes.status !== 200 || !statsRes.body.success) {
    throw new Error(`Stats fetch failed: ${JSON.stringify(statsRes)}`);
  }
  console.log(`✔ Stats received: ${statsRes.body.data.liveUsersCount} live sockets, ${statsRes.body.data.totalDbUsers} total DB users, ${statsRes.body.data.allRooms.length} rooms.\n`);

  // 4. Socket listening for global announcements
  console.log("Test 4: Creating global announcement & socket broadcast...");
  const socket = Client(SERVER_URL, { reconnectionDelay: 0, forceNew: true });
  await new Promise((resolve) => socket.on("connect", resolve));

  const announcementText = "Scheduled platform upgrade at 11:00 PM UTC";
  const announcementReceivedPromise = new Promise((resolve) => {
    socket.on("global_announcement", (data) => {
      console.log(`✔ Socket received 'global_announcement' broadcast: "${data.title}" - "${data.message}"`);
      resolve(data);
    });
  });

  const createRes = await makeReq(
    "POST",
    "/api/admin/announcement",
    {
      title: "Maintenance Notice",
      message: announcementText,
      type: "warning",
      is_active: 1,
    },
    token
  );

  if (createRes.status !== 201 || !createRes.body.data?.id) {
    throw new Error(`Failed to create announcement: ${JSON.stringify(createRes)}`);
  }
  const announcementId = createRes.body.data.id;
  await announcementReceivedPromise;
  console.log("✔ Announcement broadcast verified!\n");

  // 5. Public active announcement endpoint
  console.log("Test 5: Public active announcement fetch (/api/announcement/active)...");
  const publicRes = await makeReq("GET", "/api/announcement/active");
  if (publicRes.status !== 200 || !publicRes.body.data || publicRes.body.data.id !== announcementId) {
    throw new Error(`Public announcement fetch failed: ${JSON.stringify(publicRes)}`);
  }
  console.log(`✔ Public endpoint successfully returned active announcement: "${publicRes.body.data.title}"!\n`);

  // 6. Delete announcement
  console.log("Test 6: Deleting announcement...");
  const delRes = await makeReq("DELETE", `/api/admin/announcement/${announcementId}`, null, token);
  if (delRes.status !== 200) throw new Error("Failed to delete announcement");
  console.log("✔ Announcement cleaned up successfully!\n");

  socket.disconnect();

  // 7. Test Admin Live Socket Push Stream (Zero Refresh)
  console.log("Test 7: Admin Live Socket Push Stream (Zero Refresh)...");
  const adminLiveSocket = Client(SERVER_URL, { transports: ["websocket"] });
  await new Promise((resolve) => adminLiveSocket.on("connect", resolve));

  let liveStatsReceived = null;
  adminLiveSocket.on("admin_live_stats", (stats) => {
    liveStatsReceived = stats;
  });

  const ack = await new Promise((resolve) => {
    adminLiveSocket.emit("admin_subscribe", { token }, resolve);
  });
  if (ack?.status !== "ok") throw new Error("Admin socket subscription failed");

  // Create a regular user socket to test real-time presence push
  const testUserSocket = Client(SERVER_URL, { transports: ["websocket"] });
  await new Promise((resolve) => testUserSocket.on("connect", resolve));

  testUserSocket.emit("register_user", { userId: 888, userName: "StreamTester" });
  await new Promise((r) => setTimeout(r, 400));

  const userFoundInPush = liveStatsReceived?.liveUsers?.some((u) => u.userName === "StreamTester");
  if (!userFoundInPush) {
    throw new Error("Live user not detected in push stream");
  }
  console.log("✔ Live socket push received without refresh:", liveStatsReceived?.liveUsersCount, "live user(s)");

  testUserSocket.disconnect();
  await new Promise((r) => setTimeout(r, 400));
  adminLiveSocket.disconnect();
  console.log("✔ Admin live socket push stream verified successfully!\n");

  console.log("==========================================");
  console.log("🎉 ALL ADMIN & ANNOUNCEMENT TESTS PASSED! 🎉");
  console.log("==========================================");
  process.exit(0);
}

runAdminTests().catch((err) => {
  console.error("❌ Admin tests failed:", err);
  process.exit(1);
});
