/**
 * @name events
 * @description Event listeners for the graph
 */
import dataChanged from './data-changed.js';
import shapes from '@/service/x6/shapes';
import store from '@/store/index.js';
import { CELL_SELECTED, CELL_UNSELECTED } from '@/store/actions/cell.js';
import { THREATMODEL_MODIFIED } from '@/store/actions/threatmodel.js';

const FLOW_SHAPE = 'flow';
const SNAP_TOLERANCE = 16;

const isAttachableComponent = (cell) => {
    if (!cell || !cell.isNode || !cell.isNode()) return false;
    return cell.shape === 'actor' || cell.shape === 'process' || cell.shape === 'store';
};

const pointNearBBox = (point, bbox, tolerance = SNAP_TOLERANCE) => {
    if (!point || !bbox) return false;

    return (
        point.x >= bbox.x - tolerance &&
        point.x <= bbox.x + bbox.width + tolerance &&
        point.y >= bbox.y - tolerance &&
        point.y <= bbox.y + bbox.height + tolerance
    );
};

const distanceToBoxSides = (point, bbox) => {
    return {
        top: Math.abs(point.y - bbox.y),
        right: Math.abs(point.x - (bbox.x + bbox.width)),
        bottom: Math.abs(point.y - (bbox.y + bbox.height)),
        left: Math.abs(point.x - bbox.x),
    };
};

const closestSide = (point, bbox) => {
    const d = distanceToBoxSides(point, bbox);
    return Object.entries(d).sort((a, b) => a[1] - b[1])[0][0];
};

const findPortIdForSide = (node, side) => {
    if (!node || typeof node.getPorts !== 'function') return null;

    const ports = node.getPorts() || [];
    const exact = ports.find((p) => p.group === side);
    if (exact) return exact.id;

    const first = ports[0];
    return first ? first.id : null;
};

const findNodeForPoint = (graph, point) => {
    if (!graph || !point || typeof graph.getNodes !== 'function') return null;

    const candidates = graph
        .getNodes()
        .filter(isAttachableComponent)
        .map((node) => ({ node, bbox: node.getBBox() }))
        .filter(({ bbox }) => pointNearBBox(point, bbox));

    if (candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0].node;

    candidates.sort((a, b) => {
        const aSide = closestSide(point, a.bbox);
        const bSide = closestSide(point, b.bbox);
        const aDist = distanceToBoxSides(point, a.bbox)[aSide];
        const bDist = distanceToBoxSides(point, b.bbox)[bSide];
        return aDist - bDist;
    });

    return candidates[0].node;
};

const normalizeTerminal = (edge, which, graph) => {
    if (!edge || edge.shape !== FLOW_SHAPE) return false;

    const terminal =
        which === 'source'
            ? edge.getSource && edge.getSource()
            : edge.getTarget && edge.getTarget();

    if (!terminal || terminal.cell) return false;
    if (typeof terminal.x !== 'number' || typeof terminal.y !== 'number') return false;

    const point = { x: terminal.x, y: terminal.y };
    const node = findNodeForPoint(graph, point);
    if (!node) return false;

    const bbox = node.getBBox();
    const side = closestSide(point, bbox);
    const portId = findPortIdForSide(node, side);

    const nextTerminal = { cell: node.id };
    if (portId) {
        nextTerminal.port = portId;
    }

    if (which === 'source' && edge.setSource) {
        edge.setSource(nextTerminal);
        return true;
    }

    if (which === 'target' && edge.setTarget) {
        edge.setTarget(nextTerminal);
        return true;
    }

    return false;
};

const normalizeFlowEndpoints = (graph, edge) => {
    if (!edge || edge.shape !== FLOW_SHAPE) return false;

    const sourceChanged = normalizeTerminal(edge, 'source', graph);
    const targetChanged = normalizeTerminal(edge, 'target', graph);

    if (sourceChanged || targetChanged) {
        console.debug('Normalized flow endpoints for edge:', edge.id);
    }

    return sourceChanged || targetChanged;
};

const normalizeAllFlowEndpoints = (graph) => {
    if (!graph || typeof graph.getEdges !== 'function') return;

    graph.getEdges().forEach((edge) => {
        normalizeFlowEndpoints(graph, edge);
    });
};

const showPorts = (show) => {
    const container = document.getElementById('graph-container');
    const ports = container.querySelectorAll('.x6-port-body');
    for (let i = 0, len = ports.length; i < len; i += 1) {
        ports[i].style.visibility = show ? 'visible' : 'hidden';
    }
};

const canvasResized = ({ width, height }) => {
    console.debug('canvas resized to width ', width, ' height ', height);
    showPorts(false);
};

const edgeChangeVertices =
    () =>
    ({ edge }) => {
        if (edge.constructor.name === 'Edge') {
            console.debug('vertex for unformatted edge/flow');
        }
    };

const edgeConnected =
    (graph) =>
    ({ edge }) => {
        if (edge.constructor.name === 'Edge') {
            console.debug('connected unformatted edge/flow');
            const flow = shapes.Flow.fromEdge(edge);
            graph.addEdge(flow);
            edge.remove();
            edge = flow;
            edge.setName(edge.data.name);
        }

        normalizeFlowEndpoints(graph, edge);
    };

const mouseLeave = ({ cell }) => {
    if (cell.hasTools()) {
        cell.removeTools();
    }
    showPorts(false);
};

const mouseEnter = ({ cell }) => {
    const tools = ['boundary', 'button-remove'];
    // both 'node-editor' and 'edge-editor' tools seem to drop the text very easily, so do not use (yet)
    if (!cell.isNode()) {
        tools.push('vertices');
        tools.push('source-arrowhead');
        tools.push('target-arrowhead');
    }
    cell.addTools(tools);

    showPorts(true);
};

