import { text } from "./dom";
import type { Lang } from "./page";

export interface Fact {
    label: string;
    value: string;
}

export interface CourseFacts {
    facts: Fact[];
    /** SIGARRA's small code table, when everything in it is already in `facts`. */
    codeTable: Element | null;
}

const LABELS = {
    pt: { code: "Código", acronym: "Sigla", period: "Período", credits: "Créditos", students: "Estudantes" },
    en: { code: "Code", acronym: "Acronym", period: "Period", credits: "Credits", students: "Students" },
};

const PERIODS: Record<string, Record<Lang, string>> = {
    "1S": { pt: "1.º semestre", en: "1st semester" },
    "2S": { pt: "2.º semestre", en: "2nd semester" },
    A: { pt: "Anual", en: "Full year" },
};

/** Reads the key facts of a course unit. Anything it cannot find is left out. */
export function readCourseFacts(root: Element, lang: Lang): CourseFacts {
    const labels = LABELS[lang];
    const facts: Fact[] = [];
    const add = (label: string, value: string | undefined) => {
        if (value) facts.push({ label, value });
    };

    const codeTable = root.querySelector(":scope > table.formulario");
    const cells = codeTable ? [...codeTable.querySelectorAll("td")].map(text) : [];
    const after = (label: RegExp) => cells[cells.findIndex((c) => label.test(c)) + 1 || Infinity];
    const code = after(/^(Código|Code)\s*:/i);
    const acronym = after(/^(Sigla|Acronym)\s*:/i);
    add(labels.code, code);
    add(labels.acronym, acronym);

    for (const heading of root.querySelectorAll(":scope > h2")) {
        const match = text(heading).match(/(\d{4}\/\d{4})\s*-\s*(\w+)/);
        if (!match) continue;
        add(labels.period, `${PERIODS[match[2]!]?.[lang] ?? match[2]} ${match[1]}`);
        break;
    }

    for (const table of root.querySelectorAll("table.dados")) {
        const heads = [...table.querySelectorAll("th")].map(text);
        const credits = heads.findIndex((h) => /ECTS/.test(h));
        const students = heads.findIndex((h) => /estudantes|students/i.test(h));
        if (credits < 0) continue;
        const rows = [...table.querySelectorAll("tr")]
            .map((row) => [...row.querySelectorAll("td")].map(text))
            .filter((row) => row.length === heads.length);
        if (rows[0]?.[credits]) add(labels.credits, `${rows[0][credits]} ECTS`);
        const total = rows.reduce((sum, row) => sum + (Number.parseInt(row[students] ?? "", 10) || 0), 0);
        if (total) add(labels.students, String(total));
        break;
    }

    return { facts, codeTable: code && acronym && cells.length <= 5 ? codeTable : null };
}
