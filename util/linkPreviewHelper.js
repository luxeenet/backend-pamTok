// Utility to fetch link metadata using native fetch and regex
// This avoids adding heavy dependencies like cheerio or link-preview-js

exports.getLinkMetadata = async (url) => {
    try {
        // Basic URL validation
        if (!url.startsWith("http")) {
            url = "https://" + url;
        }

        const response = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
            },
            signal: AbortSignal.timeout(5000), // 5 second timeout
        });

        if (!response.ok) return null;

        const html = await response.text();

        const getMetaTag = (property) => {
            const regex = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`, "i");
            const match = html.match(regex);
            return match ? match[1] : null;
        };

        const title = getMetaTag("og:title") || getMetaTag("twitter:title") || (html.match(/<title>([^<]+)<\/title>/i) || [])[1] || "";
        const image = getMetaTag("og:image") || getMetaTag("twitter:image") || "";
        const description = getMetaTag("og:description") || getMetaTag("twitter:description") || getMetaTag("description") || "";

        return {
            title: title.trim(),
            image: image.trim(),
            description: description.trim(),
            url: url,
        };
    } catch (error) {
        console.error("Link Preview Error:", error.message);
        return null;
    }
};
