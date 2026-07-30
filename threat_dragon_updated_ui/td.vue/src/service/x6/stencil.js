import shapes from './shapes/index.js';
import { Stencil as DefaultStencil } from '@antv/x6-plugin-stencil';

const GROUPS = ['components', 'boundaries', 'metadata'];

// Layout tuning (compact, aligned, minimal deadspace)
const GAP_X = 22; // spacing between items
const PAD_X = 16; // left/right padding inside the group
const PAD_Y = 12; // top/bottom padding inside the group

// Max preview box (anything larger gets downscaled in the stencil preview)
const MAX_PREVIEW_W = 220;
const MAX_PREVIEW_H = 110;

// Fallbacks (only used if something isn't ready yet)
const DEFAULT_GROUP_W = 700;
const DEFAULT_GROUP_H = 140;

function sanitizeNumber(n, fallback) {
    const v = Number(n);
    if (!isFinite(v) || v <= 0) return fallback;
    return v;
}

// Slight extra shrink for “visually big”/long shapes (curves, big circles, etc.)
function extraShrinkFor(w, h) {
    const ww = sanitizeNumber(w, 1);
    const hh = sanitizeNumber(h, 1);
    const ratio = ww / hh;

    // Long & thin shapes (curves) tend to eat width
    if (ratio >= 2.4) return 0.75;

    // Very big previews still feel “too big”
    if (ww >= 180 || hh >= 120) return 0.85;

    return 1;
}

const getStencilConfig = (target) => ({
    title: '',
    target,
    collapsable: false,
    search: false,

    // These are just defaults; we resize groups dynamically
    stencilGraphWidth: DEFAULT_GROUP_W,
    stencilGraphHeight: DEFAULT_GROUP_H,
    stencilGraphPadding: 0,

    groups: [
        { name: 'components', title: '', collapsed: false, collapsable: false },
        { name: 'boundaries', title: '', collapsed: false, collapsable: false },
        { name: 'metadata', title: '', collapsed: false, collapsable: false },
    ],

    // Row layout with consistent vertical alignment (centered by tallest item)
    layout(model) {
        const cells = model.getCells().filter((c) => typeof c.position === 'function');

        let maxH = 0;
        const sizes = cells.map((cell) => {
            const s =
                typeof cell.getSize === 'function' ? cell.getSize() : { width: 160, height: 60 };
            const w = sanitizeNumber(s.width, 160);
            const h = sanitizeNumber(s.height, 60);
            maxH = Math.max(maxH, h);
            return { width: w, height: h };
        });

        let x = PAD_X;
        cells.forEach((cell, idx) => {
            const s = sizes[idx] || { width: 160, height: 60 };
            const y = PAD_Y + Math.round((maxH - s.height) / 2);
            cell.position(x, y);
            x += s.width + GAP_X;
        });
    },
});

const getGroupGraph = (stencil, groupName) => {
    const graphs = stencil.graphs || stencil['graphs'];
    return graphs ? graphs[groupName] : null;
};

// Restore original size after dropping into the *real* target graph.
const attachDropRestore = (targetGraph) => {
    if (!targetGraph || targetGraph.__tdPaletteRestoreAttached) return;
    targetGraph.__tdPaletteRestoreAttached = true;

    targetGraph.on('node:added', ({ node }) => {
        if (!node || typeof node.getData !== 'function') return;
        const data = node.getData() || {};
        const restore = data.__tdDropRestore;
        if (!restore) return;

        try {
            if (typeof node.resize === 'function') {
                node.resize(restore.width, restore.height);
            } else if (typeof node.size === 'function') {
                node.size(restore.width, restore.height);
            }
        } catch (e) {
            // ignore
        }

        // cleanup palette-only data
        try {
            const cleaned = { ...data };
            delete cleaned.__tdDropRestore;
            node.setData(cleaned);
        } catch (e) {
            // ignore
        }
    });
};

/**
 * Downscale a preview node to fit within MAX_PREVIEW_W x MAX_PREVIEW_H (never upscale).
 * Stores original size so dropped nodes can be restored.
 */
const fitPreviewNode = (node) => {
    if (!node || typeof node.getSize !== 'function' || typeof node.resize !== 'function') return;

    const size = node.getSize();
    const ow = sanitizeNumber(size.width, 160);
    const oh = sanitizeNumber(size.height, 60);

    // Fit factor (never upscale)
    const fit = Math.min(MAX_PREVIEW_W / ow, MAX_PREVIEW_H / oh, 1);

    // Extra shrink for “big-looking” ones (curves, large circle)
    const extra = extraShrinkFor(ow, oh);
    const s = Math.min(1, Math.max(0.15, fit * extra));

    const nw = Math.max(1, Math.round(ow * s));
    const nh = Math.max(1, Math.round(oh * s));

    // Store restore info once
    const existing = (typeof node.getData === 'function' ? node.getData() : null) || {};
    if (!existing.__tdDropRestore) {
        existing.__tdDropRestore = { width: ow, height: oh };
        if (typeof node.setData === 'function') node.setData(existing);
    }

    node.resize(nw, nh);
};

