import { anchor, el, plain, text } from "./dom";
import { mountPanel, unmountPanel } from "./panel";
import { pageLang, pageName, type Lang } from "./page";

const ID = "bs-vacancies";
/** FCUP lists the whole faculty on one page. Programmes stay below this. */
const MANY = 100;

const TEXT = {
    pt: {
        year: (n: string) => `${n}.º ano`,
        unit: "Unidade curricular",
        find: "Procurar cadeira ou código",
        none: "Nenhuma cadeira com esse nome.",
        intro: "Cada número é a quantidade de vagas nessa turma. Desmarca as cadeiras que não vais fazer.",
        every: "Com vaga em todas as cadeiras marcadas:",
        best: (names: string, n: number, all: number) =>
            `Nenhuma turma tem vaga em todas as cadeiras marcadas. Mais perto: ${names}, com vaga em ${n} de ${all}.`,
        full: "Não há vagas nas cadeiras marcadas.",
        pick: "Marca as cadeiras que vais fazer.",
        places: (n: number) => (n === 1 ? "1 vaga" : `${n} vagas`),
    },
    en: {
        year: (n: string) => `Year ${n}`,
        unit: "Course unit",
        find: "Find a course unit or code",
        none: "No course unit with that name.",
        intro: "Each number is how many places are left in that class. Untick the course units you are not taking.",
        every: "With places in every ticked course unit:",
        best: (names: string, n: number, all: number) =>
            `No class has places in every ticked course unit. Closest: ${names}, with places in ${n} of ${all}.`,
        full: "There are no places left in the ticked course units.",
        pick: "Tick the course units you are taking.",
        places: (n: number) => (n === 1 ? "1 place" : `${n} places`),
    },
};

export interface Unit {
    year: string;
    name: string;
    code: string;
    url: string;
    /** Places left, by class name. */
    places: Map<string, number>;
}

/**
 * A unit takes several rows. Only its first row has the year, name and code, marked with the class `k`.
 * FCUP adds the type of class there, and repeats the unit for each type.
 */
export function readUnits(table: HTMLTableElement): Unit[] {
    const units: Unit[] = [];
    let type = "";
    for (const row of table.rows) {
        const cells = [...row.cells];
        if (!cells.length || cells[0]!.nodeName === "TH") continue;
        if (cells[0]!.classList.contains("k")) {
            const [year, name, code, kind] = cells.splice(0, cells.filter((cell) => cell.classList.contains("k")).length);
            type = text(kind);
            const unit = {
                year: text(year),
                name: text(name),
                code: text(code),
                url: name!.querySelector("a")?.href ?? "",
                places: new Map<string, number>(),
            };
            const last = units.at(-1);
            if (!type || last?.code !== unit.code || last.year !== unit.year) units.push(unit);
        }
        for (let i = 0; i + 1 < cells.length; i += 2) {
            const [group, places] = [text(cells[i]), text(cells[i + 1])];
            if (group === "-") continue;
            if (!/^-?\d+$/.test(places)) throw new Error("A class has no number of places");
            const unit = units.at(-1)!;
            unit.places.set(type && unit.places.has(group) ? `${group} (${type})` : group, Math.max(0, +places));
        }
    }
    return units;
}

/** What every class name starts with, without cutting a number in half: "1LEIC" for 1LEIC01 and 1LEIC02. */
export function sharedStart(names: string[]): string {
    let start = names[0] ?? "";
    for (const name of names) while (!name.startsWith(start)) start = start.slice(0, -1);
    return names.length > 1 ? start.replace(/\d+$/, "") : "";
}

