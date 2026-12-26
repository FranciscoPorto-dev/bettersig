export interface Ref {
    name: string;
    url: string | null;
}

/** A class on one weekday, every week from `first` to `last`. Both are the same day for a single class. */
export interface Lesson {
    weekday: number;
    /** Minutes since midnight. */
    from: number;
    to: number;
    first: Date;
    last: Date;
    /** First and last day of the whole series, for display. */
    series: [Date, Date];
    course: Ref & { acronym: string };
    type: { acronym: string; name: string };
    rooms: Ref[];
    people: Ref[];
    classes: Ref[];
    cancelled: boolean;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null;
const objects = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isObject) : []);
const string = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Reads the date as written. SIGARRA's times are already Lisbon time. */
function readDay(value: unknown): Date | null {
    const s = string(value);
    const iso = s.match(/^(\d{4})-(\d\d)-(\d\d)/);
    if (iso) return new Date(+iso[1]!, +iso[2]! - 1, +iso[3]!);
    const local = s.match(/^(\d\d)[-/](\d\d)[-/](\d{4})/);
    return local ? new Date(+local[3]!, +local[2]! - 1, +local[1]!) : null;
}

function readMinutes(value: unknown): number | null {
    const match = string(value).match(/[T ](\d\d):(\d\d)/);
    return match ? +match[1]! * 60 + +match[2]! : null;
}

/** Only links that stay on SIGARRA are kept. */
function readUrl(value: unknown): string | null {
    if (!string(value)) return null;
    try {
        const url = new URL(string(value), location.origin);
        return url.origin === location.origin ? url.href : null;
    } catch {
        return null;
    }
}

/** Removes the code and the semester from "CC4068 - Bases de Dados (2S)". */
const withoutCode = (name: string) => name.replace(/^[\p{L}\d_.]+ - /u, "").replace(/ \(\d?[SA]\)$/, "");

const readRefs = (value: unknown, key: "name" | "acronym"): Ref[] =>
    objects(value)
        .map((o) => ({ name: withoutCode(string(o[key]) || string(o.name)), url: readUrl(o.sigarra_url) }))
        .filter((ref) => ref.name);

/**
 * Turns SIGARRA's timetable data into lessons. It throws on anything it cannot read,
 * because a timetable with a missing class is worse than SIGARRA's own.
 */
export function parseLessons(body: unknown): Lesson[] {
    if (!isObject(body) || !Array.isArray(body.data)) throw new Error("Timetable data has no list of classes");

    const entries = body.data.map((raw: unknown) => {
        const entry = isObject(raw) ? raw : {};
        const day = readDay(entry.start);
        const from = readMinutes(entry.start);
        const to = readMinutes(entry.end);
        const course = objects(entry.ucs)[0];
        if (!day || from === null || to === null || to <= from) throw new Error("A class has no valid time");
        const days = Array.isArray(entry.week_days) ? entry.week_days.map(String) : [];
        return { entry, day, from, to, course, days };
    });

    // The meaning of `week_days` values is not documented, so it is learned from classes that have only one.
    const weekdays = new Map<string, number>();
    for (const e of entries) if (e.days.length === 1) weekdays.set(e.days[0]!, e.day.getDay());

    // Entries that share an id and differ in date are single classes. Otherwise one entry is a whole series.
    const dates = new Map<string, Set<number>>();
    const series = (e: (typeof entries)[number]) => `${String(e.entry.id)}|${e.day.getDay()}|${e.from}`;
    for (const e of entries) dates.set(series(e), (dates.get(series(e)) ?? new Set()).add(e.day.getTime()));

    const lessons = new Map<string, Lesson>();
    for (const e of entries) {
        const { entry, day, from, to, course } = e;
        const single = dates.get(series(e))!.size > 1;
        const first = (!single && readDay(entry.first_date)) || day;
        const last = (!single && readDay(entry.last_date)) || day;
        const type = isObject(entry.typology) ? entry.typology : {};
        const state = isObject(entry.state) ? string(entry.state.name) : "";
        const acronym = string(course?.acronym) || string(entry.name) || "?";

        const on = e.days.length > 1 ? e.days.map((d) => weekdays.get(d)) : [day.getDay()];
        for (const weekday of on) {
            if (weekday === undefined) throw new Error("A class has an unknown weekday");
            const lesson: Lesson = {
                weekday,
                from,
                to,
                first,
                last,
                series: [readDay(entry.first_date) ?? day, readDay(entry.last_date) ?? day],
                course: {
                    acronym,
                    name: withoutCode(string(course?.name)) || acronym,
                    url: readUrl(course?.sigarra_url),
                },
                type: { acronym: string(type.acronym), name: withoutCode(string(type.name)) },
                rooms: readRefs(entry.rooms, "name"),
                people: readRefs(entry.persons, "name"),
                classes: readRefs(entry.classes, "acronym"),
                cancelled: /cancel|anulad/i.test(state),
            };
            // The same class can be listed once for each group that attends it.
            const rooms = lesson.rooms.map((r) => r.name).join();
            const key = [acronym, lesson.type.acronym, weekday, from, to, +first, +last, rooms].join("|");
            const same = lessons.get(key);
            if (same) {
                same.classes = union(same.classes, lesson.classes);
                same.people = union(same.people, lesson.people);
            } else {
                lessons.set(key, lesson);
            }
        }
    }
    return [...lessons.values()];
}

const union = (a: Ref[], b: Ref[]) => [...a, ...b.filter((x) => !a.some((y) => y.name === x.name))];

export const addDays = (day: Date, count: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate() + count);

export const monday = (day: Date) => addDays(day, -((day.getDay() + 6) % 7));

export const lessonsOn = (lessons: Lesson[], day: Date) =>
    lessons
        .filter((l) => l.weekday === day.getDay() && l.first <= day && day <= l.last)
        .sort((a, b) => a.from - b.from || b.to - a.to);

/** The week to open first: the one with the next class, or the last one with classes. */
export function openingWeek(lessons: Lesson[], today: Date): Date {
    const start = addDays(today, 0);
    const end = new Date(Math.max(...lessons.map((l) => +l.last)));
    for (let day = start; day <= end; day = addDays(day, 1)) {
        if (lessonsOn(lessons, day).length) return monday(day);
    }
    return monday(end);
}

export interface Placed {
    lesson: Lesson;
    column: number;
    columns: number;
}

/** Puts classes that overlap side by side. Expects them sorted by start time. */
export function placeLessons(lessons: Lesson[]): Placed[] {
    const placed: Placed[] = [];
    let group: Placed[] = [];
    let ends: number[] = [];
    for (const lesson of lessons) {
        if (ends.length && lesson.from >= Math.max(...ends)) {
            group = [];
            ends = [];
        }
        const free = ends.findIndex((end) => end <= lesson.from);
        const column = free < 0 ? ends.length : free;
        ends[column] = lesson.to;
        const item = { lesson, column, columns: 0 };
        group.push(item);
        placed.push(item);
        for (const g of group) g.columns = ends.length;
    }
    return placed;
}
