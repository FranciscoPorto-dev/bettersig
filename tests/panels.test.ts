import { afterEach, beforeEach, expect, test } from "vitest";
import { mountAccount, unmountAccount } from "../lib/account";
import { latestInstalments, readAccount, readCents } from "../lib/account-data";
import { mountEnrolment, phaseState, unmountEnrolment } from "../lib/enrolment";
import { mountExams, readSeasons, unmountExams } from "../lib/exams";
import { bestClasses, mountVacancies, readUnits, sharedStart, unmountVacancies } from "../lib/vacancies";

const NOW = new Date(2026, 11, 26);
const at = (path: string) => history.replaceState(null, "", path);
const page = (html: string) => (document.body.innerHTML = `<div id="conteudoinner">${html}</div>`);
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

beforeEach(() => localStorage.clear());
afterEach(() => at("/"));

/* Same shape as SIGARRA's pages, with invented values. */

const programme = '<abbr title="Licenciatura em Exemplos">L.EX</abbr>';
const due = (n: number, day: string) => `<tr class="i"><td class="l"><img alt="Não pago"></td><td class="t">${programme}</td>
    <td class="t">Propinas - Licenciatura em Exemplos - Prestação ${n} 2026/2027</td><td class="data">2026-09-01</td>
    <td class="data">${day}</td><td class="n">1.050,00&nbsp;&euro;</td><td class="n">&nbsp;</td><td class="n">1.050,00&nbsp;&euro;</td>
    <td class="l a"><a href="gpag_ccorrente_geral.mb?parr_id=${n}"><img alt="Pagar"></a></td><td class="n"></td></tr>`;
const expense = (n: number, missing: string, state = "Normal") => `<tr><td class="l"><img alt=""></td><td class="t">${programme}</td>
    <td class="t">Prestação ${n} 2026/2027</td><td class="data">2026-09-01</td><td class="data">2026-1${n - 1}-30</td>
    <td class="n">1.050,00 €</td><td class="n"></td><td class="n">${missing} €</td><td class="n"></td><td class="t">${state}</td>
    <td class="t">Despesa</td><td></td></tr>`;
const credit = `<tr><td class="credito" colspan="3">&gt;&gt;&gt;&gt; Pagamento MBWAY</td><td class="data">2026-10-02</td><td></td><td></td>
    <td class="n">1.050,00 €</td><td></td><td></td><td class="t">Normal</td><td class="t">Crédito</td>
    <td class="l"><a href="gpag_recibos_geral.recibo?id=1" title="Fatura-Recibo 1"><img></a></td></tr>`;
const accountPage = (unpaid: string, fees: string) => `<h1 id="seccao">Estudantes</h1><h1>Conta Corrente de Ana Exemplo</h1>
    <table class="formulario"><tr><td><span id="span_saldo_total">-2.100,00</span></td></tr>
    <tr><td>Dados sincronizados em 2026-12-26 10:20:30</td></tr></table> texto solto
    <div class="tab_container"><ul><li><a href="#tab0">Despesas não saldadas</a></li><li><a href="#tab1">Propinas</a></li>
    <li><a href="#tab2">Extrato Geral</a></li></ul>
    <div id="tab0" class="tab"><table class="tabela"><tr><th colspan="3">Descrição</th><th>Data</th></tr>${unpaid}</table></div>
    <div id="tab1" class="tab"><div><table class="tabela"><tr><th>Descrição</th><th>Data</th></tr>${fees}</table></div></div>
    <div id="tab2" class="tab"><table class="tabela tablesorter"><tr><th>Descrição</th><th>Data</th></tr>
    <tr><td class="t">Pagamento</td><td class="data">2026-10-02</td><td class="n"></td><td class="n">1.050,00 €</td></tr></table></div></div>`;

test("amounts are read exactly, or refused", () => {
    expect(readCents("1.234,56 €")).toBe(123456);
    expect(readCents("-0,05")).toBe(-5);
    expect(readCents("12345,00")).toBe(1234500);
    for (const wrong of ["", "12.50", "1,2", "abc", "1.23,45"]) expect(() => readCents(wrong)).toThrow();
});

