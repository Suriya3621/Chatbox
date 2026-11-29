const { io: Client } = require("socket.io-client");
const http = require("http");
const { server } = require("./server");
const db = require("./database/db");
const config = require("./database/config");

const PORT = config.port || 8000;
const SERVER_URL = `http://localhost:${PORT}`;

function makeRequest(method, path, body = null, cookie = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, SERVER_URL);
    const headers = {
      "Content-Type": "application/json",
    };
    if (cookie) {
      headers["Cookie"] = cookie;
    }

    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: headers,
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        const setCookieHeaders = res.headers["set-cookie"] || [];
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed, cookies: setCookieHeaders });
        } catch {
          resolve({ status: res.statusCode, body: data, cookies: setCookieHeaders });
        }
      });
    });

    req.on("error", reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function startServerIfNeeded() {
  return new Promise((resolve, reject) => {
    server.listen(PORT, async () => {
      console.log(`Test server running at ${SERVER_URL}`);
      await db.testConnection();
      resolve(true);
    });

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.log(`Port ${PORT} is already in use, testing against active server...`);
        resolve(false);
      } else {
        reject(err);
      }
    });
  });
}

async function runTests() {
  console.log("=== Starting Enhanced Backend, Cookie, Delete & Server Message Tests ===\n");

  const serverStartedByTest = await startServerIfNeeded();

  try {
    // 1. Health check
    console.log("Test 1: Health check endpoint...");
    const healthRes = await makeRequest("GET", "/health");
    if (healthRes.status !== 200) throw new Error("Health check failed");
    console.log("✔ Health check passed!\n");

    // 2. Cookie Authentication & Session Test
    console.log("Test 2: User Login and Cookie Generation...");
    const testUserName = "u_ck_" + Math.floor(Math.random() * 10000);
    const loginRes = await makeRequest("POST", "/api/user/login", { name: testUserName });

    if (!loginRes.body.success || !loginRes.body.data.id) {
      throw new Error(`Login failed: ${JSON.stringify(loginRes)}`);
    }

    const user = loginRes.body.data;
    const cookies = loginRes.cookies;
    console.log(`✔ User logged in: ${user.name} (ID: ${user.id})`);
    console.log(`✔ Set-Cookie headers received: ${cookies.length} cookie(s)`);

    const hasUserIdCookie = cookies.some((c) => c.startsWith("userId="));
    const hasSessionCookie = cookies.some((c) => c.startsWith("chat_session="));
    if (!hasUserIdCookie || !hasSessionCookie) {
      throw new Error("Expected userId and chat_session cookies!");
    }

    // Verify session retrieval via cookie GET /api/user/me
    const cookieHeader = cookies.map((c) => c.split(";")[0]).join("; ");
    const meRes = await makeRequest("GET", "/api/user/me", null, cookieHeader);
    if (!meRes.body.success || meRes.body.data.id !== user.id) {
      throw new Error(`Failed to retrieve current user from cookie: ${JSON.stringify(meRes)}`);
    }
    console.log(`✔ GET /api/user/me successfully identified user '${meRes.body.data.name}' from cookie!\n`);

    // 3. Strict Requirement: Do NOT Insert Server Messages into Database
    console.log("Test 3: Server Message Verification (DO NOT insert server messages into DB)...");
    const roomCode = 9901;

    // Connect socket client
    const socket = Client(SERVER_URL, {
      extraHeaders: { Cookie: cookieHeader },
      reconnectionDelay: 0,
      forceNew: true,
    });

    await new Promise((resolve, reject) => {
      socket.on("connect", resolve);
      socket.on("connect_error", reject);
    });

    // Join room
    await new Promise((resolve) => {
      socket.emit("join_room", { roomCode, userId: user.id, userName: user.name }, resolve);
    });

    // Send a server message via socket
    const serverMsgText = "SYSTEM ANNOUNCEMENT: Server maintenance in 10 minutes!";
    const serverMsgReceivedPromise = new Promise((resolve) => {
      socket.once("receive_message", (data) => {
        console.log(`✔ Socket received broadcast: "${data.msg}" (isSystem: ${data.isSystem})`);
        resolve(data);
      });
    });

    await new Promise((resolve) => {
      socket.emit(
        "send_message",
        {
          roomCode,
          isServer: true,
          isSystem: true,
          msg: serverMsgText,
        },
        (ack) => {
          if (ack && ack.status === "ok") {
            console.log("✔ Server message acknowledged with isPersisted =", ack.isPersisted);
            resolve();
          }
        }
      );
    });

    await serverMsgReceivedPromise;

    // Verify in DB that the server message was NEVER inserted!
    const dbCheckRows = await db.query("SELECT * FROM message WHERE msg = ?", [serverMsgText]);
    if (dbCheckRows.length > 0) {
      throw new Error("VIOLATION: Server message was inserted into the database!");
    }
    console.log("✔ CONFIRMED: Server message was NOT inserted into the MySQL database!\n");

    // 4. Test User Message & Delete Message
    console.log("Test 4: User Message, Reply, Emoji Reaction and Deletion...");
    const userMsgText = "Original message to be replied to " + Date.now();
    let sentMsgId = null;

    await new Promise((resolve) => {
      socket.emit(
        "send_message",
        { roomCode, userId: user.id, msg: userMsgText },
        (ack) => {
          if (ack && ack.status === "ok") {
            sentMsgId = ack.data.id;
            console.log(`✔ User message stored in DB with ID: ${sentMsgId}`);
            resolve();
          }
        }
      );
    });

    // Test Replying / Quoting
    let replyMsgId = null;
    const replyPromise = new Promise((resolve) => {
      socket.once("receive_message", (data) => {
        if (data.reply_to_id === sentMsgId) {
          console.log(`✔ Received reply message quoting @${data.reply_to_user_name}: "${data.reply_to_msg}"`);
          resolve(data);
        }
      });
    });

    socket.emit("send_message", {
      roomCode,
      userId: user.id,
      msg: "This is a reply to the original message!",
      reply_to_id: sentMsgId,
    }, (ack) => {
      if (ack && ack.status === "ok") {
        replyMsgId = ack.data.id;
      }
    });

    await replyPromise;
    console.log("✔ Message Reply / Quoting verified successfully!");

    // Test Emoji Reaction
    const reactionPromise = new Promise((resolve) => {
      socket.once("reaction_updated", (data) => {
        if (data.messageId === sentMsgId && data.emoji === "🔥") {
          console.log(`✔ Received 'reaction_updated' broadcast for 🔥 (action: ${data.action}, count: ${data.reactions[0]?.count})`);
          resolve(data);
        }
      });
    });

    socket.emit("toggle_reaction", {
      messageId: sentMsgId,
      userId: user.id,
      emoji: "🔥",
      roomCode,
    });

    await reactionPromise;
    console.log("✔ Emoji Reaction toggling verified successfully!");

    // Verify it is in DB
    const beforeDelRows = await db.query("SELECT * FROM message WHERE id = ?", [sentMsgId]);
    if (beforeDelRows.length === 0) throw new Error("Message was not found in DB before delete test");

    // Delete message via REST DELETE /api/message/:id
    const deleteMsgPromise = new Promise((resolve) => {
      socket.once("message_deleted", (data) => {
        console.log(`✔ Socket received 'message_deleted' event for message ID ${data.messageId}`);
        resolve(data);
      });
    });

    const delRes = await makeRequest("DELETE", `/api/message/${sentMsgId}`);
    if (!delRes.body.success) throw new Error("Delete message request failed");
    console.log(`✔ REST DELETE /api/message/${sentMsgId} returned success`);

    await deleteMsgPromise;

    // Verify deleted from DB
    const afterDelRows = await db.query("SELECT * FROM message WHERE id = ?", [sentMsgId]);
    if (afterDelRows.length !== 0) throw new Error("Message still exists in database after delete!");
    console.log("✔ CONFIRMED: Message successfully deleted from MySQL database!\n");

    // 5. Test Delete User & Cascade Message Deletion
    console.log("Test 5: Delete User and verify messages are DELETED...");
    // Create a temporary user with a message
    const tempUserName = "u_del_" + Math.floor(Math.random() * 10000);
    const tempUserRes = await makeRequest("POST", "/api/user/create", { name: tempUserName });
    const tempUser = tempUserRes.body.data;

    await db.query("INSERT INTO message (user_id, room_code, msg) VALUES (?, ?, ?)", [
      tempUser.id,
      roomCode,
      "Message belonging to user whose account is deleted",
    ]);

    const tempUserMsgBefore = await db.query("SELECT * FROM message WHERE user_id = ?", [tempUser.id]);
    if (tempUserMsgBefore.length === 0) throw new Error("Failed to insert message for temp user");

    // Delete the user via DELETE /api/user/:id
    const delUserRes = await makeRequest("DELETE", `/api/user/${tempUser.id}`);
    if (!delUserRes.body.success) throw new Error("Delete user failed");
    console.log(`✔ REST DELETE /api/user/${tempUser.id} returned success: ${delUserRes.body.message}`);

    // Verify user is gone
    const checkUser = await db.query("SELECT * FROM user WHERE id = ?", [tempUser.id]);
    if (checkUser.length !== 0) throw new Error("User was not deleted from DB!");

    // Verify user's messages are also DELETED
    const checkUserMsgs = await db.query("SELECT * FROM message WHERE user_id = ?", [tempUser.id]);
    if (checkUserMsgs.length !== 0) throw new Error("User messages were not deleted from DB!");
    console.log("✔ CONFIRMED: User was deleted from DB, and all their messages were safely DELETED!\n");

    // Clean up main test user so no test users remain in DB
    if (user && user.id) {
      await db.query("DELETE FROM message WHERE user_id = ?", [user.id]);
      await db.query("DELETE FROM reaction WHERE user_id = ?", [user.id]);
      await db.query("DELETE FROM user WHERE id = ?", [user.id]);
      console.log("✔ Test user cleaned up from database.");
    }

    // Clean up socket
    socket.disconnect();

    console.log("=========================================");
    console.log("🎉 ALL NEW TESTS PASSED SUCCESSFULLY! 🎉");
    console.log("=========================================\n");
  } finally {
    if (serverStartedByTest) {
      server.close();
    }
    await db.pool.end();
  }
}

runTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
