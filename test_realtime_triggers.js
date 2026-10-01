const io = require("socket.io-client");
const mongoose = require("mongoose");

const BASE_URL = "http://localhost:5000"; // Adjust to your local port
const USER1_ID = "65e000000000000000000001";
const USER2_ID = "65e000000000000000000002";
const CHAT_TOPIC_ID = "65c000000000000000000001";

const socket1 = io(BASE_URL, { query: { globalRoom: `globalRoom:${USER1_ID}` } });
const socket2 = io(BASE_URL, { query: { globalRoom: `globalRoom:${USER2_ID}` } });

socket1.on("connect", () => {
    console.log("User 1 connected");

    // Test Typing
    console.log("User 1 sending typing event...");
    socket1.emit("typing", { chatTopicId: CHAT_TOPIC_ID, senderId: USER1_ID, receiverId: USER2_ID });
});

socket2.on("connect", () => {
    console.log("User 2 connected");
});

socket2.on("typing", (data) => {
    console.log("User 2 received typing event:", data);
    if (data.senderId === USER1_ID) {
        console.log("✅ Typing event relayed successfully!");
    }
});

socket2.on("badgeCount", (data) => {
    console.log("User 2 received badgeCount update:", data);
});

setTimeout(() => {
    console.log("Closing connections...");
    socket1.disconnect();
    socket2.disconnect();
    process.exit(0);
}, 5000);
