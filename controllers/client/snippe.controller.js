const User = require("../../models/user.model");
const CoinPlan = require("../../models/coinplan.model");
const History = require("../../models/history.model");
const Setting = require("../../models/setting.model");
const SnippeService = require("../../services/payment/snippe.service");
const mongoose = require("mongoose");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const { HISTORY_TYPE } = require("../../types/constant");

/**
 * Create a Snippe Payment
 */
exports.createPayment = async (req, res) => {
    try {
        const { userId, coinPlanId, paymentType, phone, phone_number, name } = req.body;

        if (!userId || !coinPlanId || !paymentType) {
            return res.status(200).json({ status: false, message: "Invalid details provided.", error: "Invalid details provided." });
        }

        const [user, coinPlan, setting] = await Promise.all([
            User.findById(userId),
            CoinPlan.findById(coinPlanId),
            Setting.findOne().sort({ createdAt: -1 })
        ]);

        if (!user) return res.status(200).json({ status: false, message: "User not found.", error: "User not found." });
        if (user.isBlock) return res.status(200).json({ status: false, message: "You are blocked by admin.", error: "You are blocked by admin." });
        if (!coinPlan) return res.status(200).json({ status: false, message: "Coin plan not found.", error: "Coin plan not found." });
        if (!setting || !setting.snippeSwitch) {
            return res.status(200).json({ status: false, message: "Snippe payment is currently disabled.", error: "Snippe payment is currently disabled." });
        }

        const [firstName, ...lastNameParts] = (name || user.name || "Customer").split(" ");
        const lastName = lastNameParts.join(" ") || ".";
        const uniqueId = generateHistoryUniqueId().toString();
        let phoneNumber = phone || phone_number || user.mobileNumber || "";

        if (phoneNumber) {
            // Format phone number to international standard (255 for Tanzania) if it starts with 0
            if (phoneNumber.startsWith("0")) {
                phoneNumber = "255" + phoneNumber.substring(1);
            } else if (!phoneNumber.startsWith("255")) {
                phoneNumber = "255" + phoneNumber;
            }
        }

        // Validation for mobile payment
        if (paymentType === "mobile" && !phoneNumber) {
            console.log("[Snippe-Controller] Validation Failed: Phone number missing for mobile payment.");
            return res.status(200).json({
                status: false,
                message: "Phone number is required for mobile money payments.",
                error: "Phone number is required for mobile money payments."
            });
        }

        // Robust HTTPS Webhook URL generation
        const protocol = "https"; // Force https as required by Snippe
        const host = process.env.BACKEND_URL
            ? process.env.BACKEND_URL.replace("http://", "https://")
            : `${protocol}://${req.get("host")}`.replace("http://", "https://");
        const webhookUrl = `${host.endsWith("/") ? host.slice(0, -1) : host}/client/snippe/webhook`;

        const paymentData = {
            payment_type: paymentType === "dynamic-qr" ? "dynamic" : paymentType,
            type: paymentType === "dynamic-qr" ? "dynamic" : paymentType,
            details: {
                amount: coinPlan.amount,
                currency: setting.currency?.currencyCode || "TZS",
            },
            phone_number: phoneNumber,
            msisdn: phoneNumber,
            reference: uniqueId,
            external_id: uniqueId,
            description: `Purchase of ${coinPlan.coin} coins`,
            message: `Purchase of ${coinPlan.coin} coins`,
            title: `Purchase of ${coinPlan.coin} coins`,
            customer: {
                firstname: firstName,
                lastname: lastName,
                first_name: firstName,
                last_name: lastName,
                name: (name || user.name || "Customer"),
                phone: phoneNumber,
                phone_number: phoneNumber,
                msisdn: phoneNumber,
                email: user.email || "pamchatapp@gmail.com"
            },
            metadata: {
                userId: user._id.toString(),
                coinPlanId: coinPlan._id.toString(),
                uniqueId: uniqueId
            },
            webhook_url: webhookUrl
        };

        if (paymentType === 'card' || paymentType === 'dynamic-qr') {
            paymentData.details.redirect_url = `${host.endsWith("/") ? host.slice(0, -1) : host}/client/snippe/payment-success`;
            paymentData.details.cancel_url = `${host.endsWith("/") ? host.slice(0, -1) : host}/client/snippe/payment-cancel`;
        }

        const response = await SnippeService.initiatePayment(paymentData, setting.snippeApiKey);

        return res.status(200).json({
            status: true,
            message: "Payment initiated successfully.",
            data: response.data || response
        });

    } catch (error) {
        console.error("[Snippe-Controller] Create Payment Error:", error.message);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

/**
 * Handle Snippe Webhook
 */
exports.handleWebhook = async (req, res) => {
    try {
        const signature = req.headers["x-webhook-signature"];
        const eventType = req.headers["x-webhook-event"];
        const payload = JSON.stringify(req.body);

        const setting = await Setting.findOne().sort({ createdAt: -1 });
        if (!setting) {
            return res.status(400).send("Settings not found");
        }

        // Verify Signature
        const isValid = SnippeService.verifySignature(payload, signature, setting.snippeWebhookSigningKey);
        if (!isValid) {
            console.warn("[Snippe-Webhook] Invalid signature detected.");
            return res.status(401).send("Invalid signature");
        }

        console.log(`[Snippe-Webhook] Received event: ${eventType}`);

        // Handle completed payment/payout
        if (eventType === "payout.completed" || eventType === "payment.completed") {
            const data = req.body.data;
            const metadata = data.metadata;

            if (metadata && metadata.userId && metadata.coinPlanId) {
                const userId = metadata.userId;
                const coinPlanId = metadata.coinPlanId;
                const uniqueId = metadata.uniqueId || generateHistoryUniqueId();

                const [user, coinPlan] = await Promise.all([
                    User.findById(userId),
                    CoinPlan.findById(coinPlanId)
                ]);

                if (user && coinPlan) {
                    // Check if history already exists to prevent duplicate processing (Idempotency)
                    const existingHistory = await History.findOne({ uniqueId });
                    if (existingHistory) {
                        console.log("[Snippe-Webhook] Payment already processed.");
                        return res.status(200).send("OK");
                    }

                    // Update User Coins
                    await User.updateOne(
                        { _id: user._id },
                        { $inc: { coin: coinPlan.coin } }
                    );

                    // Create History Record
                    await History.create({
                        userId: user._id,
                        planId: coinPlan._id,
                        coin: coinPlan.coin,
                        paymentGateway: "Snippe",
                        uniqueId: uniqueId,
                        type: HISTORY_TYPE.COINPLANPURCHASE,
                        date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
                    });

                    console.log(`[Snippe-Webhook] Successfully processed payment for user ${user.name}`);
                }
            }
        }

        return res.status(200).send("OK");

    } catch (error) {
        console.error("[Snippe-Webhook] Error:", error.message);
        return res.status(500).send("Internal Server Error");
    }
};

/**
 * Trigger or retry a USSD push notification
 */
exports.triggerPush = async (req, res) => {
    try {
        const { reference } = req.params;
        const { phone } = req.body; // Optional

        if (!reference) {
            return res.status(200).json({ status: false, message: "Reference is required.", error: "Reference is required." });
        }

        const setting = await Setting.findOne().sort({ createdAt: -1 });
        if (!setting || !setting.snippeSwitch) {
            return res.status(200).json({ status: false, message: "Snippe payment is currently disabled.", error: "Snippe payment is currently disabled." });
        }

        const response = await SnippeService.triggerPushPayment(reference, setting.snippeApiKey, phone);

        return res.status(200).json({
            status: true,
            message: response.message || "USSD push sent successfully.",
            data: response.data || response
        });

    } catch (error) {
        console.error("[Snippe-Controller] Trigger Push Error:", error.message);
        return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
    }
};

/**
 * Handle Payment Success Redirect (HTML Response)
 */
exports.paymentSuccess = async (req, res) => {
    try {
        return res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Payment Successful</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #f0fdf4; color: #166534; text-align: center; padding: 20px; }
                    .icon { font-size: 64px; color: #22c55e; margin-bottom: 20px; }
                    h1 { font-size: 24px; margin-bottom: 10px; }
                    p { font-size: 16px; color: #15803d; }
                </style>
            </head>
            <body>
                <div class="icon">✅</div>
                <h1>Payment Successful</h1>
                <p>You can now return to the app.</p>
            </body>
            </html>
        `);
    } catch (error) {
        return res.status(500).send("An error occurred");
    }
};

/**
 * Handle Payment Cancel Redirect (HTML Response)
 */
exports.paymentCancel = async (req, res) => {
    try {
        return res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Payment Cancelled</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #fff1f2; color: #9f1239; text-align: center; padding: 20px; }
                    .icon { font-size: 64px; color: #e11d48; margin-bottom: 20px; }
                    h1 { font-size: 24px; margin-bottom: 10px; }
                    p { font-size: 16px; color: #be123c; }
                </style>
            </head>
            <body>
                <div class="icon">❌</div>
                <h1>Payment Cancelled</h1>
                <p>You can now return to the app.</p>
            </body>
            </html>
        `);
    } catch (error) {
        return res.status(500).send("An error occurred");
    }
};
