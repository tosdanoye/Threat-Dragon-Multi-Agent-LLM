import Vue from 'vue';
import {
    CELL_DATA_UPDATED,
    CELL_SELECTED,
    CELL_UNSELECTED,
} from '../actions/cell.js';

export const clearState = (state) => {
    state.ref = null;
    state.threats = [];
    state.suggestions = [];
};

const state = {
    ref: null,
    threats: [],
    suggestions: [],
};

const actions = {
    [CELL_SELECTED]: ({ commit }, ref) => commit(CELL_SELECTED, ref),
    [CELL_UNSELECTED]: ({ commit }) => commit(CELL_UNSELECTED),
    [CELL_DATA_UPDATED]: ({ commit }, data) => commit(CELL_DATA_UPDATED, data),
};

const mutations = {
    [CELL_SELECTED]: (state, ref) => {
        state.ref = ref;
        state.threats.splice(0);
        state.suggestions.splice(0);

        if (state.ref && state.ref.data && state.ref.data.threats) {
            state.ref.data.threats.forEach((threat, idx) =>
                Vue.set(state.threats, idx, threat)
            );
        }
        if (
            state.ref &&
            state.ref.data &&
            Array.isArray(state.ref.data.suggestions)
        ) {
            state.ref.data.suggestions.forEach((suggestion, idx) =>
                Vue.set(state.suggestions, idx, suggestion)
            );
        }
    },
    [CELL_UNSELECTED]: (state) => clearState(state),
    [CELL_DATA_UPDATED]: (state, data) => {
        if (!state.ref || !state.ref.setData) {
            return;
        }

        const isSameDataObject = data === state.ref.data;
        const selectedDataId =
            state.ref.data && state.ref.data.id ? state.ref.data.id : null;
        const incomingDataId = data && data.id ? data.id : null;
        const hasComparableIds = !!selectedDataId && !!incomingDataId;

        if (!isSameDataObject && !hasComparableIds) {
            return;
        }

        if (hasComparableIds && selectedDataId !== incomingDataId) {
            return;
        }

        state.ref.setData(data);

        if (data.threats) {
            state.threats.splice(0);
            data.threats.forEach((threat, idx) =>
                Vue.set(state.threats, idx, threat)
            );
        }

        if (Array.isArray(data.suggestions)) {
            state.suggestions.splice(0);
            data.suggestions.forEach((suggestion, idx) =>
                Vue.set(state.suggestions, idx, suggestion)
            );
        } else {
            state.suggestions.splice(0);
        }
    },
};

const getters = {};

export default {
    state,
    actions,
    mutations,
    getters,
};
