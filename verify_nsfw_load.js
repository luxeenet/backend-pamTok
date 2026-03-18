const nsfw = require("nsfwjs");
const tf = require("@tensorflow/tfjs");

async function testLoad() {
    console.log("Testing NSFWJS and TensorFlow.js loading...");
    try {
        console.log("TensorFlow version:", tf.version.tfjs);
        const model = await nsfw.load();
        console.log("Model loaded successfully!");
        process.exit(0);
    } catch (err) {
        console.error("Error loading model:", err.message);
        console.log("This is expected if @tensorflow/tfjs-node is missing or environment is not set up.");
        process.exit(1);
    }
}

testLoad();
