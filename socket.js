// ///import model
// const User = require("./models/user.model");
// const ChatTopic = require("./models/chatTopic.model");
// const Chat = require("./models/chat.model");
// const LiveUser = require("./models/liveUser.model");
// const LiveView = require("./models/liveView.model");
// const LiveHistory = require("./models/liveHistory.model");
// const History = require("./models/history.model");
// const FollowerFollowing = require("./models/followerFollowing.model");
// const ChatRequestTopic = require("./models/chatRequestTopic.model");
// const ChatRequest = require("./models/chatRequest.model");

// //private key
// const admin = require("./util/privateKey");

// //moment
// const moment = require("moment");

// //mongoose
// const mongoose = require("mongoose");

// //generateHistoryUniqueId
// const { generateHistoryUniqueId } = require("./util/generateHistoryUniqueId");

// io.on("connection", async (socket) => {
//   console.log("Socket Connection done Client ID: ", socket.id);
//   console.log("socket.connected:                 ", socket.connected);
//   console.log("Current rooms:", socket.rooms);
//   console.log("socket.handshake.query", socket.handshake.query);

//   const { globalRoom } = socket.handshake.query;
//   console.log("globalRoom", globalRoom);

//   const id = globalRoom && globalRoom.split(":")[1];
//   console.log("socket connected with userId:   ", id);

//   socket.join(globalRoom);

//   if (globalRoom) {
//     const user = await User.findById(id);
//     if (user) {
//       user.isOnline = true;
//       await user.save();
//     }
//   }




//   // // //chat
//   // socket.on("message", async (data) => {
//   //   console.log("data in message =====================================  ", data);

//   //   const parseData = JSON.parse(data);
//   //   console.log("parseData", parseData);

//   //   const [follow, chatTopic] = await Promise.all([
//   //     FollowerFollowing.findOne({ fromUserId: parseData?.senderUserId, toUserId: parseData?.receiverUserId }),
//   //     ChatTopic.findById(parseData?.chatTopicId).populate("senderUserId", "_id name userName image fcmToken isBlock").populate("receiverUserId", "_id name userName image fcmToken isBlock"),
//   //   ]);

//   //   if (!follow && !chatTopic.isAccepted) {
//   //     console.log("Users do not follow each other in message.");

//   //     let chatRequestTopic;
//   //     const foundChatTopic = await ChatRequestTopic.findOne({
//   //       $or: [
//   //         { $and: [{ senderUserId: parseData?.senderUserId }, { receiverUserId: parseData?.receiverUserId }] },
//   //         { $and: [{ senderUserId: parseData?.receiverUserId }, { receiverUserId: parseData?.senderUserId }] },
//   //       ],
//   //     });

//   //     chatRequestTopic = foundChatTopic;

//   //     if (!chatRequestTopic) {
//   //       chatRequestTopic = new ChatRequestTopic();

//   //       chatRequestTopic.senderUserId = parseData?.senderUserId;
//   //       chatRequestTopic.receiverUserId = parseData?.receiverUserId;
//   //     }

//   //     if (parseData?.messageType == 1) {
//   //       const messageRequest = new ChatRequest();

//   //       messageRequest.senderUserId = parseData?.senderUserId;
//   //       messageRequest.messageType = 1;
//   //       messageRequest.message = parseData?.message;
//   //       messageRequest.image = "";
//   //       messageRequest.chatRequestTopicId = chatRequestTopic._id;
//   //       messageRequest.date = new Date().toLocaleString();

//   //       chatRequestTopic.chatRequestId = messageRequest._id;

//   //       const chat = new Chat();
//   //       chat.senderUserId = messageRequest.senderUserId;
//   //       chat.messageType = messageRequest.messageType;
//   //       chat.message = messageRequest.message;
//   //       chat.image = messageRequest.image;
//   //       chat.chatTopicId = chatTopic?._id;
//   //       chat.date = new Date().toLocaleString();

//   //       chatTopic.chatId = chat?._id;

//   //       await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);

//   //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });
//   //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });


//   //       let receiverUser, senderUser;
//   //       if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
//   //         senderUser = chatTopic.senderUserId;
//   //         receiverUser = chatTopic.receiverUserId;
//   //       } else if (chatTopic.receiverUserId._id) {
//   //         senderUser = chatTopic.receiverUserId;
//   //         receiverUser = chatTopic.senderUserId;
//   //       }

//   //       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
//   //         const adminPromise = await admin;

//   //         const payload = {
//   //           token: receiverUser.fcmToken,
//   //           notification: {
//   //             title: `New Message Request from ${senderUser.name}`,
//   //             body: `${senderUser.name} sent a message request.`,
//   //             image: senderUser.image,
//   //           },
//   //           data: {
//   //             type: "CHAT_REQUEST",
//   //           },
//   //         };

//   //         adminPromise
//   //           .messaging()
//   //           .send(payload)
//   //           .then((response) => {
//   //             console.log("Successfully sent notification with response: ", response);
//   //           })
//   //           .catch((error) => {
//   //             console.log("Error sending notification: ", error);
//   //           });
//   //       }
//   //     } else {
//   //       console.log("other messageType in messageRequest");

//   //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data });
//   //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data });
//   //     }
//   //   } else {
//   //     console.log("Users follow each other in message.");

//   //     if (chatTopic && parseData?.messageType == 1) {
//   //       const chat = new Chat();

//   //       chat.senderUserId = parseData?.senderUserId;
//   //       chat.messageType = 1;
//   //       chat.message = parseData?.message;
//   //       chat.image = "";
//   //       chat.chatTopicId = chatTopic._id;
//   //       chat.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

//   //       chatTopic.chatId = chat._id;
//   //       chatTopic.isAccepted = true;

//   //       await Promise.all([chat.save(), chatTopic.save()]);

//   //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });
//   //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });

//   //       let receiverUser, senderUser;
//   //       if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
//   //         senderUser = chatTopic.senderUserId;
//   //         receiverUser = chatTopic.receiverUserId;
//   //       } else if (chatTopic.receiverUserId._id) {
//   //         senderUser = chatTopic.receiverUserId;
//   //         receiverUser = chatTopic.senderUserId;
//   //       }

//   //       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
//   //         const adminPromise = await admin;

//   //         const payload = {
//   //           token: receiverUser.fcmToken,
//   //           notification: {
//   //             title: `🗨️ New Message from ${senderUser.name}`,
//   //             body: `${senderUser.name} sent you a message 📩`,
//   //             image: senderUser.image,
//   //           },
//   //           data: {
//   //             type: "CHAT",
//   //           },
//   //         };

//   //         adminPromise
//   //           .messaging()
//   //           .send(payload)
//   //           .then((response) => {
//   //             console.log("Successfully sent with response: ", response);
//   //           })
//   //           .catch((error) => {
//   //             console.log("Error sending message:      ", error);
//   //           });
//   //       }
//   //     } else {
//   //       console.log("other messageType");

//   //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data });
//   //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data });
//   //     }
//   //   }
//   // });

// // chat
// socket.on("message", async (data) => {
//   try {
//     console.log("data in message =====================================  ", data);

//     const parseData = JSON.parse(data);
//     console.log("parseData", parseData);

//     const [follow, chatTopic] = await Promise.all([
//       FollowerFollowing.findOne({ fromUserId: parseData?.senderUserId, toUserId: parseData?.receiverUserId }),
//       ChatTopic.findById(parseData?.chatTopicId)
//         .populate("senderUserId", "_id name userName image fcmToken isBlock")
//         .populate("receiverUserId", "_id name userName image fcmToken isBlock"),
//     ]);

//     // 1. Logic for Users NOT following each other (Message Request)
//     if (!follow && !chatTopic.isAccepted) {
//       console.log("Users do not follow each other in message.");

//       let chatRequestTopic;
//       const foundChatTopic = await ChatRequestTopic.findOne({
//         $or: [
//           { $and: [{ senderUserId: parseData?.senderUserId }, { receiverUserId: parseData?.receiverUserId }] },
//           { $and: [{ senderUserId: parseData?.receiverUserId }, { receiverUserId: parseData?.senderUserId }] },
//         ],
//       });

//       chatRequestTopic = foundChatTopic;

//       if (!chatRequestTopic) {
//         chatRequestTopic = new ChatRequestTopic();
//         chatRequestTopic.senderUserId = parseData?.senderUserId;
//         chatRequestTopic.receiverUserId = parseData?.receiverUserId;
//       }

//       if (parseData?.messageType == 1) {
//         const messageRequest = new ChatRequest();

//         messageRequest.senderUserId = parseData?.senderUserId;
//         messageRequest.messageType = 1;
//         messageRequest.message = parseData?.message;
//         messageRequest.image = "";
//         messageRequest.chatRequestTopicId = chatRequestTopic._id;
//         messageRequest.date = new Date().toLocaleString();

//         chatRequestTopic.chatRequestId = messageRequest._id;

//         const chat = new Chat();
//         chat.senderUserId = messageRequest.senderUserId;
//         chat.messageType = messageRequest.messageType;
//         chat.message = messageRequest.message;
//         chat.image = messageRequest.image;
//         chat.chatTopicId = chatTopic?._id;
//         chat.date = new Date().toLocaleString();

//         chatTopic.chatId = chat?._id;

//         await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);

//         io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });
//         io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });

//         let receiverUser, senderUser;
//         if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
//           senderUser = chatTopic.senderUserId;
//           receiverUser = chatTopic.receiverUserId;
//         } else {
//           senderUser = chatTopic.receiverUserId;
//           receiverUser = chatTopic.senderUserId;
//         }

//         // Send Notification for Request
//         if (receiverUser && !receiverUser.isBlock && receiverUser.fcmToken && receiverUser.fcmToken !== "") {
//           // ✅ FIX 1: Correctly await the firebase instance
//           const firebaseAdmin = await admin;

//           if (firebaseAdmin) {
//             const payload = {
//               token: receiverUser.fcmToken,
//               notification: {
//                 title: `New Message Request from ${senderUser.name}`,
//                 body: `${senderUser.name} sent a message request.`,
//                 image: senderUser.image || "",
//               },
//               data: {
//                 type: "CHAT_REQUEST",
//               },
//             };

//             firebaseAdmin.messaging().send(payload)
//               .then((response) => console.log("Request notification sent"))
//               .catch((error) => console.log("Notification error (Request):", error.code));
//           }
//         }
//       } else {
//         console.log("other messageType in messageRequest");
//         io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data });
//         io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data });
//       }

//     // 2. Logic for Users Following each other (Direct Message)
//     } else {
//       console.log("Users follow each other in message.");

//       if (chatTopic && parseData?.messageType == 1) {
//         const chat = new Chat();

//         chat.senderUserId = parseData?.senderUserId;
//         chat.messageType = 1;
//         chat.message = parseData?.message;
//         chat.image = "";
//         chat.chatTopicId = chatTopic._id;
//         chat.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

//         chatTopic.chatId = chat._id;
//         chatTopic.isAccepted = true;

//         await Promise.all([chat.save(), chatTopic.save()]);

//         io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });
//         io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });

//         let receiverUser, senderUser;
//         if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
//           senderUser = chatTopic.senderUserId;
//           receiverUser = chatTopic.receiverUserId;
//         } else {
//           senderUser = chatTopic.receiverUserId;
//           receiverUser = chatTopic.senderUserId;
//         }

//         // Send Notification for Chat
//         if (receiverUser && !receiverUser.isBlock && receiverUser.fcmToken && receiverUser.fcmToken !== "") {
//           // ✅ FIX 2: Correctly await the firebase instance
//           const firebaseAdmin = await admin;

//           if (firebaseAdmin) {
//             const payload = {
//               token: receiverUser.fcmToken,
//               notification: {
//                 title: `🗨️ New Message from ${senderUser.name}`,
//                 body: `${senderUser.name}: ${parseData.message}`,
//                 image: senderUser.image || "",
//               },
//               data: {
//                 type: "CHAT",
//                 chatTopicId: chatTopic._id.toString(),
//               },
//             };

//             firebaseAdmin.messaging().send(payload)
//               .then((response) => console.log("Message notification sent"))
//               .catch((error) => console.log("Notification error (Message):", error.code));
//           }
//         }
//       } else {
//         console.log("other messageType");
//         io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data });
//         io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data });
//       }
//     }
//    } catch (err) {
//      console.error("Socket Message Error:", err);
//    }
// });



//   socket.on("messageRead", async (data) => {
//     try {
//       console.log("Data in messageRead event:", data);

//       const parsedData = JSON.parse(data);
//       console.log("Data in messageRead event:", parsedData.messageId);

//       const updated = await Chat.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(parsedData.messageId) }, { $set: { isRead: true } }, { new: true });

//       if (!updated) {
//         console.log(`No message found with ID ${parsedData.messageId}`);
//       } else {
//         console.log(`Updated isRead to true for message with ID: ${updated._id}`);
//       }
//     } catch (error) {
//       console.error("Error updating messages:", error);
//     }
//   });

