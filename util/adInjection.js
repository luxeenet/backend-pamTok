/**
 * AdSense 2.0 Injection Helper - Senior ML Architect Redesign
 * 
 * 1. Stochastic Injection: Uses Poisson-like intervals to prevent ad-blindness (3-7 slots).
 * 2. Contextual Matching: Influences ad selection based on preceding organic content.
 */

// Helper to get Poisson-distributed ad interval
const getPoissonInterval = (lambda = 5) => {
    let L = Math.exp(-lambda);
    let p = 1.0;
    let k = 0;
    do {
        k++;
        p *= Math.random();
    } while (p > L);
    // Clamp between 3 and 7 to ensure UX consistency while maintaining stochastic feel
    return Math.max(3, Math.min(7, k - 1));
};

const injectAds = (organicItems, ads) => {
    if (!ads || ads.length === 0) return organicItems;

    const result = [];
    let organicIdx = 0;
    let adIdx = 0;

    // Set for deduplication within this request
    const injectedAdIds = new Set();

    while (organicIdx < organicItems.length) {
        // 1. Determine next gap (Poisson Distribution centered around 5)
        const gap = getPoissonInterval(5);

        // 2. Add organic items
        let lastOrganicCategory = null;
        for (let i = 0; i < gap && organicIdx < organicItems.length; i++) {
            const item = organicItems[organicIdx++];
            result.push(item);
            if (item.categoryId) lastOrganicCategory = item.categoryId.toString();
        }

        // 3. Inject an ad (if available) with Contextual Matching
        if (adIdx < ads.length && organicIdx < organicItems.length) {
            // Find best contextual match from remaining ads
            let selectedAdIdx = -1;

            if (lastOrganicCategory) {
                // Try to find an ad that matches the category of the preceding video
                selectedAdIdx = ads.findIndex((ad, index) =>
                    index >= adIdx &&
                    ad.categoryId && ad.categoryId.toString() === lastOrganicCategory &&
                    !injectedAdIds.has(ad._id.toString())
                );
            }

            // Fallback to next sequential ad if no match found
            if (selectedAdIdx === -1) {
                selectedAdIdx = ads.findIndex((ad, index) => index >= adIdx && !injectedAdIds.has(ad._id.toString()));
            }

            if (selectedAdIdx !== -1) {
                const adContent = ads[selectedAdIdx];
                injectedAdIds.add(adContent._id.toString());

                result.push({
                    ...adContent,
                    isAdSense: true,
                    contextualMatch: selectedAdIdx !== adIdx // Flag for analytics
                });

                // Optimization: If we picked an ad out of sequence, we don't necessarily advance adIdx 
                // but we mark it as used via the Set. To keep it simple, we just rotate or filter later.
                // For now, we'll just track used IDs.
            }
        }

        // Infinite loop protection or exhaustion
        if (injectedAdIds.size >= ads.length) {
            while (organicIdx < organicItems.length) {
                result.push(organicItems[organicIdx++]);
            }
            break;
        }
    }

    return result;
};

module.exports = { injectAds };
