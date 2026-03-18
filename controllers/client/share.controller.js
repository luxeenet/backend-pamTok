const Setting = require("../../models/setting.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const User = require("../../models/user.model");

exports.shareContent = async (req, res) => {
    try {
        const { type, id } = req.params;
        let title = "pamtok";
        let description = "Watch amazing content on pamtok!";
        let image = "";
        let appUrl = "";

        const setting = global.settingJSON;
        const baseUrl = process.env.baseURL || (req.protocol + '://' + req.get('host') + '/');
        const deepLinkBase = setting.deepLinkBaseUrl || "https://links.pamtok.com";
        const androidPackage = setting.androidPackageName || "com.pamtok.app";
        const appleId = setting.appleAppId || "000000000";

        if (type === "video") {
            const video = await Video.findById(id).populate("userId");
            if (video) {
                title = video.caption || "pamtok Video";
                description = `Check out this video by ${video.userId ? video.userId.name : 'a user'} on pamtok!`;
                image = video.videoImage ? (video.videoImage.startsWith('http') ? video.videoImage : baseUrl + video.videoImage) : "";
                appUrl = `pamtok://video/${id}`;
            }
        } else if (type === "post") {
            const post = await Post.findById(id).populate("userId");
            if (post) {
                title = post.caption || "pamtok Post";
                description = `Check out this post by ${post.userId ? post.userId.name : 'a user'} on pamtok!`;
                image = post.mainPostImage ? (post.mainPostImage.startsWith('http') ? post.mainPostImage : baseUrl + post.mainPostImage) : "";
                appUrl = `pamtok://post/${id}`;
            }
        } else if (type === "profile") {
            const user = await User.findById(id);
            if (user) {
                title = user.name || user.userName || "pamtok User";
                description = `Join ${title} on pamtok!`;
                image = user.image ? (user.image.startsWith('http') ? user.image : baseUrl + user.image) : "";
                appUrl = `pamtok://profile/${id}`;
            }
        }

        const html = `
<!DOCTYPE html>
<html>
<head>
    <title>${title}</title>
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:type" content="website" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background-color: #000; color: #fff; text-align: center; }
        .container { padding: 20px; }
        .btn { background: #ff0050; color: white; padding: 15px 30px; border-radius: 30px; text-decoration: none; font-weight: bold; display: inline-block; margin-top: 20px; }
        img { max-width: 200px; border-radius: 10px; margin-bottom: 20px; }
    </style>
</head>
<body>
    <div class="container">
        <img src="${image}" alt="Content Preview" onerror="this.style.display='none'">
        <h1>${title}</h1>
        <p>${description}</p>
        <a href="${appUrl}" class="btn" id="openBtn">Open in App</a>
        <p style="margin-top: 20px; font-size: 0.8em;">If the app doesn't open automatically, <a href="${appUrl}" style="color: #ff0050;">click here</a>.</p>
    </div>

    <script>
        function openApp() {
            var now = new Date().getTime();
            
            // Try to open the app using the custom scheme
            window.location.href = "${appUrl}";

            setTimeout(function () {
                if (new Date().getTime() - now < 2000) {
                    // Fallback to store if app didn't open
                    if (/android/i.test(navigator.userAgent)) {
                        window.location.href = "https://play.google.com/store/apps/details?id=${androidPackage}";
                    } else if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
                        window.location.href = "https://apps.apple.com/app/id${appleId}";
                    } else {
                        // General fallback for desktop/other
                        window.location.href = "https://play.google.com/store/apps/details?id=${androidPackage}";
                    }
                }
            }, 1500);
        }
        
        // Automaticaly try to open on load
        window.onload = openApp;
    </script>
</body>
</html>`;

        return res.send(html);
    } catch (error) {
        console.error(error);
        return res.status(500).send("Something went wrong");
    }
};
