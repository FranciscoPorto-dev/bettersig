/** In Firefox, `content.fetch` sends the request as the page does, with its cookies. */
export function pageFetch(url: string): Promise<Response> {
    const { content } = globalThis as { content?: { fetch: typeof fetch } };
    return content ? content.fetch(url, { credentials: "include" }) : fetch(url, { credentials: "include" });
}

/** Loads another SIGARRA page. SIGARRA does not use UTF-8, so the text has to be decoded here. */
export async function fetchPage(url: string): Promise<Document> {
    const response = await pageFetch(url);
    if (!response.ok) throw new Error(`SIGARRA answered ${response.status}`);
    const html = new TextDecoder("iso-8859-15").decode(await response.arrayBuffer());
    return new DOMParser().parseFromString(html, "text/html");
}
