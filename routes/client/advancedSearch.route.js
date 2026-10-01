const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");
const AdvancedSearchController = require("../../controllers/client/advancedSearch.controller");

// Advanced Search (Categorized Results)
route.get("/advanced", checkAccessWithSecretKey(), AdvancedSearchController.advancedSearch);

// Get User's Unified Search History (List of Keywords)
route.get("/history", checkAccessWithSecretKey(), AdvancedSearchController.getSearchHistory);

// Clear User's Unified Search History
route.delete("/history", checkAccessWithSecretKey(), AdvancedSearchController.clearSearchHistory);

// Get real-time autocomplete search suggestions
route.get("/suggestions", checkAccessWithSecretKey(), AdvancedSearchController.getSuggestions);

// Get recommended terms/users for You May Like
route.get("/you-may-like", checkAccessWithSecretKey(), AdvancedSearchController.getYouMayLike);

module.exports = route;
