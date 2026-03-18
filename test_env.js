const fs = require('fs');
fs.writeFileSync('env_output.txt', JSON.stringify(process.env, null, 2));
console.log("Environment variables dumped to env_output.txt");
