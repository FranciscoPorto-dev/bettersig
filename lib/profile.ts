import { anchor, el, text, type Link } from "./dom";
import { mountPanel, unmountPanel } from "./panel";
import { pageLang, pageName, type Lang } from "./page";
import { readRecord, type AcademicRecord, type Attempt, type RecordUnit } from "./record";
import { fetchPage } from "./request";

const ID = "bs-profile";
const PROFILE = "fest_geral.cursos_list";
const RECORD = "fest_geral.curso_percurso_academico_view";
/** Every bachelor's degree in Portugal has 180 credits here. Other degrees vary, so they get no bar. */
const BACHELOR = 180;

const TEXT = {
    pt: {
        photo: "Mudar fotografia",
        personal: "Dados pessoais",
        record: "Percurso académico",
        average: "Média",
        credits: "Créditos feitos",
        of: "de",
        recognised: "por reconhecimento",
        passed: "Cadeiras feitas",
        spread: "As tuas notas",
        spreadOther: "Notas",
        units: (n: number) => (n === 1 ? "1 cadeira" : `${n} cadeiras`),
        year: (n: string) => (/^\d+$/.test(n) ? `${n}.º ano` : n),
        term: (n: string) => (/^\dS$/.test(n) ? `${n[0]}.º semestre` : n),
        ects: "créditos",
        taking: "A fazer",
        done: "Feita",
        failed: "Por fazer",
        loading: "A carregar as notas…",
        unavailable: "Não foi possível ler as notas.",
        codes: { RFE: "faltou ao exame", RFF: "faltou às aulas", RFC: "faltou uma componente" } as Record<string, string>,
        states: { A: "anulada", AA: "anulada administrativamente", C: "condicionada" } as Record<string, string>,
    },
    en: {
        photo: "Change photo",
        personal: "Personal details",
        record: "Academic record",
        average: "Average",
        credits: "Credits done",
        of: "of",
        recognised: "by recognition",
        passed: "Course units passed",
        spread: "Your grades",
        spreadOther: "Grades",
        units: (n: number) => (n === 1 ? "1 course unit" : `${n} course units`),
        year: (n: string) => (/^\d+$/.test(n) ? `Year ${n}` : n),
        term: (n: string) => (/^\dS$/.test(n) ? `Semester ${n[0]}` : n),
        ects: "credits",
        taking: "Taking now",
        done: "Passed",
        failed: "To do",
        loading: "Loading grades…",
        unavailable: "The grades could not be read.",
        codes: { RFE: "missed the exam", RFF: "missed classes", RFC: "missed a component" } as Record<string, string>,
        states: { A: "cancelled", AA: "cancelled by the services", C: "conditional" } as Record<string, string>,
    },
};

export interface Programme {
    name: Link;
    school: string;
    facts: { label: string; value: string }[];
    record: string | null;
}

export function readProgrammes(root: ParentNode): Programme[] {
    return [...root.querySelectorAll(".estudante-lista-curso-nome")].map((title) => {
        const box = title.parentElement!;
        const link = title.querySelector("a");
        return {
            name: { label: text(title), path: link?.href ?? "" },
            school: text(box.querySelector(".estudante-lista-curso-instit")),
            facts: [...box.querySelectorAll("table.formulario tr")].map((row) => ({
                label: text(row.children[0]).replace(/:$/, ""),
                value: text(row.children[1]),
            })),
            record: box.querySelector<HTMLAnchorElement>(`a[href*='${RECORD}']`)?.href ?? null,
        };
    });
}

/** SIGARRA draws the @ as a picture, so the address has to be put together again. */
function readEmails(root: ParentNode): string[] {
    return [...root.querySelectorAll(".estudante-info-email span > a")].flatMap((link) => {
        const copy = link.cloneNode(true) as Element;
        copy.querySelectorAll("img").forEach((img) => img.replaceWith("@"));
        const email = text(copy).replace(/\s/g, "");
        return /^[^@]+@[^@]+$/.test(email) ? [email] : [];
    });
}

/** How many units got each grade from 10 to 20. */
function spread(units: RecordUnit[], label: string, t: (typeof TEXT)["pt"]): Node[] {
    const grades = units.flatMap((unit) => unit.grade ?? []);
    if (grades.length < 3) return [];
    const counts = Array.from({ length: 11 }, (_, i) => grades.filter((g) => Math.round(g) === i + 10).length);
    const top = Math.max(...counts);
    const bars = counts.map((count, i) => {
        const bar = el("li", "", el("b", "", count ? String(count) : ""), el("i"), el("span", "", String(i + 10)));
        bar.style.setProperty("--size", String(count / top));
        bar.title = `${i + 10}: ${t.units(count)}`;
        return bar;
    });
    return [el("h2", "", label), el("ol", "bs-spread", ...bars)];
}

