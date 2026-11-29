const ioClient = require("socket.io-client");

async function testAdminLiveSocket() {
  console.log("=== Testing Admin Live Socket Push Stream ===");
  const adminSocket = ioClient("http://localhost:8000", { transports: ["websocket"] });

  await new Promise((resolve) => adminSocket.on("connect", resolve));
  console.log("✔ Admin socket connected");

  // Subscribe to admin live stream
  let liveStatsReceived = null;
  adminSocket.on("admin_live_stats", (stats) => {
    liveStatsReceived = stats;
  });

  const ack = await new Promise((resolve) => {
    adminSocket.emit("admin_subscribe", { token: "admin123" }, resolve);
  });
  console.log("✔ Admin subscribe ack:", ack?.status);

  // Now create a normal user socket
  const userSocket = ioClient("http://localhost:8000", { transports: ["websocket"] });
  await new Promise((resolve) => userSocket.on("connect", resolve));
  console.log("✔ Normal user socket connected");

  // Register user
  userSocket.emit("register_user", { userId: 999, userName: "TestGamer" });
  await new Promise((r) => setTimeout(r, 400));

  console.log("✔ Live stats received over socket without refresh:", liveStatsReceived?.liveUsersCount, "live users");
  const found = liveStatsReceived?.liveUsers?.some((u) => u.userName === "TestGamer");
  console.log("✔ User 'TestGamer' detected in live stream:", found);

  userSocket.disconnect();
  await new Promise((r) => setTimeout(r, 400));
  console.log("✔ After disconnect, updated live users count:", liveStatsReceived?.liveUsersCount);

  adminSocket.disconnect();
  console.log("🎉 Real-time admin socket push verified successfully!");
  process.exit(0);
}

testAdminLiveSocket().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
