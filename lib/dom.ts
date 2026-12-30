export interface Link {
    label: string;
    path: string;
}

export function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className = "",
    ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
}

export function anchor({ label, path }: Link, className = ""): HTMLAnchorElement {
    const a = el("a", className, label);
    a.href = path;
    return a;
}

export function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const node = el("button", className, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
}

/** Text with SIGARRA's line breaks and double spaces collapsed. */
export const text = (node: Node | null | undefined) => node?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/** For comparing what someone types: no accents, no capitals. */
export const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const REPLACED = "data-bs-replaced";

/** Hides one of SIGARRA's elements because `by` shows the same thing. It stays in the page. */
export function replace(node: Element | null | undefined, by: string): void {
    node?.setAttribute(REPLACED, by);
}

export function restore(by: string): void {
    document.querySelectorAll(`[${REPLACED}="${by}"]`).forEach((n) => n.removeAttribute(REPLACED));
}