test("expenses know if they are paid, open, late or cancelled, and keep their receipts", () => {
    page(accountPage(due(3, "2026-12-26") + due(4, "2026-12-25"), expense(1, "0,00") + credit + expense(2, "50,00") + expense(3, "50,00", "Anulado")));
    const account = readAccount(document, NOW)!;
    expect(account.balance).toBe(-210000);
    // A payment is not late on its last day.
    expect(account.due.map((e) => e.status)).toEqual(["open", "late"]);
    expect(account.due[0]!.label).toBe("Propinas · Prestação 3 2026/2027");
    const [paid, late, cancelled] = account.groups[0]!.expenses;
    expect([paid!.status, late!.status, cancelled!.status]).toEqual(["paid", "late", "other"]);
    expect(cancelled!.state).toBe("Anulado");
    expect(paid!.payments[0]).toMatchObject({ label: "Pagamento MBWAY", cents: 105000, receipt: { name: "Fatura-Recibo 1" } });
    expect(latestInstalments(account)!.items.map((i) => i.number)).toEqual([1, 2]);
});

test("the balance page leads with the payment that is due first, and links to SIGARRA's own payment page", () => {
    at("/feup/pt/gpag_ccorrente_geral.conta_corrente_view?pct_cod=1");
    page(accountPage(due(4, "2027-02-28") + due(3, "2027-01-31"), expense(1, "0,00") + credit));
    const before = document.body.innerHTML;
    mountAccount(NOW);
    expect($(".bs-next").textContent).toContain("Prestação 3");
    expect($(".bs-next").textContent).toContain("31 de janeiro");
    expect($(".bs-next a").getAttribute("href")).toContain("gpag_ccorrente_geral.mb?parr_id=3");
    expect($(".bs-original").hidden).toBe(true);

    all(".bs-panel .bs-plain").at(-1)!.click();
    expect($(".bs-original").hidden).toBe(false);
    unmountAccount();
    expect(document.body.innerHTML).toBe(before);
});

test("a balance page with an amount that cannot be read is left alone", () => {
    at("/feup/pt/gpag_ccorrente_geral.conta_corrente_view?pct_cod=1");
    page(accountPage(due(3, "2027-01-31").replaceAll("1.050,00", "???"), ""));
    const before = document.body.innerHTML;
    expect(() => mountAccount(NOW)).toThrow();
    expect(document.body.innerHTML).toBe(before);
});

test("nothing to pay is said in words", () => {
    at("/feup/pt/gpag_ccorrente_geral.conta_corrente_view?pct_cod=1");
    page(accountPage("", expense(1, "0,00") + credit));
    mountAccount(NOW);
    expect($(".bs-next h2").textContent).toBe("Nada por pagar");
});

const exam = (course: string, time: string) => `<tr class="d"><td class="l exame"><a href="exa_geral.exame_view?p_exa_id=1" title="Nome ${course}"><b>${course}</b></a>(*)<br>${time}<br>
    <span class="exame-sala"><a href="instal_geral.espaco_view?pv_id=1">B104</a>, <a href="instal_geral.espaco_view?pv_id=2">B208</a></span></td></tr>`;
const season = (title: string, days: [string, string][]) => `<h3>${title} (1ºS) - 2026/2027</h3><table><tbody><tr><td>
    <table class="dados"><tbody><tr>${days.map(([day]) => `<th>dia<br><span class="exame-data">${day}</span></th>`).join("")}</tr>
    <tr>${days.map(([, exams]) => `<td class="l k"><table class="dados mapa"><tbody>${exams}</tbody></table></td>`).join("")}</tr></tbody></table></td></tr></tbody></table>`;
const examPage = `<h1 id="seccao">Cursos</h1><h1>Mapa de Exames</h1><p>Aviso</p><h2>L.EX</h2>
    ${season("Período de Avaliação Final - Normal - Época Normal", [
        ["2027-01-04", exam("SO", "10:00-12:00") + exam("BD", "11:00-13:00")],
        ["2027-01-08", exam("LC", "09:00-11:00")],
    ])}
    ${season("Período de Avaliação Intermédia - Mini-testes", [["2027-01-06", exam("LC", "09:00-10:00")]])}`;

