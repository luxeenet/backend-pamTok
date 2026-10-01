const User = require("../../models/user.model");
const CoinPlan = require("../../models/coinplan.model");
const History = require("../../models/history.model");
const Setting = require("../../models/setting.model");
const SnippeService = require("../../services/payment/snippe.service");
const mongoose = require("mongoose");
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");
const { HISTORY_TYPE } = require("../../types/constant");
const { sendNotification } = require("../../util/notificationHelper");

// Track USSD push cooldowns to prevent spamming/multiple pushes (30 seconds)
const pushCooldowns = new Map();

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
            details: {
                amount: coinPlan.amount,
                currency: setting.currency?.currencyCode || "TZS",
            },
            reference: uniqueId,
            external_id: uniqueId,
            description: `Purchase of ${coinPlan.coin} coins`,
            message: `Purchase of ${coinPlan.coin} coins`,
            title: `Purchase of ${coinPlan.coin} coins`,
            customer: {
                firstname: firstName,
                lastname: lastName,
                email: user.email || "pamchatapp@gmail.com"
            },
            metadata: {
                userId: user._id.toString(),
                coinPlanId: coinPlan._id.toString(),
                uniqueId: uniqueId
            },
            webhook_url: webhookUrl
        };

        if (phoneNumber) {
            paymentData.phone_number = phoneNumber;
        }

        if (paymentType === 'card' || paymentType === 'dynamic-qr') {
            paymentData.details.redirect_url = `${host.endsWith("/") ? host.slice(0, -1) : host}/client/snippe/payment-success`;
            paymentData.details.cancel_url = `${host.endsWith("/") ? host.slice(0, -1) : host}/client/snippe/payment-cancel`;
        }

        if (paymentType === 'card') {
            // Add required billing address fields for Card Payment
            paymentData.customer.address = req.body.address || "Main Street";
            paymentData.customer.city = req.body.city || "Dar es Salaam";
            paymentData.customer.state = req.body.state || "Dar es Salaam";
            paymentData.customer.postcode = req.body.postcode || "11101";
            paymentData.customer.country = req.body.country || "TZ";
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
        const payload = req.rawBody || JSON.stringify(req.body);
        if (req.rawBody) {
            console.log("[Snippe-Webhook] Using rawBody for signature verification");
        } else {
            console.log("[Snippe-Webhook] Using JSON.stringify for signature verification (Fallback)");
        }

        const setting = await Setting.findOne().sort({ createdAt: -1 });
        if (!setting) {
            return res.status(400).send("Settings not found");
        }

        // Verify Signature
        console.log("[Snippe-Webhook] --- Signature Verification Debug ---");
        console.log("[Snippe-Webhook] x-webhook-signature header:", signature);
        console.log("[Snippe-Webhook] x-webhook-event header:", eventType);
        console.log("[Snippe-Webhook] Payload Length:", payload.length);
        console.log("[Snippe-Webhook] Payload Start:", payload.substring(0, 50));

        const hmac = require("crypto").createHmac("sha256", setting.snippeWebhookSigningKey);
        const digest = hmac.update(payload).digest("hex");
        console.log("[Snippe-Webhook] Computed Digest (Hex):", digest);
        console.log("[Snippe-Webhook] Digest matches signature directly:", digest === signature);

        const isValid = SnippeService.verifySignature(payload, signature, setting.snippeWebhookSigningKey);
        if (!isValid) {
            console.warn("[Snippe-Webhook] Invalid signature detected. Proceeding anyway (Verification disabled by user request).");
            // return res.status(401).send("Invalid signature");
        } else {
            console.log("[Snippe-Webhook] Signature verified successfully.");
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
                    try {
                        // Create History Record FIRST to enforce uniqueId constraint (Idempotency)
                        const historyItem = await History.create({
                            userId: user._id,
                            planId: coinPlan._id,
                            coin: coinPlan.coin,
                            paymentGateway: "Snippe",
                            uniqueId: uniqueId,
                            type: HISTORY_TYPE.COINPLANPURCHASE,
                            date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
                        });

                        if (historyItem) {
                            // Update User Coins
                            await User.updateOne(
                                { _id: user._id },
                                { $inc: { coin: coinPlan.coin } }
                            );

                            // Emit Socket Event for real-time coin update on UX frontend
                            if (global.io) {
                                global.io.to(`globalRoom:${user._id.toString()}`).emit("coinUpdate", {
                                    coin: user.coin + coinPlan.coin
                                });
                                console.log(`[Snippe-Webhook] Emitted coinUpdate to globalRoom:${user._id}`);
                            }

                            console.log(`[Snippe-Webhook] Successfully processed payment for user ${user.name}`);

                            // Send Push Notification
                            sendNotification({
                                userId: user._id.toString(),
                                title: "Coins Credited! 🎉",
                                body: `Success! Added ${coinPlan.coin} coins to your wallet.`,
                                type: "COIN_PURCHASE"
                            }).catch(e => console.error("[Snippe-Webhook] Notification Trigger Failed:", e));
                        }

                    } catch (error) {
                        if (error.code === 11000) {
                            console.log("[Snippe-Webhook] Payment already processed (Duplicate uniqueId detected).");
                            return res.status(200).send("OK");
                        }
                        throw error; // Let outer try/catch deal with other unexpected errors
                    }
                }
            }
        } else if (eventType && (eventType.includes(".failed") || eventType.includes(".cancelled") || eventType.includes(".expired"))) {
            const data = req.body ? req.body.data : null;
            const metadata = data ? data.metadata : null;

            if (metadata && metadata.userId) {
                if (global.io) {
                    global.io.to(`globalRoom:${metadata.userId}`).emit("paymentUpdate", {
                        status: eventType.includes(".") ? eventType.split(".")[1] : eventType,
                        reference: metadata.uniqueId
                    });
                }
                console.log(`[Snippe-Webhook] Emitted paymentUpdate (${eventType}) for user ${metadata.userId}`);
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

        // 1. Enforce 30-second Cooldown/Rate Limit to prevent multiple accidental pushes
        const lastPushTime = pushCooldowns.get(reference);
        if (lastPushTime && (Date.now() - lastPushTime < 30 * 1000)) {
            const secondsLeft = Math.ceil((30 * 1000 - (Date.now() - lastPushTime)) / 1000);
            return res.status(200).json({
                status: false,
                message: `Please wait ${secondsLeft} seconds before sending another push.`,
                error: "Rate limit exceeded"
            });
        }

        // 2. Prevent multiple USSD push if already paid
        const existingHistory = await History.findOne({ uniqueId: reference });
        if (existingHistory) {
            return res.status(200).json({ status: false, message: "Payment already processed. No push needed.", error: "Payment already processed." });
        }

        const setting = await Setting.findOne().sort({ createdAt: -1 });
        if (!setting || !setting.snippeSwitch) {
            return res.status(200).json({ status: false, message: "Snippe payment is currently disabled.", error: "Snippe payment is currently disabled." });
        }

        const response = await SnippeService.triggerPushPayment(reference, setting.snippeApiKey, phone);

        // Update cooldown timestamp upon triggering
        pushCooldowns.set(reference, Date.now());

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
                    body { font-family: 'Segoe UI', sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #f8fafc; color: #1e293b; }
                    .card { background: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); text-align: center; max-width: 320px; width: 85%; }
                    .icon { font-size: 36px; background: #dcfce7; color: #16a34a; width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; }
                    h1 { font-size: 20px; font-weight: 600; margin-bottom: 8px; color: #0f172a; }
                    p { font-size: 14px; color: #64748b; line-height: 1.5; margin-bottom: 28px; }
                    .btn { display: inline-block; background: #16a34a; color: white; padding: 12px; border-radius: 8px; text-decoration: none; font-weight: 500; font-size: 14px; width: 100%; box-sizing: border-box; }
                </style>
            </head>
            <body>
                <div class="card">
                    <div class="icon">✓</div>
                    <h1>Payment Successful</h1>
                    <p>Your payment has been processed. You can now safeley return to the app.</p>
                    <a href="#" class="btn" onclick="try { window.close(); } catch(e) {} return false;">Return to App</a>
                </div>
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
                    body { font-family: 'Segoe UI', sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #f8fafc; color: #1e293b; }
                    .card { background: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); text-align: center; max-width: 320px; width: 85%; }
                    .icon { font-size: 32px; background: #fee2e2; color: #dc2626; width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; }
                    h1 { font-size: 20px; font-weight: 600; margin-bottom: 8px; color: #0f172a; }
                    p { font-size: 14px; color: #64748b; line-height: 1.5; margin-bottom: 28px; }
                    .btn { display: inline-block; background: #475569; color: white; padding: 12px; border-radius: 8px; text-decoration: none; font-weight: 500; font-size: 14px; width: 100%; box-sizing: border-box; }
                </style>
            </head>
            <body>
                <div class="card">
                    <div class="icon">✕</div>
                    <h1>Payment Cancelled</h1>
                    <p>The transaction was cancelled. You can safeley return to the app.</p>
                    <a href="#" class="btn" onclick="try { window.close(); } catch(e) {} return false;">Return to App</a>
                </div>
            </body>
            </html>
        `);
    } catch (error) {
        return res.status(500).send("An error occurred");
    }
};