//   socket.on("messageRequestRead", async (data) => {
//     try {
//       console.log("Data in messageRequestRead event:", data);

//       const parsedData = JSON.parse(data);
//       console.log("Data in messageRequestRead event:", parsedData.messageId);

//       const updated = await ChatRequest.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(parsedData.messageId) }, { $set: { isRead: true } }, { new: true });

//       if (!updated) {
//         console.log(`No message found with ID ${parsedData.messageId}`);
//       } else {
//         console.log(`Updated isRead to true for message with ID: ${updated._id}`);
//       }
//     } catch (error) {
//       console.error("Error updating messages:", error);
//     }
//   });




//   //live-streaming
//   socket.on("liveRoomConnect", async (data) => {
//     console.log("liveRoomConnect  connected:   ");

//     const parsedData = JSON.parse(data);
//     console.log("liveRoomConnect connected (parsed):   ", parsedData);

//     const sockets = await io.in(globalRoom).fetchSockets();
//     sockets?.length ? sockets[0].join(parsedData.liveHistoryId) : console.log("sockets not able to emit");

//     io.in(parsedData.liveHistoryId).emit("liveRoomConnect", data);
//   });

//   socket.on("addView", async (data) => {
//     console.log("data in addView:  ", data);

//     const dataOfaddView = JSON.parse(data);
//     console.log("parsed data in addView:  ", dataOfaddView);

//     const [sockets, user, liveUser, existLiveView] = await Promise.all([
//       io.in(globalRoom).fetchSockets(),
//       User.findById(dataOfaddView.userId),
//       LiveUser.findOne({ liveHistoryId: dataOfaddView.liveHistoryId }),
//       LiveView.findOne({
//         userId: dataOfaddView.userId,
//         liveHistoryId: dataOfaddView.liveHistoryId,
//       }),
//     ]);

//     sockets?.length ? sockets[0].join(dataOfaddView.liveHistoryId) : console.log("sockets not able to emit");

//     console.log("sockets in addView:  ", sockets?.length);
//     console.log("existLiveView in addView:  ", existLiveView);

//     const socket = await io.in(dataOfaddView.liveHistoryId).fetchSockets();
//     console.log("liveHistoryId sockets in addView:  ", socket?.length);

//     if (user && liveUser) {
//       if (!existLiveView) {
//         console.log("new liveView in addView ");

//         const liveView = new LiveView();
//         liveView.userId = dataOfaddView.userId;
//         liveView.liveHistoryId = dataOfaddView.liveHistoryId;
//         liveView.name = user.name;
//         liveView.userName = user.userName;
//         liveView.image = user.image;
//         await liveView.save();
//       }
//     }

//     const view = await LiveView.find({ liveHistoryId: dataOfaddView.liveHistoryId });
//     console.log("view in addView: ", view.length);

//     if (liveUser) {
//       liveUser.view = view.length;
//       await liveUser.save();
//     }

//     if (view.length === 0) {
//       return io.in(dataOfaddView.liveHistoryId).emit("addView", view.length);
//     }

//     io.in(dataOfaddView.liveHistoryId).emit("addView", view.length);
//   });

//   socket.on("lessView", async (data) => {
//     console.log("data in lessView:  ", data);

//     const dataOflessView = JSON.parse(data);
//     console.log("parsed data in lessView:  ", dataOflessView);

//     const [sockets, liveUser, existLiveView] = await Promise.all([
//       io.in(globalRoom).fetchSockets(),
//       LiveUser.findOne({ liveHistoryId: dataOflessView.liveHistoryId }),
//       LiveView.findOne({
//         userId: dataOflessView.userId,
//         liveHistoryId: dataOflessView.liveHistoryId,
//       }),
//     ]);

//     sockets?.length ? sockets[0].leave(dataOflessView.liveHistoryId) : console.log("sockets not able to leave in lessView");
//     console.log("sockets in lessView:  ", sockets?.length);

//     const socket = await io.in(dataOflessView.liveHistoryId).fetchSockets();
//     console.log("liveHistoryId sockets in lessView:  ", socket?.length);

//     if (existLiveView) {
//       console.log("existLiveView deleted in lessView for that liveHistoryId");
//       await existLiveView.deleteOne();
//     }

//     const liveView = await LiveView.find({ liveHistoryId: dataOflessView.liveHistoryId });
//     console.log("liveView in lessView:  ", liveView.length);

//     if (liveUser) {
//       liveUser.view = liveView.length;
//       await liveUser.save();
//     }

//     if (liveView.length === 0) {
//       return io.in(dataOflessView.liveHistoryId).emit("lessView", liveView.length);
//     }

//     io.in(dataOflessView?.liveHistoryId).emit("lessView", liveView.length);
//   });

//   socket.on("liveChat", async (data) => {
//     console.log("data in liveChat: ", data);

//     const dataOfComment = JSON.parse(data);
//     console.log("parsed data in liveChat: ", dataOfComment);

//     const sockets = await io.in(globalRoom).fetchSockets();
//     console.log("sockets in liveChat:  ", sockets.length);

//     sockets?.length ? sockets[0].join(dataOfComment.liveHistoryId) : console.log("sockets not able to emit liveChat");

//     const socket = await io.in(dataOfComment.liveHistoryId).fetchSockets();
//     console.log("liveHistoryId socket in comment:  ", socket.length);

//     io.in(dataOfComment?.liveHistoryId).emit("liveChat", data);

//     const liveHistory = await LiveHistory.findById(dataOfComment.liveHistoryId);
//     if (liveHistory) {
//       liveHistory.totalLiveChat += 1;
//       await liveHistory.save();
//     }
//   });

//   socket.on("gift", async (data) => {
//     const giftData = JSON.parse(data);
//     console.log("data in gift ===================", giftData);

//     try {
//       const uniqueId = generateHistoryUniqueId();

//       const [senderUser, receiverUser] = await Promise.all([User.findById(giftData.senderUserId), User.findById(giftData.receiverUserId)]);

//       if (!senderUser) {
//         console.log("Sender user not found");
//         io.in("globalRoom:" + giftData.senderUserId).emit("gift", "Sender user not found");
//         return;
//       }

//       if (!receiverUser) {
//         console.log("Receiver user not found");
//         io.in("globalRoom:" + giftData.receiverUserId).emit("gift", "Receiver user not found");
//         return;
//       }

//       //const totalCoin = giftData.giftCount * giftData.coin;
//       const coin = Math.abs(giftData.coin);

//       if (senderUser.coin < coin) {
//         console.log("senderUser does not have sufficient coin ");
//         io.in("globalRoom:" + giftData.senderUserId).emit("gift", "you don't have sufficient coin");
//         return;
//       }

//       const [updatedSenderUser, updatedReceiverUser] = await Promise.all([
//         User.findOneAndUpdate({ _id: senderUser._id }, { $inc: { coin: -coin } }, { new: true }),
//         User.findOneAndUpdate(
//           { _id: receiverUser._id },
//           {
//             $inc: {
//               coin: coin,
//               receivedCoin: coin,
//               receivedGift: 1,
//             },
//           },
//           { new: true }
//         ),
//       ]);

//       const sockets = await io.in(globalRoom).fetchSockets();
//       console.log("sockets in gift:  ", sockets.length);

//       sockets?.length ? sockets[0].join(giftData.liveHistoryId) : console.log("sockets not able to emit gift");

//       const socket = await io.in(giftData.liveHistoryId).fetchSockets();
//       console.log("liveHistoryId socket in gift:  ", socket.length);

//       const eventData = {
//         giftData: giftData,
//         senderUser: updatedSenderUser,
//         receiverUser: updatedReceiverUser,
//       };

//       io.in(giftData.liveHistoryId).emit("gift", eventData);

//       await Promise.all([
//         History.create({
//           userId: senderUser._id,
//           otherUserId: receiverUser._id, // Assuming you want this to always be receiverUser._id (liveUser always be receiver)
//           coin: coin,
//           uniqueId: uniqueId,
//           type: 1,
//           giftId: giftData.giftId,
//           videoId: null,
//           date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
//         }),
//         LiveHistory.findOneAndUpdate({ _id: giftData.liveHistoryId }, { $inc: { totalGift: 1 } }, { new: true }),
//       ]);
//     } catch (error) {
//       console.error("Error in normalUserGift:", error);
//     }
//   });

//   socket.on("endLive", async (data) => {
//     console.log("data in endLive: ", data);

//     const parsedData = JSON.parse(data);
//     console.log("parsedData in endLive: ", parsedData);

//     io.in(parsedData?.liveHistoryId).emit("endLive", data);

//     try {
//       const [user, liveHistory] = await Promise.all([User.findOne({ liveHistoryId: parsedData?.liveHistoryId }), LiveHistory.findById(parsedData?.liveHistoryId)]);

//       if (user) {
//         if (user.isLive) {
//           liveHistory.endTime = moment().format("HH:mm:ss");

//           var date1 = moment(liveHistory.startTime, "HH:mm:ss");
//           var date2 = moment(liveHistory.endTime, "HH:mm:ss");

//           var timeDifference = date2.diff(date1);
//           var duration = moment.duration(timeDifference);
//           var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

//           liveHistory.duration = durationTime;

//           const [updateLiveHistory, userUpdate] = await Promise.all([
//             liveHistory.save(),
//             User.findOneAndUpdate({ _id: user._id }, { $set: { isLive: false, liveHistoryId: null } }, { new: true }),
//             LiveUser.deleteOne({ userId: user._id }),
//             LiveView.deleteMany({ liveHistoryId: liveHistory._id }),
//           ]);

//           console.log("userUpdate in endLive: ", userUpdate);
//           console.log("liveUser and related liveView deleted in endLive");
//         }

//         const sockets = await io.in(parsedData?.liveHistoryId).fetchSockets();
//         console.log("sockets.length: ", sockets.length);

//         sockets?.length ? io.socketsLeave(parsedData?.liveHistoryId) : console.log("sockets not able to leave in endLive");
//       }
//     } catch (error) {
//       console.error("Error in endLive:", error);
//     }
//   });

//   socket.on("disconnect", async (reason) => {
//     console.log(`socket disconnect ===============`, id, socket?.id, reason);

//     if (globalRoom) {
//       const socket = await io.in(globalRoom).fetchSockets();

//       if (socket?.length == 0) {
//         const userId = new mongoose.Types.ObjectId(id);

//         const user = await User.findById(userId);
//         if (user) {
//           if (user.isLive) {
//             const liveHistory = await LiveHistory.findById(user.liveHistoryId);
//             console.log("liveHistory in disconnect globalRoom: ", liveHistory);

//             liveHistory.endTime = moment().format("HH:mm:ss");

//             var date1 = moment(liveHistory.startTime, "HH:mm:ss");
//             var date2 = moment(liveHistory.endTime, "HH:mm:ss");
//             var timeDifference = date2.diff(date1);
//             var duration = moment.duration(timeDifference);
//             var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

//             liveHistory.duration = durationTime;

//             const [updateLiveHistory, userUpdate] = await Promise.all([
//               liveHistory.save(),
//               User.findOneAndUpdate({ _id: user._id }, { $set: { isOnline: false, isLive: false, liveHistoryId: null } }, { new: true }),
//               LiveUser.deleteOne({ userId: user._id }),
//               LiveView.deleteMany({ liveHistoryId: liveHistory._id }),
//             ]);

//             console.log("isOnline in disconnect:", userUpdate?.isOnline, "isLive in disconnect:", userUpdate?.isLive);
//             console.log("liveUser and related liveView deleted in disconnect");
//           }

//           const sockets = await io.in(user?.liveHistoryId?.toString()).fetchSockets();
//           console.log("sockets.length: ", sockets.length);

//           sockets?.length ? io.socketsLeave(user?.liveHistoryId?.toString()) : console.log("sockets not able to leave in disconnect");
//         }
//       }
//     }
//   });
// });

///import model
const User = require("./models/user.model");
const ChatTopic = require("./models/chatTopic.model");
const Chat = require("./models/chat.model");
const LiveUser = require("./models/liveUser.model");
const LiveView = require("./models/liveView.model");
const LiveHistory = require("./models/liveHistory.model");
const History = require("./models/history.model");
const FollowerFollowing = require("./models/followerFollowing.model");
const ChatRequestTopic = require("./models/chatRequestTopic.model");
const ChatRequest = require("./models/chatRequest.model");

//private key
const admin = require("./util/privateKey");
const { sendNotification } = require("./util/notificationHelper");

const {
  isMongoReady,
  getMongoStateName,
} = require("./util/connection");

//moment
const moment = require("moment");

//mongoose
const mongoose = require("mongoose");

//generateHistoryUniqueId
const { generateHistoryUniqueId } = require("./util/generateHistoryUniqueId");

