import { afterEach, beforeEach, expect, test } from "vitest";
import { mountHome, tidy, unmountHome } from "../lib/home";
import { encodeLatin1, searchLinks } from "../lib/links";
import { mountMasthead, unmountMasthead } from "../lib/masthead";
import { mountNavbar, unmountNavbar } from "../lib/navbar";
import { filterItems } from "../lib/palette";
import { mountWeights, unmountWeights } from "../lib/weights";

const SHELL = (content: string) => `<div id="cabecalho"></div>
    <div id="barralocalizacao"><a href="/feup/pt/web_page.inicial">Início</a></div>
    <div id="conteudo"><div id="conteudoinner"><h1 id="seccao"></h1>${content}</div></div>`;

const COURSE = SHELL(`<h1>Algoritmos e Estruturas de Dados</h1>
    <table class="formulario"><tr><td>Código:</td><td>L.EIC011</td><td>&nbsp;</td><td>Sigla:</td><td>AED</td></tr></table>
    <h2>Ocorrência: 2024/2025 - 1S</h2>
    <h3>Ciclos de Estudo/Cursos</h3>
    <table class="dados"><tr><th>Sigla</th><th>Nº de Estudantes</th><th>Créditos ECTS</th></tr>
        <tr><td>L.EIC</td><td>340</td><td>6</td></tr><tr><td>L.M</td><td>9</td><td>6</td></tr></table>
    <h3>Componentes de Avaliação</h3>
    <table class="dados"><tr><th>Designação</th><th>Peso (%)</th></tr>
        <tr><td>Teste</td><td>32,50</td></tr><tr><td>Participação</td><td>0,00</td></tr>
        <tr><td>Exame</td><td>67,50</td></tr><tr><td>Total:</td><td>100,00</td></tr></table>`);

const HOME = SHELL(`<div><div class="flexslider">Slider</div></div>
    <div><a href="/a"><img class="portlet-banner-new" alt="Inquéritos &amp;#8211; 1º Semestre"></a></div>
    <div><h3><a href="/n1">Provas: ''Um título''</a></h3>
        <div class="novo-portlet-noticias"><p>Resumo da notícia <a href="/n1">mais</a></p></div></div>
    <div><ul class="agenda"><li><span class="data"><span class="dia1">13</span><span class="mes1">jan</span></span>
        <a href="/e1">Módulo II</a></li></ul></div>
    <div>Contactos</div>`);

const go = (path: string) => window.history.replaceState(null, "", path);
const hidden = () => [...document.querySelectorAll("[data-bs-replaced]")];

function clear(): void {
    unmountWeights();
    unmountHome();
    unmountMasthead();
    unmountNavbar();
}
beforeEach(clear);
afterEach(clear);

test("a course page shows its key facts in the title band, and unmounting restores it", () => {
    go("/feup/pt/ucurr_geral.ficha_uc_view?pv_ocorrencia_id=1");
    document.body.innerHTML = COURSE;
    const before = document.body.innerHTML;
    mountNavbar();
    mountMasthead();
    mountWeights();

    expect(document.querySelector("#bs-masthead h1")!.textContent).toBe("Algoritmos e Estruturas de Dados");
    const facts = [...document.querySelectorAll(".bs-facts dd")].map((n) => n.textContent);
    expect(facts).toEqual(["L.EIC011", "AED", "1.º semestre 2024/2025", "6 ECTS", "349"]);
    const weights = [...document.querySelectorAll(".bs-weights li")].map((n) => n.textContent);
    expect(weights).toEqual(["Teste32,5%", "Exame67,5%"]);

    clear();
    expect(document.body.innerHTML).toBe(before);
});

test("a course page without the expected tables still gets its title, and hides nothing else", () => {
    go("/feup/pt/ucurr_geral.ficha_uc_view?pv_ocorrencia_id=1");
    document.body.innerHTML = SHELL("<h1>Cadeira</h1><table class='formulario'><tr><td>Outra coisa</td></tr></table>");
    mountNavbar();
    mountMasthead();
    expect(document.querySelector(".bs-facts")).toBeNull();
    expect(document.querySelector("table")!.hasAttribute("data-bs-replaced")).toBe(false);
});

