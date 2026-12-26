import { text } from "./dom";

export interface Attempt {
    /** School year, such as "2025/2026". */
    year: string;
    /** From 0 to 20, or null when there is no number. */
    grade: number | null;
    passed: boolean;
    /** SIGARRA's code when there is no number, such as "RFE". Empty while the unit is being taken. */
    code: string;
    /** "V" is a valid enrolment. The others are cancelled or conditional. */
    enrolment: string;
}

export interface RecordUnit {
    year: string;
    term: string;
    code: string;
    name: string;
    url: string;
    credits: string;
    attempts: Attempt[];
    /** Best passing grade. A pass without a number counts as passed with no grade. */
    passed: boolean;
    grade: number | null;
}

export interface AcademicRecord {
    average: string;
    credits: number;
    recognised: number;
    units: RecordUnit[];
}

const FIXED = 6;

const number = (value: string) => {
    if (!/^\d+(,\d+)?$/.test(value)) throw new Error("Not a number");
    return Number(value.replace(",", "."));
};

/** Six columns describe the unit, then each school year has a result and an enrolment state. */
export function readRecord(root: ParentNode): AcademicRecord | null {
    const table = root.querySelector<HTMLTableElement>("#tabelapercurso");
    const summary = table?.closest(".caixa")?.querySelector("table");
    if (!table || !summary || summary === table) return null;

    const [average, credits, recognised] = [...summary.rows].map((row) => text(row.cells[1]));
    const years = [...table.rows[0]!.cells].slice(1).map(text);
    const units: RecordUnit[] = [];
    for (const row of table.rows) {
        const cells = [...row.cells];
        if (!cells[0]?.classList.contains("k")) continue;
        if (cells.length !== FIXED + 2 * years.length) throw new Error("A course unit has missing columns");
        const [year, term, code, name, , unitCredits] = cells;
        const attempts = years.flatMap((label, i): Attempt[] => {
            const [result, state] = cells.slice(FIXED + 2 * i);
            const passed = result!.classList.contains("aprovado");
            if (!passed && !result!.classList.contains("nao-aprovado")) return [];
            const value = text(result);
            const isNumber = /^\d+(,\d+)?$/.test(value);
            return [{ year: label, passed, grade: isNumber ? number(value) : null, code: isNumber ? "" : value, enrolment: text(state) }];
        });
        const passes = attempts.filter((a) => a.passed);
        const grades = passes.flatMap((a) => a.grade ?? []);
        units.push({
            year: text(year),
            term: text(term),
            code: text(code),
            name: text(name),
            url: name!.querySelector("a")?.href ?? "",
            credits: text(unitCredits),
            attempts,
            passed: passes.length > 0,
            grade: grades.length ? Math.max(...grades) : null,
        });
    }
    return { average: average ?? "", credits: number(credits || "0"), recognised: number(recognised || "0"), units };
}