test("exams get the date of their column", () => {
    page(examPage);
    const [final] = readSeasons($("#conteudoinner"));
    expect(final).toMatchObject({ title: "Época Normal", detail: "1ºS 2026/2027", programme: "L.EX" });
    expect(final!.exams.map((e) => [e.course, e.day.getDate(), e.from])).toEqual([["SO", 4, "10:00"], ["BD", 4, "11:00"], ["LC", 8, "09:00"]]);
});

test("picking course units filters the exams, shows clashes and free days, and is remembered", () => {
    at("/feup/pt/exa_geral.mapa_de_exames?p_curso_id=1");
    page(examPage);
    const before = document.body.innerHTML;
    mountExams(NOW);
    expect(all(".bs-panel h2").map((n) => n.textContent)).toEqual(["Época Normal", "Mini-testes"]);
    expect(all(".bs-days .bs-rows > li")).toHaveLength(4);
    expect($(".bs-days").textContent).not.toContain("À mesma hora");
    all(".bs-chip").forEach((chip) => chip.click());
    expect(all(".bs-late").map((n) => n.textContent)).toEqual(["À mesma hora que BD", "À mesma hora que SO"]);
    // The mini-test on the 6th is in another season, and still counts.
    expect(all(".bs-gap").map((n) => n.textContent)).toEqual(["1 dia livre", "1 dia livre"]);
    $(".bs-chip[data-course='BD']").click();
    expect(all(".bs-days .bs-rows > li")).toHaveLength(3);

    unmountExams();
    expect(document.body.innerHTML).toBe(before);
    mountExams(NOW);
    expect($(".bs-filter summary").textContent).toBe("As minhas cadeiras: LC, SO");
});

const unit = (year: string, name: string, groups: [string, string][]) =>
    `<tr class="i"><td class="k n">${year}</td><td class="k t"><a href="ucurr_geral.ficha_uc_view?id=1">${name}</a></td><td class="k t">X1</td>
    ${groups.map(([g, n]) => `<td class="t">${g}</td><td class="n">${n}</td>`).join("")}<td class="l"> - </td><td class="l"> - </td></tr>`;
const vacancyPage = `<h1>Inscrições nas turmas 1º Semestre - 2026/2027: L.EX - Licenciatura em Exemplos</h1><h2>Listagem</h2>
    <table class="tabela"><tr><th colspan="3">Unidade curricular</th></tr>
    ${unit("1", "Um", [["1LEX01", "0"], ["1LEX02", "3"]])}<tr class="i"><td class="t">1LEX10</td><td class="n">1</td></tr>
    ${unit("1", "Dois", [["1LEX01", "2"], ["1LEX02", "0"]])}</table>`;

test("a unit's classes can take several rows", () => {
    page(vacancyPage);
    const units = readUnits($("table.tabela") as HTMLTableElement);
    expect(units.map((u) => [u.name, ...u.places])).toEqual([
        ["Um", ["1LEX01", 0], ["1LEX02", 3], ["1LEX10", 1]],
        ["Dois", ["1LEX01", 2], ["1LEX02", 0]],
    ]);
    expect(bestClasses(units).count).toBe(1);
});

test("class names are shortened without cutting a number in half", () => {
    expect(sharedStart(["1LEIC01", "1LEIC02"])).toBe("1LEIC");
    expect(sharedStart(["L.BIO_1A", "L.BIO_1B"])).toBe("L.BIO_");
    expect(sharedStart(["1MCI1"])).toBe("");
    expect(sharedStart(["A1", "B1"])).toBe("");
});

