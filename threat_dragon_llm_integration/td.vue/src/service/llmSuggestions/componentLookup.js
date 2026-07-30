import { cleanInline } from './textHelpers';
import { extractName } from './labelOrNameExtraction';
import { componentKind } from './cellTypeHelpers';

// -------------------------
// Component lookup
// -------------------------
export function findComponent(diagram, selectorOrCell, isComponentCell) {
    const cells = Array.isArray(diagram?.cells) ? diagram.cells : [];
    const components = cells.filter(isComponentCell);

    if (!selectorOrCell) return null;

    // If caller passed the full cell object
    if (typeof selectorOrCell === 'object' && selectorOrCell?.id) {
        return components.find((c) => c?.id === selectorOrCell.id) || selectorOrCell;
    }

    const selector = String(selectorOrCell);

    // ID match
    const byId = components.find((c) => c?.id === selector);
    if (byId) return byId;

    // Name match
    const s = cleanInline(selector).toLowerCase();
    return components.find((c) => cleanInline(extractName(c)).toLowerCase() === s) || null;
}

export function listComponents(diagram, isComponentCell) {
    const cells = Array.isArray(diagram?.cells) ? diagram.cells : [];
    return cells
        .filter(isComponentCell)
        .map((c) => ({ id: c.id, name: extractName(c) || '(unnamed)', kind: componentKind(c) }))
        .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}

export function quoteList(items) {
    const filtered = (items || []).map(cleanInline).filter(Boolean);
    return filtered.join(', ');
}
