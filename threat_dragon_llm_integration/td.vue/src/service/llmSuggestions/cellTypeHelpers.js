// -------------------------
// Cell type helpers
// -------------------------
export function isComponentCell(cell) {
    const shape = cell?.shape;
    return shape === 'actor' || shape === 'process' || shape === 'store';
}

export function isFlowCell(cell) {
    return cell?.shape === 'flow' || cell?.data?.type === 'tm.Flow';
}

export function isTrustBoundaryBox(cell) {
    return cell?.shape === 'trust-boundary-box' || cell?.data?.type === 'tm.BoundaryBox';
}

export function isTrustBoundaryCurve(cell) {
    const shape = cell?.shape;
    return (
        shape === 'trust-boundary-curve' ||
        shape === 'trust-broundary-curve' || // misspelling support
        cell?.data?.type === 'tm.Boundary'
    );
}

export function componentKind(cell) {
    const t = cell?.data?.type;
    if (t === 'tm.Actor' || cell?.shape === 'actor') return 'Actor';
    if (t === 'tm.Process' || cell?.shape === 'process') return 'Process';
    if (t === 'tm.Store' || cell?.shape === 'store') return 'Store';
    return 'Unknown';
}