/** The classes with places in the most units, and in how many. */
export function bestClasses(units: Unit[]): { names: string[]; count: number } {
    const counts = new Map<string, number>();
    for (const unit of units) {
        for (const [name, places] of unit.places) if (places) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const count = Math.max(0, ...counts.values());
    return { count, names: [...counts].filter(([, n]) => n === count).map(([name]) => name).sort() };
}

export function renderVacancies(units: Unit[], lang: Lang): Node[] {
    const t = TEXT[lang];
    const isLong = units.length > MANY;
    const unitName = (unit: Unit) => (unit.url ? anchor({ label: unit.name, path: unit.url }, "bs-name") : unit.name);
    let hasGrid = false;

    /** One column per class. Works when the units of a year share their classes. */
    function grid(year: string, items: Unit[], classes: string[]): HTMLElement {
        hasGrid = true;
        const start = sharedStart(classes);
        const answer = el("p", "bs-answer");
        answer.setAttribute("aria-live", "polite");
        const heads = classes.map((name) => {
            const head = el("th", "", name.slice(start.length).replace(/^[ _-]+/, "") || name);
            head.scope = "col";
            head.title = name;
            return head;
        });
        const checks = items.map((unit, i) => {
            const check = el("input");
            check.type = "checkbox";
            check.checked = true;
            check.id = `bs-unit-${year}-${i}`;
            check.setAttribute("aria-label", unit.name);
            check.addEventListener("change", answerNow);
            return check;
        });
        const rows = items.map((unit, i) => {
            const head = el("th", "", el("div", "", checks[i]!, el("span", "", unitName(unit), el("small", "", unit.code))));
            head.scope = "row";
            const cells = classes.map((name) => {
                const places = unit.places.get(name);
                const cell = el("td", places ? "bs-free" : "", places === undefined ? "" : String(places));
                if (places !== undefined) cell.title = `${name}: ${t.places(places)}`;
                if (places) cell.style.setProperty("--level", String(Math.min(places, 6)));
                return cell;
            });
            return el("tr", "", head, ...cells);
        });

        function answerNow(): void {
            const ticked = items.filter((_, i) => checks[i]!.checked);
            const best = bestClasses(ticked);
            const fits = ticked.length > 0 && best.count === ticked.length;
            rows.forEach((row, i) => row.classList.toggle("bs-off", !checks[i]!.checked));
            const marked = new Set(fits ? best.names : []);
            classes.forEach((name, i) => {
                heads[i]!.classList.toggle("bs-fits", marked.has(name));
            });
            answer.classList.toggle("bs-answer-yes", fits);
            if (!ticked.length) answer.textContent = t.pick;
            else if (fits) answer.replaceChildren(`${t.every} `, el("b", "", best.names.join(", ")));
            else if (best.count) answer.textContent = t.best(best.names.slice(0, 4).join(", "), best.count, ticked.length);
            else answer.textContent = t.full;
        }
        answerNow();

        const corner = el("th", "", t.unit);
        corner.scope = "col";
        const table = el("table", "", el("thead", "", el("tr", "", corner, ...heads)), el("tbody", "", ...rows));
        const scroller = el("div", "bs-scroll", table);
        scroller.tabIndex = 0;
        scroller.setAttribute("role", "region");
        scroller.setAttribute("aria-label", t.year(year));
        return el("div", "", ...(items.length > 1 ? [answer] : []), scroller);
    }

    /** One line of classes per unit, for years where each unit has classes of its own. */
    const lines = (items: Unit[]) =>
        el(
            "ul",
            "bs-rows bs-units",
            ...items.map((unit) => {
                const chips = [...unit.places].map(([name, places]) => {
                    const chip = el("li", places ? "bs-free" : "", name, el("b", "", String(places)));
                    chip.title = `${name}: ${t.places(places)}`;
                    return chip;
                });
                return el("li", "", el("div", "", unitName(unit), el("p", "bs-note", unit.code)), el("ul", "", ...chips));
            }),
        );

    const draw = (shown: Unit[]) => [...Map.groupBy(shown, (unit) => unit.year)].flatMap(([year, items]) => {
        const classes = [...new Set(items.flatMap((unit) => [...unit.places.keys()]))].sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
        const filled = items.reduce((n, unit) => n + unit.places.size, 0) / (items.length * classes.length);
        const start = sharedStart(classes);
        const isShort = classes.every((name) => name.length - start.length <= 6);
        const view = !isLong && classes.length > 1 && filled >= 0.35 && isShort ? grid(year, items, classes) : lines(items);
        return [el("h2", "", t.year(year)), view];
    });
    const years = draw(units);
    if (isLong) {
        const list = el("div", "", ...years);
        const field = el("input");
        field.type = "search";
        field.placeholder = t.find;
        field.setAttribute("aria-label", t.find);
        field.addEventListener("input", () => {
            const words = plain(field.value).split(/\s+/);
            const found = units.filter((unit) => words.every((word) => plain(`${unit.name} ${unit.code}`).includes(word)));
            list.replaceChildren(...(found.length ? draw(found) : [el("p", "bs-note", t.none)]));
        });
        return [el("div", "bs-find", field), list];
    }
    return hasGrid ? [el("p", "", t.intro), ...years] : years;
}

export function mountVacancies(): void {
    if (pageName(location.href) !== "it_geral.vagas" || document.getElementById(ID)) return;
    const table = document.querySelector<HTMLTableElement>("#conteudoinner > table.tabela");
    const units = table ? readUnits(table) : [];
    if (!units.length) return;
    const lang = pageLang(location.href);
    mountPanel(ID, lang, renderVacancies(units, lang));
}

export const unmountVacancies = () => unmountPanel(ID);
