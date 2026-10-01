const express = require("express");
const route = express.Router();

const multer = require("multer");
const storage = require("../../util/multer");
const upload = multer({ storage });
const checkAccessWithSecretKey = require("../../checkAccess");

const BattleController = require("../../controllers/client/battle.controller");

// Accept Challenge (Needs video upload)
route.post(
    "/accept",
    checkAccessWithSecretKey(),
    upload.fields([
        { name: "videoImage", maxCount: 5 },
        { name: "videoUrl", maxCount: 5 },
    ]),
    BattleController.acceptBattle
);

// Ignore Challenge
route.post("/ignore", checkAccessWithSecretKey(), BattleController.ignoreBattle);

// Get pending 1v1 challenges for logged in user
route.get("/pending-challenges", checkAccessWithSecretKey(), BattleController.getPendingChallenges);

// Cast a vote for a battle video
route.post("/vote", checkAccessWithSecretKey(), BattleController.voteBattle);

// Apply a power-up to a battle
route.post("/powerup", checkAccessWithSecretKey(), BattleController.applyPowerUp);

module.exports = route;
