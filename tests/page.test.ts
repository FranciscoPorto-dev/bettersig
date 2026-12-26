import { expect, test } from "vitest";
import { pageLang, pageName, schoolYear } from "../lib/page";
import { normalize, SWITCHES } from "../lib/settings";

test("page names ignore case, because SIGARRA mixes both", () => {
    expect(pageName("https://sigarra.up.pt/feup/pt/WEB_PAGE.INICIAL?x=1")).toBe("web_page.inicial");
    expect(pageName("https://sigarra.up.pt/feup/pt/web_page.Inicial")).toBe("web_page.inicial");
});

test("language comes from the address", () => {
    expect(pageLang("https://sigarra.up.pt/feup/en/WEB_PAGE.INICIAL")).toBe("en");
    expect(pageLang("https://sigarra.up.pt/feup/web_page.inicial")).toBe("pt");
});

test.each([
    [2026, 6, 2025],
    [2026, 7, 2026],
    [2026, 10, 2026],
    [2026, 11, 2026],
    [2027, 0, 2026],
])("school year for %i, month index %i, is %i", (year, month, expected) => {
    expect(schoolYear(new Date(year, month, 15))).toBe(expected);
});

test("missing or invalid settings fall back to the defaults", () => {
    const defaults = normalize(undefined);
    expect(Object.keys(SWITCHES).every((key) => defaults[key as keyof typeof SWITCHES])).toBe(true);
    expect(defaults).toMatchObject({ theme: "azulejo", mode: "auto" });
    expect(normalize({ navbar: false, theme: "purple", collapsible: "yes" })).toEqual({
        ...defaults,
        navbar: false,
    });
});
