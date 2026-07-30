/**
 * @name data-changed
 * @description Handles the change:data event to update the UI styles
 */

import store from '@/store/index.js';
import { CELL_DATA_UPDATED } from '@/store/actions/cell.js';
import { THREATMODEL_MODIFIED } from '@/store/actions/threatmodel.js';
import threats from '@/service/threats/index.js';
import defaultProperties from '@/service/entity/default-properties.js';

const styles = {
    default: {
        color: '#333333',
        sourceMarker: 'block',
        strokeDasharray: null,
        strokeWidth: 1.5,
        targetMarker: 'block',
    },
    hasOpenThreats: {
        color: 'red',
        strokeWidth: 2.5,
    },
    outOfScope: {
        strokeDasharray: '4 3',
    },
    trustBoundary: {
        strokeDasharray: '7 5',
        strokeWidth: 3.0,
    },
};

const updateStyleAttrs = (cell) => {
    const cellData = cell.getData();

    // New UI elements will not have any cell data
    if (!cellData) {
        console.debug('No style update for cell');
        return;
    }

    if (cell.data) {
        cell.data.hasOpenThreats = threats.hasOpenThreats(cell.data);
        store.get().dispatch(CELL_DATA_UPDATED, cell.data);
        store.get().dispatch(THREATMODEL_MODIFIED);
    }

    let { color, strokeDasharray, strokeWidth, sourceMarker } = styles.default;

    if (cellData.hasOpenThreats) {
        color = styles.hasOpenThreats.color;
        strokeWidth = styles.hasOpenThreats.strokeWidth;
    }

    if (cellData.outOfScope) {
        strokeDasharray = styles.outOfScope.strokeDasharray;
    }

    if (!cellData.isBidirectional) {
        sourceMarker = '';
    }

    if (cell.updateStyle) {
        console.debug('Update cell style');
        cell.updateStyle(color, strokeDasharray, strokeWidth, sourceMarker);
    }
};

const updateName = (cell) => {
    if (!cell || !cell.setName || !cell.getData) {
        console.warn('No cell found to update name');
    } else {
        cell.setName(cell.getData().name);
    }
};

const inferTypeFromShape = (shape) => {
    switch (shape) {
        case 'actor':
            return 'tm.Actor';
        case 'store':
            return 'tm.Store';
        case 'process':
            return 'tm.Process';
        case 'flow':
            return 'tm.Flow';
        case 'trust-boundary-box':
            return 'tm.BoundaryBox';
        case 'trust-boundary-curve':
        case 'trust-broundary-curve':
            return 'tm.Boundary';
        case 'td-text-block':
            return 'tm.Text';
        default:
            return null;
    }
};

const updateProperties = (cell) => {
    if (!cell) {
        console.warn('No cell found to update properties');
        return;
    }

    const currentData = (cell.getData && cell.getData()) || cell.data || {};
    const type = currentData.type || cell.type || inferTypeFromShape(cell.shape);

    if (!type) {
        console.warn(`Could not determine type for shape ${cell.shape}`);
        return;
    }

    const defaults = defaultProperties.defaultData(type);
    const merged = {
        ...defaults,
        ...currentData,
        type,
    };

    cell.setData(merged);

    if (cell.getData && cell.getData().name && cell.setName) {
        cell.setName(cell.getData().name);
    }

    store.get().dispatch(CELL_DATA_UPDATED, cell.data);
    store.get().dispatch(THREATMODEL_MODIFIED);
};

const setType = (cell) => {
    // fundamentally the shape is the only constant identifier
    switch (cell.shape) {
        case 'actor':
            cell.data.type = 'tm.Actor';
            break;
        case 'store':
            cell.data.type = 'tm.Store';
            break;
        case 'process':
            cell.data.type = 'tm.Process';
            break;
        case 'flow':
            cell.data.type = 'tm.Flow';
            break;
        case 'trust-boundary-box':
            cell.data.type = 'tm.BoundaryBox';
            break;
        case 'trust-boundary-curve':
        case 'trust-broundary-curve':
            cell.data.type = 'tm.Boundary';
            break;
        case 'td-text-block':
            cell.data.type = 'tm.Text';
            break;
        default:
            console.debug('Unrecognized shape');
    }
};

export default {
    updateName,
    updateStyleAttrs,
    updateProperties,
    setType,
};
