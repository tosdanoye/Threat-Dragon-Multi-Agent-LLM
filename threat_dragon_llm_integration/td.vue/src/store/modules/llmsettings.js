import Vue from 'vue';
import {
    LLM_SETTINGS_SET,
    LLM_SETTINGS_ADD_MODEL,
    LLM_SETTINGS_CLEAR,
} from '../actions/llmsettings.js';

const state = {
    // keep as an object for future settings
    models: [],
    council: [],
    basicModel: null,
    useJsonPrompt: false,
    useRoles: false,
    useRolesFor: 'making_and_rating',
};

const actions = {
    [LLM_SETTINGS_SET]: ({ commit }, settings) =>
        commit(LLM_SETTINGS_SET, settings),
    [LLM_SETTINGS_ADD_MODEL]: ({ commit }, modelObj) =>
        commit(LLM_SETTINGS_ADD_MODEL, modelObj),
    [LLM_SETTINGS_CLEAR]: ({ commit }) => commit(LLM_SETTINGS_CLEAR),
};

const mutations = {
    [LLM_SETTINGS_SET]: (state, settings) => {
        // Replace the entire settings object held in this module's state.
        // We remove existing keys and set the incoming keys reactively so
        // future additions to the settings object are fully replaced on import.
        if (!settings || typeof settings !== 'object') return;
        // Remove all existing top-level keys from state
        Object.keys(state).forEach((k) => {
            // Use Vue.delete to keep reactivity when removing keys
            if (Object.prototype.hasOwnProperty.call(state, k))
                Vue.delete(state, k);
        });
        // Set incoming keys onto state reactively
        Object.keys(settings).forEach((k) => Vue.set(state, k, settings[k]));
        // Keep default settings shape stable for callers.
        if (!Array.isArray(state.models)) Vue.set(state, 'models', []);
        if (!Array.isArray(state.council)) Vue.set(state, 'council', []);
        if (!state.basicModel || typeof state.basicModel !== 'object') {
            Vue.set(state, 'basicModel', null);
        }
        if (typeof state.useJsonPrompt !== 'boolean') {
            Vue.set(state, 'useJsonPrompt', false);
        }
        if (typeof state.useRoles !== 'boolean') {
            Vue.set(state, 'useRoles', false);
        }
        if (typeof state.useRolesFor !== 'string') {
            Vue.set(state, 'useRolesFor', 'making_and_rating');
        }
    },
    [LLM_SETTINGS_ADD_MODEL]: (state, modelObj) => {
        if (!modelObj) return;
        // Ensure models exists and is an array before adding
        if (!Array.isArray(state.models)) Vue.set(state, 'models', []);
        const nextIdx = state.models.length;
        Vue.set(state.models, nextIdx, modelObj);
    },
    [LLM_SETTINGS_CLEAR]: (state) => {
        // Reset to empty settings arrays
        if (Array.isArray(state.models)) {
            state.models.splice(0);
        } else {
            Vue.set(state, 'models', []);
        }
        if (Array.isArray(state.council)) {
            state.council.splice(0);
        } else {
            Vue.set(state, 'council', []);
        }
        Vue.set(state, 'basicModel', null);
        Vue.set(state, 'useJsonPrompt', false);
        Vue.set(state, 'useRoles', false);
        Vue.set(state, 'useRolesFor', 'making_and_rating');
    },
};

const getters = {};

export default {
    state,
    actions,
    mutations,
    getters,
};
