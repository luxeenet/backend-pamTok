const axios = require("axios");
require("dotenv").config();

const userId = "697b7be3ee3dd2e836f23292"; // From user's logs
const secretKey = process.env.secretKey;
const port = process.env.PORT || 5000;
const baseUrl = `http://localhost:${port}/client/chat/getBadgeCounts`;

async function testEndpoint() {
    try {
        console.log(`Testing endpoint: ${baseUrl}?userId=${userId}`);
        const response = await axios.get(baseUrl, {
            params: {
                userId: userId,
                key: secretKey
            }
        });

        console.log("Response Status:", response.status);
        console.log("Response Data:", JSON.stringify(response.data, null, 2));

        if (response.data.status === true &&
            response.data.unreadChatCount !== undefined &&
            response.data.unreadMessageRequestCount !== undefined &&
            response.data.totalBadgeCount !== undefined) {
            console.log("✅ getBadgeCounts verification successful!");
            console.log(`Unread Chats: ${response.data.unreadChatCount}`);
            console.log(`Unread Requests: ${response.data.unreadMessageRequestCount}`);
            console.log(`Total Badge Count: ${response.data.totalBadgeCount}`);
        } else {
            console.log("❌ getBadgeCounts verification failed: Invalid response format.");
        }
    } catch (error) {
        if (error.response) {
            console.error("❌ getBadgeCounts verification failed:", error.response.status, error.response.data);
        } else {
            console.error("❌ getBadgeCounts verification failed:", error.message);
        }
    }
}

testEndpoint();
