import { readDay } from "./dates";
import { text } from "./dom";

export type Status = "paid" | "open" | "late" | "other";

export interface Payment {
    label: string;
    day: Date;
    cents: number;
    receipt: { name: string; url: string } | null;
}

export interface Expense {
    label: string;
    day: Date;
    due: Date | null;
    cents: number;
    missing: number;
    interest: number;
    status: Status;
    /** SIGARRA's own word for the state, such as "Anulado". Empty when it is the usual "Normal". */
    state: string;
    payUrl: string | null;
    payments: Payment[];
}

export interface Movement {
    label: string;
    day: Date;
    /** Positive when money came in, negative when something was charged. */
    cents: number;
}

export interface Account {
    /** As SIGARRA shows it. Negative means the student owes money. */
    balance: number;
    updated: string;
    due: Expense[];
    groups: { label: string; expenses: Expense[] }[];
    statement: { label: string; movements: Movement[] } | null;
}

/** "1.234,56 €" as 123456. Throws on anything else, so a wrong amount is never shown. */
export function readCents(value: string): number {
    const match = value.replace(/[\s€]/g, "").match(/^([-+]?)(\d{1,3}(?:\.?\d{3})*),(\d\d)$/);
    if (!match) throw new Error("Not an amount");
    const cents = Number(match[2]!.replaceAll(".", "") + match[3]!);
    return match[1] === "-" ? -cents : cents;
}

const optionalCents = (cell: Element | undefined) => (text(cell) ? readCents(text(cell)) : 0);

/** Cloudflare hides anything that looks like an email, and some pass names do. The first byte is the key. */
function readLabel(cell: Element): string {
    const copy = cell.cloneNode(true) as Element;
    for (const node of copy.querySelectorAll<HTMLElement>("[data-cfemail]")) {
        const bytes = (node.dataset.cfemail!.match(/../g) ?? []).map((hex) => parseInt(hex, 16));
        node.textContent = String.fromCharCode(...bytes.slice(1).map((byte) => byte ^ bytes[0]!));
    }
    return text(copy).replace(/^>+\s*/, "");
}

/** Drops the programme's full name, which SIGARRA repeats in the middle of every label. */
function shortLabel(cell: Element, programme: string): string {
    return readLabel(cell)
        .split(" - ")
        .filter((part) => part !== programme)
        .join(" · ");
}

const programmeOf = (row: HTMLTableRowElement) => row.querySelector("abbr")?.title ?? "";

function statusOf(missing: number, due: Date | null, state: string, now: Date): Status {
    if (state) return "other";
    if (missing <= 0) return "paid";
    return due && due < new Date(now.getFullYear(), now.getMonth(), now.getDate()) ? "late" : "open";
}

const dataRows = (tab: Element) =>
    [...tab.querySelectorAll("tr")].filter((row) => row.cells.length > 1 && row.cells[0]!.nodeName === "TD");

function readDue(tab: Element, now: Date): Expense[] {
    return dataRows(tab).map((row) => {
        const [, , label, day, due, value, , missing, pay, interest] = row.cells;
        const deadline = text(due) ? readDay(text(due)) : null;
        const left = readCents(text(missing));
        return {
            label: shortLabel(label!, programmeOf(row)),
            day: readDay(text(day)),
            due: deadline,
            cents: readCents(text(value)),
            missing: left,
            interest: optionalCents(interest),
            status: statusOf(left, deadline, "", now),
            state: "",
            payUrl: pay!.querySelector("a")?.href ?? null,
            payments: [],
        };
    });
}

function readGroup(tab: Element, now: Date): Expense[] {
    const expenses: Expense[] = [];
    for (const row of dataRows(tab)) {
        const cells = [...row.cells];
        if (cells[0]!.classList.contains("credito")) {
            const link = row.querySelector<HTMLAnchorElement>("a[href*='recibo']");
            expenses.at(-1)!.payments.push({
                label: readLabel(cells[0]!),
                day: readDay(text(cells[1])),
                cents: readCents(text(cells[4])),
                receipt: link && { name: link.title || text(link), url: link.href },
            });
            continue;
        }
        const [, , label, day, due, debit, , missing, interest, state] = cells;
        const deadline = text(due) ? readDay(text(due)) : null;
        const left = optionalCents(missing);
        const word = text(state) === "Normal" ? "" : text(state);
        expenses.push({
            label: shortLabel(label!, programmeOf(row)),
            day: readDay(text(day)),
            due: deadline,
            cents: readCents(text(debit)),
            missing: left,
            interest: optionalCents(interest),
            status: statusOf(left, deadline, word, now),
            state: word,
            payUrl: null,
            payments: [],
        });
    }
    return expenses;
}

const readStatement = (tab: Element): Movement[] =>
    dataRows(tab).map((row) => {
        const [label, day, debit, credit] = row.cells;
        return { label: readLabel(label!), day: readDay(text(day)), cents: optionalCents(credit) - optionalCents(debit) };
    });

/**
 * SIGARRA's tabs are: unpaid, one per kind of expense, then the statement.
 * Any cell that cannot be read throws, and the page then stays as SIGARRA made it.
 */
export function readAccount(root: ParentNode, now: Date): Account | null {
    const balance = root.querySelector("#span_saldo_total");
    const tabs = [...root.querySelectorAll<HTMLAnchorElement>(".tab_container > ul a")].map((link) => ({
        label: text(link),
        body: root.querySelector(link.getAttribute("href")!)!,
    }));
    if (!balance || !tabs.length) return null;

    const isStatement = (body: Element) => !!body.querySelector("table.tablesorter");
    const statement = tabs.find((tab) => isStatement(tab.body));
    return {
        balance: readCents(text(balance)),
        updated: text(root.querySelector("table.formulario")).match(/\d{4}-\d\d-\d\d \d\d:\d\d/)?.[0] ?? "",
        due: readDue(tabs[0]!.body, now),
        groups: tabs
            .slice(1)
            .filter((tab) => tab !== statement)
            .map((tab) => ({ label: tab.label, expenses: readGroup(tab.body, now) })),
        statement: statement ? { label: statement.label, movements: readStatement(statement.body) } : null,
    };
}

export interface Instalments {
    year: string;
    items: { number: number; expense: Expense }[];
}

/** The latest school year paid in numbered instalments, such as "Prestação 4 2026/2027". */
export function latestInstalments(account: Account): Instalments | null {
    const years = new Map<string, Instalments["items"]>();
    for (const expense of account.groups.flatMap((group) => group.expenses)) {
        const match = expense.label.match(/(\d{1,2}) (\d{4}\/\d{4})$/);
        if (!match || expense.status === "other") continue;
        const items = years.get(match[2]!) ?? [];
        years.set(match[2]!, [...items, { number: +match[1]!, expense }]);
    }
    const year = [...years.keys()].sort().at(-1);
    if (!year || years.get(year)!.length < 2) return null;
    return { year, items: years.get(year)!.sort((a, b) => a.number - b.number) };
}