/**
 * Apply the same row-layout logic directly to the group's graph.
 * This avoids relying on internal re-layout triggers across X6 versions.
 */
const layoutGroupGraphRow = (g) => {
    if (!g || typeof g.getCells !== 'function') return;

    const cells = g.getCells().filter((c) => typeof c.position === 'function');

    let maxH = 0;
    const sizes = cells.map((cell) => {
        const s = typeof cell.getSize === 'function' ? cell.getSize() : { width: 160, height: 60 };
        const w = sanitizeNumber(s.width, 160);
        const h = sanitizeNumber(s.height, 60);
        maxH = Math.max(maxH, h);
        return { width: w, height: h };
    });

    let x = PAD_X;
    cells.forEach((cell, idx) => {
        const s = sizes[idx] || { width: 160, height: 60 };
        const y = PAD_Y + Math.round((maxH - s.height) / 2);
        try {
            cell.position(x, y);
        } catch (e) {
            // ignore
        }
        x += s.width + GAP_X;
    });

    return { maxH, sizesCount: cells.length, totalWidth: x - GAP_X + PAD_X };
};

const normalizeGroupPreviewsOnce = (stencil, groupName) => {
    if (!stencil) return;
    if (!stencil.__tdNormalizedGroups) stencil.__tdNormalizedGroups = {};
    if (stencil.__tdNormalizedGroups[groupName]) return;

    const g = getGroupGraph(stencil, groupName);
    if (!g || typeof g.getCells !== 'function') return;

    const cells = g
        .getCells()
        .filter((c) => typeof c.getSize === 'function' && typeof c.resize === 'function');

    // Scale previews down (never up)
    cells.forEach((node) => fitPreviewNode(node));

    // Reposition after resizing
    layoutGroupGraphRow(g);

    stencil.__tdNormalizedGroups[groupName] = true;
};

/**
 * Compute tight group size based on *current* preview node sizes (after normalization).
 * This is what kills deadspace and scrollbars.
 */
const fitToGroup = (stencil, groupName) => {
    const g = getGroupGraph(stencil, groupName);

    // fallback
    if (!g || typeof g.getCells !== 'function') {
        try {
            stencil.resizeGroup(groupName, { width: DEFAULT_GROUP_W, height: DEFAULT_GROUP_H });
        } catch (e) {
            // ignore
        }
        return { width: DEFAULT_GROUP_W, height: DEFAULT_GROUP_H };
    }

    // Ensure positions are correct (and get maxH/width)
    const layoutInfo = layoutGroupGraphRow(g) || {};
    const maxH = sanitizeNumber(layoutInfo.maxH, MAX_PREVIEW_H);

    // Determine tight width from positioned items:
    // totalWidth computed as: last x + PAD_X (see layoutGroupGraphRow)
    let w = sanitizeNumber(layoutInfo.totalWidth, DEFAULT_GROUP_W);

    // Height is tallest preview + padding
    let h = Math.max(1, Math.round(maxH + PAD_Y * 2));

    // Guardrail: don’t end up with silly tiny containers
    w = Math.max(1, w);
    h = Math.max(1, h);

    try {
        stencil.resizeGroup(groupName, { width: w, height: h });
    } catch (e) {
        // ignore
    }

    try {
        if (typeof g.resize === 'function') g.resize(w, h);
    } catch (e) {
        // ignore
    }

    return { width: w, height: h };
};

const showOnlyGroup = (stencil, activeGroupName) => {
    if (!stencil) return;

    const active = GROUPS.includes(activeGroupName) ? activeGroupName : GROUPS[0];

    const groupsMap = stencil.groups || stencil['groups'];
    if (groupsMap && typeof groupsMap === 'object') {
        Object.keys(groupsMap).forEach((name) => {
            const el = groupsMap[name];
            if (!el) return;
            el.style.display = name === active ? '' : 'none';
        });
    }

    // Normalize (scale down + align) once per group
    normalizeGroupPreviewsOnce(stencil, active);

    // Tight-fit group after normalization
    return fitToGroup(stencil, active);
};

const get = (target, container, StencilClass = DefaultStencil) => {
    attachDropRestore(target);

    const stencil = new StencilClass(getStencilConfig(target));

    stencil.load(
        [
            new shapes.ProcessShape(),
            new shapes.StoreShape(),
            new shapes.ActorShape(),
            new shapes.FlowStencil(),
        ],
        'components'
    );

    stencil.load(
        [
            new shapes.TrustBoundaryBox({ width: 160, height: 75 }),
            new shapes.TrustBoundaryCurveStencil(),
        ],
        'boundaries'
    );

    stencil.load([new shapes.TextBlock()], 'metadata');

    if (container) {
        container.innerHTML = '';
        container.appendChild(stencil.container);
    }

    // default view
    showOnlyGroup(stencil, 'components');
    return stencil;
};

export default {
    get,
    showOnlyGroup,
    fitToGroup,
};
