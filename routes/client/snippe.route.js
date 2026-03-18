const express = require("express");
const router = express.Router();
const SnippeController = require("../../controllers/client/snippe.controller");
const checkAccess = require("../../checkAccess"); // checkAccess is in the root

// Initiate Payment
router.post("/pay", checkAccess(), SnippeController.createPayment);

// Trigger/Retry USSD Push
router.post("/push/:reference", checkAccess(), SnippeController.triggerPush);

// Webhook (No checkAccess here because it's called by Snippe server)
router.post("/webhook", SnippeController.handleWebhook);

// Success Redirect (No checkAccess since it is navigated to by user browser WebView)
router.get("/payment-success", SnippeController.paymentSuccess);

// Cancel Redirect
router.get("/payment-cancel", SnippeController.paymentCancel);

module.exports = router;
