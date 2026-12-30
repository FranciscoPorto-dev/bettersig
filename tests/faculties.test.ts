import { beforeEach, expect, test } from "vitest";
import { FACULTIES, pageFaculty } from "../lib/faculties";
import { base, homeShortcuts, navGroups } from "../lib/links";
import { mountNavbar, unmountNavbar } from "../lib/navbar";
import { isHome } from "../lib/page";

const at = (path: string) => window.history.replaceState(null, "", path);
const names = (label: string) => navGroups("pt").find((g) => g.label === label)?.links.map((l) => l.label);

beforeEach(() => {
    unmountNavbar();
    at("/fcup/pt/web_page.inicial");
    document.body.innerHTML = `
        <div id="cabecalho"></div>
        <div id="menu-navegacao-conteudo"><ul>
            <li><a href="https://www.up.pt/fcup">Portal FCUP</a></li>
            <li><a href="">ENSINO</a></li>
            <li><a href="CUR_GERAL.CUR_INICIO">Cursos</a></li>
            <li><a href="web_base.gera_pagina?p_pagina=1170">Estudantes</a></li>
            <li><a href="web_base.gera_pagina?p_pagina=1058577">Matrículas</a></li>
            <li><a href="FUNC_GERAL.FORMQUERY">Pessoal</a></li>
            <li><a href="noticias_geral.lista_noticias">Notícias</a></li>
            <li><a href="noticias_geral.lista_noticias">Notícias gerais</a></li>
            <li><a href="web_base.gera_pagina?p_pagina=1831">Pesquisa</a></li>
            <li><a href=""></a></li>
        </ul></div>
        <div id="colunaextra"><div class="caixa-opcoes">
            <a href="web_base.gera_pagina?p_pagina=1058255 ">Calendário Escolar</a>
            <a href="alunos_antigos_geral.inicial">Antigos Estudantes</a>
        </div></div>`;
});

test("reads the faculty from the address", () => {
    expect(FACULTIES).toHaveLength(14);
    expect(pageFaculty("https://sigarra.up.pt/icbas/en/web_page.inicial")).toBe("icbas");
    expect(pageFaculty("https://sigarra.up.pt/FLUP/pt/web_page.inicial")).toBe("flup");
    expect(base("en")).toBe("/fcup/en/");
});

test("knows the homepage of every faculty", () => {
    for (const f of FACULTIES) {
        for (const end of ["", "/", "/pt", "/en/", "/pt/WEB_PAGE.Inicial", "/web_page.inicial"]) {
            expect(isHome(`https://sigarra.up.pt/${f}${end}`)).toBe(true);
        }
        expect(isHome(`https://sigarra.up.pt/${f}/pt/cur_geral.cur_inicio`)).toBe(false);
    }
});

test("other sites are not a homepage", () => {
    expect(isHome("https://s.up.pt/ab40")).toBe(false);
    expect(isHome("https://diasabertosfcup.pt/")).toBe(false);
});

test("builds the menus from the faculty's own menu", () => {
    expect(names("Estudantes")).toEqual(["Escolher turmas", "Estudantes", "Matrículas"]);
    // Headings, repeated pages and pages already under "Pesquisar" are left out.
    expect(names("Faculdade")).toEqual(["Portal FCUP", "Cursos", "Notícias"]);
    expect(names("Pesquisar")).toHaveLength(9);
});

test("never sends another faculty to FEUP's pages", () => {
    mountNavbar();
    const links = [...document.querySelectorAll<HTMLAnchorElement>("#bs-header a")].map((a) => a.href);
    expect(links.length).toBeGreaterThan(10);
    expect(links.filter((l) => /feup|242382|2392$|propinas/.test(l))).toEqual([]);
    expect(document.querySelector(".bs-home-link")!.textContent).toBe("FCUP");
});

test("still has working menus when SIGARRA's menu is missing", () => {
    document.getElementById("menu-navegacao-conteudo")!.remove();
    expect(names("Faculdade")).toEqual(["Cursos", "Notícias"]);
});

test("homepage shortcuts add the calendar from the side column", () => {
    expect(homeShortcuts("pt").map((l) => l.label)).toEqual(["Escolher turmas", "Estudantes", "Matrículas", "Calendário Escolar", "Cursos"]);
});

test("FEUP keeps its own menus", () => {
    at("/feup/pt/web_page.inicial");
    expect(names("Estudantes")).toHaveLength(7);
    expect(homeShortcuts("pt")[1]!.path).toBe("/feup/pt/web_base.gera_pagina?p_pagina=242382");
});
