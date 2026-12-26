import { anchor, el, text, type Link } from "./dom";
import { mountPanel, unmountPanel } from "./panel";
import { pageLang, pageName, type Lang } from "./page";

const ID = "bs-enrolment";
const LONG = 160;

const TEXT = {
    pt: {
        find: "Procurar curso",
        exams: "Mapa de exames",
        open: "Aberta",
        soon: "Ainda não abriu",
        closed: "Fechada",
        notes: "Informação do curso",
        none: "Nenhum curso com esse nome.",
    },
    en: {
        find: "Find a programme",
        exams: "Exam calendar",
        open: "Open",
        soon: "Not open yet",
        closed: "Closed",
        notes: "Programme information",
        none: "No programme with that name.",
    },
};

export interface Programme {
    id: string;
    name: string;
    group: string;
    phase: string;
    state: "open" | "soon" | "closed" | null;
    notes: Node[];
    links: Link[];
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** SIGARRA gives no year here. The school year starts in August, so earlier months fall in the next year. */
export function phaseState(phase: string, schoolYear: number, now: Date): Programme["state"] {
    const point = String.raw`(\d+) de ([a-zç]+)(?: \(às (\d+):(\d+)\))?`;
    const match = phase.match(new RegExp(`De ${point} a ${point}`, "i"));
    if (!match) return null;
    const read = (at: number, hour: number, minute: number) => {
        const month = MONTHS.indexOf(match[at + 1]!.slice(0, 3).toLowerCase());
        if (month < 0) return null;
        const year = month >= 7 ? schoolYear : schoolYear + 1;
        return new Date(year, month, +match[at]!, +(match[at + 2] ?? hour), +(match[at + 3] ?? minute));
    };
    const from = read(1, 0, 0);
    const to = read(5, 23, 59);
    if (!from || !to) return null;
    return now < from ? "soon" : now > to ? "closed" : "open";
}

export function readProgrammes(root: ParentNode, now: Date): Programme[] {
    // Bachelor's and master's degrees first: that is where most students are.
    const common = ["list_L", "list_M"];
    const lists = [...root.querySelectorAll<HTMLUListElement>(":scope > ul[id^='list_']")];
    lists.sort((a, b) => Number(common.includes(b.id)) - Number(common.includes(a.id)));
    return lists.flatMap((list) => {
        // The group's name is loose text between its icon and a line break.
        let label: Node | null = list.previousSibling;
        while (label && !(label.nodeType === Node.TEXT_NODE && text(label))) label = label.previousSibling;

        return [...list.querySelectorAll<HTMLLIElement>(":scope > li")].map((item) => {
            const links = [...item.querySelectorAll<HTMLAnchorElement>("a[href*='pv_curso_id']")];
            const address = links.map((a) => a.href).join(" ");
            const phase = text(item.querySelector("p.t"));
            const year = address.match(/pv_ano_lectivo=(\d{4})/)?.[1];
            const notes = item.cloneNode(true) as Element;
            notes.querySelector("strong")?.remove();
            notes.querySelector("p.t")?.remove();
            notes.querySelectorAll("a[href*='pv_curso_id']").forEach((a) => (a.closest("li") ?? a).remove());
            notes.querySelectorAll("ul:not(:has(li))").forEach((ul) => ul.remove());
            return {
                id: address.match(/pv_curso_id=(\d+)/)?.[1] ?? "",
                name: text(item.querySelector("strong")),
                group: text(label),
                phase,
                state: year ? phaseState(phase, +year, now) : null,
                notes: text(notes) ? [...notes.childNodes] : [],
                links: links.map((a) => ({ label: text(a), path: a.href })),
            };
        });
    });
}

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function renderEnrolment(programmes: Programme[], lang: Lang): Node[] {
    const t = TEXT[lang];
    const list = el("div");

    const field = el("input");
    field.type = "search";
    field.placeholder = t.find;
    field.setAttribute("aria-label", t.find);
    field.addEventListener("input", () => draw());

    function row(programme: Programme): HTMLElement {
        const exams = { label: t.exams, path: `/feup/${lang}/exa_geral.mapa_de_exames?p_curso_id=${programme.id}` };
        const about = el("div", "", el("h3", "", programme.name));
        if (programme.phase) about.append(el("p", "bs-note", programme.phase));
        if (text(el("div", "", ...programme.notes.map((n) => n.cloneNode(true)))).length > LONG) {
            about.append(el("details", "", el("summary", "", t.notes), ...programme.notes));
        } else if (programme.notes.length) {
            about.append(el("div", "bs-note", ...programme.notes));
        }
        const links = programme.id ? [...programme.links, exams] : programme.links;
        about.append(el("p", "bs-links", ...links.map((link) => anchor(link))));
        const node = el("li", "", about);
        if (programme.state) node.append(el("span", `bs-status bs-phase-${programme.state}`, t[programme.state]));
        return node;
    }

    function draw(): void {
        const words = plain(field.value).split(/\s+/);
        const found = programmes.filter((p) => words.every((word) => plain(p.name).includes(word)));
        const groups = [...Map.groupBy(found, (p) => p.group)];
        list.replaceChildren(
            ...(groups.length
                ? groups.flatMap(([group, items]) => [el("h2", "", group), el("ul", "bs-rows bs-programmes", ...items.map(row))])
                : [el("p", "bs-note", t.none)]),
        );
    }

    draw();
    return [el("div", "bs-find", field), list];
}

export function mountEnrolment(now = new Date()): void {
    if (pageName(location.href) !== "it_geral.ver_insc" || document.getElementById(ID)) return;
    const root = document.getElementById("conteudoinner");
    const programmes = root ? readProgrammes(root, now) : [];
    if (!programmes.length) return;
    const lang = pageLang(location.href);
    mountPanel(ID, lang, renderEnrolment(programmes, lang));
}

export const unmountEnrolment = () => unmountPanel(ID);