export function renderRecord(record: AcademicRecord, programme: string, isOwn: boolean, lang: Lang): Node[] {
    const t = TEXT[lang];
    const figure = (label: string, value: string, note = "") => {
        const dd = el("dd", "", value);
        if (note) dd.append(el("small", "", ` ${note}`));
        return el("div", "", el("dt", "", label), dd);
    };
    const passed = record.units.filter((unit) => unit.passed).length;
    const total = /^(Licenciatura|Bachelor)/i.test(programme) ? BACHELOR : 0;
    const credits = figure(t.credits, String(record.credits).replace(".", ","), total ? `${t.of} ${total}` : "");
    if (total) {
        const bar = el("i", "bs-meter");
        bar.style.setProperty("--part", String(Math.min(1, record.credits / total)));
        credits.append(bar);
    }
    if (record.recognised) credits.append(el("p", "bs-note", `${record.recognised} ${t.recognised}`));
    const figures = el(
        "dl",
        "bs-figures",
        figure(t.average, record.average || "–"),
        credits,
        figure(t.passed, String(passed), `${t.of} ${record.units.length}`),
    );

    const why = (attempt: Attempt) => {
        const reason = attempt.enrolment !== "V" && t.states[attempt.enrolment];
        return reason || (attempt.grade ?? t.codes[attempt.code] ?? attempt.code);
    };
    // A unit with no result yet, in the latest year on record, is being taken now.
    const latest = record.units.flatMap((u) => u.attempts.map((a) => a.year)).sort().at(-1);
    const isPending = (a: Attempt) => !a.passed && !a.code && a.grade === null && a.enrolment === "V" && a.year === latest;

    function row(unit: RecordUnit): HTMLElement {
        const taking = !unit.passed && unit.attempts.some(isPending);
        const about = [t.term(unit.term), `${unit.credits} ${t.ects}`];
        const pass = unit.attempts.filter((a) => a.passed).at(-1);
        if (pass) about.push(pass.year);
        const earlier = unit.attempts.filter((a) => !a.passed && !isPending(a));
        const details = el("div", "", unit.url ? anchor({ label: unit.name, path: unit.url }, "bs-name") : unit.name);
        details.append(el("p", "bs-note", about.join(" · ")));
        if (earlier.length) {
            details.append(el("p", "bs-note", earlier.map((a) => `${a.year}: ${why(a)}`).join(", ")));
        }
        const result = unit.grade !== null
            ? el("p", "bs-grade", String(unit.grade).replace(".", ","))
            : el(
                  "span",
                  `bs-status ${unit.passed ? "bs-status-paid" : taking ? "bs-taking" : ""}`,
                  unit.passed ? t.done : taking ? t.taking : t.failed,
              );
        return el("li", "", details, result);
    }

    const years = [...Map.groupBy(record.units, (unit) => unit.year)].map(([year, units]) =>
        el("section", "", el("h2", "", t.year(year)), el("ul", "bs-rows bs-record", ...units.map(row))),
    );
    return [figures, ...spread(record.units, isOwn ? t.spread : t.spreadOther, t), el("div", "bs-years", ...years)];
}

let loading: symbol | null = null;

/** The profile links to the grades. The grades page has the same header, so both get the same view. */
export async function mountProfile(): Promise<void> {
    const page = pageName(location.href);
    const root = document.getElementById("conteudoinner");
    if (!root || ![PROFILE, RECORD].includes(page) || document.getElementById(ID)) return;
    const programmes = readProgrammes(root);
    if (!programmes.length) return;

    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const isOwn = !!root.querySelector(".estudante-foto-editar a");
    const link = (label: string, selector: string) => {
        const found = root.querySelector<HTMLAnchorElement>(selector);
        return found ? [anchor({ label, path: found.href })] : [];
    };

    const photo = root.querySelector<HTMLImageElement>(".estudante-foto > img")?.cloneNode() as HTMLImageElement | undefined;
    if (photo) photo.alt = "";
    const header = el("div", "bs-person");
    if (photo) header.append(photo);
    const lines = [text(root.querySelector(".estudante-info-numero")), ...readEmails(root)].filter(Boolean);
    header.append(
        el(
            "div",
            "",
            ...lines.map((line) => el("p", "", line.includes("@") ? anchor({ label: line, path: `mailto:${line}` }) : line)),
            el("p", "bs-links", ...link(t.personal, "a[href*='info_pessoal_completa_view']"), ...link(t.photo, ".estudante-foto-editar a")),
        ),
    );

    const here = readRecord(root);
    const views = programmes.map((programme) => {
        const facts = programme.facts.map((f) => el("div", "", el("dt", "", f.label), el("dd", "", f.value)));
        const title = programme.name.path ? anchor(programme.name, "bs-name") : programme.name.label;
        const about = el(
            "div",
            "bs-programme",
            el("h2", "", title),
            el("p", "bs-note", programme.school),
            el("dl", "bs-pairs", ...facts),
        );
        return { programme, about, grades: el("div") };
    });
    // SIGARRA's own tabs for this programme: study plan, statuses and so on.
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>(".estudantes-curso-opcao a")].map((a) =>
        anchor({ label: text(a), path: a.href }),
    );
    header.append(...views.map((view) => view.about));
    if (here) views[0]!.grades.append(...renderRecord(here, programmes[0]!.name.label, isOwn, lang));

    const request = Symbol();
    loading = request;
    const pending = here ? [] : views.filter((view) => view.programme.record);
    pending.forEach((view) => view.grades.append(el("p", "bs-note", t.loading)));
    const nav = tabs.length ? [el("p", "bs-links", ...tabs)] : [];
    mountPanel(ID, lang, [header, ...nav, ...views.map((view) => view.grades)]);

    await Promise.all(
        pending.map(async ({ programme, grades }) => {
            const path = programme.record!;
            const more = el("p", "bs-links", anchor({ label: t.record, path }));
            try {
                const record = readRecord(await fetchPage(path));
                if (loading !== request) return;
                if (!record) throw new Error("No grades on the page");
                const heading = pending.length > 1 ? [el("h2", "", programme.name.label)] : [];
                grades.replaceChildren(...heading, ...renderRecord(record, programme.name.label, isOwn, lang), more);
            } catch (error) {
                console.warn("[betterSig]", error);
                grades.replaceChildren(el("p", "", t.unavailable), more);
            }
        }),
    );
}

export function unmountProfile(): void {
    loading = null;
    unmountPanel(ID);
}
