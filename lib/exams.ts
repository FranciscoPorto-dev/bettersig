import { daysBetween, LOCALE, readDay, relativeDay } from "./dates";
import { anchor, button, el, text, type Link } from "./dom";
import { mountPanel, unmountPanel } from "./panel";
import { pageLang, pageName, type Lang } from "./page";
import { keep, recall } from "./store";

const ID = "bs-exams";
const STORE = "exams";

const TEXT = {
    pt: {
        pick: "Escolhe as tuas cadeiras",
        picked: "As minhas cadeiras:",
        all: "Mostrar todas",
        free: (n: number) => (n === 1 ? "1 dia livre" : `${n} dias livres`),
        clash: "À mesma hora que",
        mine: "Os meus exames",
        nothing: "Não tens exames marcados.",
        past: "Exames que já passaram",
        noRoom: "Sem sala atribuída",
        change: "Os exames sem sala atribuída ainda podem mudar de dia ou de hora.",
    },
    en: {
        pick: "Pick your course units",
        picked: "My course units:",
        all: "Show all",
        free: (n: number) => (n === 1 ? "1 free day" : `${n} free days`),
        clash: "Same time as",
        mine: "My exams",
        nothing: "You have no exams coming up.",
        past: "Past exams",
        noRoom: "No room yet",
        change: "Exams without a room can still change day or time.",
    },
};

export interface Exam {
    course: string;
    name: string;
    url: string;
    season: string;
    day: Date;
    from: string;
    to: string;
    rooms: Link[];
}

export interface Season {
    title: string;
    detail: string;
    programme: string;
    exams: Exam[];
}

/** "Período de Avaliação Final - Normal - Época Normal (1ºS) - 2026/2027" becomes "Época Normal", "1ºS 2026/2027". */
function readTitle(heading: string): Pick<Season, "title" | "detail"> {
    const parts = heading.split(" - ");
    const year = /^\d{4}\/\d{4}$/.test(parts.at(-1)!) ? parts.pop()! : "";
    const match = (parts.at(-1) ?? heading).match(/^(.*?)\s*(?:\(([^)]*)\))?$/)!;
    return { title: match[1] || heading, detail: [match[2], year].filter(Boolean).join(" ") };
}

function readExam(cell: Element, day: Date, season: string): Exam {
    const link = cell.querySelector<HTMLAnchorElement>("a[href*='p_exa_id']")!;
    const rooms = cell.querySelector(".exame-sala");
    const time = text(cell).match(/(\d\d:\d\d)-(\d\d:\d\d)/);
    if (!time) throw new Error("An exam has no time");
    const links = [...(rooms?.querySelectorAll("a") ?? [])].map((a) => ({ label: text(a), path: a.href }));
    if (!links.length && text(rooms)) links.push({ label: text(rooms), path: "" });
    return {
        course: text(link),
        name: link.title,
        url: link.href,
        season,
        day,
        from: time[1]!,
        to: time[2]!,
        rooms: links,
    };
}

const byTime = (a: Exam, b: Exam) => +a.day - +b.day || a.from.localeCompare(b.from);

/** Each season is a heading followed by a table that holds one small table per week. */
export function readSeasons(root: ParentNode): Season[] {
    let programme = "";
    const seasons: Season[] = [];
    for (const heading of root.querySelectorAll("h2, h3")) {
        if (heading.nodeName === "H2") {
            programme = text(heading);
            continue;
        }
        const table = heading.nextElementSibling;
        if (table?.nodeName !== "TABLE") continue;
        const { title, detail } = readTitle(text(heading));
        const exams: Exam[] = [];
        for (const week of table.querySelectorAll<HTMLTableElement>("table:not(.mapa)")) {
            const [head, ...rows] = week.rows;
            const days = [...head!.cells].map((cell) => readDay(text(cell.querySelector(".exame-data"))));
            for (const row of rows) {
                [...row.cells].forEach((cell, i) =>
                    cell.querySelectorAll("td.exame").forEach((exam) => exams.push(readExam(exam, days[i]!, title))),
                );
            }
        }
        if (exams.length !== table.querySelectorAll("td.exame").length) throw new Error("Some exams were not read");
        exams.sort(byTime);
        seasons.push({ title, detail, programme, exams });
    }
    return seasons;
}

