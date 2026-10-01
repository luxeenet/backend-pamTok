const UserSession = require("../models/userSession.model");
const User = require("../models/user.model");
const HashTag = require("../models/hashTag.model");
const Notification = require("../models/notification.model");
const { sendNotification } = require("../util/notificationHelper");
const dayjs = require("dayjs");

/**
 * Predicts the preferred hour for a user based on their session history.
 * Fallbacks to standard values if no session history exists.
 * @param {string} userId 
 * @returns {Promise<number>} Predicted hour (0-23)
 */
exports.predictUserActiveHour = async (userId) => {
  try {
    const sessions = await UserSession.find({ userId }).sort({ startTime: -1 }).limit(30);
    if (sessions.length === 0) {
      // Default to 19 (7 PM) if no session history
      return 19;
    }

    let totalHours = 0;
    for (const session of sessions) {
      const hour = dayjs(session.startTime).hour();
      totalHours += hour;
    }

    return Math.round(totalHours / sessions.length);
  } catch (error) {
    console.error("Error predicting active hour:", error);
    return 19; // Safe default
  }
};

/**
 * Generates personalized message content based on the current hour, 
 * user interests, and name.
 */
exports.generateIntelligentMessage = async (user, hour) => {
  const name = user.name || "friend";
  const dayOfWeek = dayjs().format("dddd"); // e.g. "Monday"
  const isWeekend = dayOfWeek === "Saturday" || dayOfWeek === "Sunday";

  // Get user interests/hashtags
  let topicString = "amazing content";
  let topInterestHashTagId = null;
  let topInterestHashTagName = null;

  if (user.interests && user.interests.length > 0) {
    const sortedInterests = [...user.interests].sort((a, b) => b.score - a.score);
    const topInterest = sortedInterests[0];
    if (topInterest && topInterest.hashTagId) {
      const hashTag = await HashTag.findById(topInterest.hashTagId);
      if (hashTag) {
        topicString = `#${hashTag.name}`;
        topInterestHashTagId = hashTag._id.toString();
        topInterestHashTagName = hashTag.name;
      }
    }
  } else if (user.moreInterests && user.moreInterests.length > 0) {
    topicString = user.moreInterests[0];
  }

  // Categories lists
  let templates = [];
  let title = "Your Pamtok Time! ✨";

  if (hour >= 0 && hour < 5) {
    // Early Morning / Late Night Scrolling
    title = "Late Night Scrolling? 🦉";
    templates = [
      `Hey ${name}, can't sleep? 😴 Grab a warm cup of milk 🥛 and catch up on some relaxing ${topicString} reels!`,
      `Still awake, ${name}? 🤫 You're not alone! Check out what other night owls are posting in ${topicString}!`,
      `Late night vibes hitting different, ${name}? 🌌 Discover some secret gems under ${topicString} right now!`,
      `Insomnia logic: just one more Pamtok video! 😂 Come see the latest late-night uploads on ${topicString}, ${name}!`,
      `Shh... 🤫 Everyone is asleep but the best content is awake! Check out ${topicString} before sunrise!`,
      `Mind racing, ${name}? 🧠 Wind down with some calm, relaxing clips from ${topicString}. 🌙`,
      `Counting sheep isn't working? 🐑 Try counting views on the latest ${topicString} trends instead!`,
      `Night mode on, volume low. 🤫 Ready for a quiet, cozy scroll through ${topicString}, ${name}?`,
      `Late hours are the best hours for creative content. Check out these fresh ${topicString} uploads! 🦉`,
      `Hey ${name}, late night thoughts? 💭 Share them or watch others share theirs on ${topicString}!`,
      `Midnight snack 🍕 and some sweet ${topicString} videos? The perfect late-night combo!`,
      `It's 3 AM... do you know where your favorite ${topicString} creators are? Find out now! 🕒`
    ];
  } else if (hour >= 5 && hour < 12) {
    // Morning / Wakeup
    title = "Rise & Shine! ☕";
    templates = [
      `Good morning ${name}! ☀️ Kickstart your ${dayOfWeek} with a hot coffee ☕ and some fresh inspiration from ${topicString}!`,
      `Wakey wakey, ${name}! 🍳 Time to stretch and check out the morning's top trends on ${topicString}! ☀️`,
      `Start your ${dayOfWeek} with a smile, ${name}! 😊 Here are some wholesome ${topicString} videos to brighten your day!`,
      `Morning routine check! 🪥 Coffee? Checked. Breakfast? Checked. Pamtok ${topicString} session? Click here! 😉`,
      `Rise and shine, ${name}! 🌅 The early bird catches the best reels. Jump in to see what's hot on ${topicString}!`,
      `Good morning, sunshine! ☀️ Need an energy boost? These high-energy ${topicString} clips will do the trick!`,
      `Before you head out for the day, ${name}, catch up on the morning's top viral ${topicString} posts! 🏃‍♂️`,
      `New day, new trends! 🚀 Wake up your creativity by exploring what's new in ${topicString}!`,
      `Happy morning, ${name}! ☀️ Fuel your day with positivity and amazing ${topicString} updates!`,
      `Up early, ${name}? 🌅 Enjoy the quiet morning with a peaceful scroll through ${topicString}!`,
      `Breakfast is served! 🍳 Log in and watch some fun ${topicString} videos while you eat!`,
      `Make today count, ${name}! 💪 Let's start with some inspiring ${topicString} ideas!`
    ];
  } else if (hour >= 12 && hour < 17) {
    // Noon / Lunch / Afternoon
    title = "Lunch Break! 🍔";
    templates = [
      `Hungry for lunch, ${name}? 🍔 Fuel your body and your mind with the best ${topicString} videos today!`,
      `Afternoon slump hitting you, ${name}? 😴 Take a quick 5-minute break and recharge with ${topicString} creators!`,
      `Happy ${dayOfWeek} afternoon! 🌤️ Relax and scroll through what's happening on ${topicString} right now!`,
      `Lunchtime is Pamtok time! 🍕 Grab your slice and see what's trending on ${topicString}!`,
      `Midday check-in, ${name}! ⏰ Need a laugh? Here are some top trending ${topicString} videos just for you!`,
      `Time for a lunch break stroll! 🍔 Sit back, chew, and watch some epic ${topicString} content!`,
      `Beat the afternoon heat 🌤️ with some cool, refreshing ${topicString} videos!`,
      `Stuck in a meeting or study session, ${name}? 📚 Take a well-deserved ${topicString} breather!`,
      `Midday vibes! ⏰ Keep your day going strong with these awesome ${topicString} clips!`,
      `Lunch with a side of Pamtok! 🍟 See what everyone is talking about on ${topicString} today!`,
      `Hey ${name}, got a free minute this afternoon? 🌤️ Tap to see what is trending in ${topicString}!`,
      `A little afternoon distraction never hurt! 😉 Come explore the freshest ${topicString} posts!`
    ];
  } else if (hour >= 17 && hour < 21) {
    // Evening / Dinner / Relaxing
    title = "Evening Chill 🌆";
    templates = [
      `Dinner time yet, ${name}? 🍝 Wind down your ${dayOfWeek} and enjoy some sweet ${topicString} content!`,
      `Heading home or relaxing on the couch, ${name}? 🛋️ Let's see what's new on ${topicString} this evening!`,
      `Day's work is done! 🎉 Time to treat yourself. See what your favorite creators posted on ${topicString}!`,
      `Evening vibes, ${name}! 🌆 Cook some food 🥘 and watch some entertaining ${topicString} clips!`,
      `Let's end this ${dayOfWeek} on a high note! 🎶 Jump into Pamtok and see the latest updates on ${topicString}!`,
      `Time to unwind, ${name}. 🛋️ Get cozy and let these awesome ${topicString} videos entertain you!`,
      `Evening sunset check! 🌇 Catch the relaxing vibes of ${topicString} creators this evening!`,
      `Relax, refresh, replay! 🔄 Check out the top evening videos on ${topicString} right now!`,
      `Got some free time tonight, ${name}? 🌌 Check out who's live or posting on ${topicString}!`,
      `Dinner is ready! 🍕 Kick back and watch some fun ${topicString} uploads while you relax!`,
      `End your day with some good vibes, ${name}! 😊 Tap to see the latest ${topicString} uploads!`,
      `Evening relaxation starts now. 🛋️ Let's explore some amazing ${topicString} posts!`
    ];
  } else {
    // Night / Sleepy time
    title = "Night Vibes 🛌";
    templates = [
      `Ready to tuck in, ${name}? 🛌 Watch a few cozy ${topicString} videos to end your day perfectly!`,
      `Late night relaxation time! 🧸 Grab your blanket and catch the night's absolute best clips on ${topicString}!`,
      `Before you dream, ${name}... 🌌 Check out these amazing nighttime updates on ${topicString}!`,
      `Sweet dreams await, but first—let's check who's online on Pamtok with ${topicString}! 🌙`,
      `Bedtime routine isn't complete without a little Pamtok scroll. Come see what's trending, ${name}! 💤`,
      `Night night, ${name}! 😴 Wind down your mind with some peaceful ${topicString} clips!`,
      `Under the covers? 🛌 Tap in for a quiet, dark-mode scroll through ${topicString}!`,
      `Late night inspiration! 🌌 Let's look at some creative ${topicString} posts before we sleep!`,
      `Soft music, warm blankets, and the best ${topicString} content. The perfect end to your day! 🧸`,
      `Sleep tight, ${name}! 🌙 But first, check out this viral ${topicString} video that everyone is sharing!`,
      `Midnight vibes are here. 🕒 Come scroll through some cool ${topicString} creators before sleeping!`,
      `One last scroll before bed? 🛌 We promise it's worth it. See what's hot on ${topicString}!`
    ];
  }

  // Weekday / Weekend special templates additions
  if (isWeekend) {
    templates.push(
      `Happy Weekend, ${name}! 🎉 No work today, just pure fun scrolling through ${topicString}! Enjoy! 🥳`,
      `Weekend mode: ON! 🏖️ Time to relax and enjoy the absolute best of ${topicString} on Pamtok!`,
      `Saturday night fever or lazy Sunday morning? 🍕 Either way, enjoy some prime ${topicString} clips!`,
      `Sunday evening relaxation check! 🛋️ Prep for the week ahead with some positive ${topicString} vibes!`,
      `Weekend vibes are in full swing! 🏖️ Don't miss out on the weekend's hottest ${topicString} trends!`,
      `No alarms tomorrow, ${name}! 🎉 Celebrate with a late-night Pamtok scroll through ${topicString}!`,
      `Lazy weekend afternoon? 🌤️ The perfect excuse to watch some amazing ${topicString} content!`
    );
  } else {
    templates.push(
      `Mid-week hustle, ${name}! 💪 Keep pushing through this ${dayOfWeek} with some awesome ${topicString} clips!`,
      `Let's make this ${dayOfWeek} productive! 🚀 Here is a quick ${topicString} break to keep your energy high!`,
      `Monday motivation or Friday countdown? ⏰ Keep your spirits up with some fun ${topicString} clips!`,
      `Hump day check-in! 🐫 Halfway through the week—celebrate with some awesome ${topicString} videos!`,
      `It's a busy ${dayOfWeek}, ${name}! 💼 Take a quick 2-minute break and let ${topicString} inspire you!`,
      `Work hard, scroll smart! 💻 Treat yourself to some top-tier ${topicString} content this ${dayOfWeek}!`,
      `Almost the weekend, ${name}! 🥳 Get in the mood with some exciting ${topicString} videos!`
    );
  }

  // Pick a random body from the selected list
  const body = templates[Math.floor(Math.random() * templates.length)];

  return {
    title: title,
    body: body,
    hashTagId: topInterestHashTagId || "",
    hashTagName: topInterestHashTagName || "",
  };
};

