try {
    console.log("Loading Controller...");
    require("./controllers/client/magicScan.controller");
    console.log("Controller Loaded.");
} catch (e) { console.error(e); }