const isList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === "string");

/** `personal` means every exam in the list is the student's, so clashes and free days matter. */
function daysList(exams: Exam[], personal: boolean, lang: Lang, now: Date): HTMLElement {
    const t = TEXT[lang];
    const month = new Intl.DateTimeFormat(LOCALE[lang], { month: "long" });
    const weekday = new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long" });

    function examRow(exam: Exam, sameDay: Exam[]): HTMLElement {
        const rooms = exam.rooms.flatMap((room, i) => [i ? ", " : "", room.path ? anchor(room) : room.label]);
        const labels = [exam.course === exam.name ? "" : exam.course, personal ? exam.season : ""].filter(Boolean);
        const row = el(
            "li",
            "",
            el("p", "bs-when", `${exam.from} – ${exam.to}`),
            el("div", "", anchor({ label: exam.name || exam.course, path: exam.url }, "bs-name"), el("p", "bs-note", labels.join(" · "))),
            el("p", "bs-rooms", ...(rooms.length ? rooms : [t.noRoom])),
        );
        // In a whole programme's list, exams at the same time are normal and say nothing.
        const clashes = personal
            ? sameDay.filter((other) => other.course !== exam.course && other.from < exam.to && exam.from < other.to)
            : [];
        if (clashes.length) {
            row.children[1]!.append(el("p", "bs-late", `${t.clash} ${clashes.map((c) => c.course).join(", ")}`));
        }
        return row;
    }

    const days = el("ol", "bs-days");
    let previous: Date | null = null;
    for (const [time, sameDay] of Map.groupBy(exams, (exam) => +exam.day)) {
        const day = new Date(time);
        const free = previous ? daysBetween(previous, day) - 1 : 0;
        if (personal && free > 0) days.append(el("li", "bs-gap", t.free(free)));
        previous = day;
        const away = daysBetween(now, day);
        const heading = el(
            "h3",
            "",
            el("b", "", String(day.getDate())),
            el("span", "", month.format(day), el("br"), weekday.format(day)),
        );
        const date = el("div", "bs-date", heading);
        if (away >= 0 && away <= 14) date.append(el("p", "bs-note", relativeDay(day, now, lang)));
        const rows = el("ul", "bs-rows", ...sameDay.map((exam) => examRow(exam, sameDay)));
        days.append(el("li", away < 0 ? "bs-past" : "", date, rows));
    }
    return days;
}

/** SIGARRA's own warning, only when it applies. */
const notice = (exams: Exam[], lang: Lang) =>
    exams.some((exam) => !exam.rooms.length) ? [el("p", "", TEXT[lang].change)] : [];

/** What is next comes first. Past exams stay, folded away. */
export function renderOwnExams(exams: Exam[], lang: Lang, now: Date): Node[] {
    const isPast = (exam: Exam) => daysBetween(now, exam.day) < 0;
    const [past, next] = [exams.filter(isPast), exams.filter((exam) => !isPast(exam))];
    const nodes: Node[] = [...notice(next, lang), next.length ? daysList(next, true, lang, now) : el("p", "", TEXT[lang].nothing)];
    if (past.length) {
        const summary = el("summary", "", `${TEXT[lang].past} (${past.length})`);
        nodes.push(el("details", "bs-filter", summary, daysList(past.reverse(), false, lang, now)));
    }
    return nodes;
}

