/**
 * Feed Scoring Utilities
 *
 * Implements the 4-tier ranking formula:
 *
 *   Engagement  = (likes × 2.0) + (comments × 3.5) + (shares × 5.0) + (views × 0.1)
 *   TimeDecay   = (Engagement + 1) / (AgeInHours + 2)^1.5
 *   FinalScore  = TimeDecay × FreshnessBoost × AffinityMultiplier × FollowingMultiplier
 *
 * Additional boosts:
 *   - FreshnessBoost  : 2.5x for posts < 6 hours old
 *   - FollowingMultiplier : 1.4x for posts from followed creators
 *   - AffinityMultiplier  : 1.0–1.5x based on category match (see userAffinity service)
 *   - MutualMultiplier    : 1.15x for mutual-follow creators
 *   - GeoBoost            : +15,000 flat for same-country creator
 *   - SoundContextBoost   : +25,000 for familiar sounds
 *   - PageEntropy         : per-page random jitter to prevent grid-lock
 *
 * Penalties (applied additively):
 *   - softSeen   (seen 24h–7d)  : −10,000,000
 *   - allTimeSeen               : −5,000,000
 *   - sessionSeen (refresh)     : −50,000,000
 *   - recovery base             : −20,000,000 + graded −8,000,000 per recency rank
 */

/**
 * Calculate the composite score for a single post/video candidate.
 *
 * @param {object} post            Hydrated post object from MongoDB
 * @param {object} ctx             Scoring context:
 * @param {string}   ctx.feedType
 * @param {number}   ctx.hoursOld
 * @param {boolean}  ctx.isFollowing
 * @param {boolean}  ctx.isMutual
 * @param {boolean}  ctx.isRefresh
 * @param {Map}      ctx.interactionDepthMap   creatorId → interaction count
 * @param {Set}      ctx.softWatchedIds
 * @param {Set}      ctx.allWatchedIds
 * @param {Set}      ctx.recentlyViewedIds
 * @param {Set}      ctx.familiarSoundIds
 * @param {string}   ctx.userCountry
 * @param {number}   ctx.pageSeed             0…1 random per page
 * @param {number}   ctx.affinityMultiplier   from userAffinity service (1.0–1.5)
 * @param {Array}    ctx.seenIdsArray         ordered array of session-seen IDs
 * @returns {number}
 */
/**
 * Calculate post score using exact spec signature.
 *
 * @param {object} post
 * @param {Array|Set} userInterests  Array or Set of interest category IDs
 * @param {boolean} isFollowing
 * @returns {number}
 */
function calculatePostScoreSpec(post, userInterests, isFollowing) {
  const likes    = post.likeCount    || post.totalLikes    || 0;
  const comments = post.commentCount || post.totalComments || 0;
  const shares   = post.shareCount   || 0;
  const views    = post.viewCount    || 0;

  const engagement = likes * 2.0 + comments * 3.5 + shares * 5.0 + views * 0.1;
  const createdAt = post.createdAt ? new Date(post.createdAt) : new Date();
  const hoursOld = Math.max(0, (Date.now() - createdAt.getTime()) / (1000 * 60 * 60));
  const timeDecay  = (engagement + 1) / Math.pow(hoursOld + 2, 1.5);

  let freshnessBoost = 1.0;
  if (hoursOld < 6) freshnessBoost = 2.5;

  const followingMultiplier = isFollowing ? 1.4 : 1.0;

  let affinityMultiplier = 1.0;
  if (userInterests && post.categoryId) {
    const postCatStr = post.categoryId.toString();
    const interestsArray = Array.isArray(userInterests) ? userInterests : Array.from(userInterests);
    if (interestsArray.some(cat => cat.toString() === postCatStr)) {
      affinityMultiplier = 1.5;
    }
  }

  return timeDecay * freshnessBoost * affinityMultiplier * followingMultiplier;
}

