import {
    latestInstalments,
    readAccount,
    type Account,
    type Expense,
    type Instalments,
    type Movement,
} from "./account-data";
import { LOCALE, relativeDay } from "./dates";
import { anchor, button, el } from "./dom";
import { mountPanel, unmountPanel } from "./panel";
import { pageLang, pageName, type Lang } from "./page";

const ID = "bs-account";

const TEXT = {
    pt: {
        next: "Próximo pagamento",
        late: (n: number) => (n === 1 ? "1 pagamento em atraso" : `${n} pagamentos em atraso`),
        nothing: "Nada por pagar",
        until: "até",
        pay: "Pagar",
        total: "Por pagar no total",
        balance: "Saldo no SIGARRA",
        interest: "Juros de mora",
        updated: "Dados do SIGARRA de",
        instalments: "Prestações",
        progress: (paid: number, all: number) => `${paid} de ${all} pagas`,
        due: "Por pagar",
        history: "Histórico",
        all: "Tudo",
        receipt: "Recibo",
        missing: "falta",
        none: "Sem movimentos.",
        status: { paid: "Pago", open: "Por pagar", late: "Em atraso", other: "" },
    },
    en: {
        next: "Next payment",
        late: (n: number) => (n === 1 ? "1 late payment" : `${n} late payments`),
        nothing: "Nothing to pay",
        until: "by",
        pay: "Pay",
        total: "Left to pay in total",
        balance: "Balance in SIGARRA",
        interest: "Late payment interest",
        updated: "SIGARRA data from",
        instalments: "Instalments",
        progress: (paid: number, all: number) => `${paid} of ${all} paid`,
        due: "To pay",
        history: "History",
        all: "Everything",
        receipt: "Receipt",
        missing: "missing",
        none: "No entries.",
        status: { paid: "Paid", open: "To pay", late: "Late", other: "" },
    },
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function renderAccount(account: Account, lang: Lang, now: Date): Node[] {
    const t = TEXT[lang];
    const euros = new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: "EUR" });
    const money = (cents: number) => euros.format(cents / 100);
    const shortDay = new Intl.DateTimeFormat(LOCALE[lang], { day: "2-digit", month: "2-digit", year: "numeric" });
    const longDay = new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long" });

    const status = (expense: Expense) =>
        el("span", `bs-status bs-status-${expense.status}`, expense.state || t.status[expense.status]);
    const payLink = (expense: Expense, className: string) => {
        if (!expense.payUrl) return [];
        const link = anchor({ label: t.pay, path: expense.payUrl }, className);
        link.setAttribute("aria-label", `${t.pay} ${money(expense.missing)}, ${expense.label}`);
        return [link];
    };

    const byDeadline = [...account.due].sort((a, b) => +(a.due ?? a.day) - +(b.due ?? b.day));
    const late = byDeadline.filter((expense) => expense.status === "late");

    function summary(): HTMLElement {
        const first = byDeadline[0];
        const total = sum(byDeadline.map((e) => e.missing));
        const interest = sum(byDeadline.map((e) => e.interest));
        const main = el("div", "bs-next");
        if (first) {
            const deadline = first.due
                ? ` ${t.until} ${longDay.format(first.due)} (${relativeDay(first.due, now, lang)})`
                : "";
            main.append(
                el("h2", late.length ? "bs-late" : "", late.length ? t.late(late.length) : t.next),
                el("p", "bs-amount", money(first.missing)),
                el("p", "", first.label + (deadline && "," + deadline)),
                ...payLink(first, "bs-action"),
            );
        } else {
            main.append(el("h2", "", t.nothing), el("p", "bs-amount", money(0)));
        }

        const facts: [string, string][] = [
            [t.total, money(total)],
            [t.balance, money(account.balance)],
        ];
        if (interest) facts.push([t.interest, money(interest)]);
        const side = el(
            "div",
            "",
            el("dl", "bs-pairs", ...facts.map(([k, v]) => el("div", "", el("dt", "", k), el("dd", "", v)))),
        );
        const plan = latestInstalments(account);
        if (plan) side.prepend(progress(plan));
        if (account.updated) side.append(el("p", "bs-note", `${t.updated} ${account.updated}`));
        return el("div", "bs-summary", main, side);
    }

    function progress({ year, items }: Instalments): HTMLElement {
        const paid = items.filter(({ expense }) => expense.status === "paid").length;
        const steps = items.map(({ number, expense }) => {
            const step = el("li", `bs-step-${expense.status}`, el("span", "", String(number)));
            const deadline = expense.due ? `, ${shortDay.format(expense.due)}` : "";
            step.title = `${number}: ${t.status[expense.status]}, ${money(expense.cents)}${deadline}`;
            step.append(el("span", "bs-spoken", ` ${t.status[expense.status]}`));
            return step;
        });
        return el(
            "div",
            "bs-plan",
            el("h2", "", `${t.instalments} ${year}`),
            el("p", "", t.progress(paid, items.length)),
            el("ol", "", ...steps),
        );
    }

    function expenseRow(expense: Expense): HTMLElement {
        const details = expense.payments.map((payment) => {
            const line = el("p", "bs-note", `${payment.label}, ${shortDay.format(payment.day)}`);
            if (payment.receipt) {
                const link = anchor({ label: t.receipt, path: payment.receipt.url });
                link.title = payment.receipt.name;
                line.append(" · ", link);
            }
            if (expense.payments.length > 1) line.append(` · ${money(payment.cents)}`);
            return line;
        });
        const partial = expense.missing > 0 && expense.missing < expense.cents;
        const amount = el("p", "bs-money", money(expense.cents));
        if (partial) amount.append(el("span", "bs-note", `${t.missing} ${money(expense.missing)}`));
        const day = expense.due ?? expense.day;
        return el(
            "li",
            "",
            el("p", "bs-when", shortDay.format(day)),
            el("div", "", el("p", "bs-name", expense.label), ...details),
            status(expense),
            amount,
            ...payLink(expense, "bs-action"),
        );
    }

    function movementRow(movement: Movement): HTMLElement {
        const sign = movement.cents > 0 ? "+" : "";
        return el(
            "li",
            "",
            el("p", "bs-when", shortDay.format(movement.day)),
            el("p", "bs-name", movement.label),
            el("p", `bs-money${sign && " bs-in"}`, sign + money(movement.cents)),
        );
    }

    function history(): HTMLElement {
        const list = el("ul", "bs-rows");
        const newest = (expenses: Expense[]) =>
            [...expenses].sort((a, b) => +(b.due ?? b.day) - +(a.due ?? a.day)).map(expenseRow);
        const views: [string, () => HTMLElement[]][] = account.groups.map((g) => [g.label, () => newest(g.expenses)]);
        if (views.length > 1) views.unshift([t.all, () => newest(account.groups.flatMap((g) => g.expenses))]);
        const { statement } = account;
        if (statement) {
            const rows = () => [...statement.movements].sort((a, b) => +b.day - +a.day).map(movementRow);
            views.push([statement.label, rows]);
        }
        const tabs = views.map(([label, rows]) => {
            const tab = button(label, "bs-chip", () => {
                tabs.forEach((other) => other.setAttribute("aria-pressed", String(other === tab)));
                const items = rows();
                list.replaceChildren(...(items.length ? items : [el("li", "bs-note", t.none)]));
            });
            return tab;
        });
        tabs[0]?.click();
        return el("div", "", el("h2", "", t.history), el("div", "bs-chips", ...tabs), list);
    }

    const nodes: Node[] = [summary()];
    // One pending payment is already shown in full above.
    if (byDeadline.length > 1) {
        nodes.push(el("h2", "", t.due), el("ul", "bs-rows bs-rows-pay", ...byDeadline.map(expenseRow)));
    }
    nodes.push(history());
    return nodes;
}

export function mountAccount(now = new Date()): void {
    if (pageName(location.href) !== "gpag_ccorrente_geral.conta_corrente_view" || document.getElementById(ID)) return;
    const account = readAccount(document, now);
    if (!account) return;
    const lang = pageLang(location.href);
    mountPanel(ID, lang, renderAccount(account, lang, now));
}

export const unmountAccount = () => unmountPanel(ID);
