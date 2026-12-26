import { beforeEach, expect, test } from "vitest";
import { mountSections, unmountSections } from "../lib/sections";

const PAGE = `<div id="conteudoinner"><h1>Matemática Discreta</h1><table></table>
<h3>Língua de trabalho</h3>
Português
<h3>Programa</h3><p>${"Grafos e contagem. ".repeat(20)}</p><div><h3>Título dentro do texto</h3></div>
<h2>Outra ocorrência</h2><p>Fora das secções</p></div>`;

const all = () => [...document.querySelectorAll<HTMLDetailsElement>(".bs-section")];

beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/feup/pt/UCURR_GERAL.FICHA_UC_VIEW?pv_ocorrencia_id=1");
    document.body.innerHTML = PAGE;
});

test("each h3 becomes a section, and loose text goes with it", () => {
    mountSections();
    expect(all().map((s) => s.querySelector("summary")!.textContent)).toEqual(["Língua de trabalho", "Programa"]);
    expect(all()[0]!.querySelector(".bs-section-body")!.textContent!.trim()).toBe("Português");
    expect(document.querySelector("#conteudoinner > h2 + p")!.textContent).toBe("Fora das secções");
});

test("short sections start open and long ones start closed", () => {
    mountSections();
    expect(all().map((s) => s.open)).toEqual([true, false]);
});

test("a section someone opened stays open on the next page", () => {
    mountSections();
    all()[1]!.querySelector("summary")!.click();
    document.body.innerHTML = PAGE;
    mountSections();
    expect(all()[1]!.open).toBe(true);
});

test("the button opens everything, then closes everything", () => {
    mountSections();
    const button = document.querySelector<HTMLButtonElement>(".bs-toggle-all")!;
    expect(button.textContent).toBe("Abrir tudo");
    button.click();
    expect(all().every((s) => s.open)).toBe(true);
    expect(button.textContent).toBe("Fechar tudo");
    button.click();
    expect(all().some((s) => s.open)).toBe(false);
});

test("unmounting restores SIGARRA's page exactly", () => {
    const before = document.body.innerHTML;
    mountSections();
    unmountSections();
    expect(document.body.innerHTML).toBe(before);
});

test("other pages are left alone", () => {
    window.history.replaceState(null, "", "/feup/pt/web_page.Inicial");
    mountSections();
    expect(all()).toHaveLength(0);
});
