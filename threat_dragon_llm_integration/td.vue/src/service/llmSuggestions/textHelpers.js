// -------------------------
// Text helpers
// -------------------------
export function cleanText(s) {
    return String(s ?? '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .trim();
}

export function cleanInline(s) {
    return cleanText(s).replace(/\s+/g, ' ').trim();
}
