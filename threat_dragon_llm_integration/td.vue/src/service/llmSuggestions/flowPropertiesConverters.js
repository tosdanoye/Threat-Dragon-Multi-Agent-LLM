// -------------------------
// Flow normalizers
// -------------------------
export function normalizeYesNoUnknown(v) {
    if (v === true) return 'yes';
    if (v === false) return 'no';
    return 'unknown';
}

export function normalizePublicPrivateUnknown(isPublic) {
    if (isPublic === true) return 'public';
    if (isPublic === false) return 'private';
    return 'unknown';
}