const cellAdded =
    (graph) =>
    ({ cell }) => {
        console.debug('cell added with shape: ', cell.shape);
        // ensure selection of other components is removed
        graph.resetSelection();

        // Flow and trust boundary stencils need to be converted
        if (cell.convertToEdge) {
            let edge = cell;
            const position = cell.position();
            const config = {
                source: position,
                target: {
                    x: position.x + 100,
                    y: position.y + 100,
                },
                data: cell.getData(),
            };

            if (cell.type === shapes.FlowStencil.prototype.type) {
                edge = graph.addEdge(new shapes.Flow(config));
            } else if (cell.type === shapes.TrustBoundaryCurveStencil.prototype.type) {
                edge = graph.addEdge(new shapes.TrustBoundaryCurve(config));
            } else {
                console.warn('Unknown edge stencil');
            }
            cell.remove();
            cell = edge;
            cell.setName(cell.data.name);
        }

        mouseLeave({ cell });

        // boundary boxes must not overlap other diagram components
        if (cell.shape === 'trust-boundary-box') {
            cell.zIndex = -1;
        }

        store.get().dispatch(CELL_SELECTED, cell);
        dataChanged.updateProperties(cell);
        dataChanged.updateStyleAttrs(cell);

        if (cell.shape === 'edge') {
            console.debug('added new edge (flow parent)');
        }

        // do not select new data flows or trust boundaries: it surprises the user
        if (
            cell.shape !== 'path' &&
            cell.shape !== 'edge' &&
            cell.shape !== 'flow' &&
            cell.shape !== 'trust-boundary-curve'
        ) {
            graph.select(cell);
        }
    };

const cellDeleted = () => {
    console.debug('cell deleted');
    store.get().dispatch(THREATMODEL_MODIFIED);
};

const cellSelected =
    (graph) =>
    ({ cell }) => {
        // try and get the cell name
        if (cell.data) {
            if (cell.data.name) {
                console.debug('Cell selected: ' + cell.data.name);
            } else if (cell.getLabels) {
                const labels = cell.getLabels();
                if (labels.length && labels[0].attrs.label) {
                    cell.data.name = labels[0].attrs.label.text;
                    console.debug('Cell selected with label: ' + cell.data.name);
                }
            } else {
                console.warn('Cell selected with no name');
            }
        } else {
            console.warn('cell selected with no data');
        }

        if (cell.shape === 'edge') {
            console.debug('selected unformatted edge/flow');
            const flow = shapes.Flow.fromEdge(cell);
            graph.addEdge(flow);
            cell.remove();
            cell = flow;
            cell.setName(cell.data.name);
        }

        store.get().dispatch(CELL_SELECTED, cell);
        dataChanged.setType(cell);
        dataChanged.updateProperties(cell);
        dataChanged.updateStyleAttrs(cell);
    };

const cellUnselected = ({ cell }) => {
    console.debug('cell unselected');
    mouseLeave({ cell });
    store.get().dispatch(CELL_UNSELECTED);
};

const cellDataChanged = ({ cell }) => {
    const selectedRef =
        store.get().state && store.get().state.cell ? store.get().state.cell.ref : null;

    const selectedId = selectedRef
        ? (selectedRef.data && selectedRef.data.id) || selectedRef.id || null
        : null;
    const changedId = cell ? (cell.data && cell.data.id) || cell.id || null : null;
    const shouldRefreshSelection = !!selectedRef && !!changedId && selectedId === changedId;

    if (shouldRefreshSelection) {
        store.get().dispatch(CELL_SELECTED, cell);
    }
    dataChanged.updateStyleAttrs(cell);
    store.get().dispatch(THREATMODEL_MODIFIED);
};

const edgeChangeSource =
    (graph) =>
    ({ edge }) => {
        normalizeFlowEndpoints(graph, edge);
    };

const edgeChangeTarget =
    (graph) =>
    ({ edge }) => {
        normalizeFlowEndpoints(graph, edge);
    };

const listen = (graph) => {
    graph.on('resize', canvasResized);
    graph.on('edge:change:vertices', edgeChangeVertices(graph));
    graph.on('edge:connected', edgeConnected(graph));
    graph.on('edge:dblclick', cellSelected);
    graph.on('edge:move', cellSelected);
    graph.on('cell:mouseleave', mouseLeave);
    graph.on('cell:mouseenter', mouseEnter);
    graph.on('cell:added', cellAdded(graph));
    graph.on('cell:removed', cellDeleted);
    graph.on('cell:change:data', cellDataChanged);
    graph.on('cell:selected', cellSelected(graph));
    graph.on('cell:unselected', cellUnselected);
    graph.on('node:move', cellSelected);
    graph.on('edge:change:source', edgeChangeSource(graph));
    graph.on('edge:change:target', edgeChangeTarget(graph));
};

const removeListeners = (graph) => {
    graph.off('resize', canvasResized);
    graph.off('edge:change:vertices', edgeChangeVertices(graph));
    graph.off('edge:connected', edgeConnected(graph));
    graph.off('edge:dblclick', cellSelected);
    graph.off('edge:move', cellSelected);
    graph.off('cell:mouseleave', mouseLeave);
    graph.off('cell:mouseenter', mouseEnter);
    graph.off('cell:added', cellAdded(graph));
    graph.off('cell:removed', cellDeleted);
    graph.off('cell:change:data', cellDataChanged);
    graph.off('cell:selected', cellSelected(graph));
    graph.off('cell:unselected', cellUnselected);
    graph.off('node:move', cellSelected);
    graph.off('edge:change:source', edgeChangeSource(graph));
    graph.off('edge:change:target', edgeChangeTarget(graph));
};

export default {
    listen,
    removeListeners,
};
