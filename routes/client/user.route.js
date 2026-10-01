//express
const express = require("express");
const route = express.Router();

//multer
const multer = require("multer");
const storage = require("../../util/multer");
const upload = multer({ storage });

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const UserController = require("../../controllers/client/user.controller");
//addeded middel ware 
const quickLoginMiddleware = require("../../middleware/quickLogin.middleware");

//check the user is exists or not with loginType 3 quick(identity)
route.post("/checkUser", checkAccessWithSecretKey(), UserController.checkUser);

//check if userName exists
route.get("/checkUsername", checkAccessWithSecretKey(), UserController.checkUsername);

//user login or sign up
//user login or sign up
route.post("/loginOrSignUp", checkAccessWithSecretKey(), UserController.loginOrSignUp);

//--testing loginsignup withpasowrd

//route.post("/loginAndSignup", checkAccessWithSecretKey(), UserController.loginAndSignup);
//this is new routes fo login

//change password
route.patch("/changePassword", checkAccessWithSecretKey(), quickLoginMiddleware, UserController.changePassword);

//get linked devices
route.get("/getLinkedDevices", checkAccessWithSecretKey(), quickLoginMiddleware, UserController.getLinkedDevices);

//remove device
route.patch("/removeDevice", checkAccessWithSecretKey(), quickLoginMiddleware, UserController.removeDevice);

//recover account
route.post("/recoverAccount", checkAccessWithSecretKey(), UserController.recoverAccount);

//regenerate recovery key
route.patch("/regenerateRecoveryKey", checkAccessWithSecretKey(), quickLoginMiddleware, UserController.regenerateRecoveryKey);
//the end


//update profile of the user
route.patch("/update", checkAccessWithSecretKey(), upload.fields([{ name: "image", maxCount: 1 }, { name: "coverImage", maxCount: 1 }]), UserController.update);

//update chat monetization settings
route.put("/updateChatSettings", checkAccessWithSecretKey(), UserController.updateChatSettings);

//get user profile who login
route.get("/getProfile", checkAccessWithSecretKey(), UserController.getProfile);

//get user profile with total count of followers, total count of following and total count of videos and posts's likes (for own user profile)
route.get("/getUserProfile", checkAccessWithSecretKey(), UserController.getUserProfile);

//get user's coin
route.get("/getUserCoin", checkAccessWithSecretKey(), UserController.getUserCoin);

//get recommended profiles (horizontal list)
route.get("/getRecommendationList", checkAccessWithSecretKey(), UserController.getRecommendationList);

//get all reveived gift by user
route.get("/receviedGiftByUser", checkAccessWithSecretKey(), UserController.receviedGiftByUser);

//update password
route.patch("/updatePassword", checkAccessWithSecretKey(), UserController.updatePassword);

//set password
route.patch("/setPassword", checkAccessWithSecretKey(), UserController.setPassword);

//delete user account
route.delete("/deleteUserAccount", checkAccessWithSecretKey(), UserController.deleteUserAccount);

//get stream key
route.get("/stream-key", checkAccessWithSecretKey(), UserController.getStreamKey);

//generate stream key
route.post("/stream-key", checkAccessWithSecretKey(), UserController.generateStreamKey);

//save live
route.post("/save-live", checkAccessWithSecretKey(), UserController.saveLive);

//delete saved live
route.post("/delete-saved-live", checkAccessWithSecretKey(), UserController.deleteSavedLive);

// ─── Feed Preference ─────────────────────────────────────────────────────────
// GET  /client/user/feedPreference?userId=... → returns preference + time stats
route.get("/feedPreference", checkAccessWithSecretKey(), UserController.getFeedPreference);
// POST /client/user/feedPreference { userId, preference?, reelsSeconds?, homeSeconds? }
route.post("/feedPreference", checkAccessWithSecretKey(), UserController.updateFeedPreference);

module.exports = route;
