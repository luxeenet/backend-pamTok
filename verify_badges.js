const mongoose = require("mongoose");
const User = require("./models/user.model");
const Chat = require("./models/chat.model");
const ChatTopic = require("./models/chatTopic.model");
const ChatRequestTopic = require("./models/chatRequestTopic.model");
const ChatRequest = require("./models/chatRequest.model");
require("dotenv").config();

async function verify() {
    try {
        await mongoose.connect(process.env.MongoDb_Connection_String, { useNewUrlParser: true, useUnifiedTopology: true });
        console.log("Connected to MongoDB");

        // 1. Create dummy users
        const userA = new User({ name: "User A", userName: "usera", email: "usera@test.com" });
        const userB = new User({ name: "User B", userName: "userb", email: "userb@test.com" });
        await Promise.all([userA.save(), userB.save()]);
        console.log("Users created");

        // 2. Simulate a message request from A to B
        const requestTopic = new ChatRequestTopic({ senderUserId: userA._id, receiverUserId: userB._id, status: 1 });
        const request = new ChatRequest({ chatRequestTopicId: requestTopic._id, senderUserId: userA._id, message: "Hello B!" });
        await Promise.all([requestTopic.save(), request.save()]);
        console.log("Message request created");

        // 3. Simulate an accepted chat from A to B with an unread message
        const chatTopic = new ChatTopic({ senderUserId: userA._id, receiverUserId: userB._id, isAccepted: true });
        const chat = new Chat({ chatTopicId: chatTopic._id, senderUserId: userA._id, message: "Accepted and unread", isRead: false });
        await Promise.all([chatTopic.save(), chat.save()]);
        console.log("Accepted chat with unread message created");

        // 4. Test logic manually (simulating controller logic)
        const [unreadMessageRequestCount, chatTopics] = await Promise.all([
            ChatRequestTopic.countDocuments({ status: 1, receiverUserId: userB._id }),
            ChatTopic.find({
                $or: [
                    { senderUserId: userB._id, isDeletedBySender: false },
                    { receiverUserId: userB._id, isDeletedByReceiver: false },
                ],
                isAccepted: true,
            }),
        ]);

        const unreadChatCount = await Chat.countDocuments({
            chatTopicId: { $in: chatTopics.map((topic) => topic._id) },
            senderUserId: { $ne: userB._id },
            isRead: false,
        });

        console.log("Verification Results for User B:");
        console.log("Unread Chat Count (Expected 1):", unreadChatCount);
        console.log("Unread Message Request Count (Expected 1):", unreadMessageRequestCount);

        if (unreadChatCount === 1 && unreadMessageRequestCount === 1) {
            console.log("✅ Verification Successful!");
        } else {
            console.log("❌ Verification Failed!");
        }

        // Cleanup
        await Promise.all([
            User.deleteOne({ _id: userA._id }),
            User.deleteOne({ _id: userB._id }),
            ChatRequestTopic.deleteOne({ _id: requestTopic._id }),
            ChatRequest.deleteOne({ _id: request._id }),
            ChatTopic.deleteOne({ _id: chatTopic._id }),
            Chat.deleteOne({ _id: chat._id }),
        ]);
        console.log("Cleanup done");

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

verify();
