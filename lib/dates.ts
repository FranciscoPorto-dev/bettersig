import type { Lang } from "./page";

export const LOCALE = { pt: "pt-PT", en: "en-GB" };
const DAY = 86_400_000;

/** "2027-01-14" as a local date. Throws on anything else, so a wrong date is never shown. */
export function readDay(value: string): Date {
    const match = value.trim().match(/^(\d{4})-(\d\d)-(\d\d)$/);
    if (!match) throw new Error(`Not a date: ${value}`);
    return new Date(+match[1]!, +match[2]! - 1, +match[3]!);
}

/** Whole days from one date to another. Rounding absorbs the clock change. */
export function daysBetween(from: Date, to: Date): number {
    const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.round((midnight(to) - midnight(from)) / DAY);
}

/** "hoje", "amanhã", "daqui a 12 dias", "há 3 dias". */
export function relativeDay(day: Date, now: Date, lang: Lang): string {
    return new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: "auto" }).format(daysBetween(now, day), "day");
}