function ensureMongoForSocket(socket, operation = "database operation") {
  if (isMongoReady()) {
    return true;
  }

  console.warn(
    `[Socket] ${operation} skipped because MongoDB is ${getMongoStateName()}.`
  );

  try {
    socket.emit("databaseUnavailable", {
      status: false,
      message: "Database temporarily unavailable. Please retry.",
      code: "DATABASE_UNAVAILABLE",
    });
  } catch (error) {
    console.error(
      "[Socket] Failed to notify client about database availability:",
      error?.message || error
    );
  }

  return false;
}

/**
 * Emit unread counts to a specific user via socket
 */
const emitBadgeCounts = async (userId) => {
  try {
    if (!userId || !global.io) return;
    if (!isMongoReady()) {
      console.warn(`[Socket] emitBadgeCounts skipped because MongoDB is ${getMongoStateName()}.`);
      return;
    }

    const objUserId = new mongoose.Types.ObjectId(userId);

    const [unreadMessageRequestCount, chatTopics] = await Promise.all([
      ChatRequestTopic.countDocuments({ status: 1, receiverUserId: objUserId }),
      ChatTopic.find({
        $or: [
          { senderUserId: objUserId, isDeletedBySender: false },
          { receiverUserId: objUserId, isDeletedByReceiver: false },
        ],
        isAccepted: true,
      }),
    ]);

    const unreadChatCount = await Chat.countDocuments({
      chatTopicId: { $in: chatTopics.map((topic) => topic._id) },
      senderUserId: { $ne: objUserId },
      isRead: false,
    });

    const data = {
      totalUnreadMessages: unreadChatCount || 0,
      totalPendingRequests: unreadMessageRequestCount || 0,
    };

    global.io.in("globalRoom:" + userId.toString()).emit("badgeCount", data);
    console.log(`[Socket] Badge counts emitted for user ${userId}:`, data);
  } catch (error) {
    console.error("Error emitting badge counts:", error);
  }
};
global.emitBadgeCounts = emitBadgeCounts;
/** 
 * Emit video engagement counts to a specific video room
 * Used for real-time views, likes, and comments syncing
 */
const emitVideoUpdate = async (videoId, data) => {
  try {
    if (!videoId || !global.io) return;
    global.io.in("videoRoom:" + videoId.toString()).emit("video:updateCount", { videoId, ...data });
    console.log(`[Socket] Video update emitted for ${videoId}:`, data);
  } catch (error) {
    console.error("Error emitting video update:", error);
  }
};
global.emitVideoUpdate = emitVideoUpdate;

/**
 * Robust room joining for messaging and global events
 */
const joinUserRoom = async (socket, userId) => {
  if (!ensureMongoForSocket(socket, "joinUserRoom")) {
    return;
  }
  try {
    if (!userId) return;

    // Handle both "userID" and "globalRoom:userID" formats
    const cleanId = userId.includes(":") ? userId.split(":")[1] : userId;
    if (!cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) return;
    const formattedGlobalRoom = "globalRoom:" + cleanId;

    socket.join(formattedGlobalRoom);
    socket.userId = cleanId; // Store for disconnect handling

    console.log(`[Socket] Client ${socket.id} joined room: ${formattedGlobalRoom}`);

    const user = await User.findById(cleanId);
    if (user) {
      user.isOnline = true;
      await user.save();
    }

    // Immediate state synchronization on join
    emitBadgeCounts(cleanId);

  } catch (error) {
    console.error("Error in joinUserRoom:", error);
  }
};

// io initialization from global
const io = global.io;

