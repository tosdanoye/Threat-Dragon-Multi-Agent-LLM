import { cleanInline } from './textHelpers';

// -------------------------
// Label/name extraction
// -------------------------
export function extractLabelText(cell) {
    if (Array.isArray(cell?.labels)) {
        const l0 = cell.labels[0];
        if (typeof l0 === 'string') return cleanInline(l0);
        const txt = l0?.attrs?.labelText?.text;
        if (txt) return cleanInline(txt);
        const alt = l0?.attrs?.text?.text;
        if (alt) return cleanInline(alt);
    }
    const at = cell?.attrs?.text?.text;
    if (at) return cleanInline(at);
    return '';
}

export function extractName(cell) {
    const dn = cell?.data?.name;
    if (dn) return cleanInline(dn);
    const al = extractLabelText(cell);
    if (al) return al;
    const at = cell?.attrs?.label?.text;
    if (at) return cleanInline(at);
    const tt = cell?.attrs?.text?.text;
    if (tt) return cleanInline(tt);
    return '';
}
