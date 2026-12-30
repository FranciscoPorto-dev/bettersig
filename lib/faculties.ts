/** Every faculty of the University of Porto, as written in SIGARRA's addresses. All share the same page layout. */
export const FACULTIES = [
    "faup",
    "fbaup",
    "fcnaup",
    "fcup",
    "fadeup",
    "fdup",
    "fep",
    "feup",
    "ffup",
    "flup",
    "fmdup",
    "fmup",
    "fpceup",
    "icbas",
] as const;
export type Faculty = (typeof FACULTIES)[number];

export function pageFaculty(url: string): Faculty {
    const first = new URL(url).pathname.split("/")[1]!.toLowerCase();
    return FACULTIES.find((f) => f === first) ?? "feup";
}
