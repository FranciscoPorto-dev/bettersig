import { anchor, el, replace, restore, text, type Link } from "./dom";
import { address, base } from "./links";
import { isHome, pageLang } from "./page";

const ID = "bs-home";

const TEXT = {
    pt: { news: "Notícias", allNews: "Todas as notícias", events: "Agenda", allEvents: "Agenda completa", featured: "Em destaque" },
    en: { news: "News", allNews: "All news", events: "Events", allEvents: "All events", featured: "Featured" },
};

/** SIGARRA writes quotes as two apostrophes, and escapes some characters twice. */
export function tidy(value: string): string {
    const decoded = new DOMParser().parseFromString(value, "text/html").documentElement.textContent ?? "";
    return decoded.replace(/''(.+?)''/g, "“$1”").replace(/\s+/g, " ").trim();
}

function readNews() {
    return [...document.querySelectorAll("#conteudoinner .novo-portlet-noticias")].flatMap((box) => {
        const link = box.previousElementSibling?.querySelector<HTMLAnchorElement>("a[href]");
        if (!link) return [];
        const excerpt = box.querySelector("p")?.cloneNode(true) as Element | undefined;
        excerpt?.querySelectorAll("a").forEach((a) => a.remove());
        return [{ label: tidy(text(link)), path: link.href, excerpt: tidy(text(excerpt)) }];
    });
}

function readEvents() {
    const events = [...document.querySelectorAll("#conteudoinner ul.agenda > li")].flatMap((item) => {
        const link = item.querySelector<HTMLAnchorElement>("a[href]");
        const part = (name: string) => text(item.querySelector(`.${name}`));
        if (!link || !part("dia1")) return [];
        const until = part("dia2") && `${part("particula2")} ${part("dia2")} ${part("mes2")}`;
        return [{ label: tidy(text(link)), path: link.href, day: part("dia1"), month: part("mes1"), until }];
    });
    // FMUP has the same agenda twice, for large and small screens.
    return [...new Map(events.map((e) => [e.path + e.day + e.month, e])).values()];
}

function readFeatured(): Link[] {
    const banners = [...document.querySelectorAll<HTMLImageElement>("#conteudoinner a > img.portlet-banner-new")].map(
        (img) => ({ label: tidy(img.alt), path: (img.parentElement as HTMLAnchorElement).href }),
    );
    const tiles = [...document.querySelectorAll<HTMLAnchorElement>("#conteudoinner a.destacar-menor")].map((a) => ({
        label: tidy(text(a)),
        path: a.href,
    }));
    return [...banners, ...tiles].filter((link) => link.label);
}

/** Some slides have only a file name: "oferta_formativa_27_28_pt" becomes "Oferta formativa 27 28". */
function slideLabel(slide: Element): string {
    const alt = tidy(slide.querySelector("img")?.alt ?? "");
    const caption = tidy(text(slide.querySelector(".flex-caption")));
    if (!/^\S+_\S+$/.test(alt)) return alt || caption;
    if (caption.includes(" ")) return caption;
    const words = alt.replace(/_(pt|en)$/i, "").replace(/_+/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Links that would disappear with `hidden`, SIGARRA's old blocks: slides and lists that vary by faculty. */
function readRest(hidden: Element[], shown: string[]): Link[] {
    const seen = new Set(shown.map((path) => address(path)));
    const rest: Link[] = [];
    for (const a of hidden.flatMap((block) => [...block.querySelectorAll<HTMLAnchorElement>("a[href]")])) {
        const href = a.getAttribute("href")!.trim();
        const slide = a.closest(".flexslider li");
        const own = tidy(text(a)) || tidy(a.querySelector("img")?.alt ?? "");
        const label = (slide ? slideLabel(slide) : own) || (a.host === location.host ? "" : a.host);
        // Leaves out "Mais notícias" links and the days of the small calendar.
        const useful = label.length > 2 && !/^(mais|more) /i.test(label) && !/[?&]p_dia=/i.test(href);
        const goesNowhere = !/^https?:/.test(a.href) || !href || href.startsWith("#") || (a.host === location.host && isHome(a.href));
        if (goesNowhere || !useful || seen.has(address(a.href))) continue;
        seen.add(address(a.href));
        rest.push({ label, path: a.href });
    }
    return rest;
}

export function mountHome(): void {
    if (!isHome(location.href) || document.getElementById(ID)) return;
    const root = document.getElementById("conteudoinner");
    const news = readNews();
    // Without news we have misread the page. Leave SIGARRA's version alone.
    if (!root || !news.length) return;

    const lang = pageLang(location.href);
    const t = TEXT[lang];
    const events = readEvents();

    const replaced = ".flexslider, .destacar-menor, .portlet-banner-new, .novo-portlet-noticias, ul.agenda";
    const isOld = (block: Element) => block.matches(replaced) || !!block.querySelector(replaced);
    const old = [...root.children].filter(isOld);
    const kept = [...root.children].filter((block) => !old.includes(block));
    const featured = readFeatured();
    const shown = [...news, ...events, ...featured].map((link) => link.path);
    const stay = kept.flatMap((block) => [...block.querySelectorAll("a")].map((a) => a.href));
    featured.push(...readRest(old, [...shown, ...stay]));
    const heading = (title: string, all?: Link) =>
        el("div", "bs-home-heading", el("h2", "", title), ...(all ? [anchor(all)] : []));

    const stories = news.map((n) => el("article", "", el("h3", "", anchor(n)), el("p", "", n.excerpt)));
    const page = el(
        "div",
        "",
        el(
            "section",
            "bs-news",
            heading(t.news, { label: t.allNews, path: `${base(lang)}noticias_geral.lista_noticias` }),
            ...stories,
        ),
    );
    page.id = ID;
    if (events.length) {
        const rows = events.map((e) => {
            const date = el("span", "bs-date", el("b", "", e.day), ` ${e.month}`);
            const title = el("span", "", e.label);
            if (e.until) title.append(el("small", "", e.until));
            const link = anchor({ label: "", path: e.path });
            link.append(date, title);
            return el("li", "", link);
        });
        page.append(
            el(
                "section",
                "bs-events",
                heading(t.events, { label: t.allEvents, path: `${base(lang)}noticias_geral.eventos?p_g_eventos=0` }),
                el("ul", "", ...rows),
            ),
        );
    }
    if (featured.length) {
        const links = featured.map((link) => el("li", "", anchor(link)));
        page.append(el("section", "bs-featured", heading(t.featured), el("ul", "", ...links)));
    }

    old.forEach((block) => replace(block, ID));
    root.prepend(page);
    document.documentElement.setAttribute("data-bs-home", "");
}

export function unmountHome(): void {
    document.getElementById(ID)?.remove();
    document.documentElement.removeAttribute("data-bs-home");
    restore(ID);
}
