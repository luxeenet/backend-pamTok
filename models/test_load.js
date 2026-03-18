try {
    console.log("1. Requiring constant...");
    const c = require("../types/constant");
    console.log("Constant loaded:", c);

    console.log("2. Requiring formatCount...");
    const f = require("../util/formatCount");
    console.log("FormatCount loaded:", f);

    console.log("3. Requiring mongoose...");
    require("mongoose");
    console.log("Mongoose loaded");

    console.log("4. Requiring user.model...");
    require("./user.model");
    console.log("User Model loaded successfully!");

} catch (e) {
    console.error("FAIL at step:");
    console.error(e);
}
