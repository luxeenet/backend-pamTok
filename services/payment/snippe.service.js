const crypto = require("crypto");

/**
 * Snippe Payment Service
 */
class SnippeService {
    constructor() {
        this.baseUrl = "https://api.snippe.sh/v1";
    }

    /**
     * Initiate a payment
     * @param {Object} paymentData 
     * @param {string} apiKey 
     * @returns {Promise<Object>}
     */
    async initiatePayment(paymentData, apiKey) {
        try {
            console.log("[Snippe-Service] Sending Payload:", JSON.stringify(paymentData, null, 2));
            const response = await fetch(`${this.baseUrl}/payments`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                    "Idempotency-Key": crypto.randomUUID(),
                },
                body: JSON.stringify(paymentData),
            });

            const contentType = response.headers.get("content-type");
            let data;

            if (contentType && contentType.includes("application/json")) {
                data = await response.json();
            } else {
                const text = await response.text();
                console.error("[Snippe-Service] Non-JSON Response:", text);
                throw new Error(`Snippe API returned non-JSON response: ${text.slice(0, 100)}`);
            }

            if (!response.ok) {
                console.error("[Snippe-Service] Payment Initiation Error:", data);
                throw new Error(data.message || data.error || "Snippe Payment API Error");
            }

            return data;
        } catch (error) {
            console.error("[Snippe-Service] Fetch Error:", error.message);
            throw error;
        }
    }

    /**
     * Trigger or retry a USSD push notification for a pending payment
     * @param {string} reference - Payment reference or payment token
     * @param {string} apiKey - Snippe API Key
     * @param {string|null} phone - Optional phone number to send push to
     * @returns {Promise<Object>}
     */
    async triggerPushPayment(reference, apiKey, phone = null) {
        try {
            const url = `${this.baseUrl}/payments/${reference}/push`;
            const options = {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
            };

            if (phone) {
                options.body = JSON.stringify({ phone });
            }

            console.log(`[Snippe-Service] Triggering Push for ${reference}`, phone ? `to ${phone}` : "");

            const response = await fetch(url, options);

            const contentType = response.headers.get("content-type");
            let data;

            if (contentType && contentType.includes("application/json")) {
                data = await response.json();
            } else {
                const text = await response.text();
                console.error("[Snippe-Service] Non-JSON Response:", text);
                throw new Error(`Snippe API returned non-JSON response: ${text.slice(0, 100)}`);
            }

            if (!response.ok) {
                console.error("[Snippe-Service] Trigger Push Error:", data);
                throw new Error(data.message || data.error || "Snippe Trigger Push API Error");
            }

            return data;
        } catch (error) {
            console.error("[Snippe-Service] Fetch Error (Trigger Push):", error.message);
            throw error;
        }
    }

    /**
     * Verify Snippe Webhook Signature
     * @param {string} payload - Raw request body
     * @param {string} signature - X-Webhook-Signature header
     * @param {string} signingKey - Snippe Webhook Signing Key
     * @returns {boolean}
     */
    verifySignature(payload, signature, signingKey) {
        try {
            const hmac = crypto.createHmac("sha256", signingKey);
            const digest = hmac.update(payload).digest("hex");
            return digest === signature;
        } catch (error) {
            console.error("[Snippe-Service] Signature Verification Error:", error.message);
            return false;
        }
    }
}

module.exports = new SnippeService();