/**
 * Sweeps all users, predicts their active hour, and schedules notification if correct hour matches.
 */
exports.runIntelligentNotificationSweep = async () => {
  try {
    const currentHour = dayjs().hour();
    const users = await User.find({ isBlock: false, fcmToken: { $ne: null } });

    // Target hours: 3 AM (Early Morning), 8 AM (Morning), 1 PM/13:00 (Noon), 6 PM/18:00 (Evening), 9 PM/21:00 (Night)
    const targetHours = [3, 8, 13, 18, 21];
    const isGeneralTime = targetHours.includes(currentHour);

    console.log(`[Sweep] Sweeping ${users.length} users at hour ${currentHour}. General slot: ${isGeneralTime}`);

    for (const user of users) {
      const predictedHour = await this.predictUserActiveHour(user._id);

      // Trigger if this matches the user's predicted active hour OR it matches one of the general time-of-day schedules
      if (predictedHour === currentHour || isGeneralTime) {
        // Limit check: Check if user has already received >= 2 ALGORITHM notifications today
        const startOfToday = dayjs().startOf("day").toDate();
        const sentCount = await Notification.countDocuments({
          userId: user._id,
          type: "ALGORITHM",
          createdAt: { $gte: startOfToday }
        });

        if (sentCount >= 2) {
          console.log(`[Sweep] Skipping user ${user.name || user._id} - already received ${sentCount} ALGORITHM notifications today.`);
          continue;
        }

        const notificationContent = await this.generateIntelligentMessage(user, currentHour);

        console.log(`[Sweep] Sending notification to user ${user.name} (Predicted: ${predictedHour}, General: ${isGeneralTime}, Current: ${currentHour})`);

        await sendNotification({
          userId: user._id,
          title: notificationContent.title,
          body: notificationContent.body,
          type: "ALGORITHM",
          contentId: notificationContent.hashTagId,
          senderName: notificationContent.hashTagName,
          fcmToken: user.fcmToken,
        });
      }
    }
  } catch (error) {
    console.error("Error in runIntelligentNotificationSweep:", error);
  }
};
