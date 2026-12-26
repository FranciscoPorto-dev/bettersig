import { beforeEach, expect, test } from "vitest";
import { mountNavbar, unmountNavbar } from "../lib/navbar";

const LOGGED_OUT = `<div id="cabecalho">
    <a href="/feup/en/WEB_PAGE.INICIAL" class="idioma en">English</a>
    <div class="autenticacao nao-autenticado"></div></div><div id="envolvente"></div>`;

// Same structure as SIGARRA's header for a logged-in student.
const loggedIn = (photo: string) => `<div id="cabecalho">
    <div class="autenticacao autenticado"><a class="nome">Ana Maria Exemplo</a>
    <img src="${photo}"></div></div>`;

const hrefs = () =>
    [...document.querySelectorAll<HTMLAnchorElement>("#bs-header .bs-side a")].map((a) => a.getAttribute("href"));

beforeEach(() => {
    unmountNavbar();
    window.history.replaceState(null, "", "/feup/pt/ucurr_geral.ficha_uc_view?pv_ocorrencia_id=1");
});

test("logged out: the login link returns to the same page", () => {
    document.body.innerHTML = LOGGED_OUT;
    mountNavbar();
    expect(document.querySelector(".bs-login")!.getAttribute("href")).toBe(
        "/feup/pt/vld_validacao.federate_login?p_redirect=ucurr_geral.ficha_uc_view%3Fpv_ocorrencia_id%3D1",
    );
});

test("student: links use their number and the current school year", () => {
    document.body.innerHTML = loggedIn("fotografias_service.foto?pct_cod=202600001");
    mountNavbar(new Date(2026, 11, 26));
    expect(document.querySelector(".bs-account summary")!.textContent).toBe("Ana Exemplo");
    expect(hrefs()).toContain(
        "/feup/pt/hor_geral.estudantes_view?pv_num_unico=202600001&pv_ano_lectivo=2026&pv_periodos=1",
    );
});

test("staff: only log out, since student pages would not work", () => {
    document.body.innerHTML = loggedIn("fotografias_service.foto?pct_cod=210006");
    mountNavbar();
    expect(hrefs()).toEqual(["/feup/pt/vld_validacao.sair?p_address=WEB_PAGE.INICIAL"]);
});

test("mounting twice adds one bar, and unmounting restores the page", () => {
    document.body.innerHTML = LOGGED_OUT;
    const before = document.body.innerHTML;
    mountNavbar();
    mountNavbar();
    expect(document.querySelectorAll("#bs-header")).toHaveLength(1);
    unmountNavbar();
    expect(document.body.innerHTML).toBe(before);
});

test("a page without SIGARRA's header reports it instead of adding a bar", () => {
    document.body.innerHTML = "<p>Outra página</p>";
    expect(() => mountNavbar()).toThrow();
    expect(document.querySelector("#bs-header")).toBeNull();
});
