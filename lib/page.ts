export type Lang = "pt" | "en";

/** SIGARRA mixes `web_page.Inicial` and `WEB_PAGE.INICIAL`, so compare in lower case. */
export function pageName(url: string): string {
    return new URL(url).pathname.split("/").pop()!.toLowerCase();
}

export function pageLang(url: string): Lang {
    return /^\/[^/]+\/en(\/|$)/i.test(new URL(url).pathname) ? "en" : "pt";
}

/** The school year starts in August: December 2026 and March 2027 are both 2026. */
export function schoolYear(date: Date): number {
    return date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1;
}

export function isHome(url: string): boolean {
    return ["", "feup", "pt", "en", "web_page.inicial"].includes(pageName(url));
}
