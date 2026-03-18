const { io } = require("socket.io-client");

const SERVER_URL = "http://localhost:5000"; // Adjust to your server URL
const liveHistoryId = "test_live_session_123";

// 1. Host joins
console.log("Connecting Host...");
const hostSocket = io(SERVER_URL, {
    query: { globalRoom: "globalRoom:host_123" }
});

hostSocket.on("connect", () => {
    console.log("Host connected. Joining live...");
    hostSocket.emit("join-live", { liveHistoryId, role: "host" });
});

hostSocket.on("user-connected", (data) => {
    const viewerSocketId = data.socketId || data;
    console.log(`Host received user-connected! Viewer ID: ${viewerSocketId}`);
    console.log("SUCCESS: Signaling mechanism is working.");

    // Test WebRTC offer routing
    hostSocket.emit("webrtc-offer", { sdp: "dummy_offer", to: viewerSocketId });
});

// 2. Viewer joins
setTimeout(() => {
    console.log("Connecting Viewer...");
    const viewerSocket = io(SERVER_URL, {
        query: { globalRoom: "globalRoom:viewer_456" }
    });

    viewerSocket.on("connect", () => {
        console.log("Viewer connected. Joining live...");
        viewerSocket.emit("join-live", { liveHistoryId, role: "viewer" });
    });

    viewerSocket.on("webrtc-offer", (data) => {
        console.log(`Viewer received webrtc-offer from ${data.from}`);
        console.log("SUCCESS: WebRTC signaling event routed correctly.");
        process.exit(0);
    });
}, 2000);

// Timeout if it takes too long
setTimeout(() => {
    console.error("Test timed out.");
    process.exit(1);
}, 10000);