function calculatePostScore(post, ctx) {
  const {
    feedType,
    hoursOld,
    isFollowing,
    isMutual,
    isRefresh,
    interactionDepthMap = new Map(),
    softWatchedIds       = new Set(),
    allWatchedIds        = new Set(),
    recentlyViewedIds    = new Set(),
    familiarSoundIds     = new Set(),
    userCountry          = "",
    pageSeed             = 0,
    affinityMultiplier   = 1.0,
    seenIdsArray         = [],
  } = ctx;

  const videoIdStr = post._id.toString();

  // ── Popular Feed ──────────────────────────────────────────────────────────
  if (feedType === "popular") {
    const rawEngagement = (post.totalLikes || 0) * 2 + (post.totalComments || 0) * 3 + (post.shareCount || 0) * 4;
    const decay         = Math.exp(-0.04 * hoursOld);
    return rawEngagement * decay * 1000;
  }

  // ── Following Feed ────────────────────────────────────────────────────────
  if (feedType === "following") {
    const depth = interactionDepthMap.get(post.userId.toString()) || 0;
    return (1000000 / (hoursOld + 1)) + depth * 500;
  }

  // ── ForYou / ReelBattle ───────────────────────────────────────────────────
  // 1. Core engagement formula
  const likes    = post.likeCount    || post.totalLikes    || 0;
  const comments = post.commentCount || post.totalComments || 0;
  const shares   = post.shareCount   || 0;
  const views    = post.viewCount    || 0;

  const engagement = likes * 2.0 + comments * 3.5 + shares * 5.0 + views * 0.1;
  const ageInHours = hoursOld; // we already have hoursOld passed in context

  // 2. Smooth freshness boost fading gradually rather than acting as a hard wall
  let freshnessMultiplier = 1.0;
  if (ageInHours < 1) {
    freshnessMultiplier = 1.8; // Very new (0-1 hrs)
  } else if (ageInHours < 6) {
    freshnessMultiplier = 1.3; // Recent (1-6 hrs)
  } else {
    freshnessMultiplier = 1.0;
  }

  // 3. Social multipliers
  const followingMultiplier = isFollowing ? 1.4 : 1.0;
  const mutualBonus         = isMutual    ? 1.15 : 1.0;

  // 4. Base score using spec formula: smooth gravity decay (engagement + 1) / (ageInHours + 2)^1.4
  let score = ((engagement + 1) / Math.pow(ageInHours + 2, 1.4)) * freshnessMultiplier * affinityMultiplier * followingMultiplier * mutualBonus;

  // Scale to be comparable with existing tier values (keep in same magnitude)
  score *= 5000000;

  // 5. Interaction depth bonus (up to +50,000)
  const depth = interactionDepthMap.get(post.userId.toString()) || 0;
  score += Math.min(depth * 2000, 50000);

  // 6. Geo bonus
  if (userCountry && post.userCountry &&
      userCountry.trim().toLowerCase() === post.userCountry.trim().toLowerCase()) {
    score += 15000;
  }

  // 7. Familiar sound bonus
  if (post.originalVideoId && familiarSoundIds.has(post.originalVideoId.toString())) {
    score += 25000;
  }

  // 8. Per-post, per-request exploration jitter (varies on every refresh/page)
  const seedInt = Math.floor((pageSeed || 0.5) * 999983);
  let mixHash = seedInt;
  for (let i = 0; i < videoIdStr.length; i++) {
    mixHash = ((mixHash * 31) + videoIdStr.charCodeAt(i)) % 1000003;
  }
  const explorationJitter = (mixHash / 1000003) * 1500000;
  score += explorationJitter;

  // 10. Seen-content penalties
  if (softWatchedIds.has(videoIdStr))   score -= 10000000;
  if (allWatchedIds.has(videoIdStr))    score -= 5000000;
  if (isRefresh && recentlyViewedIds.has(videoIdStr)) score -= 50000000;

  // 11. Recovery penalties
  if (post.isRecovery) {
    score -= 20000000;
    const seenIndex = seenIdsArray.indexOf(videoIdStr);
    if (seenIndex !== -1) {
      score -= (seenIndex + 1) * 8000000;
    }
  }

  return score;
}

/**
 * Interleave posts by creator so that no more than `maxConsecutive`
 * posts from the same creator appear consecutively.
 * Falls back gracefully if the pool is so small that interleaving is impossible.
 *
 * @param {Array}  posts           Scored & sorted post array
 * @param {number} maxConsecutive  Default 2
 * @returns {Array}
 */
function interleaveCreators(posts, maxConsecutive = 2) {
  if (!posts || posts.length === 0) return posts;

  const result    = [];
  const remaining = [...posts];
  let consecutiveCount  = 0;
  let lastCreatorId     = null;

  while (remaining.length > 0) {
    let placed = false;

    for (let i = 0; i < remaining.length; i++) {
      const post       = remaining[i];
      const creatorId  = post.userId ? post.userId.toString() : "unknown";

      if (creatorId !== lastCreatorId || consecutiveCount < maxConsecutive) {
        result.push(post);
        remaining.splice(i, 1);

        if (creatorId === lastCreatorId) {
          consecutiveCount++;
        } else {
          consecutiveCount = 1;
          lastCreatorId    = creatorId;
        }
        placed = true;
        break;
      }
    }

    // Fail-safe: if every remaining post is the same creator, just push them
    if (!placed) {
      result.push(remaining.shift());
      consecutiveCount = 0;
      lastCreatorId    = null;
    }
  }

  return result;
}

module.exports = {
  calculatePostScore,
  calculatePostScoreSpec,
  interleaveCreators
};
