const { io } = require("socket.io-client");

const SERVER_URL = "http://localhost:5000"; // Adjust if necessary
const TEST_USER_ID = "660d5b5b5b5b5b5b5b5b5b5b"; // A valid-looking MongoDB ID

console.log("--- Socket Stability Verification ---");

// 1. Connect WITHOUT query params (Simulating cache clear / cold start)
console.log("[1] Connecting without userId...");
const socket = io(SERVER_URL);

socket.on("connect", () => {
    console.log("[PASS] Connected to server.");

    // 2. Register User
    console.log(`[2] Emitting 'join' event for userId: ${TEST_USER_ID}...`);
    socket.emit("join", { userId: TEST_USER_ID });
});

// 3. Listen for Badge Count (Should be triggered immediately upon join)
socket.on("badgeCount", (data) => {
    console.log("[PASS] Received 'badgeCount' event immediately after joining!");
    console.log("Data:", data);

    if (data.hasOwnProperty('totalUnreadMessages') && data.hasOwnProperty('totalPendingRequests')) {
        console.log("[SUCCESS] Socket stability fix verified (Room join + Initial sync working).");
        process.exit(0);
    } else {
        console.error("[FAIL] Received malformed badgeCount data.");
        process.exit(1);
    }
});

// Timeout handled
setTimeout(() => {
    console.error("[FAIL] Timeout: Did not receive badgeCount event. The room join might have failed.");
    process.exit(1);
}, 8000);
