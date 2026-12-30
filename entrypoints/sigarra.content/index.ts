import "./style.css";
import "./timetable.css";
import "./panels.css";
import { mountAccount, unmountAccount } from "@/lib/account";
import { mountEnrolment, unmountEnrolment } from "@/lib/enrolment";
import { mountExams, unmountExams } from "@/lib/exams";
import { FACULTIES } from "@/lib/faculties";
import { mountHome, unmountHome } from "@/lib/home";
import { mountMasthead, unmountMasthead } from "@/lib/masthead";
import { mountNavbar, unmountNavbar } from "@/lib/navbar";
import { mountPalette, unmountPalette } from "@/lib/palette";
import { mountSections, unmountSections } from "@/lib/sections";
import { mountProfile, unmountProfile } from "@/lib/profile";
import { normalize, type Settings } from "@/lib/settings";
import { themeCss } from "@/lib/themes";
import { mountTimetable, unmountTimetable } from "@/lib/timetable";
import { mountVacancies, unmountVacancies } from "@/lib/vacancies";
import { mountWeights, unmountWeights } from "@/lib/weights";

const MIRROR = "bettersig:settings";
const root = document.documentElement;
const themeTag = document.createElement("style");
const systemDark = matchMedia("(prefers-color-scheme: dark)");

/** Extension storage is async. This copy lets the first paint use the right theme. */
function readMirror(): Settings {
    try {
        return normalize(JSON.parse(localStorage.getItem(MIRROR) ?? "null"));
    } catch {
        return normalize(null);
    }
}

function writeMirror(settings: Settings): void {
    try {
        localStorage.setItem(MIRROR, JSON.stringify(settings));
    } catch {
        // Only the first paint depends on this copy.
    }
}

/** The stylesheet does nothing until these attributes are present. */
function applyLook(s: Settings): void {
    const dark = s.mode === "dark" || (s.mode === "auto" && systemDark.matches);
    themeTag.textContent = themeCss(s.theme);
    root.toggleAttribute("data-bs-navbar", s.navbar);
    root.toggleAttribute("data-bs-restyle", s.restyle);
    root.toggleAttribute("data-bs-dark", s.restyle && dark);
}

const FEATURES: { on: (s: Settings) => boolean; mount: () => void | Promise<void>; unmount: () => void }[] = [
    {
        on: (s) => s.navbar,
        mount() {
            mountNavbar();
            mountMasthead();
            mountPalette();
        },
        unmount() {
            unmountPalette();
            unmountMasthead();
            unmountNavbar();
            root.removeAttribute("data-bs-navbar");
        },
    },
    { on: (s) => s.home, mount: mountHome, unmount: unmountHome },
    {
        on: (s) => s.collapsible,
        mount() {
            mountWeights();
            mountSections();
        },
        unmount() {
            unmountSections();
            unmountWeights();
        },
    },
    { on: (s) => s.timetable, mount: mountTimetable, unmount: unmountTimetable },
    { on: (s) => s.profile, mount: mountProfile, unmount: unmountProfile },
    { on: (s) => s.account, mount: () => mountAccount(), unmount: unmountAccount },
    { on: (s) => s.exams, mount: () => mountExams(), unmount: unmountExams },
    { on: (s) => s.classes, mount: () => mountEnrolment(), unmount: unmountEnrolment },
    { on: (s) => s.classes, mount: mountVacancies, unmount: unmountVacancies },
];

/** A feature that fails is undone, so SIGARRA's own page stays usable. */
function applyFeatures(s: Settings): void {
    for (const feature of FEATURES) {
        const undo = (error: unknown) => {
            console.error("[betterSig]", error);
            feature.unmount();
        };
        try {
            if (feature.on(s)) feature.mount()?.catch(undo);
            else feature.unmount();
        } catch (error) {
            undo(error);
        }
    }
    root.setAttribute("data-bs-ready", "");
}

function addStyles(): void {
    const face = (style: string, url: string) => `@font-face {
        font-family: "bs-archivo";
        font-style: ${style};
        font-weight: 100 900;
        font-stretch: 62% 125%;
        font-display: swap;
        src: url("${url}") format("woff2");
    }`;
    const fonts = document.createElement("style");
    fonts.textContent =
        face("normal", browser.runtime.getURL("/fonts/archivo.woff2")) +
        face("italic", browser.runtime.getURL("/fonts/archivo-italic.woff2"));
    root.append(fonts, themeTag);
}

export default defineContentScript({
    matches: FACULTIES.map((faculty) => `https://sigarra.up.pt/${faculty}/*`),
    runAt: "document_start",
    async main() {
        let settings = readMirror();
        applyLook(settings);
        addStyles();

        const domReady = new Promise<void>((resolve) => {
            if (document.readyState !== "loading") resolve();
            else document.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
        });

        const update = async (next: Settings) => {
            settings = next;
            writeMirror(next);
            applyLook(next);
            await domReady;
            applyFeatures(settings);
        };

        browser.storage.local.onChanged.addListener((changes) => {
            if (changes.settings) void update(normalize(changes.settings.newValue));
        });
        systemDark.addEventListener("change", () => applyLook(settings));

        const stored = await browser.storage.local.get("settings");
        await update(normalize(stored.settings));
    },
});
