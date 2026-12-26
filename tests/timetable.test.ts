import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mountTimetable, unmountTimetable } from "../lib/timetable";
import { lessonsOn, openingWeek, parseLessons, placeLessons } from "../lib/timetable-data";

const SOURCE = "/calendarios-api/api/v1/events/feup/student/202600001/?academic_year=2026";

/** Same shape as SIGARRA's answer, with invented values. */
const entry = (over: Record<string, unknown> = {}) => ({
    id: 1,
    start: "2026-09-14T11:00:00",
    end: "2026-09-14T13:00:00",
    first_date: "2026-09-14",
    last_date: "2026-12-14",
    week_days: ["Segunda-feira"],
    state: { code: "P", name: "Publicado" },
    ucs: [{ acronym: "BD", name: "L.EIC015 - Bases de Dados (1S)", sigarra_id: 5, sigarra_url: "/feup/pt/uc?id=5" }],
    classes: [{ acronym: "2LEIC01", name: "2LEIC01", sigarra_url: "/t1" }],
    persons: [{ acronym: "ABC", name: "210006 - Ana Exemplo", sigarra_url: null }],
    rooms: [{ acronym: "B203", name: "B203", sigarra_url: "https://example.com/x" }],
    typology: { acronym: "TP", name: "TP - Teórico-Práticas" },
    ...over,
});
const parse = (...data: unknown[]) => parseLessons({ data });

test("a series repeats every week between its first and last day", () => {
    const lessons = parse(entry());
    expect(lessonsOn(lessons, new Date(2026, 9, 5))).toHaveLength(1);
    expect(lessonsOn(lessons, new Date(2026, 9, 6))).toHaveLength(0);
    expect(lessonsOn(lessons, new Date(2026, 11, 14))).toHaveLength(1);
    expect(lessonsOn(lessons, new Date(2026, 11, 21))).toHaveLength(0);
});

test("when each class is listed with its own date, weeks without one stay empty", () => {
    const on = (day: string) => entry({ start: `${day}T11:00:00`, end: `${day}T13:00:00` });
    const lessons = parse(on("2026-09-14"), on("2026-09-28"));
    expect(lessonsOn(lessons, new Date(2026, 8, 21))).toHaveLength(0);
    expect(lessonsOn(lessons, new Date(2026, 8, 28))).toHaveLength(1);
});

test("names lose their codes, and links outside SIGARRA are dropped", () => {
    const [lesson] = parse(entry());
    expect(lesson!.course.name).toBe("Bases de Dados");
    expect(lesson!.people[0]).toEqual({ name: "Ana Exemplo", url: null });
    expect(lesson!.rooms[0]).toEqual({ name: "B203", url: null });
    expect(lesson!.type.name).toBe("Teórico-Práticas");
    expect(lesson!.course.url).toBe(`${location.origin}/feup/pt/uc?id=5`);
});

test("a class listed once per group becomes one class with both groups", () => {
    const lessons = parse(entry(), entry({ id: 2, classes: [{ acronym: "2LEIC02" }] }));
    expect(lessons).toHaveLength(1);
    expect(lessons[0]!.classes.map((c) => c.name)).toEqual(["2LEIC01", "2LEIC02"]);
});

test("a class on two weekdays is placed on both, or refused if a day is unknown", () => {
    const tuesday = entry({ id: 2, week_days: ["Terça-feira"], start: "2026-09-15T09:00:00", end: "2026-09-15T10:00:00" });
    const both = entry({ id: 3, week_days: ["Segunda-feira", "Terça-feira"], rooms: [] });
    expect(parse(entry(), tuesday, both).filter((l) => !l.rooms.length).map((l) => l.weekday)).toEqual([1, 2]);
    expect(() => parse(both)).toThrow();
});

test("data that cannot be read is refused instead of losing a class", () => {
    expect(() => parseLessons({})).toThrow();
    expect(() => parse(entry(), entry({ start: "" }))).toThrow();
});

test("overlapping classes share the width, and later ones get it back", () => {
    const at = (id: number, from: string, to: string) =>
        entry({ id, start: `2026-09-14T${from}:00`, end: `2026-09-14T${to}:00`, rooms: [{ name: `R${id}` }] });
    const day = lessonsOn(parse(at(1, "09:00", "11:00"), at(2, "10:00", "12:00"), at(3, "12:00", "13:00")), new Date(2026, 8, 14));
    expect(placeLessons(day).map((p) => [p.column, p.columns])).toEqual([[0, 2], [1, 2], [0, 1]]);
});

test("it opens on the week of the next class, or the last week when the semester is over", () => {
    const lessons = parse(entry());
    expect(openingWeek(lessons, new Date(2026, 8, 15))).toEqual(new Date(2026, 8, 21));
    expect(openingWeek(lessons, new Date(2026, 11, 26))).toEqual(new Date(2026, 11, 14));
});

const page = (source: string) =>
    `<div id="conteudoinner"><div id="cal-shadow-container" data-evt-source-url="${source}"></div></div>`;
const answer = (body: unknown, status = 200) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
const now = () => new Date(2026, 8, 14, 10, 0);

beforeEach(() => window.history.replaceState(null, "", "/feup/pt/hor_geral.estudantes_view"));
afterEach(() => {
    unmountTimetable();
    vi.unstubAllGlobals();
});

test("the timetable replaces SIGARRA's, and unmounting restores it", async () => {
    document.body.innerHTML = page(SOURCE);
    const before = document.body.innerHTML;
    answer({ data: [entry()] });
    await mountTimetable(now);
    expect(document.querySelectorAll(".bs-lesson-block")).toHaveLength(1);
    expect(document.querySelector("#cal-shadow-container")!.hasAttribute("data-bs-replaced")).toBe(true);
    unmountTimetable();
    expect(document.body.innerHTML).toBe(before);
});

test("after the last class it says when classes ended", async () => {
    document.body.innerHTML = page(SOURCE);
    answer({ data: [entry()] });
    await mountTimetable(() => new Date(2026, 11, 26));
    expect(document.querySelector(".bs-week-over")!.textContent).toContain("14 de dezembro");
});

test("SIGARRA's timetable stays when the request fails or the data is unknown", async () => {
    document.body.innerHTML = page(SOURCE);
    const before = document.body.innerHTML;
    answer({}, 403);
    await expect(mountTimetable(now)).rejects.toThrow("403");
    answer({ data: [{}] });
    await expect(mountTimetable(now)).rejects.toThrow();
    expect(document.body.innerHTML).toBe(before);
});

test("the session is never sent to another site", async () => {
    answer({ data: [] });
    for (const url of ["https://example.com/calendarios-api/x", "/feup/pt/other"]) {
        document.body.innerHTML = page(url);
        await mountTimetable(now);
    }
    expect(fetch).not.toHaveBeenCalled();
});
