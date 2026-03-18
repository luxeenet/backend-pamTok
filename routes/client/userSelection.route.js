const express = require("express");
const route = express.Router();

const UserSelectionController = require("../../controllers/client/userSelection.controller");

const checkAccess = require("../../checkAccess");

route.get("/getMentionableUsers", checkAccess(), UserSelectionController.getMentionableUsers);

module.exports = route;
