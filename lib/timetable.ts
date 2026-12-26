import { anchor, button, el, replace, restore, text } from "./dom";
import { pageLang } from "./page";
import { pageFetch } from "./request";
import {
    addDays,
    lessonsOn,
    monday,
    openingWeek,
    parseLessons,
    placeLessons,
    type Lesson,
    type Ref,
} from "./timetable-data";

const ID = "bs-timetable";
const DIALOG = "bs-lesson";
const HUES = 8;

const TEXT = {
    pt: {
        locale: "pt-PT",
        label: "Horário",
        previous: "Semana anterior",
        next: "Semana seguinte",
        today: "Hoje",
        empty: "Sem aulas nesta semana.",
        over: (day: string) => `As aulas deste horário terminaram a ${day}.`,
        none: "Não há aulas neste horário.",
        cancelled: "Cancelada",
        close: "Fechar",
        when: "Hora",
        type: "Tipo",
        rooms: "Sala",
        people: "Docente",
        classes: "Turma",
        dates: "Datas",
    },
    en: {
        locale: "en-GB",
        label: "Timetable",
        previous: "Previous week",
        next: "Next week",
        today: "Today",
        empty: "No classes this week.",
        over: (day: string) => `The classes in this timetable ended on ${day}.`,
        none: "This timetable has no classes.",
        cancelled: "Cancelled",
        close: "Close",
        when: "Time",
        type: "Type",
        rooms: "Room",
        people: "Teacher",
        classes: "Class",
        dates: "Dates",
    },
};
type Text = (typeof TEXT)["pt"];

const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const sameDay = (a: Date, b: Date) => addDays(a, 0).getTime() === addDays(b, 0).getTime();

function openDetails(lesson: Lesson, t: Text): void {
    document.getElementById(DIALOG)?.remove();
    const link = (ref: Ref) => (ref.url ? anchor({ label: ref.name, path: ref.url }) : ref.name);
    const list = (refs: Ref[]) => refs.flatMap((ref, i) => (i ? [", ", link(ref)] : [link(ref)]));
    const date = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long" });
    const rows: [string, (Node | string)[]][] = [
        [t.when, [`${clock(lesson.from)} – ${clock(lesson.to)}`]],
        [t.type, [lesson.type.name || lesson.type.acronym]],
        [t.rooms, list(lesson.rooms)],
        [t.people, list(lesson.people)],
        [t.classes, list(lesson.classes)],
        [t.dates, [date.formatRange(...lesson.series)]],
    ];
    const facts = rows
        .filter(([, value]) => value[0])
        .map(([label, value]) => el("div", "", el("dt", "", label), el("dd", "", ...value)));

    const title = el("h2", "", link(lesson.course));
    title.id = "bs-lesson-title";
    const dialog = el("dialog", "", title, el("dl", "", ...facts));
    dialog.id = DIALOG;
    dialog.setAttribute("aria-labelledby", title.id);
    if (lesson.cancelled) title.after(el("p", "bs-cancelled", t.cancelled));
    dialog.append(button(t.close, "", () => dialog.close()));
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
}

