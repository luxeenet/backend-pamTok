const Setting = require("../../models/setting.model");
const Video = require("../../models/video.model");
const Post = require("../../models/post.model");
const User = require("../../models/user.model");
const Playlist = require("../../models/playlist.model");

exports.shareContent = async (req, res) => {
    try {
        const { type, id } = req.params;

        // Capture referral details if present on shared links or join route
        const refUniqueId = req.query.ref || (type === "join" ? id : null);
        if (refUniqueId) {
            try {
                const ReferralClick = require("../../models/referralClick.model");
                const inviter = await User.findOne({ uniqueId: refUniqueId });
                if (inviter) {
                    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
                    const userAgent = req.headers["user-agent"] || "";
                    await ReferralClick.create({
                        ipAddress: ip,
                        userAgent: userAgent,
                        inviterId: inviter._id
                    });
                    console.log(`Captured referral from share link: ${refUniqueId} for IP: ${ip}`);
                }
            } catch (refErr) {
                console.error("Error capturing referral in shareContent:", refErr);
            }
        }

        let title = "pamtok";
        let description = "Watch amazing content on pamtok!";
        let image = "";
        let appUrl = "";

        const setting = global.settingJSON || {};
        const baseUrl = process.env.baseURL || (req.protocol + '://' + req.get('host') + '/');
        const androidPackage = setting.androidPackageName || "com.pamtok.app";
        const appleId = setting.appleAppId || "000000000";

        if (type === "video" || type === "v" || type === "reel") {
            const video = await Video.findById(id).populate("userId");
            if (video) {
                title = video.caption || "pamtok Video";
                description = `Check out this video by ${video.userId ? (video.userId.name || video.userId.userName) : 'a user'} on pamtok!`;
                const rawImg = video.videoImage || video.landscapeThumbnail || (video.images && video.images.length > 0 ? video.images[0] : "") || (video.userId ? video.userId.image : "");
                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";

                // If video is part of a playlist, route deep link directly to the playlist details
                if (type === "reel") {
                    appUrl = `pamtok://reel/${id}`;
                } else if (video.playlistId) {
                    appUrl = `pamtok://playlist/${video.playlistId}`;
                } else if (video.postType === "post" || (video.images && video.images.length > 0) || video.poll) {
                    appUrl = `pamtok://post/${id}`;
                } else {
                    appUrl = `pamtok://video/${id}`;
                }
            }
        } else if (type === "post" || type === "p") {
            let post = await Post.findById(id).populate("userId");
            if (!post) {
                post = await Video.findById(id).populate("userId");
            }
            if (post) {
                title = post.caption || "pamtok Post";
                description = `Check out this post by ${post.userId ? (post.userId.name || post.userId.userName) : 'a user'} on pamtok!`;
                const rawImg = post.mainPostImage || post.videoImage || (post.images && post.images.length > 0 ? post.images[0] : "") || (post.userId ? post.userId.image : "");
                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";
                appUrl = `pamtok://post/${id}`;
            }
        } else if (type === "profile" || type === "u") {
            const user = await User.findById(id);
            if (user) {
                title = user.name || user.userName || "pamtok User";
                description = user.bio || `Check out ${title}'s profile on pamtok!`;
                const rawImg = user.image || user.coverImage || "";
                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";
                appUrl = `pamtok://profile/${id}`;
            }
        } else if (type === "join") {
            const targetId = id || req.query.ref || "";
            const inviterUser = await User.findOne({ uniqueId: targetId });
            if (inviterUser) {
                title = `Join ${inviterUser.name || inviterUser.userName || 'pamtok'}`;
                description = `Join ${inviterUser.name || 'a creator'} on pamtok and watch amazing content!`;
                const rawImg = inviterUser.image || inviterUser.coverImage || "";
                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";
            } else {
                title = "Join pamtok";
                description = "Join pamtok and watch amazing content!";
            }
            appUrl = `pamtok://join/${targetId}`;
        } else if (type === "playlist" || type === "l") {
            let playlist = await Playlist.findById(id).populate("userId");
            if (playlist) {
                title = playlist.title || "pamtok Playlist";
                description = `Check out this playlist by ${playlist.userId ? (playlist.userId.name || playlist.userId.userName) : 'a user'} on pamtok!`;
                const rawImg = playlist.image || (playlist.userId ? playlist.userId.image : "");
                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";
                appUrl = `pamtok://playlist/${id}`;
            } else {
                // Fallback: Check if the ID is a single Video ID
                const video = await Video.findById(id).populate("userId");
                if (video) {
                    title = video.caption || "pamtok Video";
                    description = `Check out this video by ${video.userId ? (video.userId.name || video.userId.userName) : 'a user'} on pamtok!`;
                    const rawImg = video.videoImage || video.landscapeThumbnail || (video.images && video.images.length > 0 ? video.images[0] : "") || (video.userId ? video.userId.image : "");
                    image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";

                    if (video.playlistId) {
                        appUrl = `pamtok://playlist/${video.playlistId}`;
                    } else {
                        appUrl = `pamtok://video/${id}`;
                    }
                }
            }
        }

        let userStats = null;
        if (type === "profile" || type === "u") {
            const user = await User.findById(id);
            if (user) {
                title = user.name || user.userName || "pamtok User";
                description = user.bio || `Join ${title} on pamtok!`;
                image = user.image ? (user.image.startsWith('http') ? user.image : baseUrl + user.image) : "";
                let coverImg = user.coverImage ? (user.coverImage.startsWith('http') ? user.coverImage : baseUrl + user.coverImage) : "";
                appUrl = `pamtok://profile/${id}`;
                userStats = {
                    name: user.name || "pamtok User",
                    userName: user.userName || "",
                    bio: user.bio || "No bio yet.",
                    followers: user.followers || 0,
                    following: user.following || 0,
                    isVerified: user.isVerified || false,
                    image: image,
                    coverImage: coverImg,
                    socialLinks: user.socialLinks || {}
                };
            }
        } else if (type === "profile_username") {
            const cleanUsername = id.startsWith('@') ? id.substring(1) : id;
            const user = await User.findOne({
                userName: { $regex: new RegExp(`^@?${cleanUsername}$`, 'i') }
            });
            if (user) {
                title = user.name || user.userName || "pamtok User";
                description = user.bio || `Join ${title} on pamtok!`;
                image = user.image ? (user.image.startsWith('http') ? user.image : baseUrl + user.image) : "";
                let coverImg = user.coverImage ? (user.coverImage.startsWith('http') ? user.coverImage : baseUrl + user.coverImage) : "";
                appUrl = `pamtok://profile/${user._id}`;
                userStats = {
                    name: user.name || "pamtok User",
                    userName: user.userName || "",
                    bio: user.bio || "No bio yet.",
                    followers: user.followers || 0,
                    following: user.following || 0,
                    isVerified: user.isVerified || false,
                    image: image,
                    coverImage: coverImg,
                    socialLinks: user.socialLinks || {}
                };
            }
        } else if (type === "video" || type === "v" || type === "reel") {
            const video = await Video.findById(id).populate("userId");
            if (video) {
                title = video.caption || "pamtok Video";
                description = `Check out this video by ${video.userId ? video.userId.name : 'a user'} on pamtok!`;
                image = video.videoImage ? (video.videoImage.startsWith('http') ? video.videoImage : baseUrl + video.videoImage) : "";

                if (type === "reel") {
                    appUrl = `pamtok://reel/${id}`;
                } else if (video.playlistId) {
                    appUrl = `pamtok://playlist/${video.playlistId}`;
                } else {
                    appUrl = `pamtok://video/${id}`;
                }
            }
        } else if (type === "post" || type === "p") {
            const post = await Post.findById(id).populate("userId");
            if (post) {
                title = post.caption || "pamtok Post";
                description = `Check out this post by ${post.userId ? post.userId.name : 'a user'} on pamtok!`;
                image = post.mainPostImage ? (post.mainPostImage.startsWith('http') ? post.mainPostImage : baseUrl + post.mainPostImage) : "";
                appUrl = `pamtok://post/${id}`;
            }
        } else if (type === "playlist" || type === "l") {
            let playlist = await Playlist.findById(id).populate("userId");
            if (playlist) {
                title = playlist.title || "pamtok Playlist";
                description = playlist.description || `Check out this playlist by ${playlist.userId ? (playlist.userId.name || playlist.userId.userName) : 'a user'} on pamtok!`;

                let rawImg = playlist.image;
                if (!rawImg) {
                    const firstVid = await Video.findOne({ playlistId: playlist._id });
                    if (firstVid) {
                        rawImg = firstVid.videoImage || firstVid.landscapeThumbnail || (firstVid.images && firstVid.images.length > 0 ? firstVid.images[0] : "");
                    }
                }
                if (!rawImg && playlist.userId) {
                    rawImg = playlist.userId.image;
                }

                image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";
                appUrl = `pamtok://playlist/${id}`;
            } else {
                const video = await Video.findById(id).populate("userId");
                if (video) {
                    title = video.caption || "pamtok Video";
                    description = `Check out this video by ${video.userId ? (video.userId.name || video.userId.userName) : 'a user'} on pamtok!`;
                    const rawImg = video.videoImage || video.landscapeThumbnail || (video.images && video.images.length > 0 ? video.images[0] : "") || (video.userId ? video.userId.image : "");
                    image = rawImg ? (rawImg.startsWith('http') ? rawImg : baseUrl + rawImg) : "";

                    if (video.playlistId) {
                        appUrl = `pamtok://playlist/${video.playlistId}`;
                    } else {
                        appUrl = `pamtok://video/${id}`;
                    }
                }
            }
        }

        const isProfile = (type === "profile" || type === "u" || type === "profile_username") && userStats != null;
        const playStoreUrl = `https://play.google.com/store/apps/details?id=${androidPackage}`;
        const appStoreUrl = `https://apps.apple.com/app/id${appleId}`;

        let socialLinksHtml = "";
        if (isProfile && userStats.socialLinks) {
            const icons = {
                whatsapp: '<svg viewBox="0 0 24 24"><path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984a9.96 9.96 0 001.333 4.982L2 22l5.18-.1.015.011a9.923 9.923 0 004.817 1.239h.005c5.507 0 9.99-4.478 9.99-9.985 0-2.667-1.037-5.176-2.923-7.062A9.919 9.919 0 0012.012 2zm5.727 13.914c-.237.668-1.378 1.218-1.921 1.282-.544.064-1.214.073-3.645-.884-3.111-1.226-5.124-4.394-5.28-4.6a6.11 6.11 0 01-1.325-3.238c0-1.7.882-2.533 1.221-2.875.34-.343.747-.429.994-.429.248 0 .496.002.71.013.226.012.529-.086.828.628.307.73.994 2.427 1.077 2.6.082.171.137.371.02.6-.118.23-.25.372-.393.538-.142.166-.3.348-.128.648.172.3.763 1.258 1.636 2.036.873.778 1.611 1.019 1.91 1.168.3.15.474.128.653-.08.179-.208.765-.889.969-1.199.204-.31.408-.26.687-.156.28.104 1.776.837 2.082.992.306.155.51.23.585.358.075.128.075.74-.162 1.408z"/></svg>',
                website: '<svg viewBox="0 0 24 24"><path d="M12.002 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12.002 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.53c-.26-.81-1-1.4-1.9-1.4h-1v-3c0-.55-.45-1-1-1h-6v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.4z"/></svg>',
                youtube: '<svg viewBox="0 0 24 24"><path d="M23.498 6.163a3.003 3.003 0 00-2.11-2.11C19.517 3.545 12 3.545 12 3.545s-7.516 0-9.388.508a3.003 3.003 0 00-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 002.11 2.11c1.872.508 9.388.508 9.388.508s7.517 0 9.388-.508a3.003 3.003 0 002.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
                instagram: '<svg viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>',
                tiktok: '<svg viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.02 1.69 4.12 1.13 1.09 2.66 1.7 4.24 1.76v3.83c-1.74-.06-3.45-.66-4.83-1.75-.24-.19-.46-.4-.67-.62v7.1c.08 2.37-1.02 4.67-2.99 6.01-1.97 1.34-4.57 1.63-6.82.78-2.26-.85-3.99-2.92-4.52-5.29-.68-3.04.67-6.27 3.28-7.79 1.69-.99 3.73-1.21 5.58-.6v3.91c-1.18-.46-2.52-.3-3.55.43-1.02.73-1.57 1.97-1.46 3.23.1 1.26.85 2.39 1.94 3.01 1.09.62 2.47.62 3.56 0 1.09-.62 1.84-1.75 1.94-3.01.02-1.15.01-8.56.01-9.72z"/></svg>',
                facebook: '<svg viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
                twitter: '<svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
                linkedin: '<svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>'
            };

            const linkElements = [];
            for (const [key, value] of Object.entries(userStats.socialLinks)) {
                if (value && value.trim() !== "" && icons[key]) {
                    let url = value.trim();
                    if (!url.startsWith("http://") && !url.startsWith("https://")) {
                        if (key === "whatsapp") {
                            let num = url.replace(/[^0-9]/g, "");
                            url = `https://wa.me/${num}`;
                        } else if (key === "twitter") {
                            url = `https://twitter.com/${url.replace("@", "")}`;
                        } else if (key === "instagram") {
                            url = `https://instagram.com/${url.replace("@", "")}`;
                        } else if (key === "tiktok") {
                            url = `https://tiktok.com/@${url.replace("@", "")}`;
                        } else {
                            url = `https://${url}`;
                        }
                    }
                    linkElements.push(`
                        <a href="${url}" class="social-icon-btn" target="_blank" title="${key}">
                            ${icons[key]}
                        </a>
                    `);
                }
            }
            if (linkElements.length > 0) {
                socialLinksHtml = `
                    <div class="social-links-title">Connect with me</div>
                    <div class="social-links-grid">
                        ${linkElements.join("")}
                    </div>
                `;
            }
        }

        if (!image || image === "") {
            const logo = setting.appLogo || setting.logo || "assets/icons/ic_app_logo.webp";
            image = logo.startsWith('http') ? logo : baseUrl + logo;
        }

        const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${title} | PamTok</title>
    
    <!-- Advanced SEO Indexing Metadata -->
    <meta name="description" content="${description}" />
    <meta name="robots" content="index, follow" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    
    <!-- OpenGraph (Facebook / WhatsApp / Telegram / Discord) -->
    <meta property="og:title" content="${title} | PamTok" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:secure_url" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="PamTok" />
    
    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title} | PamTok" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />

    <!-- Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">

    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Inter', sans-serif;
            background: radial-gradient(circle at 50% 50%, #1e112d 0%, #0c0512 100%);
            color: #ffffff;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow-x: hidden;
            padding: 20px;
        }

        /* Loading / Auto-redirect Overlay */
        .redirect-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: #0c0512;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            transition: opacity 0.5s ease;
        }
        .spinner {
            width: 50px;
            height: 50px;
            border: 4px solid rgba(255, 255, 255, 0.1);
            border-top: 4px solid #ff2a5f;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-bottom: 20px;
        }
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        /* Glassmorphism Profile Card Container */
        .profile-container {
            width: 100%;
            max-width: 450px;
            background: rgba(255, 255, 255, 0.03);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 32px;
            text-align: center;
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4);
            animation: fadeIn 0.8s ease-out;
            overflow: hidden;
        }
        .profile-content {
            padding: 0 30px 40px;
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(20deg); }
            to { opacity: 1; transform: translateY(0); }
        }

        /* Cover Image area */
        .cover-image-container {
            width: 100%;
            height: 140px;
            background: ${userStats && userStats.coverImage ? `url('${userStats.coverImage}')` : 'linear-gradient(135deg, #1b003a 0%, #39115d 100%)'};
            background-size: cover;
            background-position: center;
            border-top-left-radius: 30px;
            border-top-right-radius: 30px;
        }

        /* Avatar styling with negative margin overlap */
        .avatar-wrapper {
            position: relative;
            width: 110px;
            height: 110px;
            margin: -55px auto 20px;
        }
        .avatar-glow {
            position: absolute;
            top: -2px; left: -2px; right: -2px; bottom: -2px;
            background: linear-gradient(45deg, #ff2a5f, #00f2fe);
            border-radius: 50%;
            z-index: 1;
            animation: rotateGlow 8s linear infinite;
        }
        @keyframes rotateGlow {
            100% { transform: rotate(360deg); }
        }
        .avatar-img {
            position: absolute;
            top: 2px; left: 2px; width: 106px; height: 106px;
            border-radius: 50%;
            background: #13091f;
            object-fit: cover;
            z-index: 2;
            border: 2px solid #0c0512;
        }

        /* Profile details text */
        .profile-name {
            font-family: 'Outfit', sans-serif;
            font-size: 24px;
            font-weight: 700;
            color: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            margin-bottom: 6px;
        }
        .verified-badge {
            display: inline-flex;
            color: #00f2fe;
            font-size: 18px;
        }
        .profile-username {
            font-size: 15px;
            color: rgba(255, 255, 255, 0.5);
            margin-bottom: 20px;
            font-weight: 500;
        }
        .profile-bio {
            font-size: 14px;
            color: rgba(255, 255, 255, 0.8);
            line-height: 1.6;
            margin-bottom: 30px;
            background: rgba(255, 255, 255, 0.02);
            padding: 16px;
            border-radius: 16px;
            border: 1px solid rgba(255, 255, 255, 0.04);
            word-wrap: break-word;
        }

        /* Stats Row */
        .stats-row {
            display: flex;
            justify-content: space-around;
            margin-bottom: 35px;
            background: rgba(255, 255, 255, 0.02);
            padding: 15px;
            border-radius: 20px;
            border: 1px solid rgba(255, 255, 255, 0.03);
        }
        .stat-col {
            text-align: center;
        }
        .stat-value {
            font-family: 'Outfit', sans-serif;
            font-size: 18px;
            font-weight: 700;
            color: #ffffff;
        }
        .stat-label {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.4);
            margin-top: 4px;
            text-transform: uppercase;
            letter-spacing: 0.8px;
        }

        /* Social links */
        .social-links-title {
            font-family: 'Outfit', sans-serif;
            font-size: 13px;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.5);
            margin: 20px 0 12px;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .social-links-grid {
            display: flex;
            justify-content: center;
            flex-wrap: wrap;
            gap: 12px;
            margin-bottom: 30px;
        }
        .social-icon-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 42px;
            height: 42px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 50%;
            color: #ffffff;
            transition: all 0.3s ease;
        }
        .social-icon-btn:hover {
            background: linear-gradient(135deg, #ff2a5f, #00f2fe);
            transform: scale(1.1);
            border-color: transparent;
            box-shadow: 0 5px 15px rgba(255, 42, 95, 0.3);
        }
        .social-icon-btn svg {
            width: 18px;
            height: 18px;
            fill: currentColor;
        }

        /* Store Download CTAs */
        .cta-header {
            font-family: 'Outfit', sans-serif;
            font-size: 15px;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.8);
            margin-bottom: 16px;
            letter-spacing: 0.5px;
        }
        .store-buttons {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .store-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0.03) 100%);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #ffffff;
            padding: 14px 24px;
            border-radius: 16px;
            text-decoration: none;
            font-weight: 600;
            font-size: 14px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
        }
        .store-btn:hover {
            background: rgba(255, 255, 255, 0.15);
            border-color: rgba(255, 255, 255, 0.25);
            transform: translateY(-2px);
            box-shadow: 0 8px 25px rgba(255, 42, 95, 0.25);
        }
        .store-btn svg {
            width: 22px;
            height: 22px;
            fill: currentColor;
        }

        /* Custom Open In App Button */
        .open-app-btn {
            display: inline-block;
            width: 100%;
            background: linear-gradient(90deg, #ff2a5f, #e50914);
            color: white;
            text-decoration: none;
            padding: 16px;
            border-radius: 18px;
            font-weight: 700;
            font-family: 'Outfit', sans-serif;
            font-size: 16px;
            margin-bottom: 24px;
            box-shadow: 0 10px 25px rgba(255, 42, 95, 0.4);
            transition: all 0.3s ease;
        }
        .open-app-btn:hover {
            transform: scale(1.02);
            box-shadow: 0 12px 30px rgba(255, 42, 95, 0.6);
        }
    </style>
</head>
<body>

    <!-- Loading screen overlay for redirection checks -->
    <div id="redirectOverlay" class="redirect-overlay">
        <div class="spinner"></div>
        <h2 style="font-family: 'Outfit', sans-serif; font-size: 18px; margin-bottom: 8px;">Opening PamTok...</h2>
        <p style="color: rgba(255, 255, 255, 0.5); font-size: 13px;">Please wait while we redirect you.</p>
    </div>

    <!-- Professionally Designed Profile Fallback Landing Page -->
    ${isProfile ? `
    <div class="profile-container">
        <div class="cover-image-container"></div>
        <div class="profile-content">
            <div class="avatar-wrapper">
                <div class="avatar-glow"></div>
                <img class="avatar-img" src="${userStats.image}" alt="${userStats.name}" onerror="this.src='${baseUrl}storage/male.png'">
            </div>
            <h1 class="profile-name">
                ${userStats.name}
                ${userStats.isVerified ? `<span class="verified-badge">✓</span>` : ''}
            </h1>
            <p class="profile-username">@${userStats.userName}</p>
            
            <p class="profile-bio">${userStats.bio}</p>

            <div class="stats-row">
                <div class="stat-col">
                    <div class="stat-value">${userStats.followers}</div>
                    <div class="stat-label">Followers</div>
                </div>
                <div class="stat-col">
                    <div class="stat-value">${userStats.following}</div>
                    <div class="stat-label">Following</div>
                </div>
            </div>

            <!-- Social Links Grid -->
            ${socialLinksHtml}

            <a href="${appUrl}" class="open-app-btn" id="manualOpenBtn">Open in PamTok App</a>

            <div class="cta-header">Get the Official App</div>
            <div class="store-buttons">
                <a href="${playStoreUrl}" class="store-btn">
                    <!-- Google Play SVG Icon -->
                    <svg viewBox="0 0 24 24"><path d="M5,3.25C4.78,3.25 4.57,3.33 4.41,3.48L12.5,11.58L20.59,3.48C20.43,3.33 20.22,3.25 20,3.25H5M3.5,4.91V19.09C3.5,19.31 3.58,19.52 3.73,19.68L11.08,12.33L3.73,4.98C3.58,5.14 3.5,5.35 3.5,5.57M20.27,4.98L12.92,12.33L20.27,19.68C20.42,19.52 20.5,19.31 20.5,19.09V4.91C20.5,4.69 20.42,4.48 20.27,4.32M12.5,13.08L4.41,21.18C4.57,21.33 4.78,21.41 5,21.41H20C20.22,21.41 20.43,21.33 20.59,21.18L12.5,13.08Z"/></svg>
                    Google Play Store
                </a>
                <a href="${appStoreUrl}" class="store-btn">
                    <!-- Apple App Store SVG Icon -->
                    <svg viewBox="0 0 24 24"><path d="M18.71,19.5C17.88,20.74 17,21.95 15.66,22C14.32,22.05 13.89,21.24 12.37,21.24C10.84,21.24 10.37,21.97 9.1,22C7.79,22.05 6.8,20.68 5.96,19.5C4.25,17 2.94,12.45 4.7,9.39C5.57,7.87 7.13,6.91 8.82,6.88C10.1,6.86 11.32,7.75 12.11,7.75C12.89,7.75 14.37,6.68 15.92,6.84C16.57,6.87 18.39,7.1 19.56,8.82C19.47,8.88 17.39,10.1 17.41,12.63C17.44,15.65 20.06,16.66 20.1,16.67C20.08,16.74 19.67,18.11 18.71,19.5M15.97,4.17C16.63,3.37 17.07,2.28 16.95,1C16,1.04 14.9,1.6 14.24,2.38C13.68,3.04 13.19,4.14 13.34,5.39C14.39,5.47 15.4,4.88 15.97,4.17Z"/></svg>
                    Apple App Store
                </a>
            </div>
        </div>
    </div>
    ` : ''}

    <script>
        const isProfile = ${isProfile};
        const appUrl = "${appUrl}";
        const playStoreUrl = "${playStoreUrl}";
        const appStoreUrl = "${appStoreUrl}";
        const androidPackage = "${androidPackage}";

        function performRedirection() {
            const isAndroid = /android/i.test(navigator.userAgent);
            const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
            const startTime = Date.now();

            if (isAndroid) {
                // Parse appUrl (e.g. pamtok://profile/123) into Chrome Intent format
                let intentPath = appUrl.replace("pamtok://", "");
                let intentUrl = "intent://" + intentPath + "#Intent;scheme=pamtok;package=" + androidPackage;
                
                if (isProfile) {
                    // For profiles, if app not installed, fallback to displaying this web page
                    // We append S.browser_fallback_url as the current page URL but with a flag to prevent loops
                    let currentUrl = window.location.href;
                    let fallbackUrl = currentUrl + (currentUrl.includes("?") ? "&" : "?") + "nofallback=true";
                    intentUrl += ";S.browser_fallback_url=" + encodeURIComponent(fallbackUrl);
                } else {
                    // For posts/reels: fallback directly to Play Store
                    intentUrl += ";S.browser_fallback_url=" + encodeURIComponent(playStoreUrl);
                }
                intentUrl += ";end";

                // If page loaded with nofallback flag, just show the web view
                if (window.location.search.includes("nofallback=true")) {
                    hideOverlay();
                    return;
                }

                window.location.href = intentUrl;
                
                // Safety timeout fallback
                setTimeout(() => {
                    if (isProfile) {
                        hideOverlay();
                    } else {
                        window.location.href = playStoreUrl;
                    }
                }, 2000);
            } else {
                // iOS and other platforms: fallback scheme redirect
                window.location.href = appUrl;

                setTimeout(() => {
                    const elapsed = Date.now() - startTime;
                    if (elapsed < 2200) {
                        if (isProfile) {
                            hideOverlay();
                        } else {
                            if (isIOS) {
                                window.location.href = appStoreUrl;
                            } else {
                                window.location.href = playStoreUrl;
                            }
                        }
                    }
                }, 1500);
            }
        }

        function hideOverlay() {
            const overlay = document.getElementById('redirectOverlay');
            if (overlay) {
                overlay.style.opacity = '0';
                setTimeout(() => {
                    overlay.style.display = 'none';
                }, 500);
            }
        }

        // Run instantly
        performRedirection();
    </script>
</body>
</html>`;

        return res.send(html);
    } catch (error) {
        console.error(error);
        return res.status(500).send("Something went wrong");
    }
};
