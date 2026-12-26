import { THEMES, type ThemeId } from "./themes";

const MODES = ["auto", "light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/** The popup shows these in this order. All start switched on. */
export const SWITCHES = {
    restyle: "Novo aspeto",
    navbar: "Barra e pesquisa rápida",
    home: "Página inicial nova",
    collapsible: "Fichas de UC em secções",
    timetable: "Horário novo",
    profile: "Perfil com notas",
    exams: "Mapa de exames novo",
    classes: "Inscrições e vagas em turmas",
    account: "Conta corrente nova",
};
export type Switch = keyof typeof SWITCHES;

export interface Settings extends Record<Switch, boolean> {
    theme: ThemeId;
    mode: Mode;
}

export const DEFAULTS = { theme: "azulejo", mode: "auto" } as const;

const isMode = (value: unknown): value is Mode => MODES.includes(value as Mode);

/** Fills in anything missing or invalid, so old saved data cannot break a page. */
export function normalize(raw: unknown): Settings {
    const r = (typeof raw === "object" && raw ? raw : {}) as Record<string, unknown>;
    // 0.1.0 had no themes and kept the mode under `theme`.
    const mode = r.mode ?? r.theme;
    const switches = Object.keys(SWITCHES).map((key) => [key, typeof r[key] === "boolean" ? r[key] : true]);
    return {
        ...(Object.fromEntries(switches) as Record<Switch, boolean>),
        theme: typeof r.theme === "string" && Object.hasOwn(THEMES, r.theme) ? (r.theme as ThemeId) : DEFAULTS.theme,
        mode: isMode(mode) ? mode : DEFAULTS.mode,
    };
}
