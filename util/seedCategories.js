const InterestCategory = require("../models/interestCategory.model");

const seedCategories = [
    { name: "Entertainment", image: "storage/categories/entertainment.png", keywords: ["movie", "actor", "hollywood", "celebrity", "show", "cinema", "acting"] },
    { name: "Sports", image: "storage/categories/sports.png", keywords: ["ball", "soccer", "football", "cricket", "basketball", "match", "stadium", "jersey", "helmet", "goal"] },
    { name: "Music", image: "storage/categories/music.png", keywords: ["song", "singer", "concert", "beat", "melody", "instrument", "lyrics", "cover", "rhythm", "acoustic"] },
    { name: "Comedy", image: "storage/categories/comedy.png", keywords: ["funny", "joke", "prank", "laugh", "meme", "standup", "satire", "sketch"] },
    { name: "Education", image: "storage/categories/education.png", keywords: ["learn", "tutorial", "school", "tip", "knowledge", "science", "history", "book", "lesson"] },
    { name: "Lifestyle", image: "storage/categories/lifestyle.png", keywords: ["daily", "routine", "vlog", "home", "decoration", "apartment", "living", "morning"] },
    { name: "Gaming", image: "storage/categories/gaming.png", keywords: ["ps5", "xbox", "pc", "streamer", "gameplay", "controller", "esports", "twitch"] },
    { name: "Tech", image: "storage/categories/tech.png", keywords: ["gadget", "coding", "software", "ai", "crypto", "iphone", "android", "computer", "keyboard"] },
    { name: "Fashion", image: "storage/categories/fashion.png", keywords: ["outfit", "style", "clothing", "model", "runway", "dress", "shopping", "wardrobe"] },
    { name: "Travel", image: "storage/categories/travel.png", keywords: ["vacation", "flight", "beach", "hotel", "explore", "mountain", "nature", "landscape", "adventure"] },
    { name: "Food & Cooking", image: "storage/categories/food.png", keywords: ["recipe", "chef", "delicious", "eat", "restaurant", "bake", "plate", "dish", "breakfast", "lunch", "dinner", "pizza", "burger"] },
    { name: "Animals & Pets", image: "storage/categories/animals.png", keywords: ["cat", "dog", "puppy", "kitty", "wildlife", "animal", "pet", "cute", "nature", "zoo"] },
    { name: "Fitness & Health", image: "storage/categories/fitness.png", keywords: ["workout", "gym", "yoga", "wellness", "muscle", "exercise", "running", "healthy", "atlethics"] },
    { name: "Beauty & Makeup", image: "storage/categories/beauty.png", keywords: ["skincare", "tutorial", "makeup", "cosmetics", "lips", "face", "beauty", "hair", "salon"] },
    { name: "Dance", image: "storage/categories/dance.png", keywords: ["choreography", "trend", "dancing", "hiphop", "ballet", "stage", "rhythm", "performance"] },
    { name: "Art & DIY", image: "storage/categories/art.png", keywords: ["painting", "craft", "woodworking", "creativity", "drawing", "sculpture", "sketch", "canvas"] },
    { name: "Auto", image: "storage/categories/auto.png", keywords: ["car", "bike", "racing", "engine", "porsche", "ferrari", "motorcycle", "detailing", "drive"] },
    { name: "Vlog/Personal", image: "storage/categories/vlog.png", keywords: ["storytime", "life", "personal", "experience", "talk", "challenge", "reaction"] }
];

const seedInitialCategories = async () => {
    try {
        const count = await InterestCategory.countDocuments();
        if (count === 0) {
            await InterestCategory.insertMany(seedCategories);
            console.log("Initial categories seeded successfully.");
        }
    } catch (error) {
        console.error("Error seeding categories:", error);
    }
};

module.exports = seedInitialCategories;