test("FCUP's list has a column for the type of class", () => {
    at("/fcup/pt/it_geral.vagas?pv_curso_id=");
    const row = (code: string, type: string, name: string, places: string) =>
        `<tr><td class="k n">1</td><td class="k t"><a href="uc?id=${code}">Álgebra ${code}</a></td><td class="k t">${code}</td>
        <td class="k t"><acronym>${type}</acronym></td><td class="t">${name}</td><td class="n">${places}</td><td class="l"> - </td><td class="l"> - </td></tr>`;
    const many = Array.from({ length: 120 }, (_, i) => row(`M2${i}`, "T", `M2${i}_T`, "1")).join("");
    page(`<table class="tabela"><tr><th>Ano</th></tr>${row("M1036", "T", "M1036_T", "0")}${row("M1036", "TP", "M1036_TP1", "4")}
        ${row("M1036", "PL", "M1036_T", "2")}${many}</table>`);
    const units = readUnits($("table") as HTMLTableElement);
    expect(units).toHaveLength(121);
    expect([...units[0]!.places]).toEqual([["M1036_T", 0], ["M1036_TP1", 4], ["M1036_T (PL)", 2]]);

    mountVacancies();
    const field = $(".bs-find input") as unknown as HTMLInputElement;
    const search = (value: string) => {
        field.value = value;
        field.dispatchEvent(new Event("input"));
        return all(".bs-units > li").length;
    };
    expect(search("algebra m1036")).toBe(1);
    expect(search("nada")).toBe(0);
    expect($(".bs-panel").textContent).toContain("Nenhuma cadeira");
    expect(search("")).toBe(121);
    unmountVacancies();
});

test("unticking a unit changes which classes fit", () => {
    at("/feup/pt/it_geral.vagas?pv_curso_id=1");
    page(vacancyPage);
    const before = document.body.innerHTML;
    mountVacancies();
    expect($(".bs-answer").textContent).toContain("Nenhuma turma");
    all(".bs-panel input")[1]!.click();
    expect($(".bs-answer b").textContent).toBe("1LEX02, 1LEX10");
    expect(all(".bs-fits").map((n) => n.textContent)).toEqual(["02", "10"]);
    unmountVacancies();
    expect(document.body.innerHTML).toBe(before);
});

test("a phase is open, closed or still to come, and January belongs to the next year", () => {
    const phase = "Inscrições na 2ª fase - De 13 de SETEMBRO (às 20:00) a 15 de SETEMBRO (às 08:00)";
    expect(phaseState(phase, 2026, new Date(2026, 8, 13, 19))).toBe("soon");
    expect(phaseState(phase, 2026, new Date(2026, 8, 15, 7))).toBe("open");
    expect(phaseState(phase, 2026, new Date(2026, 8, 15, 9))).toBe("closed");
    expect(phaseState("Fase - De 28 de DEZEMBRO a 31 de JANEIRO", 2026, new Date(2027, 0, 31, 20))).toBe("open");
    expect(phaseState("Sem datas", 2026, NOW)).toBeNull();
});

const enrolPage = `<h1>Inscrições nas Turmas</h1><h2>Ciclos</h2>
    ${[["D", "Doutoramento", "Programa Doutoral", 1], ["L", "Licenciatura", "Licenciatura em Informática", 2]]
        .map(([id, group, name, n]) => `<img onclick="x()"> ${group}<br><ul id="list_${id}" style="display:none"><br><li><strong>${name}</strong>
        <p class="t j">Inscrições na 1ª fase - De 03 de SETEMBRO a 04 de SETEMBRO</p>Nota do curso<ul><br><li><a href="it_geral.vagas?pv_curso_id=${n}">Vagas nas Turmas</a></li>
        <li><a href="hor_geral.lista_turmas_curso?pv_curso_id=${n}&amp;pv_ano_lectivo=2026">Horários</a></li></ul></li></ul>`)
        .join("")}`;

test("programmes can be searched without accents, with the most common degrees first", () => {
    at("/feup/pt/it_geral.ver_insc");
    page(enrolPage);
    const before = document.body.innerHTML;
    mountEnrolment(NOW);
    expect(all(".bs-panel h2").map((n) => n.textContent)).toEqual(["Licenciatura", "Doutoramento"]);
    expect($(".bs-programmes").textContent).toContain("Nota do curso");
    expect($(".bs-status").textContent).toBe("Fechada");

    const field = $(".bs-find input") as HTMLInputElement;
    field.value = "informatica";
    field.dispatchEvent(new Event("input"));
    expect(all(".bs-panel h3").map((n) => n.textContent)).toEqual(["Licenciatura em Informática"]);

    expect(all(".bs-links a").at(-1)!.getAttribute("href")).toBe("/feup/pt/exa_geral.mapa_de_exames?p_curso_id=2");
    unmountEnrolment();
    expect(document.body.innerHTML).toBe(before);
});
