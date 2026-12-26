import { anchor, el, text, type Link } from "./dom";
import { accountLinks, navGroups, searchLinks } from "./links";
import { isHome, pageLang } from "./page";
import { readSession } from "./session";

const ID = "bs-palette";
const LIMIT = 9;

const TEXT = {
    pt: { label: "Pesquisa rápida", hint: "Escreve o nome de uma página, cadeira, docente ou sala", here: "Nesta página", account: "Conta", search: "Procurar no SIGARRA" },
    en: { label: "Quick search", hint: "Type a page, course, staff member or room", here: "On this page", account: "Account", search: "Search SIGARRA" },
};

interface Item extends Link {
    group: string;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word must match the label or its group. Labels that start with the query come first. */
export function filterItems<T extends Item>(items: T[], query: string): T[] {
    const words = plain(query).split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    const rank = (item: T) => (plain(item.label).startsWith(words[0]!) ? 0 : 1);
    return items
        .filter((item) => words.every((word) => plain(`${item.label} ${item.group}`).includes(word)))
        .sort((a, b) => rank(a) - rank(b));
}

function collect(): Item[] {
    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const header = document.getElementById("cabecalho");
    const session = header && readSession(header);
    const here = isHome(location.href)
        ? []
        : [...document.querySelectorAll<HTMLAnchorElement>("#colunaextra .caixa-opcoes a[href]")]
              .filter((a) => text(a))
              .map((a) => ({ label: text(a), path: a.href, group: t.here }));
    const account = session
        ? accountLinks(lang, session.student, new Date()).map((link) => ({ ...link, group: t.account }))
        : [];
    const pages = navGroups(lang).flatMap((g) => g.links.map((link) => ({ ...link, group: g.label })));
    return [...here, ...account, ...pages];
}

export function openPalette(): void {
    if (document.getElementById(ID)) return;
    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const items = collect();
    let selected = 0;

    const input = el("input");
    input.type = "text";
    input.placeholder = t.hint;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-label", t.label);
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", "bs-palette-list");
    const list = el("div");
    list.id = "bs-palette-list";
    list.setAttribute("role", "listbox");
    const dialog = el("dialog", "", input, list);
    dialog.id = ID;
    dialog.setAttribute("aria-label", t.label);

    const options = () => [...list.children] as HTMLAnchorElement[];
    const select = (index: number) => {
        const all = options();
        if (!all.length) return;
        selected = (index + all.length) % all.length;
        all.forEach((o, i) => o.setAttribute("aria-selected", String(i === selected)));
        input.setAttribute("aria-activedescendant", all[selected]!.id);
        all[selected]!.scrollIntoView?.({ block: "nearest" });
    };
    const render = () => {
        const query = input.value.trim();
        const searches = query
            ? searchLinks(lang, query, new Date()).map((l) => ({ ...l, label: `${l.label}: “${query}”`, group: t.search }))
            : [];
        const results = [...filterItems(items, query).slice(0, LIMIT - searches.length), ...searches];
        list.replaceChildren(
            ...results.map((item, i) => {
                const option = anchor({ label: "", path: item.path });
                option.id = `bs-option-${i}`;
                option.tabIndex = -1;
                option.setAttribute("role", "option");
                option.append(el("span", "", item.label), el("small", "", item.group));
                option.addEventListener("pointermove", () => i !== selected && select(i));
                return option;
            }),
        );
        select(0);
    };

    input.addEventListener("input", render);
    input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown") select(selected + 1);
        else if (event.key === "ArrowUp") select(selected - 1);
        else if (event.key === "Enter") options()[selected]?.click();
        else return;
        event.preventDefault();
    });
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => dialog.remove());

    render();
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
}

function onKey(event: KeyboardEvent): void {
    const typing = (event.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]");
    const combo = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k";
    const slash = event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
    if (!combo && !slash) return;
    event.preventDefault();
    openPalette();
}

export function mountPalette(): void {
    document.addEventListener("keydown", onKey);
}

export function unmountPalette(): void {
    document.removeEventListener("keydown", onKey);
    document.getElementById(ID)?.remove();
}
