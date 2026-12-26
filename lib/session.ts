export interface Session {
    name: string;
    /** Student number, or null when the account is not a student's. */
    student: string | null;
}

/** "Ana Maria Exemplo" becomes "Ana Exemplo". */
export function shortName(name: string): string {
    const parts = name.split(/\s+/).filter(Boolean);
    return parts.length > 2 ? `${parts[0]} ${parts.at(-1)}` : name;
}

/** Reads who is logged in from SIGARRA's own header. Null means logged out. */
export function readSession(header: ParentNode): Session | null {
    const box = header.querySelector(".autenticacao.autenticado");
    if (!box) return null;

    const name = box.querySelector(".nome")?.textContent?.trim() ?? "";
    const sources = [
        ...Array.from(box.querySelectorAll("img"), (i) => i.getAttribute("src")),
        ...Array.from(box.querySelectorAll("a"), (a) => a.getAttribute("href")),
    ];
    for (const source of sources) {
        const match = source?.match(/(?<!\d)(?:up)?((?:19|20)\d{7})(?!\d)/i);
        if (match) return { name, student: match[1]! };
    }
    return { name, student: null };
}
