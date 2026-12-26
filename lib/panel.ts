import { button, el } from "./dom";
import type { Lang } from "./page";

const ORIGINAL = "bs-original";
const TEXT = {
    pt: { original: "Ver a página do SIGARRA", back: "Voltar à vista do betterSig" },
    en: { original: "Show SIGARRA's own page", back: "Back to the betterSig view" },
};

/**
 * Shows `content` in place of SIGARRA's. The original stays in the page, one click away,
 * because these pages carry money, exam rooms and class places.
 */
export function mountPanel(id: string, lang: Lang, content: Node[]): void {
    const root = document.getElementById("conteudoinner")!;
    const title = [...root.children].filter((node) => node.nodeName === "H1").at(-1);
    const original = el("div", ORIGINAL);
    const nodes = [...root.childNodes];
    original.append(...nodes.slice(title ? nodes.indexOf(title) + 1 : 0));
    original.hidden = true;

    const body = el("div", "", ...content);
    const toggle = button(TEXT[lang].original, "bs-plain", () => {
        original.hidden = !original.hidden;
        body.hidden = !original.hidden;
        toggle.textContent = original.hidden ? TEXT[lang].original : TEXT[lang].back;
    });
    const panel = el("section", "bs-panel", body, toggle);
    panel.id = id;
    root.append(panel, original);
}

/** Puts every node back exactly where SIGARRA had it. */
export function unmountPanel(id: string): void {
    const panel = document.getElementById(id);
    if (!panel) return;
    const original = panel.nextElementSibling!;
    original.replaceWith(...original.childNodes);
    panel.remove();
}
