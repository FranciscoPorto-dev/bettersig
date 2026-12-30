import { anchor, el, type Link } from "./dom";
import { pageFaculty } from "./faculties";
import { accountLinks, base, navGroups } from "./links";
import { pageLang, pageName } from "./page";
import { openPalette } from "./palette";
import { readSession, shortName } from "./session";

const ID = "bs-header";

const TEXT = {
    pt: { nav: "Navegação principal", menu: "Menu", login: "Iniciar sessão", account: "Conta", search: "Pesquisar" },
    en: { nav: "Main navigation", menu: "Menu", login: "Log in", account: "Account", search: "Search" },
};

/** `name` makes the browser close the other menus when one opens. */
function menu(label: string, links: Link[], className = ""): HTMLDetailsElement {
    const list = el("ul", "", ...links.map((link) => el("li", "", anchor(link))));
    const details = el("details", `bs-menu ${className}`.trim(), el("summary", "", label), list);
    details.setAttribute("name", "bs-menu");
    return details;
}

export function searchButton(label: string, className: string): HTMLButtonElement {
    const mac = /mac|iphone|ipad/i.test(navigator.platform);
    const button = el("button", className, el("span", "", label), el("kbd", "", mac ? "⌘K" : "Ctrl K"));
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", openPalette);
    return button;
}

export function mountNavbar(today = new Date()): void {
    if (document.getElementById(ID)) return;
    const original = document.getElementById("cabecalho");
    if (!original) throw new Error("SIGARRA header not found");

    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const session = readSession(original);

    const home = anchor({ label: pageFaculty(location.href).toUpperCase(), path: `${base(lang)}web_page.inicial` }, "bs-home-link");
    const nav = el("nav", "bs-nav", ...navGroups(lang).map((g) => menu(g.label, g.links)));
    nav.id = "bs-nav";
    nav.setAttribute("aria-label", t.nav);

    const toggle = el("button", "bs-toggle", t.menu);
    toggle.type = "button";
    toggle.setAttribute("aria-controls", nav.id);
    toggle.setAttribute("aria-expanded", "false");

    const side = el("div", "bs-side", searchButton(t.search, "bs-search"));
    const other = original.querySelector<HTMLAnchorElement>("a.idioma");
    if (other) {
        const link = anchor({ label: lang === "pt" ? "EN" : "PT", path: other.getAttribute("href")! }, "bs-lang");
        link.setAttribute("aria-label", lang === "pt" ? "English" : "Português");
        side.append(link);
    }
    if (session) {
        const links = accountLinks(lang, session.student, today);
        const [first, ...rest] = (shortName(session.name) || t.account).split(" ");
        const account = menu(first!, links, "bs-account");
        // Phones have room for the first name only.
        if (rest.length) account.querySelector("summary")!.append(el("span", "bs-surname", ` ${rest.join(" ")}`));
        side.append(account);
    } else {
        const back = encodeURIComponent(pageName(location.href) + location.search);
        const path = `${base(lang)}vld_validacao.federate_login?p_redirect=${back}`;
        side.append(anchor({ label: t.login, path }, "bs-login"));
    }

    const header = el("header", "", el("div", "bs-bar", home, toggle, nav, side));
    header.id = ID;
    toggle.addEventListener("click", () => {
        const open = header.classList.toggle("bs-open");
        toggle.setAttribute("aria-expanded", String(open));
    });
    document.body.prepend(header);
    document.addEventListener("click", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
}

export function unmountNavbar(): void {
    document.getElementById(ID)?.remove();
    document.removeEventListener("click", closeOnOutsideClick);
    document.removeEventListener("keydown", closeOnEscape);
}

const openMenus = () => document.querySelectorAll<HTMLDetailsElement>(`#${ID} .bs-menu[open]`);

function closeOnOutsideClick(event: MouseEvent): void {
    openMenus().forEach((m) => {
        if (!m.contains(event.target as Node)) m.open = false;
    });
}

function closeOnEscape(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    openMenus().forEach((m) => {
        m.open = false;
        m.querySelector("summary")?.focus();
    });
}
