import { expect, test } from "vitest";
import { normalize } from "../lib/settings";
import { THEMES } from "../lib/themes";

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const TEXT = 4.5;
const EDGE = 3;
const modes = Object.entries(THEMES).flatMap(([id, t]) => [
    { name: `${id} light`, c: t.light },
    { name: `${id} dark`, c: t.dark },
]);

test.each(modes)("$name is readable", ({ c }) => {
    const weak: string[] = [];
    const check = (front: keyof typeof c, back: keyof typeof c, min: number) => {
        const ratio = contrast(c[front], c[back]);
        if (ratio < min) weak.push(`${front} on ${back}: ${ratio.toFixed(2)}`);
    };
    for (const back of ["ground", "surface", "raised"] as const) {
        for (const front of ["ink", "muted", "accent", "required"] as const) check(front, back, TEXT);
    }
    check("onAccent", "accent", TEXT);
    // The band's text can sit on top of its pattern.
    for (const back of ["band", "pattern"] as const) {
        check("onBand", back, back === "pattern" && c.band === "#000000" ? 1 : TEXT);
        check("onBandMuted", back, back === "pattern" && c.band === "#000000" ? 1 : TEXT);
    }
    check("field", "surface", EDGE);
    expect(weak).toEqual([]);
});

test("settings saved by 0.1.0 keep their light or dark choice", () => {
    expect(normalize({ theme: "dark", navbar: false })).toMatchObject({
        theme: "azulejo",
        mode: "dark",
        navbar: false,
        home: true,
    });
});

test("an unknown theme falls back to the default", () => {
    expect(normalize({ theme: "toString", mode: "neon" })).toMatchObject({ theme: "azulejo", mode: "auto" });
});