io.on("connection", async (socket) => {
  console.log("Socket Connection done Client ID: ", socket.id);

  // Extract from handshake query if provided
  const { globalRoom, userId } = socket.handshake.query;
  const initialId = userId || (globalRoom && globalRoom.split(":")[1]) || globalRoom;
  const id = initialId;

  if (initialId) {
    await joinUserRoom(socket, initialId);
  }

  /**
   * Explicitly join/register a user room after connection
   * Helpful for app updates, login events, or cache clears
   */
  socket.on("join", async (data) => {
    const parsedData = typeof data === "string" ? JSON.parse(data) : data;
    const joinId = parsedData.userId || parsedData.globalRoom;
    if (joinId) {
      await joinUserRoom(socket, joinId);
    }
  });

  socket.on("registerUser", async (data) => {
    const parsedData = typeof data === "string" ? JSON.parse(data) : data;
    const regId = parsedData.userId || parsedData.globalRoom;
    if (regId) {
      await joinUserRoom(socket, regId);
    }
  });

  /**
   * Join a specific chat room for active messaging
   * Prevents messages from leaking into unrelated chats
   */
  socket.on("joinChat", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.chatTopicId) {
        socket.join("chatRoom:" + parsedData.chatTopicId);
        console.log(`[Socket] ${socket.id} joined chatRoom:${parsedData.chatTopicId}`);
      }
    } catch (err) {
      console.error("joinChat Error:", err);
    }
  });

  /**
   * Leave a specific chat room
   */
  socket.on("leaveChat", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.chatTopicId) {
        socket.leave("chatRoom:" + parsedData.chatTopicId);
        console.log(`[Socket] ${socket.id} left chatRoom:${parsedData.chatTopicId}`);
      }
    } catch (err) {
      console.error("leaveChat Error:", err);
    }
  });

  /**
   * REEL/VIDEO REAL-TIME SYNC
   * Join a room for a specific reel to receive live count updates
   */
  socket.on("joinVideo", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.videoId) {
        socket.join("videoRoom:" + parsedData.videoId);
        console.log(`[Socket] ${socket.id} joined videoRoom:${parsedData.videoId}`);
      }
    } catch (err) {
      console.error("joinVideo Error:", err);
    }
  });

  socket.on("leaveVideo", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.videoId) {
        socket.leave("videoRoom:" + parsedData.videoId);
        console.log(`[Socket] ${socket.id} left videoRoom:${parsedData.videoId}`);
      }
    } catch (err) {
      console.error("leaveVideo Error:", err);
    }
  });

  // --- TYPING INDICATORS ---
  socket.on("typing", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.receiverId) {
        io.in("globalRoom:" + parsedData.receiverId).emit("typing", parsedData);
      }
    } catch (err) {
      console.error("Typing Event Error:", err);
    }
  });

  socket.on("stopTyping", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.receiverId) {
        io.in("globalRoom:" + parsedData.receiverId).emit("stopTyping", parsedData);
      }
    } catch (err) {
      console.error("StopTyping Event Error:", err);
    }
  });

  // --- MESSAGE STATUS UPDATE (DELIVERY/READ RECIPIENTS) ---
  socket.on("messageStatusUpdate", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;

      // Update logic if needed, then broadcast to the other user
      // Usually the sender needs to know if the receiver read it.
      if (parsedData.receiverId) {
        io.in("globalRoom:" + parsedData.receiverId).emit("messageStatusUpdate", parsedData);
      }
    } catch (err) {
      console.error("MessageStatusUpdate Event Error:", err);
    }
  });


  // ... (rest of the socket handlers like liveRoomConnect, gift, etc. remain unchanged or updated as needed)





  // // //chat
  // socket.on("message", async (data) => {
  //   console.log("data in message =====================================  ", data);

  //   const parseData = JSON.parse(data);
  //   console.log("parseData", parseData);

  //   const [follow, chatTopic] = await Promise.all([
  //     FollowerFollowing.findOne({ fromUserId: parseData?.senderUserId, toUserId: parseData?.receiverUserId }),
  //     ChatTopic.findById(parseData?.chatTopicId).populate("senderUserId", "_id name userName image fcmToken isBlock").populate("receiverUserId", "_id name userName image fcmToken isBlock"),
  //   ]);

  //   if (!follow && !chatTopic.isAccepted) {
  //     console.log("Users do not follow each other in message.");

  //     let chatRequestTopic;
  //     const foundChatTopic = await ChatRequestTopic.findOne({
  //       $or: [
  //         { $and: [{ senderUserId: parseData?.senderUserId }, { receiverUserId: parseData?.receiverUserId }] },
  //         { $and: [{ senderUserId: parseData?.receiverUserId }, { receiverUserId: parseData?.senderUserId }] },
  //       ],
  //     });

  //     chatRequestTopic = foundChatTopic;

  //     if (!chatRequestTopic) {
  //       chatRequestTopic = new ChatRequestTopic();

  //       chatRequestTopic.senderUserId = parseData?.senderUserId;
  //       chatRequestTopic.receiverUserId = parseData?.receiverUserId;
  //     }

  //     if (parseData?.messageType == 1) {
  //       const messageRequest = new ChatRequest();

  //       messageRequest.senderUserId = parseData?.senderUserId;
  //       messageRequest.messageType = 1;
  //       messageRequest.message = parseData?.message;
  //       messageRequest.image = "";
  //       messageRequest.chatRequestTopicId = chatRequestTopic._id;
  //       messageRequest.date = new Date().toLocaleString();

  //       chatRequestTopic.chatRequestId = messageRequest._id;

  //       const chat = new Chat();
  //       chat.senderUserId = messageRequest.senderUserId;
  //       chat.messageType = messageRequest.messageType;
  //       chat.message = messageRequest.message;
  //       chat.image = messageRequest.image;
  //       chat.chatTopicId = chatTopic?._id;
  //       chat.date = new Date().toLocaleString();

  //       chatTopic.chatId = chat?._id;

  //       await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);

  //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });
  //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data, messageId: messageRequest._id });


  //       let receiverUser, senderUser;
  //       if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
  //         senderUser = chatTopic.senderUserId;
  //         receiverUser = chatTopic.receiverUserId;
  //       } else if (chatTopic.receiverUserId._id) {
  //         senderUser = chatTopic.receiverUserId;
  //         receiverUser = chatTopic.senderUserId;
  //       }

  //       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
  //         const adminPromise = await admin;

  //         const payload = {
  //           token: receiverUser.fcmToken,
  //           notification: {
  //             title: `New Message Request from ${senderUser.name}`,
  //             body: `${senderUser.name} sent a message request.`,
  //             image: senderUser.image,
  //           },
  //           data: {
  //             type: "CHAT_REQUEST",
  //           },
  //         };

  //         adminPromise
  //           .messaging()
  //           .send(payload)
  //           .then((response) => {
  //             console.log("Successfully sent notification with response: ", response);
  //           })
  //           .catch((error) => {
  //             console.log("Error sending notification: ", error);
  //           });
  //       }
  //     } else {
  //       console.log("other messageType in messageRequest");

  //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("messageRequest", { data: data });
  //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("messageRequest", { data: data });
  //     }
  //   } else {
  //     console.log("Users follow each other in message.");

  //     if (chatTopic && parseData?.messageType == 1) {
  //       const chat = new Chat();

  //       chat.senderUserId = parseData?.senderUserId;
  //       chat.messageType = 1;
  //       chat.message = parseData?.message;
  //       chat.image = "";
  //       chat.chatTopicId = chatTopic._id;
  //       chat.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

  //       chatTopic.chatId = chat._id;
  //       chatTopic.isAccepted = true;

  //       await Promise.all([chat.save(), chatTopic.save()]);

  //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });
  //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data, messageId: chat._id });

  //       let receiverUser, senderUser;
  //       if (chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()) {
  //         senderUser = chatTopic.senderUserId;
  //         receiverUser = chatTopic.receiverUserId;
  //       } else if (chatTopic.receiverUserId._id) {
  //         senderUser = chatTopic.receiverUserId;
  //         receiverUser = chatTopic.senderUserId;
  //       }

  //       if (!receiverUser.isBlock && receiverUser.fcmToken !== null) {
  //         const adminPromise = await admin;

  //         const payload = {
  //           token: receiverUser.fcmToken,
  //           notification: {
  //             title: `🗨️ New Message from ${senderUser.name}`,
  //             body: `${senderUser.name} sent you a message 📩`,
  //             image: senderUser.image,
  //           },
  //           data: {
  //             type: "CHAT",
  //           },
  //         };

  //         adminPromise
  //           .messaging()
  //           .send(payload)
  //           .then((response) => {
  //             console.log("Successfully sent with response: ", response);
  //           })
  //           .catch((error) => {
  //             console.log("Error sending message:      ", error);
  //           });
  //       }
  //     } else {
  //       console.log("other messageType");

  //       io.in("globalRoom:" + chatTopic?.senderUserId?._id.toString()).emit("message", { data: data });
  //       io.in("globalRoom:" + chatTopic?.receiverUserId?._id.toString()).emit("message", { data: data });
  //     }
  //   }
  // });

  // chat (Standardized Real-Time Messaging)
  socket.on("message", async (data) => {
    try {
      console.log("data in message: ", data);
      const parseData = typeof data === "string" ? JSON.parse(data) : data;

      if (!parseData?.senderUserId || !parseData?.receiverUserId || !parseData?.chatTopicId) {
        console.error("[Socket] Invalid message data received:", parseData);
        return;
      }

      const messageType = Number(parseData.messageType) || 1;
      const isMedia = [2, 3, 4, 5, 6, 7, 8, 9, 10].includes(messageType);

      const [follow, chatTopic] = await Promise.all([
        FollowerFollowing.findOne({ fromUserId: parseData?.senderUserId, toUserId: parseData?.receiverUserId }),
        ChatTopic.findById(parseData?.chatTopicId)
          .populate("senderUserId", "_id name userName image fcmToken isBlock")
          .populate("receiverUserId", "_id name userName image fcmToken isBlock"),
      ]);

      if (!chatTopic) return;

      // Check if previously deleted by sender of this message
      const isTopicOwner = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString();
      const isTopicReceiver = chatTopic.receiverUserId._id.toString() === parseData.senderUserId.toString();
      const isDeletedBySenderOfMessage = (
        (isTopicOwner && chatTopic.isDeletedBySender) ||
        (isTopicReceiver && chatTopic.isDeletedByReceiver)
      );

      // Reset deletion flags for both users upon new activity
      chatTopic.isDeletedBySender = false;
      chatTopic.isDeletedByReceiver = false;

      // --- MONETIZATION & LOCK CHECK ---
      const isSender = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString();
      const senderMessageCount = isSender ? chatTopic.senderMessageCount : chatTopic.receiverMessageCount;
      const isUnlocked = isSender ? chatTopic.isUnlockedBySender : chatTopic.isUnlockedByReceiver;
      const receiverUserForLimit = isSender ? chatTopic.receiverUserId : chatTopic.senderUserId;

      if (receiverUserForLimit.chatMessageLimit > 0 && !isUnlocked) {
        if (senderMessageCount >= receiverUserForLimit.chatMessageLimit) {
          console.log(`[Socket] Chat Locked for user ${parseData.senderUserId}`);
          return io.in("globalRoom:" + parseData.senderUserId).emit("chatLocked", {
            chatTopicId: chatTopic._id,
            unlockPrice: receiverUserForLimit.chatUnlockPrice,
            message: "Chat locked! You have reached the message limit.",
          });
        }
      }

      let chat;
      // ONLY save if it's text. Media is handled via REST to prevent duplication.
      if (!isMedia) {
        chat = new Chat();
        chat.senderUserId = parseData?.senderUserId;
        chat.messageType = 1;
        chat.message = parseData?.message || "";
        chat.chatTopicId = chatTopic._id;
        chat.parentMessageId = parseData?.parentMessageId || null;
        chat.statusId = parseData?.statusId || null;
        chat.status = 1; // Sent
        chat.isRead = false;
        chat.date = new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" });

        if (isSender) {
          chatTopic.senderMessageCount += 1;
        } else {
          chatTopic.receiverMessageCount += 1;
        }
        chatTopic.chatId = chat._id;

        if (false) { // Temporary disable message request flow
          let chatRequestTopic = await ChatRequestTopic.findOne({
            $or: [
              { $and: [{ senderUserId: parseData?.senderUserId }, { receiverUserId: parseData?.receiverUserId }] },
              { $and: [{ senderUserId: parseData?.receiverUserId }, { senderUserId: parseData?.senderUserId }] },
            ],
          });

          if (!chatRequestTopic) {
            chatRequestTopic = new ChatRequestTopic({
              senderUserId: parseData?.senderUserId,
              receiverUserId: parseData?.receiverUserId,
            });
          }

          const messageRequest = new ChatRequest({
            senderUserId: parseData?.senderUserId,
            messageType: chat.messageType,
            message: chat.message,
            chatRequestTopicId: chatRequestTopic._id,
            date: chat.date,
          });

          chatRequestTopic.chatRequestId = messageRequest._id;
          await Promise.all([chatRequestTopic.save(), messageRequest.save(), chatTopic.save(), chat.save()]);
        } else {
          chatTopic.isAccepted = true;
          await Promise.all([chat.save(), chatTopic.save()]);
        }
      } else {
        console.log(`[Socket] Media message detected (Type ${messageType}). Skipping save to prevent duplication.`);
        return;
      }

      const senderUser = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString() ? chatTopic.senderUserId : chatTopic.receiverUserId;
      const receiverUser = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString() ? chatTopic.receiverUserId : chatTopic.senderUserId;

      // Populate status details if statusId exists
      let statusIdData = null;
      if (chat.statusId) {
        const statusDoc = await mongoose.model("Status").findById(chat.statusId).lean();
        if (statusDoc) {
          statusIdData = {
            _id: statusDoc._id,
            content: statusDoc.content,
            thumbnail: statusDoc.thumbnail,
            type: statusDoc.type,
            text: statusDoc.text
          };
        }
      }

      // Unified Socket Emission (Standardized Payload)
      const socketData = {
        data: {
          _id: chat._id,
          id: chat._id,
          chatTopicId: chatTopic._id,
          senderUserId: parseData.senderUserId,
          receiverUserId: parseData.receiverUserId,
          senderName: senderUser?.name,
          senderUserName: senderUser?.userName,
          senderImage: senderUser?.image,
          receiverName: receiverUser?.name,
          receiverUserName: receiverUser?.userName,
          receiverImage: receiverUser?.image,
          message: chat.message,
          messageType: chat.messageType,
          image: chat.image || null,
          audio: chat.audio || null,
          parentMessageId: chat.parentMessageId || null,
          statusId: statusIdData,
          createdAt: chat.createdAt,
          date: chat.date,
          isRead: false,
          status: 1
        }
      };

      const actualReceiverId = chatTopic.senderUserId._id.toString() === parseData.senderUserId.toString()
        ? chatTopic.receiverUserId._id.toString()
        : chatTopic.senderUserId._id.toString();

      const receiverRoom = "globalRoom:" + actualReceiverId;
      const topicRoom = "chatRoom:" + chatTopic._id.toString();

      // Emit text message to the topic room (for active chat UI)
      // socket.to(topicRoom).emit sends to everyone in the room EXCEPT the sender
      socket.to(topicRoom).emit("message", socketData);

      // Fallback for sender if they haven't joined the room yet (usually they have)
      // socket.emit("message", socketData); 

      // If it's a request, we still use the global room to notify the receiver
      if (!follow && !chatTopic.isAccepted) {
        io.in(receiverRoom).emit("messageRequest", socketData);
      }

      // Force a refresh & snippet update for the receiver's chat list (Global Background Update)
      io.in(receiverRoom).emit("message", socketData);
      io.in(receiverRoom).emit("refreshChatList");

      // Force a refresh for the sender's chat list if they resumed a deleted chat
      if (isDeletedBySenderOfMessage) {
        const senderRoom = "globalRoom:" + parseData.senderUserId.toString();
        io.in(senderRoom).emit("refreshChatList");
      }

      // Unified Notification System

      if (receiverUser && !receiverUser.isBlock && receiverUser.fcmToken) {
        await sendNotification({
          userId: receiverUser._id,
          title: "New Message",
          body: chat.message || "Sent a message",
          type: "CHAT",
          contentId: senderUser._id,
          senderId: senderUser._id,
          senderName: senderUser.name,
          senderImage: senderUser.image,
          fcmToken: receiverUser.fcmToken,
        });
      }

      // ✅ Real-time Badge Count Update for receiver
      emitBadgeCounts(receiverUser._id);

    } catch (err) {
      console.error("Socket Message Error:", err);
    }
  });

  // Message Delivered (WhatsApp Double Tick)
  socket.on("messageDelivered", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const updated = await Chat.findByIdAndUpdate(parsedData.messageId, { $set: { status: 2 } }, { new: true });
      if (updated) {
        io.in("globalRoom:" + updated.senderUserId.toString()).emit("messageStatusUpdate", {
          messageId: updated._id,
          status: 2,
        });
      }
    } catch (err) { console.error("messageDelivered Error:", err); }
  });

  socket.on("messageRead", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const updated = await Chat.findByIdAndUpdate(parsedData.messageId, { $set: { status: 3, isRead: true } }, { new: true });
      if (updated) {
        io.in("globalRoom:" + updated.senderUserId.toString()).emit("messageStatusUpdate", {
          isBulk: false,
          messageId: updated._id,
          chatTopicId: updated.chatTopicId,
          status: 3,
        });
        // ✅ Real-time Badge Count Update for the user who read it
        const readerId = socket.handshake.query.globalRoom.split(":")[1];
        emitBadgeCounts(readerId);
      }
    } catch (error) { console.error("messageRead Error:", error); }
  });

  socket.on("reactMessage", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { chatTopicId, messageId, senderUserId, emoji } = parsedData;

      const chat = await Chat.findById(messageId);
      if (!chat) return;

      if (!chat.reactions) {
        chat.reactions = new Map();
      }

      if (emoji) {
        chat.reactions.set(senderUserId.toString(), emoji);
      } else {
        chat.reactions.delete(senderUserId.toString());
      }

      await chat.save();

      const topicRoom = "chatRoom:" + chatTopicId.toString();
      io.in(topicRoom).emit("reactMessage", {
        chatTopicId,
        messageId,
        reactions: Object.fromEntries(chat.reactions || new Map()),
      });
    } catch (err) {
      console.error("reactMessage Error:", err);
    }
  });

  // Bulk read all messages in a topic
  socket.on("readAll", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { chatTopicId, userId } = parsedData; // userId is the one who read the messages

      const topic = await ChatTopic.findById(chatTopicId);
      if (!topic) return;

      const otherUserId = topic.senderUserId.toString() === userId.toString()
        ? topic.receiverUserId
        : topic.senderUserId;

      await Chat.updateMany(
        { chatTopicId, senderUserId: otherUserId, status: { $ne: 3 } },
        { $set: { status: 3, isRead: true } }
      );

      io.in("globalRoom:" + otherUserId.toString()).emit("messageStatusUpdate", {
        chatTopicId,
        status: 3,
        isBulk: true
      });

      // ✅ Real-time Badge Count Update for the user who read them
      emitBadgeCounts(userId);
    } catch (err) { console.error("readAll Error:", err); }
  });

  // Delete for Everyone
  socket.on("messageDelete", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const chat = await Chat.findById(parsedData.messageId).populate("chatTopicId");
      if (chat && chat.senderUserId.toString() === parsedData.userId) {
        chat.isDeletedEveryone = true;
        await chat.save();

        const receiverId = chat.chatTopicId.senderUserId.toString() === chat.senderUserId.toString()
          ? chat.chatTopicId.receiverUserId.toString()
          : chat.chatTopicId.senderUserId.toString();

        io.in("globalRoom:" + receiverId).emit("messageDelete", { messageId: chat._id });
        io.in("globalRoom:" + chat.senderUserId.toString()).emit("messageDelete", { messageId: chat._id });
      }
    } catch (err) { console.error("messageDelete Error:", err); }
  });

  // Status/Story Events
  socket.on("statusUpdate", async (data) => {
    // Broadcast new status to all followers (simplified: broadcast to globalRoom of followers)
    // The frontend will fetch the latest stories.
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const followers = await FollowerFollowing.find({ toUserId: parsedData.userId }).distinct("fromUserId");
      followers.forEach(followerId => {
        io.in("globalRoom:" + followerId.toString()).emit("statusUpdate", { userId: parsedData.userId });
      });
    } catch (err) { console.error("statusUpdate Error:", err); }
  });

  socket.on("messageRequestRead", async (data) => {
    try {
      console.log("Data in messageRequestRead event:", data);

      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      console.log("Data in messageRequestRead event:", parsedData.messageId);

      const updated = await ChatRequest.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(parsedData.messageId) }, { $set: { isRead: true } }, { new: true });

      if (!updated) {
        console.log(`No message found with ID ${parsedData.messageId}`);
      } else {
        console.log(`Updated isRead to true for message with ID: ${updated._id}`);
      }
    } catch (error) {
      console.error("Error updating messages:", error);
    }
  });


  // --- NEW REAL-TIME CHAT EVENTS ---

  // Typing Status
  socket.on("typing", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { chatTopicId, senderId, receiverId }

      const topicRoom = "chatRoom:" + parsedData.chatTopicId;
      socket.to(topicRoom).emit("typing", {
        chatTopicId: parsedData.chatTopicId,
        senderId: parsedData.senderId
      });
    } catch (err) { console.error("typing error:", err); }
  });

  socket.on("stopTyping", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const topicRoom = "chatRoom:" + parsedData.chatTopicId;
      socket.to(topicRoom).emit("stopTyping", {
        chatTopicId: parsedData.chatTopicId,
        senderId: parsedData.senderId
      });
    } catch (err) { console.error("stopTyping error:", err); }
  });

  // Manual Badge Refresh Request
  socket.on("getBadgeCount", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      if (parsedData.userId) {
        await emitBadgeCounts(parsedData.userId);
      }
    } catch (err) { console.error("getBadgeCount error:", err); }
  });

  // ---------------------------------


  //live-streaming
  socket.on("liveRoomConnect", async (data) => {
    try {
      console.log("liveRoomConnect  connected:   ");

      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      console.log("liveRoomConnect connected (parsed):   ", parsedData);

      if (parsedData.liveHistoryId) {
        console.log(`Socket ${socket.id} liveRoomConnect for session ${parsedData.liveHistoryId}`);
      }

      const userId = globalRoom && globalRoom.split(":")[1];
      let followedSpeakerIds = [];

      if (parsedData.liveHistoryId) {
        const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });

        if (liveUser) {
          const allParticipantIds = [];
          if (liveUser.userId) allParticipantIds.push(liveUser.userId);

          if (liveUser.speakers) {
            liveUser.speakers.forEach(s => {
              if (s.userId) allParticipantIds.push(s.userId);
            });
          }

          console.log("liveRoomConnect - allParticipantIds:", allParticipantIds);
          console.log("liveRoomConnect - joining userId:", userId);

          if (allParticipantIds.length > 0 && userId) {
            const follows = await FollowerFollowing.find({
              fromUserId: new mongoose.Types.ObjectId(userId),
              toUserId: { $in: allParticipantIds }
            });
            followedSpeakerIds = follows.map(f => f.toUserId.toString());
          }
        }
      }

      const responseData = {
        ...parsedData,
        eventType: "liveRoomConnect",
        followedSpeakerIds: followedSpeakerIds
      };

      console.log("liveRoomConnect - sending responseData:", responseData);

      // Emit only to the connecting user to avoid leaking follow lists
      socket.emit("liveRoomConnect", typeof data === "string" ? JSON.stringify(responseData) : responseData);

    } catch (error) {
      console.error("Error in liveRoomConnect logic:", error);
    }
  });

  socket.on("addView", async (data) => {
    try {
      console.log("data in addView:  ", data);

      const dataOfaddView = typeof data === "string" ? JSON.parse(data) : data;
      console.log("parsed data in addView:  ", dataOfaddView);

      const [sockets, user, liveUser, existLiveView, liveHistory] = await Promise.all([
        io.in(globalRoom).fetchSockets(),
        User.findById(dataOfaddView.userId),
        LiveUser.findOne({ liveHistoryId: dataOfaddView.liveHistoryId }),
        LiveView.findOne({
          userId: dataOfaddView.userId,
          liveHistoryId: dataOfaddView.liveHistoryId,
        }),
        LiveHistory.findById(dataOfaddView.liveHistoryId)
      ]);

      const userId = globalRoom && globalRoom.split(":")[1];

      // --- FEE CHECK FOR VIEWER (addView) ---
      if (liveUser && liveUser.viewerEntryCost > 0) {
        if (!socket.viewerFeePayment) socket.viewerFeePayment = {};
        const key = dataOfaddView.liveHistoryId;

        if (!socket.viewerFeePayment[key]) {
          socket.viewerFeePayment[key] = (async () => {
            const isPaid = liveUser.paidViewers ? liveUser.paidViewers.map(id => id.toString()).includes(dataOfaddView.userId.toString()) : false;
            const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(dataOfaddView.userId.toString()) : false;
            const isHost = liveUser.userId.toString() === dataOfaddView.userId.toString();

            if (!isPaid && !isModerator && !isHost) {
              if (!user) {
                return { success: false, message: "User not found." };
              }

              if (!dataOfaddView.confirmPay) {
                return { success: false, message: "Payment confirmation required.", needsConfirm: true };
              }

              // Deduct coins using atomic safety
              const result = await User.findOneAndUpdate(
                { _id: dataOfaddView.userId, coin: { $gte: liveUser.viewerEntryCost } },
                { $inc: { coin: -liveUser.viewerEntryCost } },
                { new: true }
              );

              if (!result) {
                return { success: false, message: "Insufficient coins to view this live stream." };
              }

              // Credit Creator
              await User.findByIdAndUpdate(liveUser.userId, {
                $inc: { coin: liveUser.viewerEntryCost, receivedCoin: liveUser.viewerEntryCost }
              });

              // Record History
              await History.create({
                userId: dataOfaddView.userId,
                otherUserId: liveUser.userId,
                coin: liveUser.viewerEntryCost,
                type: 3, // Type 3 for viewer entry fee
                uniqueId: generateHistoryUniqueId(),
                date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
              });

              // Add to paidViewers
              if (!liveUser.paidViewers) liveUser.paidViewers = [];
              liveUser.paidViewers.push(dataOfaddView.userId);
              await liveUser.save();

              console.log(`[PaidStream] Viewer ${dataOfaddView.userId} paid ${liveUser.viewerEntryCost} to join via addView.`);

              // Notifications
              const creatorRoom = "globalRoom:" + liveUser.userId;
              io.in(creatorRoom).emit("liveFeeNotification", {
                amount: liveUser.viewerEntryCost,
                type: "viewer_entry",
                senderName: user.name,
                message: `${user.name} paid ${liveUser.viewerEntryCost} coins to join.`
              });

              socket.emit("liveFeeNotification", {
                amount: liveUser.viewerEntryCost,
                type: "viewer_entry",
                message: `You paid ${liveUser.viewerEntryCost} coins to join.`
              });

              // Push Notifications
              try {
                const creatorUser = await User.findById(liveUser.userId);
                if (creatorUser && creatorUser.fcmToken) {
                  await sendNotification({
                    userId: creatorUser._id,
                    title: "Coins Received 💰",
                    body: `${user.name} paid ${liveUser.viewerEntryCost} coins to join your live.`,
                    type: "LIVE_FEE",
                    contentId: dataOfaddView.liveHistoryId,
                    senderId: dataOfaddView.userId,
                    senderName: user.name,
                    senderImage: user.image,
                    fcmToken: creatorUser.fcmToken,
                  });
                }

                if (user && user.fcmToken) {
                  await sendNotification({
                    userId: user._id,
                    title: "Payment Confirmation 💸",
                    body: `You paid ${liveUser.viewerEntryCost} coins to join the live.`,
                    type: "LIVE_FEE",
                    contentId: dataOfaddView.liveHistoryId,
                    fcmToken: user.fcmToken,
                  });
                }
              } catch (notifErr) {
                console.error("Error sending push notifications in addView:", notifErr);
              }

              return { success: true };
            }
            return { success: true, alreadyPaid: true };
          })();
        }

        const paymentResult = await socket.viewerFeePayment[key];
        if (!paymentResult.success) {
          if (paymentResult.needsConfirm) {
            delete socket.viewerFeePayment[key];
          }
          return socket.emit("liveError", { message: paymentResult.message, needsConfirm: paymentResult.needsConfirm, amount: liveUser.viewerEntryCost });
        }
      }
      // ----------------------------------------

      socket.liveHistoryId = dataOfaddView.liveHistoryId;
      socket.join(dataOfaddView.liveHistoryId);

      // If there's a pinned message, send it to the new viewer
      if (liveHistory && liveHistory.pinnedMessage && liveHistory.pinnedMessage.messageId) {
        socket.emit("pinnedMessage", JSON.stringify({
          ...liveHistory.pinnedMessage.toObject(),
          liveHistoryId: dataOfaddView.liveHistoryId
        }));
      }

      console.log("sockets in addView:  ", sockets?.length);
      console.log("existLiveView in addView:  ", existLiveView);

      const socketInRoom = await io.in(dataOfaddView.liveHistoryId).fetchSockets();
      console.log("liveHistoryId sockets in addView:  ", socketInRoom?.length);

      if (user && liveUser) {
        if (!existLiveView) {
          console.log("new liveView in addView ");

          const liveView = new LiveView();
          liveView.userId = dataOfaddView.userId;
          liveView.liveHistoryId = dataOfaddView.liveHistoryId;
          liveView.name = user.name;
          liveView.userName = user.userName;
          liveView.image = user.image;
          await liveView.save();
        }
      }

      const view = await LiveView.find({ liveHistoryId: dataOfaddView.liveHistoryId });
      console.log("view in addView: ", view.length);

      if (liveUser) {
        liveUser.view = view.length;
        await liveUser.save();
      }

      io.in(dataOfaddView.liveHistoryId).emit("addView", view.length);
      await emitLiveStats(dataOfaddView.liveHistoryId);

      // NOTE: user-connected for WebRTC is handled in "join-live" event only
      // Do NOT emit user-connected here to avoid duplicate peer connections
    } catch (error) {
      console.error("Error in addView:", error);
    }
  });

  socket.on("lessView", async (data) => {
    try {
      console.log("data in lessView:  ", data);

      const dataOflessView = typeof data === "string" ? JSON.parse(data) : data;
      console.log("parsed data in lessView:  ", dataOflessView);

      const [sockets, liveUser, existLiveView] = await Promise.all([
        io.in(globalRoom).fetchSockets(),
        LiveUser.findOne({ liveHistoryId: dataOflessView.liveHistoryId }),
        LiveView.findOne({
          userId: dataOflessView.userId,
          liveHistoryId: dataOflessView.liveHistoryId,
        }),
      ]);

      socket.leave(dataOflessView.liveHistoryId);
      socket.to(dataOflessView.liveHistoryId).emit("user-disconnected", socket.id);
      console.log(`Socket ${socket.id} left live session ${dataOflessView.liveHistoryId}`);

      console.log("sockets in lessView:  ", sockets?.length);

      const socketInRoom = await io.in(dataOflessView.liveHistoryId).fetchSockets();
      console.log("liveHistoryId sockets in lessView:  ", socketInRoom?.length);

      if (existLiveView) {
        console.log("existLiveView deleted in lessView for that liveHistoryId");
        await existLiveView.deleteOne();
      }

      const liveView = await LiveView.find({ liveHistoryId: dataOflessView.liveHistoryId });
      console.log("liveView in lessView:  ", liveView.length);

      if (liveUser) {
        liveUser.view = liveView.length;
        await liveUser.save();
      }

      if (liveView.length === 0) {
        return io.in(dataOflessView.liveHistoryId).emit("lessView", liveView.length);
      }

      io.in(dataOflessView?.liveHistoryId).emit("lessView", liveView.length);
      await emitLiveStats(dataOflessView.liveHistoryId);
    } catch (error) {
      console.error("Error in lessView:", error);
    }
  });

  socket.on("liveChat", async (data) => {
    try {
      console.log("data in liveChat: ", data);

      const dataOfComment = typeof data === "string" ? JSON.parse(data) : data;
      console.log("parsed data in liveChat: ", dataOfComment);

      socket.join(dataOfComment.liveHistoryId);

      const liveUser = await LiveUser.findOne({ liveHistoryId: dataOfComment.liveHistoryId });
      const userIdForChat = globalRoom && globalRoom.split(":")[1];

      if (liveUser && liveUser.mutedUsers && liveUser.mutedUsers.map(m => m.toString()).includes(userIdForChat.toString())) {
        console.log(`[MuteLock] Denied liveChat from muted user ${userIdForChat}`);
        return socket.emit("liveError", { message: "You are muted in this live stream." });
      }


      if (liveUser && liveUser.viewerEntryCost > 0) {
        const isPaid = liveUser.paidViewers ? liveUser.paidViewers.map(id => id.toString()).includes(userIdForChat.toString()) : false;
        const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(userIdForChat.toString()) : false;
        const isHost = liveUser.userId.toString() === userIdForChat.toString();

        if (!isPaid && !isModerator && !isHost) {
          console.log(`[FeeLock] Denied liveChat from unauthorized user ${userIdForChat}`);
          return socket.emit("liveError", { message: "You must pay the entry fee to chat.", needsConfirm: true, amount: liveUser.viewerEntryCost });
        }
      }

      const socketInRoom = await io.in(dataOfComment.liveHistoryId).fetchSockets();
      console.log("liveHistoryId socket in comment:  ", socketInRoom.length);

      const chatDataToEmit = {
        ...(typeof data === "string" ? JSON.parse(data) : data),
        userId: userIdForChat // Ensure userId is present for profile dialog
      };
      io.in(dataOfComment?.liveHistoryId).emit("liveChat", typeof data === "string" ? JSON.stringify(chatDataToEmit) : chatDataToEmit);

      const liveHistory = await LiveHistory.findById(dataOfComment.liveHistoryId);
      if (liveHistory) {
        liveHistory.totalLiveChat += 1;
        await liveHistory.save();
        await emitLiveStats(dataOfComment.liveHistoryId);
      }
    } catch (error) {
      console.error("Error in liveChat:", error);
    }
  });

  socket.on("gift", async (data) => {
    try {
      const giftData = typeof data === "string" ? JSON.parse(data) : data;
      console.log("data in gift ===================", giftData);

      const uniqueId = generateHistoryUniqueId();

      const [senderUser, receiverUser] = await Promise.all([User.findById(giftData.senderUserId), User.findById(giftData.receiverUserId)]);

      if (!senderUser) {
        console.log("Sender user not found");
        io.in("globalRoom:" + giftData.senderUserId).emit("gift", "Sender user not found");
        return;
      }

      if (!receiverUser) {
        console.log("Receiver user not found");
        io.in("globalRoom:" + giftData.receiverUserId).emit("gift", "Receiver user not found");
        return;
      }

      //const totalCoin = giftData.giftCount * giftData.coin;
      const coin = Math.abs(giftData.coin);

      if (senderUser.coin < coin) {
        console.log("senderUser does not have sufficient coin ");
        io.in("globalRoom:" + giftData.senderUserId).emit("gift", "you don't have sufficient coin");
        return;
      }

      const [updatedSenderUser, updatedReceiverUser] = await Promise.all([
        User.findOneAndUpdate({ _id: senderUser._id }, { $inc: { coin: -coin } }, { new: true }),
        User.findOneAndUpdate(
          { _id: receiverUser._id },
          {
            $inc: {
              coin: coin,
              receivedCoin: coin,
              receivedGift: 1,
            },
          },
          { new: true }
        ),
      ]);

      const liveUserForGift = await LiveUser.findOne({ liveHistoryId: giftData.liveHistoryId });
      const userIdFromGift = globalRoom && globalRoom.split(":")[1];

      if (liveUserForGift && liveUserForGift.viewerEntryCost > 0) {
        const isPaid = liveUserForGift.paidViewers ? liveUserForGift.paidViewers.map(id => id.toString()).includes(userIdFromGift.toString()) : false;
        const isModerator = liveUserForGift.moderators ? liveUserForGift.moderators.map(m => m.toString()).includes(userIdFromGift.toString()) : false;
        const isHost = liveUserForGift.userId.toString() === userIdFromGift.toString();

        if (!isPaid && !isModerator && !isHost) {
          console.log(`[FeeLock] Denied gift from unauthorized user ${userIdFromGift}`);
          return socket.emit("liveError", { message: "You must pay the entry fee to interact.", needsConfirm: true, amount: liveUserForGift.viewerEntryCost });
        }
      }

      socket.join(giftData.liveHistoryId);

      const socketInRoom = await io.in(giftData.liveHistoryId).fetchSockets();
      console.log("liveHistoryId socket in gift:  ", socketInRoom.length);

      const eventData = {
        giftData: giftData,
        senderUser: updatedSenderUser,
        receiverUser: updatedReceiverUser,
      };

      io.in(giftData.liveHistoryId).emit("gift", eventData);

      await Promise.all([
        History.create({
          userId: senderUser._id,
          otherUserId: receiverUser._id, // Assuming you want this to always be receiverUser._id (liveUser always be receiver)
          coin: coin,
          uniqueId: uniqueId,
          type: 1,
          giftId: giftData.giftId,
          videoId: null,
          date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        }),
        LiveHistory.findOneAndUpdate({ _id: giftData.liveHistoryId }, { $inc: { totalGift: 1 } }, { new: true }),
      ]);
      await emitLiveStats(giftData.liveHistoryId);
    } catch (error) {
      console.error("Error in gift event:", error);
    }
  });

  // --- TikTok-like Live Enhancements ---

  // Live Hearts/Likes
  socket.on("liveHeart", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // Broadcast to all viewers in the room
      io.in(parsedData.liveHistoryId).emit("liveHeart", data);

      // Increment total hearts in DB
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, { $inc: { totalHearts: 1 } });

      // Broadcast updated stats
      await emitLiveStats(parsedData.liveHistoryId);

      // Live Goal Progress (Example: Modern Feature)
      const liveHistory = await LiveHistory.findById(parsedData.liveHistoryId);
      if (liveHistory && liveHistory.goalType === "hearts") {
        io.in(parsedData.liveHistoryId).emit("liveGoalProgress", {
          current: liveHistory.totalHearts,
          target: liveHistory.goalTarget,
        });
      }
    } catch (error) {
      console.error("Error in liveHeart:", error);
    }
  });

  // Pinned Message
  socket.on("pinnedMessage", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // parsedData: { messageId, text, userName, userImage, liveHistoryId }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return socket.emit("liveError", { message: "Live stream not found." });

      const isHost = liveUser.userId.toString() === id;
      const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(id) : false;

      if (!isHost && !isModerator) {
        return socket.emit("liveError", { message: "Only creators or moderators can pin messages." });
      }

      // Persist to LiveHistory
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, {
        pinnedMessage: {
          messageId: parsedData.messageId,
          text: parsedData.text,
          userName: parsedData.userName,
          userImage: parsedData.userImage || ""
        }
      });

      // Broadcast pinned message to all viewers
      io.in(parsedData.liveHistoryId).emit("pinnedMessage", data);
    } catch (error) {
      console.error("Error in pinnedMessage:", error);
    }
  });

  // Unpin Message
  socket.on("unpinMessage", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return socket.emit("liveError", { message: "Live stream not found." });

      const isHost = liveUser.userId.toString() === id;
      const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(id) : false;

      if (!isHost && !isModerator) {
        return socket.emit("liveError", { message: "Only creators or moderators can unpin messages." });
      }

      // Clear from LiveHistory
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, {
        $set: {
          "pinnedMessage.messageId": "",
          "pinnedMessage.text": "",
          "pinnedMessage.userName": "",
          "pinnedMessage.userImage": ""
        }
      });

      io.in(parsedData.liveHistoryId).emit("unpinMessage", data);
    } catch (error) {
      console.error("Error in unpinMessage:", error);
    }
  });

  // Share Live
  socket.on("shareLive", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, senderId, receiverUserId, senderName }

      // Notify the specific user being invited
      io.in("globalRoom:" + parsedData.receiverUserId).emit("liveInvite", {
        liveHistoryId: parsedData.liveHistoryId,
        senderName: parsedData.senderName,
        message: `${parsedData.senderName} invited you to join their live!`
      });

      // Optionally send a push notification
      const receiver = await User.findById(parsedData.receiverUserId);
      if (receiver && receiver.fcmToken) {
        await sendNotification({
          userId: receiver._id,
          title: "Live Invite 🎥",
          body: `${parsedData.senderName} wants you to join their live session!`,
          type: "LIVE_INVITE",
          contentId: parsedData.liveHistoryId,
          senderName: parsedData.senderName,
          fcmToken: receiver.fcmToken,
        });
      }
    } catch (error) {
      console.error("Error in shareLive:", error);
    }
  });

  // Moderation: Kick User
  socket.on("kickUser", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // parsedData should contain liveHistoryId and userIdToKick

      if (!parsedData.liveHistoryId || !mongoose.Types.ObjectId.isValid(parsedData.liveHistoryId)) {
        return socket.emit("liveError", { message: "Invalid live stream history ID." });
      }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return socket.emit("liveError", { message: "Live stream not found." });

      const isHost = liveUser.userId.toString() === id;
      const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(id) : false;

      if (!isHost && !isModerator) {
        return socket.emit("liveError", { message: "Only creators or moderators can kick users." });
      }

      // If user is a speaker, remove from speakers array
      liveUser.speakers = liveUser.speakers.filter(s => s.userId.toString() !== parsedData.userIdToKick.toString());
      await liveUser.save();
      io.in(parsedData.liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));

      // Get the socket IDs of the user to kick (might have multiple devices)
      const targetRoom = "globalRoom:" + parsedData.userIdToKick;
      const targetSockets = await io.in(targetRoom).fetchSockets();

      for (const targetSocket of targetSockets) {
        targetSocket.leave(parsedData.liveHistoryId);
        targetSocket.emit("kickedFromLive", { liveHistoryId: parsedData.liveHistoryId });
        console.log(`User ${parsedData.userIdToKick} kicked from live ${parsedData.liveHistoryId}`);
      }

      // Notify the room that someone was kicked
      io.in(parsedData.liveHistoryId).emit("userKicked", { userId: parsedData.userIdToKick });
    } catch (error) {
      console.error("Error in kickUser:", error);
    }
  });

  // Moderation: Mute Chat User
  socket.on("muteUser", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userIdToMute }

      if (!parsedData.liveHistoryId || !mongoose.Types.ObjectId.isValid(parsedData.liveHistoryId)) {
        return socket.emit("liveError", { message: "Invalid live stream history ID." });
      }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return socket.emit("liveError", { message: "Live stream not found." });

      const isHost = liveUser.userId.toString() === id;
      const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(id) : false;

      if (!isHost && !isModerator) {
        return socket.emit("liveError", { message: "Only creators or moderators can mute users." });
      }

      if (!parsedData.userIdToMute || !mongoose.Types.ObjectId.isValid(parsedData.userIdToMute)) {
        return socket.emit("liveError", { message: "Invalid user to mute." });
      }

      await LiveUser.findByIdAndUpdate(liveUser._id, {
        $addToSet: { mutedUsers: parsedData.userIdToMute }
      });

      io.in(parsedData.liveHistoryId).emit("userMuted", { userId: parsedData.userIdToMute });
    } catch (error) {
      console.error("Error in muteUser:", error);
    }
  });

  socket.on("unmuteUser", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userIdToUnmute }

      if (!parsedData.liveHistoryId || !mongoose.Types.ObjectId.isValid(parsedData.liveHistoryId)) {
        return socket.emit("liveError", { message: "Invalid live stream history ID." });
      }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return socket.emit("liveError", { message: "Live stream not found." });

      const isHost = liveUser.userId.toString() === id;
      const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(id) : false;

      if (!isHost && !isModerator) {
        return socket.emit("liveError", { message: "Only creators or moderators can unmute users." });
      }

      if (!parsedData.userIdToUnmute || !mongoose.Types.ObjectId.isValid(parsedData.userIdToUnmute)) {
        return socket.emit("liveError", { message: "Invalid user to unmute." });
      }

      await LiveUser.findByIdAndUpdate(liveUser._id, {
        $pull: { mutedUsers: parsedData.userIdToUnmute }
      });

      io.in(parsedData.liveHistoryId).emit("userUnmuted", { userId: parsedData.userIdToUnmute });
    } catch (error) {
      console.error("Error in unmuteUser:", error);
    }
  });


  const mapSpeakerForFrontend = (speaker) => {
    return {
      userId: speaker.userId ? speaker.userId.toString() : "",
      name: speaker.name,
      image: speaker.image,
      socketId: speaker.socketId,
      isMicOn: !speaker.isMuted,
      isCamOn: !speaker.isCameraOff,
      isMutedByModerator: speaker.isMutedByModerator || false,
    };
  };

  // Moderation: Mute/Unmute User (Moderator only)
  socket.on("moderatorMuteSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userId, moderatorId, mute: boolean }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return;

      // Verify moderator
      if (!liveUser.moderators.map(m => m.toString()).includes(parsedData.moderatorId)) {
        return socket.emit("liveError", { message: "Only moderators can mute speakers." });
      }

      const speakerIndex = liveUser.speakers.findIndex(s => s.userId.toString() === parsedData.userId.toString());
      if (speakerIndex !== -1) {
        liveUser.speakers[speakerIndex].isMuted = parsedData.mute;
        liveUser.speakers[speakerIndex].isMutedByModerator = parsedData.mute;
        await liveUser.save();

        // Notify specific speaker to update their local media state
        const speakerSocketId = liveUser.speakers[speakerIndex].socketId;
        if (speakerSocketId) {
          io.to(speakerSocketId).emit("moderatorMutedYou", { mute: parsedData.mute });
        }
      }

      io.in(parsedData.liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));
    } catch (error) {
      console.error("Error in moderatorMuteSpeaker:", error);
    }
  });

  // Moderation: Mute/Unmute User (General Chat Mute)
  socket.on("muteUser", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // Broadcast mute event so frontend can disable chat for this user
      io.in(parsedData.liveHistoryId).emit("userMuted", data);
    } catch (error) {
      console.error("Error in muteUser:", error);
    }
  });



  // WebRTC Signaling for live streaming

  // SRS WebRTC Ingestion for Host
  socket.on("webrtc-publish", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { liveHistoryId, sdp } = parsedData;

      console.log(`[SRS] Received webrtc-publish from Host for room ${liveHistoryId}`);

      const srsApi = process.env.SRS_HTTP_API || "http://localhost:1985";
      const payload = {
        api: `${srsApi}/rtc/v1/publish`,
        sdp: sdp,
        streamurl: `live/${liveHistoryId}`
      };

      const response = await fetch(`${srsApi}/rtc/v1/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (result.code !== 0) {
        console.error(`[SRS] Error publishing stream:`, result);
        return socket.emit("webrtc-publish-answer", { success: false, message: "SRS Publish Failed" });
      }

      console.log(`[SRS] Stream published successfully for ${liveHistoryId}`);
      socket.emit("webrtc-publish-answer", { success: true, sdp: result.sdp });

    } catch (error) {
      console.error("Error in webrtc-publish:", error);
      socket.emit("webrtc-publish-answer", { success: false, message: "Internal Error" });
    }
  });

  socket.on("join-live", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { liveHistoryId, role } = parsedData; // role can be 'host' or 'viewer'

      const userId = globalRoom && globalRoom.split(":")[1];

      socket.liveHistoryId = liveHistoryId;
      socket.liveRole = role;
      // socket.join deferred to after fee check/role check
      console.log(`[WebRTC] Socket ${socket.id} joining live session ${liveHistoryId} as ${role}`);

      // 1. Room Data Synchronization: Send full state to joining user
      const [liveUser, followedSpeakers] = await Promise.all([
        LiveUser.findOne({ liveHistoryId }),
        userId ? FollowerFollowing.find({ fromUserId: userId }) : []
      ]);

      const followedSpeakerIds = followedSpeakers.map(f => f.toUserId.toString());

      if (liveUser) {
        const roomState = {
          liveType: liveUser.liveType,
          maxSpeakers: liveUser.maxSpeakers,
          speakerEntryCost: liveUser.speakerEntryCost,
          speakers: liveUser.speakers.map(s => mapSpeakerForFrontend(s)),
          followedSpeakerIds: followedSpeakerIds,
          moderatorList: liveUser.moderators,
          liveGoal: {
            current: liveUser.goals?.current || 0,
            target: liveUser.goals?.target || 0
          },
          videoUrl: `${process.env.SRS_HLS_HOST || "http://localhost:8080"}/live/${liveHistoryId}.m3u8`
        };

        socket.emit("liveRoomConnect", roomState);
        console.log(`[LiveChat] Sent initial room state to ${socket.id}`);
      }

      // Send pinned message if exists
      const liveHistory = await LiveHistory.findById(liveHistoryId);
      if (liveHistory && liveHistory.pinnedMessage && liveHistory.pinnedMessage.messageId) {
        socket.emit("pinnedMessage", JSON.stringify({
          ...liveHistory.pinnedMessage.toObject(),
          liveHistoryId: liveHistoryId
        }));
      }

      if (role === "viewer") {
        if (liveUser.viewerEntryCost > 0) {
          if (!socket.viewerFeePayment) socket.viewerFeePayment = {};
          const key = liveHistoryId;

          if (!socket.viewerFeePayment[key]) {
            socket.viewerFeePayment[key] = (async () => {
              const isPaid = liveUser.paidViewers ? liveUser.paidViewers.map(id => id.toString()).includes(userId.toString()) : false;
              const isModerator = liveUser.moderators ? liveUser.moderators.map(m => m.toString()).includes(userId.toString()) : false;
              const isHost = liveUser.userId.toString() === userId.toString();

              if (!isPaid && !isModerator && !isHost) {
                if (!parsedData.confirmPay) {
                  return { success: false, message: "Payment confirmation required.", needsConfirm: true };
                }

                const user = await User.findById(userId);
                if (!user) {
                  return { success: false, message: "User not found." };
                }

                // Deduct coins using atomic safety
                const result = await User.findOneAndUpdate(
                  { _id: userId, coin: { $gte: liveUser.viewerEntryCost } },
                  { $inc: { coin: -liveUser.viewerEntryCost } },
                  { new: true }
                );

                if (!result) {
                  return { success: false, message: "Insufficient coins to view this live stream." };
                }

                // Credit Creator
                await User.findByIdAndUpdate(liveUser.userId, {
                  $inc: { coin: liveUser.viewerEntryCost, receivedCoin: liveUser.viewerEntryCost }
                });

                // Record History
                await History.create({
                  userId: user._id,
                  otherUserId: liveUser.userId,
                  coin: liveUser.viewerEntryCost,
                  type: 3,
                  uniqueId: generateHistoryUniqueId(),
                  date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
                });

                // Add to paidViewers
                if (!liveUser.paidViewers) liveUser.paidViewers = [];
                liveUser.paidViewers.push(user._id);
                await liveUser.save();

                console.log(`[PaidStream] Viewer ${userId} paid ${liveUser.viewerEntryCost} to join.`);

                // Notifications
                const creatorRoom = "globalRoom:" + liveUser.userId;
                io.in(creatorRoom).emit("liveFeeNotification", {
                  amount: liveUser.viewerEntryCost,
                  type: "viewer_entry",
                  senderName: user.name,
                  message: `${user.name} paid ${liveUser.viewerEntryCost} coins to join.`
                });

                socket.emit("liveFeeNotification", {
                  amount: liveUser.viewerEntryCost,
                  type: "viewer_entry",
                  message: `You paid ${liveUser.viewerEntryCost} coins to join.`
                });

                return { success: true };
              }
              return { success: true, alreadyPaid: true };
            })();
          }

          const paymentResult = await socket.viewerFeePayment[key];
          if (!paymentResult.success) {
            if (paymentResult.needsConfirm) {
              delete socket.viewerFeePayment[key];
            }
            return socket.emit("liveError", { message: paymentResult.message, needsConfirm: paymentResult.needsConfirm, amount: liveUser.viewerEntryCost });
          }

          // Success: Join the room
          socket.join(liveHistoryId);
          console.log(`[WebRTC] Viewer ${socket.id} joined room ${liveHistoryId} after payment verification.`);
        } else {
          // Free stream: Join immediately
          socket.join(liveHistoryId);
          console.log(`[WebRTC] Viewer ${socket.id} joined room ${liveHistoryId} (Free Stream).`);
        }

        // Increment Total Users join count for Live statistics
        await LiveHistory.findByIdAndUpdate(liveHistoryId, { $inc: { totalUser: 1 } }).catch(err => console.error("Error updating totalUser:", err));

        // Notify the host that a new viewer has connected to start WebRTC signaling [DISABLED for HLS]
        console.log(`[WebRTC] Socket Listen => Viewer Joined: ${socket.id} in room ${liveHistoryId}`);
        // socket.to(liveHistoryId).emit("user-connected", { socketId: socket.id, role: "viewer" });
      } else if (role === "host") {
        socket.join(liveHistoryId);
        console.log(`[WebRTC] Host ${socket.id} joined room ${liveHistoryId}`);
      }

      // Log current room members for debugging
      const roomSockets = await io.in(liveHistoryId).fetchSockets();
      console.log(`[WebRTC] Room ${liveHistoryId} now has ${roomSockets.length} socket(s): [${roomSockets.map(s => s.id).join(", ")}]`);
    } catch (error) {
      console.error("Error in join-live:", error);
    }
  });

  socket.on("webrtc-offer", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { sdp, to } = parsedData;
      if (!to || !sdp) {
        console.error(`[WebRTC] webrtc-offer missing fields — to: ${to}, sdp: ${!!sdp}`);
        return;
      }
      console.log(`[WebRTC] Relay offer from ${socket.id} to ${to}`);
      io.to(to).emit("webrtc-offer", { sdp, from: socket.id });
    } catch (error) {
      console.error("Error in webrtc-offer:", error);
    }
  });

  socket.on("webrtc-answer", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { sdp, to } = parsedData;
      if (!to || !sdp) {
        console.error(`[WebRTC] webrtc-answer missing fields — to: ${to}, sdp: ${!!sdp}`);
        return;
      }
      console.log(`[WebRTC] Relay answer from ${socket.id} to ${to}`);
      io.to(to).emit("webrtc-answer", { sdp, from: socket.id });
    } catch (error) {
      console.error("Error in webrtc-answer:", error);
    }
  });

  socket.on("webrtc-ice-candidate", (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { candidate, to } = parsedData;
      if (!to || !candidate) {
        console.error(`[WebRTC] webrtc-ice-candidate missing fields — to: ${to}, candidate: ${!!candidate}`);
        return;
      }
      console.log(`[WebRTC] Relay ICE candidate from ${socket.id} to ${to}`);
      io.to(to).emit("webrtc-ice-candidate", { candidate, from: socket.id });
    } catch (error) {
      console.error("Error in webrtc-ice-candidate:", error);
    }
  });

  // --- Live Chat (Many-to-Many) Feature ---

  // 1. Request to be a speaker
  socket.on("requestSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userId, name, image }
      console.log(`[LiveChat] User ${parsedData.userId} requested to speak in ${parsedData.liveHistoryId}`);

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (liveUser && liveUser.liveType === 1) {
        // Broadcast request to moderators
        io.in(parsedData.liveHistoryId).emit("speakerRequestReceived", parsedData);
      }
    } catch (error) {
      console.error("Error in requestSpeaker:", error);
    }
  });

  // 2. Approve speaker request (Moderator only)
  socket.on("approveSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userId, moderatorId }

      const [liveUser, user] = await Promise.all([
        LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId }),
        User.findById(parsedData.userId)
      ]);

      if (!liveUser || liveUser.liveType !== 1) return;

      // Verify moderator
      if (!liveUser.moderators.includes(new mongoose.Types.ObjectId(parsedData.moderatorId))) {
        return socket.emit("liveError", { message: "Only moderators can approve speakers." });
      }

      // Check speaker limit
      if (liveUser.speakers.length >= liveUser.maxSpeakers) {
        return socket.emit("liveError", { message: `Speaker limit of ${liveUser.maxSpeakers} reached.` });
      }

      // Add to speakers array
      const newSpeaker = {
        userId: user._id,
        name: user.name,
        image: user.image,
        socketId: "", // Will be filled when they join via WebRTC
        isMuted: false,
        isCameraOff: false,
        isPaid: liveUser.speakerEntryCost > 0 ? false : true
      };

      liveUser.speakers.push(newSpeaker);
      await liveUser.save();

      // Notify the user they were approved
      io.in("globalRoom:" + parsedData.userId).emit("speakerApproved", { liveHistoryId: parsedData.liveHistoryId });

      // Notify the room (Filter by isPaid to prevent showing pre-paid speakers in grid)
      io.in(parsedData.liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));
    } catch (error) {
      console.error("Error in approveSpeaker:", error);
    }
  });

  // 3. Join as Speaker (Finalize)
  socket.on("joinAsSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { liveHistoryId, userId } = parsedData;

      const liveUser = await LiveUser.findOne({ liveHistoryId });
      if (!liveUser) return;

      // Update socketId in speakers array
      const speakerIndex = liveUser.speakers.findIndex(s => s.userId.toString() === userId.toString());
      if (speakerIndex === -1) {
        return socket.emit("liveError", { message: "You are not an approved speaker. Please request to speak first." });
      }

      const speaker = liveUser.speakers[speakerIndex];

      // Handle Coin Deduction for Speaker if not paid yet
      if (liveUser.speakerEntryCost > 0 && !speaker.isPaid) {
        if (!parsedData.confirmPay) {
          return socket.emit("liveError", { message: "Payment confirmation required for speaker fee.", needsConfirm: true, amount: liveUser.speakerEntryCost });
        }

        // Atomic Deduct
        const result = await User.findOneAndUpdate(
          { _id: userId, coin: { $gte: liveUser.speakerEntryCost } },
          { $inc: { coin: -liveUser.speakerEntryCost } },
          { new: true }
        );

        if (!result) {
          return socket.emit("liveError", { message: "Insufficient coins to join as speaker." });
        }

        // Credit Creator
        await User.findByIdAndUpdate(liveUser.userId, {
          $inc: { coin: liveUser.speakerEntryCost, receivedCoin: liveUser.speakerEntryCost }
        });

        // Record History
        await History.create({
          userId: userId,
          otherUserId: liveUser.userId,
          coin: liveUser.speakerEntryCost,
          type: 2, // Speaker entry fee
          uniqueId: generateHistoryUniqueId(),
          date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        });

        speaker.isPaid = true;

        // Notifications
        const creatorRoom = "globalRoom:" + liveUser.userId;
        const speakerUser = await User.findById(userId);
        io.in(creatorRoom).emit("liveFeeNotification", {
          amount: liveUser.speakerEntryCost,
          type: "speaker_entry",
          senderName: speakerUser ? speakerUser.name : "Speaker",
          message: `${speakerUser ? speakerUser.name : "Speaker"} paid ${liveUser.speakerEntryCost} coins to join the audio grid.`
        });

        socket.emit("liveFeeNotification", {
          amount: liveUser.speakerEntryCost,
          type: "speaker_entry",
          message: `You paid ${liveUser.speakerEntryCost} coins to join the audio grid.`
        });

        // Push Notifications
        try {
          const creatorUser = await User.findById(liveUser.userId);
          if (creatorUser && creatorUser.fcmToken) {
            await sendNotification({
              userId: creatorUser._id,
              title: "Coins Received 💰",
              body: `${speakerUser ? speakerUser.name : "Speaker"} paid ${liveUser.speakerEntryCost} coins to join your audio grid.`,
              type: "LIVE_FEE",
              contentId: liveHistoryId,
              senderId: userId,
              senderName: speakerUser ? speakerUser.name : "Speaker",
              senderImage: speakerUser ? speakerUser.image : "",
              fcmToken: creatorUser.fcmToken,
            });
          }

          if (speakerUser && speakerUser.fcmToken) {
            await sendNotification({
              userId: userId,
              title: "Payment Confirmation 💸",
              body: `You paid ${liveUser.speakerEntryCost} coins to join the audio grid.`,
              type: "LIVE_FEE",
              contentId: liveHistoryId,
              fcmToken: speakerUser.fcmToken,
            });
          }
        } catch (notifErr) {
          console.error("Error sending push notifications in joinAsSpeaker:", notifErr);
        }
      }

      speaker.socketId = socket.id;
      await liveUser.save();

      socket.join(liveHistoryId);
      socket.liveHistoryId = liveHistoryId;
      socket.liveRole = "speaker";

      // Broadcast to room so others start WebRTC signaling
      socket.to(liveHistoryId).emit("user-connected", { socketId: socket.id, role: "speaker" });

      io.in(liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));
      console.log(`[LiveChat] User ${userId} joined as speaker in ${liveHistoryId}`);
    } catch (error) {
      console.error("Error in joinAsSpeaker:", error);
    }
  });

  // 4. Leave Speaker position
  socket.on("leaveSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const { liveHistoryId, userId } = parsedData;

      const liveUser = await LiveUser.findOne({ liveHistoryId });
      if (!liveUser) return;

      liveUser.speakers = liveUser.speakers.filter(s => s.userId.toString() !== userId.toString());
      await liveUser.save();

      socket.liveRole = "viewer";
      socket.to(liveHistoryId).emit("user-disconnected", socket.id);
      io.in(liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));
    } catch (error) {
      console.error("Error in leaveSpeaker:", error);
    }
  });

  // 5. Toggle Media (Mic/Camera)
  socket.on("toggleSpeakerMedia", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userId, type: 'mic' | 'cam', value: boolean }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return;

      const speakerIndex = liveUser.speakers.findIndex(s => s.userId.toString() === parsedData.userId.toString());
      if (speakerIndex !== -1) {
        const speaker = liveUser.speakers[speakerIndex];

        if (parsedData.type === 'mic') {
          // If speaker is muted by moderator, they can only stay muted (value=false)
          // parsedData.value is the DESIRED state (true=mic on, false=mic off)
          if (speaker.isMutedByModerator && parsedData.value === true) {
            return socket.emit("liveError", { message: "You are muted by the moderator." });
          }
          liveUser.speakers[speakerIndex].isMuted = !parsedData.value;
        }

        if (parsedData.type === 'cam') liveUser.speakers[speakerIndex].isCameraOff = !parsedData.value;
        await liveUser.save();
      }

      io.in(parsedData.liveHistoryId).emit("speakerListUpdate", liveUser.speakers.filter(s => s.isPaid).map(s => mapSpeakerForFrontend(s)));
    } catch (error) {
      console.error("Error in toggleSpeakerMedia:", error);
    }
  });

  // 6. Moderation: Promote/Demote
  socket.on("promoteModerator", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return;

      // Access Control: Only Host can promote
      if (liveUser.userId.toString() !== id) {
        return socket.emit("liveError", { message: "Only the host can promote moderators." });
      }

      if (!liveUser.moderators.includes(new mongoose.Types.ObjectId(parsedData.targetUserId))) {
        liveUser.moderators.push(parsedData.targetUserId);
        await liveUser.save();
      }
      io.in(parsedData.liveHistoryId).emit("moderatorListUpdate", liveUser.moderators);
    } catch (error) {
      console.error("Error in promoteModerator:", error);
    }
  });

  socket.on("demoteModerator", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return;

      // Access Control: Only Host can demote
      if (liveUser.userId.toString() !== id) {
        return socket.emit("liveError", { message: "Only the host can demote moderators." });
      }

      if (liveUser.moderators.includes(new mongoose.Types.ObjectId(parsedData.targetUserId))) {
        liveUser.moderators = liveUser.moderators.filter(m => m.toString() !== parsedData.targetUserId.toString());
        await liveUser.save();
      }
      io.in(parsedData.liveHistoryId).emit("moderatorListUpdate", liveUser.moderators);
    } catch (error) {
      console.error("Error in demoteModerator:", error);
    }
  });


  // 7. Update Live Settings (Goals/Rules)
  socket.on("updateLiveSettings", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, speakerEntryCost, goals }

      const liveUser = await LiveUser.findOne({ liveHistoryId: parsedData.liveHistoryId });
      if (!liveUser) return;

      if (parsedData.speakerEntryCost !== undefined) liveUser.speakerEntryCost = parsedData.speakerEntryCost;
      if (parsedData.viewerEntryCost !== undefined) liveUser.viewerEntryCost = parsedData.viewerEntryCost;
      if (parsedData.goals) liveUser.goals = parsedData.goals;

      await liveUser.save();
      io.in(parsedData.liveHistoryId).emit("liveSettingsUpdated", {
        speakerEntryCost: liveUser.speakerEntryCost,
        viewerEntryCost: liveUser.viewerEntryCost,
        goals: liveUser.goals
      });
    } catch (error) {
      console.error("Error in updateLiveSettings:", error);
    }
  });

  socket.on("endLive", async (data) => {
    console.log("data in endLive: ", data);

    const parsedData = typeof data === "string" ? JSON.parse(data) : data;
    console.log("parsedData in endLive: ", parsedData);

    io.in(parsedData?.liveHistoryId).emit("endLive", data);

    try {
      const [user, liveHistory] = await Promise.all([User.findOne({ liveHistoryId: parsedData?.liveHistoryId }), LiveHistory.findById(parsedData?.liveHistoryId)]);

      if (user) {
        if (user.isLive) {
          liveHistory.endTime = moment().format("HH:mm:ss");

          var date1 = moment(liveHistory.startTime, "HH:mm:ss");
          var date2 = moment(liveHistory.endTime, "HH:mm:ss");

          var timeDifference = date2.diff(date1);
          var duration = moment.duration(timeDifference);
          var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

          liveHistory.duration = durationTime;

          const [updateLiveHistory, userUpdate] = await Promise.all([
            liveHistory.save(),
            User.findOneAndUpdate(
              { _id: user._id },
              {
                $set: { isLive: false, liveHistoryId: null },
                $inc: {
                  totalLiveViews: liveHistory.totalUser || 0,
                  totalLiveHearts: liveHistory.totalHearts || 0,
                  totalLiveComments: liveHistory.totalLiveChat || 0
                }
              },
              { new: true }
            ),
            LiveUser.deleteOne({ userId: user._id }),
            LiveView.deleteMany({ liveHistoryId: liveHistory._id }),
          ]);

          console.log("userUpdate in endLive with analytics: ", userUpdate);
          console.log("liveUser and related liveView deleted in endLive");
        }

        const sockets = await io.in(parsedData?.liveHistoryId).fetchSockets();
        console.log("sockets.length: ", sockets.length);

        sockets?.length ? io.socketsLeave(parsedData?.liveHistoryId) : console.log("sockets not able to leave in endLive");
      }
    } catch (error) {
      console.error("Error in endLive:", error);
    }
  });

  socket.on("disconnect", async (reason) => {
    const disconnectId = socket.userId || id || (socket.handshake.query.globalRoom && socket.handshake.query.globalRoom.split(":")[1]);
    console.log(`socket disconnect ===============`, disconnectId, socket?.id, reason);

    if (socket.liveHistoryId) {
      socket.to(socket.liveHistoryId).emit("user-disconnected", socket.id);
      console.log(`Socket ${socket.id} disconnected from live room ${socket.liveHistoryId}`);

      // If user was a speaker, remove them from the array
      const liveUser = await LiveUser.findOne({ liveHistoryId: socket.liveHistoryId });
      if (liveUser && disconnectId) {
        const originalLength = liveUser.speakers.length;
        // Filter by userId which is from the socket connection closure (disconnectId)
        liveUser.speakers = liveUser.speakers.filter(s => s.userId.toString() !== disconnectId.toString());

        if (liveUser.speakers.length < originalLength) {
          await liveUser.save();
          io.in(socket.liveHistoryId).emit("speakerListUpdate", liveUser.speakers.map(s => mapSpeakerForFrontend(s)));
          console.log(`[LiveChat] Removed speaker ${disconnectId} on disconnect`);
        }
      }
    }

    const currentGlobalRoom = globalRoom || (disconnectId ? ("globalRoom:" + disconnectId) : null);
    if (currentGlobalRoom) {
      const sockets = await io.in(currentGlobalRoom).fetchSockets();

      if (sockets?.length == 0 && disconnectId) {
        const userId = new mongoose.Types.ObjectId(disconnectId);

        const user = await User.findById(userId);
        if (user) {
          if (user.isLive) {
            const liveHistory = await LiveHistory.findById(user.liveHistoryId);
            console.log("liveHistory in disconnect globalRoom: ", liveHistory);

            if (liveHistory && liveHistory.isSaved) {
              console.log("Live stream is saved, skipping termination logic in disconnect.");
              await User.findOneAndUpdate({ _id: user._id }, { $set: { isOnline: false } }, { new: true });
            } else {
              if (liveHistory) {
                liveHistory.endTime = moment().format("HH:mm:ss");

                var date1 = moment(liveHistory.startTime, "HH:mm:ss");
                var date2 = moment(liveHistory.endTime, "HH:mm:ss");
                var timeDifference = date2.diff(date1);
                var duration = moment.duration(timeDifference);
                var durationTime = moment.utc(duration.asMilliseconds()).format("HH:mm:ss");

                liveHistory.duration = durationTime;
                await liveHistory.save();
              }

              const [userUpdate] = await Promise.all([
                User.findOneAndUpdate({ _id: user._id }, { $set: { isOnline: false, isLive: false, liveHistoryId: null } }, { new: true }),
                LiveUser.deleteOne({ userId: user._id }),
                LiveView.deleteMany({ liveHistoryId: user.liveHistoryId }),
              ]);

              console.log("isOnline in disconnect:", userUpdate?.isOnline, "isLive in disconnect:", userUpdate?.isLive);
              console.log("liveUser and related liveView deleted in disconnect");
            }
          } else {
            // Normal user not in live: just update isOnline to false
            await User.findOneAndUpdate({ _id: user._id }, { $set: { isOnline: false } }, { new: true });
            console.log(`[Socket] Normal user ${disconnectId} is now offline.`);
          }

          if (user.liveHistoryId) {
            const socketInRoom = await io.in(user.liveHistoryId.toString()).fetchSockets();
            console.log("sockets.length: ", socketInRoom.length);

            socketInRoom?.length ? io.socketsLeave(user.liveHistoryId.toString()) : console.log("sockets not able to leave in disconnect");
          }
        }
      }
    }
  });

  // 8. Decline speaker request (Moderator only)
  socket.on("declineSpeaker", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, userId, moderatorId }
      io.in("globalRoom:" + parsedData.userId).emit("speakerDeclined", { liveHistoryId: parsedData.liveHistoryId });
    } catch (error) {
      console.error("Error in declineSpeaker:", error);
    }
  });

  // Update Live Goal
  socket.on("liveGoalUpdate", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, goalType, goalTarget }
      await LiveHistory.findByIdAndUpdate(parsedData.liveHistoryId, {
        goalType: parsedData.goalType,
        goalTarget: parsedData.goalTarget
      });
      io.in(parsedData.liveHistoryId).emit("liveGoalUpdate", data);
    } catch (error) {
      console.error("Error in liveGoalUpdate:", error);
    }
  });

  // Top Gifters Ranking
  socket.on("getTopGifters", async (data) => {
    try {
      const parsedData = typeof data === "string" ? JSON.parse(data) : data;
      // { liveHistoryId, hostUserId }

      const topGifters = await History.aggregate([
        { $match: { type: 1, otherUserId: new mongoose.Types.ObjectId(parsedData.hostUserId) } },
        { $group: { _id: "$userId", totalCoins: { $sum: "$coin" } } },
        { $sort: { totalCoins: -1 } },
        { $limit: 3 },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user"
          }
        },
        { $unwind: "$user" },
        {
          $project: {
            _id: 1,
            totalCoins: 1,
            name: "$user.name",
            userName: "$user.userName",
            image: "$user.image"
          }

        }
      ]);

      io.in(parsedData.liveHistoryId).emit("topGifters", { topGifters });
    } catch (error) {
      console.error("Error in getTopGifters:", error);
    }
  });
});

const emitLiveStats = async (liveHistoryId) => {
  try {
    const [liveHistory, liveViewCount] = await Promise.all([
      LiveHistory.findById(liveHistoryId),
      LiveView.countDocuments({ liveHistoryId })
    ]);

    if (liveHistory) {
      const stats = {
        liveHistoryId: liveHistoryId.toString(),
        views: liveViewCount,
        hearts: liveHistory.totalHearts || 0,
        comments: liveHistory.totalLiveChat || 0,
        gifts: liveHistory.totalGift || 0
      };

      console.log(`[StatsUpdate] Emitting stats for ${liveHistoryId}:`, stats);
      io.in(liveHistoryId.toString()).emit("liveStats", stats);
    }
  } catch (error) {
    console.error("Error in emitLiveStats:", error);
  }
};
