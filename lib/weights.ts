import { el, replace, restore, text } from "./dom";
import { pageName } from "./page";

const ID = "bs-weights";

/** Draws the assessment weights as bars. One component needs no chart, so its table stays. */
export function mountWeights(): void {
    if (pageName(location.href) !== "ucurr_geral.ficha_uc_view" || document.querySelector(`.${ID}`)) return;
    for (const table of document.querySelectorAll("#conteudoinner table.dados")) {
        const heads = [...table.querySelectorAll("th")].map(text);
        if (heads.length !== 2 || !/^(Peso|Weight)/i.test(heads[1]!)) continue;

        const rows = [...table.querySelectorAll("tr")]
            .map((row) => [...row.querySelectorAll("td")].map(text))
            .filter((cells) => cells.length === 2 && !/^Total/i.test(cells[0]!))
            .map(([name, weight]) => ({ name: name!, weight: Number(weight!.replace(",", ".")) }))
            .filter((row) => row.weight > 0 && row.weight <= 100);
        if (rows.length < 2) continue;

        const items = rows.map(({ name, weight }) => {
            const bar = el("span", "bs-weight-bar");
            bar.style.setProperty("--weight", `${weight}%`);
            const value = `${weight.toLocaleString("pt-PT")}%`;
            return el("li", "", el("span", "", name), el("b", "", value), bar);
        });
        table.before(el("ul", ID, ...items));
        replace(table, ID);
    }
}

export function unmountWeights(): void {
    document.querySelectorAll(`.${ID}`).forEach((n) => n.remove());
    restore(ID);
}
