import { cleanInline } from './textHelpers';

// -------------------------
// Properties extraction
// -------------------------
export function extractPropsString(data) {
    if (!data || typeof data !== 'object') return '';

    const skip = new Set([
        'name',
        'description',
        'type',
        'threats',
        'threatFrequency',
        'hasOpenThreats',
        'isTrustBoundary',
        'reasonOutOfScope',
        'id',
        'number',
        'score',
        'status',
        'severity',
        'mitigation',
        'modelType',
        'new',
    ]);

    const parts = [];
    if (typeof data.outOfScope === 'boolean') parts.push(`outOfScope=${data.outOfScope}`);

    for (const [k, v] of Object.entries(data)) {
        if (skip.has(k) || k === 'outOfScope') continue;

        if (typeof v === 'boolean' || typeof v === 'number') {
            parts.push(`${k}=${v}`);
        } else if (typeof v === 'string') {
            const s = cleanInline(v);
            if (s) parts.push(`${k}=${s}`);
        }
    }

    return parts.join('; ');
}
