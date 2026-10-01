const https = require("https");

const options = {
  hostname: "realapi.pamtok.com",
  path: "/client/advancedSearch/advanced?userId=6a1875abd2a8382b16a8fe1f&keyword=test",
  method: "GET",
  headers: {
    "key": "hXrTnpypYU"
  }
};

const req = https.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  let data = "";

  res.on("data", (chunk) => {
    data += chunk;
  });

  res.on("end", () => {
    console.log("BODY:");
    try {
      console.log(JSON.stringify(JSON.parse(data), null, 2));
    } catch (e) {
      console.log(data);
    }
  });
});

req.on("error", (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.end();
