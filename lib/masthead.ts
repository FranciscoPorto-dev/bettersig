import { anchor, el, replace, restore, text } from "./dom";
import { readCourseFacts, type Fact } from "./facts";
import { accountLinks, homeShortcuts } from "./links";
import { searchButton } from "./navbar";
import { isHome, pageLang, pageName } from "./page";
import { readSession } from "./session";

const ID = "bs-masthead";

const TEXT = {
    pt: { ask: "O que procuras?", hint: "Páginas, cadeiras, docentes ou salas", trail: "Localização", timetable: "O meu horário", account: "Conta corrente", exams: "Os meus exames", record: "Percurso académico", vacancies: "Vagas nas turmas", programme: "Curso", term: "Semestre" },
    en: { ask: "What are you looking for?", hint: "Pages, courses, staff or rooms", trail: "Breadcrumb", timetable: "My timetable", account: "Account balance", exams: "My exams", record: "Academic record", vacancies: "Places in classes", programme: "Programme", term: "Semester" },
};

function trail(label: string): HTMLElement | null {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("#barralocalizacao a")];
    if (!links.length) return null;
    const nav = el("nav", "bs-trail", ...links.map((a) => anchor({ label: text(a), path: a.href })));
    nav.setAttribute("aria-label", label);
    return nav;
}

/** The band under the bar: where you are, the page title and its key facts. */
export function mountMasthead(today = new Date()): void {
    if (document.getElementById(ID)) return;
    const root = document.getElementById("conteudoinner");
    const header = document.getElementById("bs-header");
    if (!root || !header) return;

    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const inner = el("div", "bs-masthead-inner");
    const masthead = el("div", "", inner);
    masthead.id = ID;

    if (isHome(location.href)) {
        const student = readSession(document.getElementById("cabecalho")!)?.student ?? null;
        const shortcuts = student
            ? [...accountLinks(lang, student, today).slice(0, 3), ...homeShortcuts(lang).slice(0, 2)]
            : homeShortcuts(lang);
        masthead.className = "bs-ask";
        inner.append(
            el("h1", "", t.ask),
            searchButton(t.hint, "bs-ask-button"),
            el("nav", "bs-shortcuts", ...shortcuts.map((link) => anchor(link))),
        );
    } else {
        // `#seccao` names the area of the site. Many pages leave it empty or follow it with the real title.
        const titles = [...root.querySelectorAll(":scope > h1")].filter((h) => text(h));
        const title = titles.find((h) => h.id !== "seccao") ?? titles[0];
        if (!title) return;
        const crumbs = trail(t.trail);
        if (crumbs) inner.append(crumbs);
        const session = readSession(document.getElementById("cabecalho")!);
        const name = session?.name;
        const page = pageName(location.href);
        const own = !!name && text(title).endsWith(name);
        // "Inscrições nas turmas 1º Semestre - 2026/2027: L.EIC - Licenciatura em…". FCUP has no programme there.
        const vacancies = page === "it_geral.vagas" ? text(title).match(/(\S+ ?\S+ - \d{4}\/\d{4})(?:: \S+ - (.+))?$/) : null;
        let label = text(title);
        if (own && page === "hor_geral.estudantes_view") label = t.timetable;
        if (own && page === "gpag_ccorrente_geral.conta_corrente_view") label = t.account;
        if (own && page === "fest_geral.curso_percurso_academico_view") label = t.record;
        const listed = new URLSearchParams(location.search).get("pv_estud_num");
        if (listed && listed === session?.student && page === "exa_geral.mapa_de_exames") label = t.exams;
        if (vacancies) label = t.vacancies;
        const heading = el("h1", label.length > 38 ? "bs-long" : "", label);
        inner.append(heading);
        titles.filter((h) => h.id === "seccao").forEach((h) => replace(h, ID));
        // A title with a link or button in it stays where it is, so nothing stops working.
        if (!title.querySelector("a, button, input")) replace(title, ID);

        let facts: Fact[] = [];
        if (vacancies) {
            facts = [
                ...(vacancies[2] ? [{ label: t.programme, value: vacancies[2] }] : []),
                { label: t.term, value: vacancies[1]!.replace(" - ", ", ") },
            ];
        } else if (page === "ucurr_geral.ficha_uc_view") {
            const course = readCourseFacts(root, lang);
            facts = course.facts;
            replace(course.codeTable, ID);
        }
        const items = facts.map((f) => el("div", "", el("dt", "", f.label), el("dd", "", f.value)));
        if (items.length) inner.append(el("dl", "bs-facts", ...items));
    }

    header.after(masthead);
    replace(document.getElementById("barralocalizacao"), ID);
}

export function unmountMasthead(): void {
    document.getElementById(ID)?.remove();
    restore(ID);
}
