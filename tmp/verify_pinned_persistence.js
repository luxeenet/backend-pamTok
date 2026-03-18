const { io } = require("socket.io-client");

const SERVER_URL = "http://localhost:5000"; // Adjust to your server URL
const liveHistoryId = "65db71e0b5ca4ff2b4ffc7c4"; // Use a valid-looking MongoDB ID

// 1. Host pins a message
console.log("Connecting Host...");
const hostSocket = io(SERVER_URL, {
    query: { globalRoom: "globalRoom:host_123" }
});

hostSocket.on("connect", () => {
    console.log("Host connected. Pinning message...");
    hostSocket.emit("pinnedMessage", JSON.stringify({
        liveHistoryId,
        messageId: "msg_123",
        text: "This is a persisted pinned message!",
        userName: "Host User",
        userImage: "https://example.com/image.png"
    }));

    // Start Viewer after pinning
    setTimeout(connectViewer, 2000);
});

function connectViewer() {
    console.log("Connecting Viewer...");
    const viewerSocket = io(SERVER_URL, {
        query: { globalRoom: "globalRoom:viewer_456" }
    });

    viewerSocket.on("connect", () => {
        console.log("Viewer connected. Joining live...");
        viewerSocket.emit("join-live", { liveHistoryId, role: "viewer" });
    });

    viewerSocket.on("pinnedMessage", (data) => {
        console.log("Viewer received pinnedMessage event!");
        const msg = JSON.parse(data);
        if (msg.text === "This is a persisted pinned message!") {
            console.log("SUCCESS: Pinned message persisted and delivered to new viewer.");
            process.exit(0);
        } else {
            console.error("FAILURE: Received wrong pinned message data:", msg);
            process.exit(1);
        }
    });
}

// Timeout if it takes too long
setTimeout(() => {
    console.error("Test timed out.");
    process.exit(1);
}, 15000);
