import { afterEach, expect, test, vi } from "vitest";
import { mountExams, unmountExams } from "../lib/exams";
import { mountProfile, unmountProfile } from "../lib/profile";
import { readRecord } from "../lib/record";

const at = (path: string) => history.replaceState(null, "", path);
const page = (html: string) => (document.body.innerHTML = `<div id="conteudoinner">${html}</div>`);
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

afterEach(() => {
    at("/");
    vi.unstubAllGlobals();
});

/* Same shape as SIGARRA's pages, with invented values. */

const unit = (year: string, name: string, cells: string) => `<tr class=" i "><td class="k l">${year}</td><td class="k l">1S</td>
    <td class="k t"><a href="ucurr_geral.ficha_uc_view?id=1">X1</a></td><td class="k t uc"><a href="ucurr_geral.ficha_uc_view?id=1">${name}</a></td>
    <td class="k t"></td><td class="k n">6</td>${cells}</tr>`;
const ok = (grade: string) => `<td class="n aprovado">${grade}</td><td class="l aprovado">V</td>`;
const no = (code: string, state = "V") => `<td class="n nao-aprovado">${code}</td><td class="l nao-aprovado">${state}</td>`;
const none = `<td class="sem-inscricao"></td><td class="sem-inscricao"></td>`;
const blank = `<td></td><td></td>`;
const grades = (rows: string) => `<div class="caixa"><table><tbody><tr><td>Média:</td><td>15,50</td></tr><tr><td>Total ECTS Realizados:</td><td>12</td></tr>
    <tr><td>Reconhecimento:</td><td>0</td></tr></tbody></table><table id="tabelapercurso"><tbody>
    <tr><th colspan="6">Unidades Curriculares</th><th colspan="2">2025/2026</th><th colspan="2">2026/2027</th></tr>
    <tr>${"<th>x</th>".repeat(10)}</tr>${rows}<tr><td class="separador" colspan="10"></td></tr>
    <tr><td class="vazio" colspan="4"></td><td class="totais s">Total</td><td class="totais n">12</td></tr></tbody></table></div>`;
const rows =
    unit("1", "Falhada e feita", no("RFE") + ok("14")) +
    unit("1", "Feita", ok("17") + blank) +
    unit("2", "A decorrer", none + no("")) +
    unit("2", "Anulada", no("", "A") + blank) +
    unit("2", "Nota negativa", no("7") + blank);
const profile = (editable = true) => `<h1 id="seccao"></h1><h1>Ana Maria Exemplo</h1>
    <div class="estudante-foto"><img src="foto?id=1">${editable ? '<div class="estudante-foto-editar"><a href="editar">x</a></div>' : ""}</div>
    <div class="estudante-info-numero"><a href="fest_geral.cursos_list?pv_num_unico=202600001">202600001</a></div>
    <div class="estudante-info-email"><span><a href="">up202600001<img alt="@">example.pt</a></span></div>
    <div class="estudante-lista-curso-activo"><a href="fest_geral.curso_percurso_academico_view?pv_fest_id=1"><img></a>
    <div class="estudante-lista-curso-nome"><a href="cur_geral.cur_view?pv_curso_id=1">Licenciatura em Exemplos</a></div>
    <div class="estudante-lista-curso-instit">Faculdade</div><table class="formulario"><tbody><tr><td>Ano curricular atual:</td><td>2</td></tr></tbody></table></div>`;

test("grades keep failed tries, cancelled enrolments and units being taken apart", () => {
    page(grades(rows));
    const record = readRecord(document)!;
    expect([record.average, record.credits]).toEqual(["15,50", 12]);
    expect(record.units.map((u) => [u.name, u.passed, u.grade])).toEqual([
        ["Falhada e feita", true, 14],
        ["Feita", true, 17],
        ["A decorrer", false, null],
        ["Anulada", false, null],
        ["Nota negativa", false, null],
    ]);
    expect(record.units[0]!.attempts.map((a) => a.code)).toEqual(["RFE", ""]);
});

test("a grades table with missing columns is refused", () => {
    page(grades(unit("1", "Curta", ok("14"))));
    expect(() => readRecord(document)).toThrow();
});

test("the profile loads the grades from the page it links to, and can be undone", async () => {
    at("/feup/pt/fest_geral.cursos_list?pv_num_unico=202600001");
    page(profile());
    const before = document.body.innerHTML;
    const answer = new Uint8Array([...`<html><body>${grades(rows)}</body></html>`].map((c) => c.charCodeAt(0)));
    const fetched = vi.fn(async () => new Response(answer));
    vi.stubGlobal("fetch", fetched);
    await mountProfile();

    expect(fetched).toHaveBeenCalledWith(expect.stringContaining("pv_fest_id=1"), expect.anything());
    expect($(".bs-person").textContent).toContain("up202600001@example.pt");
    // The page is not UTF-8, so a wrong decoding would break the accents.
    expect(all(".bs-figures dd").map((n) => n.textContent)).toEqual(["15,50", "12 de 180", "2 de 5"]);
    const text = $(".bs-years").textContent!;
    expect(text).toContain("2025/2026: faltou ao exame");
    expect(text).toContain("2025/2026: anulada");
    expect(text).toContain("2025/2026: 7");
    expect(all(".bs-status").map((n) => n.textContent)).toEqual(["A fazer", "Por fazer", "Por fazer"]);

    unmountProfile();
    expect(document.body.innerHTML).toBe(before);
});

test("when the grades cannot be loaded, the profile says so and links to SIGARRA's page", async () => {
    at("/feup/pt/fest_geral.cursos_list?pv_num_unico=202600001");
    page(profile(false));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
    await mountProfile();
    expect($(".bs-panel").textContent).toContain("Não foi possível ler as notas.");
    expect(all(".bs-panel .bs-links a").at(-1)!.getAttribute("href")).toContain("pv_fest_id=1");
});

test("the student's own exam list shows free days, and folds past exams away", () => {
    at("/feup/pt/exa_geral.mapa_de_exames?pv_estud_num=202600001");
    const row = (name: string, day: string) => `<tr class="d"><td>2026/2027</td><td>Final</td><td>Normal - Época Normal (1ºS)</td>
        <td class="t"><a href="ucurr_geral.ficha_uc_view?id=1">${name}</a> (<span title="Prático">P</span>)</td><td>dia</td><td class="l">${day}</td>
        <td class="l">09:00</td><td class="l">11:00</td><td class="t"><a href="instal_geral.espaco_view?pv_id=1">B104</a></td></tr>`;
    page(`<h1>Mapa de Exames</h1><h2>Inscrições em exames</h2><h2>202600001 - Ana</h2><table class="dadossz"><tbody>
        <tr>${"<th>x</th>".repeat(9)}</tr>${row("Terceira", "2027-01-20")}${row("Segunda", "2027-01-15")}${row("Primeira", "2026-12-01")}</tbody></table>`);
    const before = document.body.innerHTML;
    mountExams(new Date(2026, 11, 26));
    expect(all(".bs-panel a.bs-name").map((n) => n.textContent)).toEqual(["Segunda", "Terceira", "Primeira"]);
    expect($(".bs-gap").textContent).toBe("4 dias livres");
    expect($("details.bs-filter summary").textContent).toBe("Exames que já passaram (1)");
    expect($(".bs-panel .bs-days .bs-note").textContent).toBe("Época Normal · Prático");
    unmountExams();
    expect(document.body.innerHTML).toBe(before);
});