/** Builds the week view. `now` is passed in so tests can fix the date. */
export function renderTimetable(lessons: Lesson[], t: Text, now: () => Date): HTMLElement {
    const root = el("section");
    root.id = ID;
    root.setAttribute("aria-label", t.label);
    if (!lessons.length) {
        root.append(el("p", "bs-week-empty", t.none));
        return root;
    }

    const lastDay = new Date(Math.max(...lessons.map((l) => +l.last)));
    const firstWeek = monday(new Date(Math.min(...lessons.map((l) => +l.first))));
    const lastWeek = monday(lastDay);
    const weekend = [6, 0].map((d) => lessons.some((l) => l.weekday === d));
    const dayCount = weekend[1] ? 7 : weekend[0] ? 6 : 5;
    // A course keeps its colour in every week.
    const courses = [...new Set(lessons.map((l) => l.course.acronym))].sort();

    let week = openingWeek(lessons, now());
    let shownDay = 0;
    const pickDay = () => {
        const days = Array.from({ length: dayCount }, (_, i) => addDays(week, i));
        const today = days.findIndex((day) => sameDay(day, now()));
        const busy = days.findIndex((day) => lessonsOn(lessons, day).length);
        shownDay = Math.max(0, today >= 0 ? today : busy);
    };

    const title = el("h2");
    title.setAttribute("aria-live", "polite");
    const go = (target: Date) => {
        week = target;
        pickDay();
        draw();
    };
    const previous = button("", "bs-week-step bs-week-previous", () => go(addDays(week, -7)));
    const next = button("", "bs-week-step bs-week-next", () => go(addDays(week, 7)));
    previous.setAttribute("aria-label", t.previous);
    next.setAttribute("aria-label", t.next);
    const today = button(t.today, "", () => go(monday(now())));
    const tabs = el("div", "bs-week-days");
    const grid = el("div", "bs-week");
    grid.style.setProperty("--days", String(dayCount));
    const empty = el("p", "bs-week-empty", t.empty);
    root.append(el("div", "bs-week-bar", title, el("div", "", previous, today, next)));
    if (lastDay < addDays(now(), 0)) {
        const day = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long" }).format(lastDay);
        root.append(el("p", "bs-week-over", t.over(day)));
    }
    root.append(tabs, empty, grid);

    // Each week shows only the hours it needs, so one late class does not stretch all the others.
    let firstHour = 0;
    let lastHour = 0;
    const position = (minutes: number) => String((minutes - firstHour * 60) / 60);

    const block = (lesson: Lesson, column: number, columns: number) => {
        const node = button("", "bs-lesson-block", () => openDetails(lesson, t));
        const hue = courses.indexOf(lesson.course.acronym);
        if (hue < HUES) node.style.setProperty("--hue", `var(--bs-hue-${hue + 1})`);
        node.style.setProperty("--from", position(lesson.from));
        node.style.setProperty("--length", String((lesson.to - lesson.from) / 60));
        node.style.setProperty("--column", String(column));
        node.style.setProperty("--columns", String(columns));
        node.classList.toggle("bs-cancelled", lesson.cancelled);
        node.append(
            el("span", "bs-lesson-name", el("b", "", lesson.course.acronym), ` ${lesson.type.acronym}`),
            el("span", "", lesson.rooms.map((r) => r.name).join(", ")),
            el("span", "", `${clock(lesson.from)} – ${clock(lesson.to)}`),
        );
        node.title = lesson.course.name;
        return node;
    };

    const draw = () => {
        const current = now();
        const days = Array.from({ length: dayCount }, (_, i) => addDays(week, i));
        const shown = days.flatMap((day) => lessonsOn(lessons, day));
        empty.hidden = shown.length > 0;
        grid.hidden = tabs.hidden = !shown.length;
        firstHour = Math.floor(Math.min(...shown.map((l) => l.from)) / 60);
        lastHour = Math.ceil(Math.max(...shown.map((l) => l.to)) / 60);
        grid.style.setProperty("--hours", String(lastHour - firstHour));
        const range = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long", year: "numeric" });
        title.textContent = range.formatRange(days[0]!, days[dayCount - 1]!);
        previous.disabled = week <= firstWeek;
        next.disabled = week >= lastWeek;
        today.disabled = sameDay(week, monday(current)) || monday(current) < firstWeek || monday(current) > lastWeek;

        const short = new Intl.DateTimeFormat(t.locale, { weekday: "short" });
        const long = new Intl.DateTimeFormat(t.locale, { weekday: "long", day: "numeric", month: "long" });
        const dayName = (day: Date) => short.format(day).replace(".", "");
        tabs.replaceChildren(
            ...days.map((day, i) => {
                const tab = button("", "", () => {
                    shownDay = i;
                    draw();
                });
                tab.append(dayName(day), el("b", "", String(day.getDate())));
                tab.setAttribute("aria-pressed", String(i === shownDay));
                tab.setAttribute("aria-label", long.format(day));
                return tab;
            }),
        );

        const hours = el("div", "bs-week-hours");
        for (let hour = firstHour; hour < lastHour; hour++) hours.append(el("span", "", clock(hour * 60)));
        const columns = days.map((day, i) => {
            const found = placeLessons(lessonsOn(lessons, day));
            const heading = el("h3", "", dayName(day), el("b", "", String(day.getDate())));
            const body = el("div", "bs-day-body", ...found.map((p) => block(p.lesson, p.column, p.columns)));
            const column = el("section", "bs-day", heading, body);
            column.setAttribute("aria-label", long.format(day));
            column.classList.toggle("bs-shown", i === shownDay);
            if (sameDay(day, current)) {
                column.classList.add("bs-today");
                const minutes = current.getHours() * 60 + current.getMinutes();
                if (minutes >= firstHour * 60 && minutes <= lastHour * 60) {
                    const line = el("i", "bs-now");
                    line.style.setProperty("--from", position(minutes));
                    body.append(line);
                }
            }
            return column;
        });
        grid.replaceChildren(hours, ...columns);
    };

    pickDay();
    draw();
    return root;
}

/** Only SIGARRA's own timetable service, because the request carries the person's session. */
function sourceUrl(container: Element): string | null {
    const value = container.getAttribute("data-evt-source-url");
    if (!value) return null;
    const url = new URL(value, location.origin);
    return url.origin === location.origin && url.pathname.startsWith("/calendarios-api/") ? url.href : null;
}

let loading: symbol | null = null;

/** Draws the timetable from the data SIGARRA's page loads. Until that works, SIGARRA's stays. */
export async function mountTimetable(now = () => new Date()): Promise<void> {
    const container = document.getElementById("cal-shadow-container");
    if (!container || loading || document.getElementById(ID)) return;
    const url = sourceUrl(container);
    if (!url) return;

    const request = Symbol();
    loading = request;
    try {
        const response = await pageFetch(url);
        if (!response.ok) throw new Error(`Timetable data returned ${response.status}`);
        const lessons = parseLessons(JSON.parse(await response.text()));
        if (loading !== request) return;
        container.before(renderTimetable(lessons, TEXT[pageLang(location.href)], now));
        replace(container, ID);
        // "2026 - A 1S 2S 1T…" repeats what the form above it says.
        const heading = document.querySelector("#conteudoinner > form + h2");
        if (/^\d{4}\s*-/.test(text(heading))) replace(heading, ID);
    } finally {
        if (loading === request) loading = null;
    }
}

export function unmountTimetable(): void {
    loading = null;
    document.getElementById(ID)?.remove();
    document.getElementById(DIALOG)?.remove();
    restore(ID);
}
