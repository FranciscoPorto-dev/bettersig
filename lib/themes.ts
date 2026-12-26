/**
 * To add a theme, add one entry to THEMES. The popup lists it by itself, and
 * tests/themes.test.ts fails if any of its text would be hard to read.
 */
interface Colors {
    /** Page background, then menus and fields, then panels and hovered rows. */
    ground: string;
    surface: string;
    raised: string;
    ink: string;
    muted: string;
    line: string;
    /** Border of form fields. */
    field: string;
    accent: string;
    onAccent: string;
    /** The coloured area at the top of every page, its text and its pattern. */
    band: string;
    onBand: string;
    onBandMuted: string;
    pattern: string;
    /** Labels of required form fields. */
    required: string;
}

export interface Theme {
    label: string;
    radius: string;
    /** Width of the title letters, from 62% to 125%. */
    titleWidth: string;
    /** One SVG tile that repeats across the band. Its fill colour is ignored. */
    tile: { width: number; height: number; shapes: string } | null;
    light: Colors;
    dark: Colors;
}

export const THEMES = {
    azulejo: {
        label: "Azulejo",
        radius: "10px",
        titleWidth: "112%",
        tile: {
            width: 80,
            height: 80,
            shapes: '<path d="M0 0C28 0 40 12 40 40C12 40 0 28 0 0zM80 0C80 28 68 40 40 40C40 12 52 0 80 0zM80 80C52 80 40 68 40 40C68 40 80 52 80 80zM0 80C0 52 12 40 40 40C40 68 28 80 0 80zM40 0l7 7-7 7-7-7zM40 66l7 7-7 7-7-7zM0 40l7-7 7 7-7 7zM66 40l7-7 7 7-7 7z"/>',
        },
        light: {
            ground: "#ffffff",
            surface: "#ffffff",
            raised: "#eef2fb",
            ink: "#1c1f26",
            muted: "#566073",
            line: "#d5dcea",
            field: "#7d879b",
            accent: "#2343b8",
            onAccent: "#ffffff",
            band: "#2343b8",
            onBand: "#ffffff",
            onBandMuted: "#d3dcfc",
            pattern: "#3352c8",
            required: "#b8121f",
        },
        dark: {
            ground: "#12151d",
            surface: "#1a1f2b",
            raised: "#222838",
            ink: "#e6e9f0",
            muted: "#a0a9bb",
            line: "#333b4e",
            field: "#6f7a91",
            accent: "#9db3ff",
            onAccent: "#12151d",
            band: "#1b2f80",
            onBand: "#ffffff",
            onBandMuted: "#c3cefa",
            pattern: "#273f98",
            required: "#ff9494",
        },
    },
    tijolo: {
        label: "Tijolo",
        radius: "2px",
        titleWidth: "125%",
        tile: {
            width: 72,
            height: 40,
            shapes: '<path d="M0 0h69v17H0zM0 20h33v17H0zM36 20h36v17H36z"/>',
        },
        light: {
            ground: "#ffffff",
            surface: "#ffffff",
            raised: "#f7f1ee",
            ink: "#231f1d",
            muted: "#6a5f5a",
            line: "#e4dad5",
            field: "#94867f",
            accent: "#8c2d19",
            onAccent: "#ffffff",
            band: "#8c2d19",
            onBand: "#ffffff",
            onBandMuted: "#f6d5cc",
            pattern: "#993722",
            required: "#c01717",
        },
        dark: {
            ground: "#181412",
            surface: "#211c19",
            raised: "#2b2522",
            ink: "#ece7e4",
            muted: "#b0a49e",
            line: "#40372f",
            field: "#83766f",
            accent: "#f0957f",
            onAccent: "#181412",
            band: "#6a2112",
            onBand: "#ffffff",
            onBandMuted: "#f0c9be",
            pattern: "#782a19",
            required: "#ff9494",
        },
    },
    ribeira: {
        label: "Ribeira",
        radius: "14px",
        titleWidth: "100%",
        tile: {
            width: 96,
            height: 64,
            shapes: '<path d="M10 54V24a11 11 0 0 1 22 0v30zM42 54V14h18v40zM70 54V30h16v24zM70 24V14h16v10z"/>',
        },
        light: {
            ground: "#ffffff",
            surface: "#ffffff",
            raised: "#ebf4f6",
            ink: "#1e2324",
            muted: "#526164",
            line: "#d1dee1",
            field: "#77888c",
            accent: "#0b5f73",
            onAccent: "#ffffff",
            band: "#f6b93b",
            onBand: "#2a1d06",
            onBandMuted: "#573f10",
            pattern: "#efac25",
            required: "#b8121f",
        },
        dark: {
            ground: "#12181a",
            surface: "#1a2224",
            raised: "#232d30",
            ink: "#e6eced",
            muted: "#a1b0b3",
            line: "#344145",
            field: "#728488",
            accent: "#f6c14d",
            onAccent: "#12181a",
            band: "#0b4655",
            onBand: "#ffffff",
            onBandMuted: "#f8d58a",
            pattern: "#125567",
            required: "#ff9494",
        },
    },
    jardim: {
        label: "Jardim",
        radius: "8px",
        titleWidth: "106%",
        tile: {
            width: 80,
            height: 80,
            shapes: '<path d="M20 2c14 11 14 25 0 36C6 27 6 13 20 2zM42 60c11-14 25-14 36 0c-11 14-25 14-36 0zM42 20c11-14 25-14 36 0c-11 14-25 14-36 0zM20 42c14 11 14 25 0 36C6 67 6 53 20 42z"/>',
        },
        light: {
            ground: "#ffffff",
            surface: "#ffffff",
            raised: "#edf4ef",
            ink: "#1d2320",
            muted: "#526159",
            line: "#d3dfd7",
            field: "#7b8c82",
            accent: "#14593f",
            onAccent: "#ffffff",
            band: "#14593f",
            onBand: "#ffffff",
            onBandMuted: "#c9e6d7",
            pattern: "#1d6a4c",
            required: "#b8121f",
        },
        dark: {
            ground: "#111714",
            surface: "#19211d",
            raised: "#222c27",
            ink: "#e5ebe7",
            muted: "#a1b0a7",
            line: "#33413a",
            field: "#71827a",
            accent: "#86d3ad",
            onAccent: "#111714",
            band: "#0f4631",
            onBand: "#ffffff",
            onBandMuted: "#bfe0cf",
            pattern: "#17543c",
            required: "#ff9494",
        },
    },
    contraste: {
        label: "Contraste",
        radius: "4px",
        titleWidth: "100%",
        tile: null,
        light: {
            ground: "#ffffff",
            surface: "#ffffff",
            raised: "#efefef",
            ink: "#000000",
            muted: "#333333",
            line: "#767676",
            field: "#000000",
            accent: "#0000c8",
            onAccent: "#ffffff",
            band: "#000000",
            onBand: "#ffffff",
            onBandMuted: "#ffffff",
            pattern: "#767676",
            required: "#a80000",
        },
        dark: {
            ground: "#000000",
            surface: "#000000",
            raised: "#1f1f1f",
            ink: "#ffffff",
            muted: "#dddddd",
            line: "#8a8a8a",
            field: "#ffffff",
            accent: "#ffe14a",
            onAccent: "#000000",
            band: "#000000",
            onBand: "#ffffff",
            onBandMuted: "#ffffff",
            pattern: "#8a8a8a",
            required: "#ffa3a3",
        },
    },
} satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;

const variables = (colors: Colors) =>
    Object.entries(colors)
        .map(([name, value]) => `--bs-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value};`)
        .join("");

/** The variables every betterSig stylesheet reads. */
export function themeCss(id: ThemeId): string {
    const { radius, titleWidth, tile, light, dark }: Theme = THEMES[id];
    const svg = tile
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="${tile.width}" height="${tile.height}">${tile.shapes}</svg>`
        : "";
    const image = svg ? `url("data:image/svg+xml,${encodeURIComponent(svg)}")` : "linear-gradient(#0000,#0000)";
    return (
        `:root{--bs-radius:${radius};--bs-title-width:${titleWidth};--bs-tile:${image};${variables(light)}}` +
        `:root[data-bs-dark]{color-scheme:dark;${variables(dark)}}`
    );
}