export function renderExams(seasons: Season[], lang: Lang, now: Date): Node[] {
    const t = TEXT[lang];
    const range = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long" });

    const courses = new Map(seasons.flatMap((s) => s.exams).map((exam) => [exam.course, exam.name]));
    // Units of another programme stay remembered, but they do not hide everything here.
    const saved = recall(STORE, isList, []);
    const elsewhere = saved.filter((course) => !courses.has(course));
    const mine = new Set(saved.filter((course) => courses.has(course)));

    const label = el("summary");
    const chips = [...courses].sort(([a], [b]) => a.localeCompare(b)).map(([course, name]) => {
        const chip = button("", "bs-chip", () => {
            if (!mine.delete(course)) mine.add(course);
            update();
        });
        chip.append(el("b", "", course), ` ${name}`);
        chip.dataset.course = course;
        return chip;
    });
    const all = button(t.all, "bs-plain", () => {
        mine.clear();
        update();
    });
    const filter = el("details", "bs-filter", label, el("div", "bs-chips", ...chips), all);
    filter.open = !mine.size;
    const list = el("div");

    function seasonView({ title, programme, detail, exams }: Season): Node[] {
        const dates = exams.length ? range.formatRange(exams[0]!.day, exams.at(-1)!.day) : "";
        const about = [programme, dates, detail].filter(Boolean).join(" · ");
        return [el("h2", "", title), el("p", "bs-note bs-season", about), daysList(exams, false, lang, now)];
    }

    /** Seasons overlap, so free days and clashes are only right with every season in one list. */
    function myView(): Node[] {
        const exams = seasons.flatMap((season) => season.exams).filter((exam) => mine.has(exam.course));
        return [el("h2", "", t.mine), daysList(exams.sort(byTime), true, lang, now)];
    }

    function draw(): void {
        label.textContent = mine.size ? `${t.picked} ${[...mine].sort().join(", ")}` : t.pick;
        chips.forEach((chip) => chip.setAttribute("aria-pressed", String(mine.has(chip.dataset.course!))));
        all.hidden = !mine.size;
        list.replaceChildren(...(mine.size ? myView() : seasons.flatMap(seasonView)));
    }
    function update(): void {
        keep(STORE, [...elsewhere, ...mine]);
        draw();
    }

    draw();
    const nodes: Node[] = courses.size > 1 ? [filter, list] : [list];
    return [...notice(seasons.flatMap((s) => s.exams), lang), ...nodes];
}

/** The student's own page is one table: year, period, type, unit, weekday, date, start, end, rooms. */
export function readOwnExams(root: ParentNode): Exam[] {
    const table = [...root.querySelectorAll<HTMLTableElement>(":scope > table")].find(
        (t) => t.rows[0]?.cells.length === 9 && t.rows[0].cells[0]!.nodeName === "TH",
    );
    if (!table) return [];
    return [...table.rows].slice(1).map((row) => {
        const [, , type, unit, , date, from, to, rooms] = row.cells;
        const link = unit!.querySelector("a")!;
        const kind = unit!.querySelector("span[title]")?.getAttribute("title");
        const { title } = readTitle(text(type));
        if (!/^\d\d:\d\d$/.test(text(from)) || !/^\d\d:\d\d$/.test(text(to))) throw new Error("An exam has no time");
        return {
            course: text(link),
            name: text(link),
            url: link.href,
            season: kind ? `${title} · ${kind}` : title,
            day: readDay(text(date)),
            from: text(from),
            to: text(to),
            rooms: [...rooms!.querySelectorAll("a")].map((a) => ({ label: text(a), path: a.href })),
        };
    });
}

export function mountExams(now = new Date()): void {
    if (pageName(location.href) !== "exa_geral.mapa_de_exames" || document.getElementById(ID)) return;
    const root = document.getElementById("conteudoinner");
    if (!root) return;
    const lang = pageLang(location.href);
    const own = readOwnExams(root).sort(byTime);
    const seasons = readSeasons(root);
    if (own.length) mountPanel(ID, lang, renderOwnExams(own, lang, now));
    else if (seasons.some((season) => season.exams.length)) mountPanel(ID, lang, renderExams(seasons, lang, now));
}

export const unmountExams = () => unmountPanel(ID);
