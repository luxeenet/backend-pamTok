try {
    console.log("Loading User Model...");
    require("./models/user.model");
    console.log("User Model Loaded.");

    console.log("Loading Magic Controller...");
    require("./controllers/client/magicScan.controller");
    console.log("Magic Controller Loaded.");

} catch (err) {
    console.error("IMPORT ERROR:", err);
}
