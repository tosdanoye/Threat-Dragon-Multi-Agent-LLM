// -------------------------
// Geometry helpers
// -------------------------
export function getCellCenter(cell) {
    const pos = cell?.position;
    const size = cell?.size;
    if (!pos || !size) return null;
    return { x: pos.x + size.width / 2, y: pos.y + size.height / 2 };
}

export function pointInRect(pt, rectCell) {
    const pos = rectCell?.position;
    const size = rectCell?.size;
    if (!pos || !size) return false;
    return (
        pt.x >= pos.x && pt.x <= pos.x + size.width && pt.y >= pos.y && pt.y <= pos.y + size.height
    );
}

export function boundaryCurvePoints(curveCell) {
    const pts = [];
    const s = curveCell?.source;
    const t = curveCell?.target;
    const verts = Array.isArray(curveCell?.vertices) ? curveCell.vertices : [];

    if (typeof s?.x === 'number' && typeof s?.y === 'number') pts.push({ x: s.x, y: s.y });
    for (const v of verts)
        if (typeof v?.x === 'number' && typeof v?.y === 'number') pts.push({ x: v.x, y: v.y });
    if (typeof t?.x === 'number' && typeof t?.y === 'number') pts.push({ x: t.x, y: t.y });

    return pts;
}

export function orient(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function onSegment(a, b, c) {
    return (
        Math.min(a.x, b.x) <= c.x &&
        c.x <= Math.max(a.x, b.x) &&
        Math.min(a.y, b.y) <= c.y &&
        c.y <= Math.max(a.y, b.y)
    );
}

export function segmentsIntersect(a, b, c, d) {
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    const o3 = orient(c, d, a);
    const o4 = orient(c, d, b);

    if (o1 === 0 && onSegment(a, b, c)) return true;
    if (o2 === 0 && onSegment(a, b, d)) return true;
    if (o3 === 0 && onSegment(c, d, a)) return true;
    if (o4 === 0 && onSegment(c, d, b)) return true;

    return o1 > 0 !== o2 > 0 && o3 > 0 !== o4 > 0;
}

export function segmentIntersectsPolyline(p1, p2, polyPts) {
    for (let i = 0; i < polyPts.length - 1; i++) {
        if (segmentsIntersect(p1, p2, polyPts[i], polyPts[i + 1])) return true;
    }
    return false;
}
