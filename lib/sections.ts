import { pageLang, pageName } from "./page";
import { keep, recall } from "./store";

const STORE = "sections";
const SHORT = 160;
const TEXT = {
    pt: { open: "Abrir tudo", close: "Fechar tudo" },
    en: { open: "Open all", close: "Close all" },
};

type Remembered = Record<string, boolean>;

const isRemembered = (value: unknown): value is Remembered => !!value && typeof value === "object";
const load = () => recall(STORE, isRemembered, {});
const remember = (title: string, open: boolean) => keep(STORE, { ...load(), [title]: open });

const isHeading = (node: Node, tags: string[]) => tags.includes(node.nodeName);
const sections = () => document.querySelectorAll<HTMLDetailsElement>("details.bs-section");

/** Turns each h3 on a course unit page into a section that opens and closes. */
export function mountSections(): void {
    if (pageName(location.href) !== "ucurr_geral.ficha_uc_view") return;
    const root = document.getElementById("conteudoinner");
    if (!root || root.querySelector(".bs-section")) return;

    const saved = load();
    const headings = [...root.children].filter((node) => isHeading(node, ["H3"]));

    for (const heading of headings) {
        const content: Node[] = [];
        let next = heading.nextSibling;
        while (next && !isHeading(next, ["H1", "H2", "H3"])) {
            content.push(next);
            next = next.nextSibling;
        }

        const title = heading.textContent!.trim();
        const body = document.createElement("div");
        body.className = "bs-section-body";
        const summary = document.createElement("summary");
        const details = document.createElement("details");
        details.className = "bs-section";
        heading.before(details);
        summary.append(heading);
        body.append(...content);
        details.append(summary, body);

        const isShort =
            !body.querySelector("table, img, ul, ol") && body.textContent!.trim().length <= SHORT;
        details.open = saved[title] ?? isShort;

        // `click` fires only for the person, unlike `toggle`, which also fires for "open all".
        summary.addEventListener("click", () => remember(title, !details.open));
        details.addEventListener("toggle", updateButton);
    }

    const first = root.querySelector(".bs-section");
    if (!first) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bs-toggle-all";
    button.addEventListener("click", () => {
        const open = [...sections()].some((s) => !s.open);
        sections().forEach((s) => (s.open = open));
        updateButton();
    });
    first.before(button);
    updateButton();
}

function updateButton(): void {
    const button = document.querySelector(".bs-toggle-all");
    if (!button) return;
    const text = TEXT[pageLang(location.href)];
    button.textContent = [...sections()].some((s) => !s.open) ? text.open : text.close;
}

/** Puts every node back exactly where SIGARRA had it. */
export function unmountSections(): void {
    document.querySelector(".bs-toggle-all")?.remove();
    for (const details of sections()) {
        const heading = details.querySelector("summary")!.firstChild!;
        const body = details.querySelector(".bs-section-body")!;
        details.replaceWith(heading, ...body.childNodes);
    }
}