test("a title that contains a link stays in the page", () => {
    go("/feup/pt/func_geral.formview");
    document.body.innerHTML = SHELL("<h1>Pessoa <a href='/x'>editar</a></h1>");
    mountNavbar();
    mountMasthead();
    expect(document.querySelector("#conteudoinner a")!.closest("[data-bs-replaced]")).toBeNull();
});

test("the homepage is rebuilt from SIGARRA's news, events and banners, and can be undone", () => {
    go("/feup/pt/web_page.Inicial");
    document.body.innerHTML = HOME;
    const before = document.body.innerHTML;
    mountHome();
    const labels = [...document.querySelectorAll("#bs-home article a, #bs-home li")].map((n) => n.textContent);
    expect(labels).toEqual(["Provas: “Um título”", "13 janMódulo II", "Inquéritos – 1º Semestre"]);
    expect(document.querySelector("#bs-home article p")!.textContent).toBe("Resumo da notícia");
    unmountHome();
    expect(document.body.innerHTML).toBe(before);
});

test("slides and lists the new homepage hides are kept as links", () => {
    go("/flup/pt/web_page.inicial");
    const slide = (href: string, alt: string, caption: string) =>
        `<li><a href="${href}"><img alt="${alt}"></a><p class="flex-caption"><a href="${href}">${caption}</a></p></li>`;
    document.body.innerHTML = SHELL(`<div><div class="flexslider"><ul>
            ${slide("exames", "Exames", "Estudantes")}${slide("oferta", "oferta_formativa_27_28_pt", "Saber+")}
            ${slide("login", "FAtor2_Auth", "Autenticação Federada")}${slide("#", "Boas festas", "")}
            ${slide("/flup/pt/web_page.Inicial", "Natal", "")}${slide("n1", "Repetida", "")}${slide("contactos", "Contactos", "")}</ul></div>
        <h3><a href="n1">Notícia</a></h3><div class="novo-portlet-noticias"><p>Resumo</p></div>
        <a href="provas">Provas Académicas</a><a href="todas">Mais notícias</a>
        <a href="noticias_geral.eventos?P_dia=2027-01-13">13</a></div>
        <div><a href="CONTACTOS">Contactos</a></div>`);
    mountHome();
    const labels = [...document.querySelectorAll(".bs-featured li")].map((n) => n.textContent);
    expect(labels).toEqual(["Exames", "Oferta formativa 27 28", "Autenticação Federada", "Provas Académicas"]);
});

test("the original homepage stays when no news can be read", () => {
    go("/feup/pt/web_page.Inicial");
    document.body.innerHTML = SHELL("<div class='flexslider'></div>");
    mountHome();
    expect(document.querySelector("#bs-home")).toBeNull();
    expect(hidden()).toEqual([]);
});

test("text from a page is never turned into markup", () => {
    expect(tidy("<img src=x onerror=alert(1)>Olá")).toBe("Olá");
});

test("searches are sent in the encoding SIGARRA reads", () => {
    expect(encodeLatin1("joão & maria")).toBe("jo%E3o%20%26%20maria");
    const paths = searchLinks("pt", "matemática", new Date(2026, 11, 26)).map((l) => l.path);
    expect(paths[0]).toBe("/feup/pt/ucurr_geral.pesquisa_ocorr_ucs_list?pv_ano_lectivo=2026&pv_uc_nome=matem%E1tica");
    expect(searchLinks("pt", "L.EIC011", new Date())[0]!.path).toContain("pv_uc_codigo=L.EIC011");
});

test("quick search ignores accents and puts names that start with the query first", () => {
    const item = (label: string, group = "") => ({ label, group, path: "/" });
    const items = [item("Todos os horários"), item("Horários"), item("Salas")];
    expect(filterItems(items, "horarios").map((i) => i.label)).toEqual(["Horários", "Todos os horários"]);
});
