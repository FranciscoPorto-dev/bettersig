import { defineConfig } from "wxt";

export default defineConfig({
    outDir: "dist",
    manifest: ({ browser }) => ({
        name: "betterSig",
        description: "Um SIGARRA mais limpo para estudantes da U.Porto.",
        permissions: ["storage"],
        web_accessible_resources: [
            { resources: ["fonts/*"], matches: ["https://sigarra.up.pt/*"] },
        ],
        // `Map.groupBy` and the newest CSS in use need this version.
        ...(browser === "firefox" ? {} : { minimum_chrome_version: "121" }),
        browser_specific_settings: {
            gecko: {
                // Browsers use this to recognise updates. It can never change after the first upload.
                id: "bettersig@bettersig.local",
                // The data collection field below needs 140, or 142 on Android.
                strict_min_version: "140.0",
                data_collection_permissions: { required: ["none"] },
            },
            gecko_android: { strict_min_version: "142.0" },
        },
    }),
});
