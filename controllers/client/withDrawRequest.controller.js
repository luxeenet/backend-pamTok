const WithDrawRequest = require("../../models/withDrawRequest.model");

//import model
const User = require("../../models/user.model");
const History = require("../../models/history.model");
const Currency = require("../../models/currency.model");
const Setting = require("../../models/setting.model");

//mongoose
const mongoose = require("mongoose");

//private key
const admin = require("../../util/privateKey");

//generateHistoryUniqueId
const { generateHistoryUniqueId } = require("../../util/generateHistoryUniqueId");

//convert coin into amount (in default currency)
exports.coinToAmount = async (req, res) => {
  try {
    if (!req.query.coin) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const coin = Number(req.query.coin);
    let currencySymbol = "$";
    let currencyCode = "USD";
    let exchangeRate = 1;

    // Get user's currency if userId is provided
    if (req.query.userId && mongoose.Types.ObjectId.isValid(req.query.userId)) {
      const user = await User.findById(req.query.userId);
      if (user && user.country) {
        const currency = await Currency.findOne({
          $or: [{ name: new RegExp(`^${user.country}$`, "i") }, { countryCode: new RegExp(`^${user.country}$`, "i") }],
        });
        if (currency) {
          currencySymbol = currency.symbol;
          currencyCode = currency.currencyCode;
          exchangeRate = currency.exchangeRate || 1;
        }
      }
    }

    const setting = global.settingJSON && Object.keys(global.settingJSON).length > 0 ? global.settingJSON : await Setting.findOne().sort({ createdAt: -1 });
    if (!setting) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    // Default to setting currency if user currency wasn't found
    if (exchangeRate === 1 && setting.currency) {
      currencySymbol = setting.currency.symbol || currencySymbol;
      currencyCode = setting.currency.currencyCode || currencyCode;
      exchangeRate = setting.currency.exchangeRate || 1;
    }

    let amount = 0;
    // Prioritize withdrawalRatioCoin over minCoinForCashOut
    if (setting.withdrawalRatioCoin > 0 && setting.withdrawalRatioAmount > 0) {
      amount = parseFloat((coin / setting.withdrawalRatioCoin) * setting.withdrawalRatioAmount * exchangeRate).toFixed(2);
    } else {
      amount = parseFloat((coin / (setting.minCoinForCashOut || 1)) * exchangeRate).toFixed(2);
    }

    return res.status(200).json({
      status: true,
      message: "The Coin converted to the amount.",
      data: {
        amount: amount,
        currencySymbol: currencySymbol,
        currencyCode: currencyCode,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};

//Withdraw request made by particular user
exports.createWithdrawRequest = async (req, res) => {
  try {
    if (!req.body.userId || !req.body.paymentGateway || !req.body.paymentDetails || !req.body.coin) {
      return res.status(200).json({ status: false, message: "Oops ! Invalid details." });
    }

    const uniqueId = generateHistoryUniqueId();
    const userId = new mongoose.Types.ObjectId(req.body.userId);
    const coin = Number(req.body.coin);
    const paymentGateway = req.body.paymentGateway.trim();

    const user = await User.findOne({ _id: userId });
    if (!user) {
      return res.status(200).json({ status: false, message: "User does not found." });
    }

    if (user.isBlock) {
      return res.status(200).json({ status: false, message: "you are blocked by admin!" });
    }

    if (!global.settingJSON) {
      return res.status(200).json({ status: false, message: "Setting does not found." });
    }

    if (coin > user.coin) {
      return res.status(200).json({ status: false, message: "The user does not have sufficient funds to make the withdrawal." });
    }

    if (coin < global.settingJSON.minWithdrawalRequestedCoin) {
      return res.status(200).json({ status: false, message: "Oops ! withdrawal requested coin must be greater than specified by the admin." });
    }

    let exchangeRate = 1;
    if (user.country) {
      const currency = await Currency.findOne({
        $or: [{ name: new RegExp(`^${user.country}$`, "i") }, { countryCode: new RegExp(`^${user.country}$`, "i") }],
      });
      if (currency) {
        exchangeRate = currency.exchangeRate || 1;
      }
    }

    let withdrawalAmount = 0;
    if (global.settingJSON.withdrawalRatioCoin > 0 && global.settingJSON.withdrawalRatioAmount > 0) {
      withdrawalAmount = parseFloat((coin / global.settingJSON.withdrawalRatioCoin) * global.settingJSON.withdrawalRatioAmount * exchangeRate).toFixed(2);
    } else {
      withdrawalAmount = parseFloat((coin / (global.settingJSON.minCoinForCashOut || 1)) * exchangeRate).toFixed(2);
    }

    const [pendingExistRequest, declinedExistRequest] = await Promise.all([WithDrawRequest.findOne({ userId: user._id, status: 1 }), WithDrawRequest.findOne({ userId: user._id, status: 3 })]);

    if (pendingExistRequest) {
      return res.status(200).json({
        status: true,
        message: "Your withdrawal request has already been sent to the admin.",
        withDrawRequest: pendingExistRequest,
      });
    } else if (declinedExistRequest) {
      await declinedExistRequest.deleteOne();

      const [saveRequest, history] = await Promise.all([
        WithDrawRequest.create({
          userId: user._id,
          coin: coin,
          amount: withdrawalAmount,
          paymentGateway: paymentGateway,
          paymentDetails: req.body.paymentDetails.map((detail) => detail.replace("[", "").replace("]", "")),
          uniqueId: uniqueId,
          requestDate: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        }),

        History.create({
          userId: user._id,
          uniqueId: uniqueId,
          coin: coin,
          payoutStatus: 1,
          type: 3,
          date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        }),
      ]);

      res.status(200).json({
        status: true,
        message: "Your withdrawal request has been declined by the admin, and a new request has been created.",
        withDrawRequest: saveRequest,
      });

      //checks if the user has an fcmToken
      if (user.fcmToken && user.fcmToken !== null) {
        const firebaseAdmin = await admin();

        const payload = {
          token: user.fcmToken,
          notification: {
            title: "🔔 Withdrawal Request Submitted! 🔔",
            body: "Your withdrawal request has been successfully created. We will process it shortly. Thank you for using our service!",
          },
          data: {
            type: "WITHDRAWREQUEST",
          },
        };

        firebaseAdmin
          .messaging()
          .send(payload)
          .then((response) => {
            console.log("Successfully sent with response: ", response);
          })
          .catch(async (error) => {
            console.log("Error sending message:      ", error);
            if (error.code === "messaging/registration-token-not-registered") {
              await User.updateOne({ _id: user._id }, { $set: { fcmToken: "" } });
              console.log(`Removed invalid FCM token for user: ${user._id}`);
            }
          });
      }
    } else {
      const [saveRequest, history] = await Promise.all([
        WithDrawRequest.create({
          userId: user._id,
          coin: coin,
          amount: withdrawalAmount,
          paymentGateway: paymentGateway,
          paymentDetails: req.body.paymentDetails.map((detail) => detail.replace("[", "").replace("]", "")),
          uniqueId: uniqueId,
          requestDate: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        }),

        History.create({
          userId: user._id,
          uniqueId: uniqueId,
          coin: coin,
          payoutStatus: 1,
          type: 3,
          date: new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
        }),
      ]);

      res.status(200).json({ status: true, message: "Your withdrawal request has been sent to the admin.", withDrawRequest: saveRequest });

      //checks if the user has an fcmToken
      if (user.fcmToken && user.fcmToken !== null) {
        const firebaseAdmin = await admin();

        const payload = {
          token: user.fcmToken,
          notification: {
            title: "🔔 Withdrawal Request Submitted! 🔔",
            body: "Your withdrawal request has been successfully created. We will process it shortly. Thank you for using our service!",
          },
          data: {
            type: "WITHDRAWREQUEST",
          },
        };

        firebaseAdmin
          .messaging()
          .send(payload)
          .then((response) => {
            console.log("Successfully sent with response: ", response);
          })
          .catch((error) => {
            console.log("Error sending message:      ", error);
          });
      }
    }
  } catch (error) {
    console.log(error);
    return res.status(500).json({ status: false, message: error.message || "Internal Server Error" });
  }
};
