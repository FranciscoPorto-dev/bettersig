import { normalize, SWITCHES, type Mode, type Settings, type Switch } from "@/lib/settings";
import { THEMES, themeCss, type ThemeId } from "@/lib/themes";

const form = document.querySelector("form")!;
const colors = document.createElement("style");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const choice = (name: string) => form.elements.namedItem(name) as RadioNodeList;

document.head.append(colors);
document.querySelector(".themes")!.append(
    ...Object.entries(THEMES).map(([id, theme]) => {
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "theme";
        input.value = id;
        const swatch = document.createElement("i");
        swatch.style.background = `linear-gradient(${theme.light.band} 65%, ${theme.light.accent} 65%)`;
        const label = document.createElement("label");
        label.append(input, swatch, theme.label);
        return label;
    }),
);

const boxes = Object.entries(SWITCHES).map(([name, label]) => {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = name;
    const span = document.createElement("span");
    span.textContent = label;
    const row = document.createElement("label");
    row.className = "row";
    row.append(span, input);
    form.append(row);
    return input;
});

function show(s: Settings): void {
    boxes.forEach((box) => (box.checked = s[box.name as Switch]));
    choice("theme").value = s.theme;
    choice("mode").value = s.mode;
    colors.textContent = themeCss(s.theme);
    const dark = s.mode === "dark" || (s.mode === "auto" && systemDark.matches);
    document.documentElement.toggleAttribute("data-bs-dark", dark);
}

form.addEventListener("change", () => {
    const settings = normalize({
        ...Object.fromEntries(boxes.map((box) => [box.name, box.checked])),
        theme: choice("theme").value as ThemeId,
        mode: choice("mode").value as Mode,
    });
    show(settings);
    void browser.storage.local.set({ settings });
});

show(normalize((await browser.storage.local.get("settings")).settings));
