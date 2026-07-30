<template>
    <div class="td-graph-llm-suggestions-container">
        <b-modal
            ref="generateSuggestionsConfirmModal"
            title="You are about to generate LLM suggestions"
            size="xl"
            @hidden="onGenerateSuggestionsConfirmHidden"
            hide-header-close
        >
            <p class="td-graph-confirmation-description">
                Below is the diagram context that will be sent as part of the prompt. Please review
                it before submitting to make sure the included information is correct.
            </p>
            <pre class="td-graph-prompt-preview">{{ confirmationPromptPreview }}</pre>

            <template #modal-footer>
                <div class="w-100 d-flex justify-content-end">
                    <b-button variant="secondary" class="mr-2" @click="cancelGenerateSuggestions">
                        Cancel
                    </b-button>
                    <b-button variant="primary" @click="confirmGenerateSuggestions">
                        Generate suggestions
                    </b-button>
                </div>
            </template>
        </b-modal>

        <div class="td-graph-new-llm-suggestions-container">
            <button
                :disabled="
                    (disableNewThreat && !canGenerateWithoutSelection) ||
                    isGeneratingSuggestions ||
                    (!canGenerateWithoutSelection && !selectedCellRef)
                "
                v-if="canGenerateWithoutSelection || !!selectedCellRef"
                @click="addSuggestions()"
                class="td-graph-add-llm-suggestions-btn"
            >
                <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                Generate LLM suggestions
            </button>
            <span v-if="isGeneratingSuggestions" class="td-graph-suggestions-generating-text">
                {{ generationStatusText }}
            </span>
            <span
                v-else-if="modelConfigurationStatusText"
                class="td-graph-suggestions-generating-text"
            >
                {{ modelConfigurationStatusText }}
            </span>
        </div>
        <div v-if="!!selectedCellRef">
            <div class="td-graph-threats-grid">
                <div
                    class="td-graph-threat-item"
                    v-for="(suggestion, idx) in suggestions || []"
                    :key="idx"
                >
                    <td-graph-suggestions
                        :suggestion="suggestion"
                        :status="suggestion.status"
                        :severity="suggestion.severity"
                        :description="suggestion.description"
                        :title="suggestion.title"
                        :type="suggestion.type"
                        :mitigation="suggestion.mitigation"
                        :modelType="suggestion.modelType"
                        :number="suggestion.number"
                        :llmRating="suggestion.llmRating"
                        :llmModelName="suggestion.llmModelName"
                        @suggestionSelected="suggestionSelected"
                    />
                </div>
            </div>
        </div>
        <div v-if="(!selectedCellRef || !selectedCellRef.data) && !canGenerateWithoutSelection">
            Select an element on the graph to add suggestions
        </div>
    </div>
</template>

<style lang="scss" scoped>
.td-graph-llm-suggestions-container {
    padding: 16px;
}

.td-graph-confirmation-description {
    color: #444444;
    font-size: 14px;
    margin-bottom: 12px;
}

.td-graph-prompt-preview {
    max-height: 420px;
    overflow: auto;
    padding: 12px;
    border: 1px solid #dddddd;
    border-radius: 4px;
    background-color: #f8f9fa;
    font-size: 12px;
    line-height: 1.4;
    white-space: pre-wrap;
}

.td-graph-add-llm-suggestions-btn {
    border: none;
    background-color: $orange;
    color: #ffffff;
    font-size: 13px;
    width: fit-content;
    display: flex;
    justify-content: center;
    align-items: center;
    margin-bottom: 16px;
    border-radius: 4px;
    padding: 8px 6px;
    gap: 4px;
}

.td-graph-suggestions-generating-text {
    color: #666666;
    font-size: 13px;
    display: flex;
    align-items: center;
    margin-bottom: 16px;
}

.td-graph-threats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    min-width: 0;
}

.td-graph-threat-item {
    width: 100%;
    min-width: 0;
    overflow: hidden;
}
</style>

<script>
import { mapState } from 'vuex';
import httpClient from '@/service/httpClient.js';
import graphFactory from '@/service/x6/graph/graph.js';

import { CELL_DATA_UPDATED } from '@/store/actions/cell.js';
import tmActions from '@/store/actions/threatmodel.js';
import TdGraphSuggestions from '@/components/GraphSuggestions.vue';

import { buildPromptFromDiagram } from '@/service/llmSuggestions/llmInitialPromptGeneration.js';
import {
    allowedThreatTypesForDiagram,
    allowedThreatTypesForElement,
    resolveElementClassificationFromCell,
} from '@/service/llmSuggestions/threatTypeMapping.js';

export default {
    name: 'GraphSuggestionsTab',
    components: {
        TdGraphSuggestions,
    },
    props: {
        suggestions: {
            type: Array,
            default: () => [],
        },
        disableNewThreat: {
            type: Boolean,
            required: true,
        },
        llmSuggestionsMode: {
            type: String,
            required: true,
        },
    },
    data() {
        return {
            isGeneratingSuggestions: false,
            activeSuggestionRequest: null,
            confirmationPromptPreview: '',
            confirmGenerationResolver: null,
        };
    },
    computed: {
        ...mapState({
            selectedCellRef: (state) => state.cell.ref,
            diagram: (state) => state.threatmodel.selectedDiagram,
            councilMembers: (state) => (state.llmsettings && state.llmsettings.council) || [],
            basicModel: (state) => (state.llmsettings && state.llmsettings.basicModel) || null,
            useJsonPrompt: (state) =>
                (state.llmsettings && state.llmsettings.useJsonPrompt) || false,
            useRoles: (state) => (state.llmsettings && state.llmsettings.useRoles) || false,
            useRolesFor: (state) =>
                (state.llmsettings && state.llmsettings.useRolesFor) || 'making_and_rating',
        }),
        generationStatusText() {
            if (!this.isGeneratingSuggestions || !this.activeSuggestionRequest) {
                return '';
            }

            if (this.activeSuggestionRequest.promptTarget === 'single') {
                return `Suggestions are currently being generated for ${this.activeSuggestionRequest.elementName}`;
            }

            return 'Suggestions are currently being generated';
        },
        isBasicMode() {
            return (
                this.llmSuggestionsMode === 'basic_full' ||
                this.llmSuggestionsMode === 'basic_single'
            );
        },
        canGenerateWithoutSelection() {
            return (
                this.llmSuggestionsMode === 'basic_full' ||
                this.llmSuggestionsMode === 'llm_council_full'
            );
        },
        hasModelConfiguredForCurrentMode() {
            if (this.isBasicMode) {
                return !!this.basicModel && typeof this.basicModel === 'object';
            }

            return Array.isArray(this.councilMembers) && this.councilMembers.length > 0;
        },
        modelConfigurationStatusText() {
            const canShowModelStatus = !!this.selectedCellRef || this.canGenerateWithoutSelection;
            if (!canShowModelStatus || this.hasModelConfiguredForCurrentMode) {
                return '';
            }

            return 'No model configured. Go to LLM Settings to configure a model.';
        },
    },
    methods: {
        getLiveModel(fallbackCellRef = null) {
            const ref = fallbackCellRef || this.selectedCellRef;
            if (ref && ref.model) return ref.model;

            // Full-diagram generation can start with no selected cell.
            // In that case, use the active edit graph so we still update live cell data.
            if (graphFactory && typeof graphFactory.getActiveEditGraph === 'function') {
                return graphFactory.getActiveEditGraph() || null;
            }

            return null;
        },
        getCurrentDiagramSnapshot(fallbackCellRef = null) {
            const base = this.diagram ? JSON.parse(JSON.stringify(this.diagram)) : {};

            const model = this.getLiveModel(fallbackCellRef);

            try {
                if (model && typeof model.toJSON === 'function') {
                    const serialized = model.toJSON();

                    if (Array.isArray(serialized && serialized.cells)) {
                        base.cells = serialized.cells;
                    } else if (Array.isArray(serialized)) {
                        base.cells = serialized;
                    }
                } else if (model && typeof model.getCells === 'function') {
                    base.cells = model
                        .getCells()
                        .map((cell) => (typeof cell.toJSON === 'function' ? cell.toJSON() : cell));
                }
            } catch (e) {
                console.warn('Failed to build live diagram snapshot from graph model', e);
            }

            if (!Array.isArray(base.cells)) {
                base.cells = Array.isArray(this.diagram && this.diagram.cells)
                    ? JSON.parse(JSON.stringify(this.diagram.cells))
                    : [];
            }

            return base;
        },
        getCellIdentifier(cell) {
            if (!cell) return null;
            if (cell.data && cell.data.id) return cell.data.id;
            return cell.id || null;
        },
        normalizeComponentIdentifier(value) {
            return String(value || '')
                .trim()
                .replace(/^['"`]+|['"`]+$/g, '')
                .replace(/^component\s*:\s*/i, '')
                .replace(/\s*\((actor|process|store|external)\)\s*$/i, '')
                .replace(/\s+/g, ' ')
                .toLowerCase();
        },
        isComponentCell(cell) {
            const shape = cell && cell.shape;
            return shape === 'actor' || shape === 'process' || shape === 'store';
        },
        getCellName(cell) {
            return (
                (cell && cell.data && cell.data.name) ||
                (cell && cell.attrs && cell.attrs.text && cell.attrs.text.text) ||
                (cell && cell.attrs && cell.attrs.label && cell.attrs.label.text) ||
                ''
            );
        },
        normalizeSuggestionRecord(suggestion, fallbackModelType) {
            const mitigation =
                (suggestion && (suggestion.mitigation || suggestion.mitigations)) || '';
            return {
                ...suggestion,
                modelType: fallbackModelType || (suggestion && suggestion.modelType) || '',
                status: 'Open',
                mitigation,
                llmRating:
                    suggestion && suggestion.llmRating !== undefined
                        ? suggestion.llmRating
                        : suggestion && suggestion.rating !== undefined
                        ? suggestion.rating
                        : null,
                llmModelName:
                    (suggestion && suggestion.llmModelName) ||
                    (suggestion && suggestion.modelName) ||
                    '',
            };
        },
        getSuggestionMergeKey(suggestion) {
            const safe = suggestion || {};
            return [
                String(safe.title || '')
                    .trim()
                    .toLowerCase(),
                String(safe.type || '')
                    .trim()
                    .toLowerCase(),
                String(safe.description || '')
                    .trim()
                    .toLowerCase(),
                String(safe.mitigation || '')
                    .trim()
                    .toLowerCase(),
                String(safe.severity || '')
                    .trim()
                    .toLowerCase(),
            ].join('|');
        },
        mergeSuggestionLists(existing, incoming) {
            const base = Array.isArray(existing) ? existing : [];
            const additions = Array.isArray(incoming) ? incoming : [];

            const seen = new Set(base.map((s) => this.getSuggestionMergeKey(s)));
            const merged = [...base];
            for (const suggestion of additions) {
                const key = this.getSuggestionMergeKey(suggestion);
                if (seen.has(key)) continue;
                merged.push(suggestion);
                seen.add(key);
            }

            return merged;
        },
        collectExistingThreatsForRequest(promptTarget, targetCellRef, diagramSnapshot = null) {
            const sourceDiagram = diagramSnapshot || this.getCurrentDiagramSnapshot(targetCellRef);

            if (!sourceDiagram || !Array.isArray(sourceDiagram.cells)) {
                return [];
            }

            if (promptTarget !== 'diagram') {
                return targetCellRef &&
                    targetCellRef.data &&
                    Array.isArray(targetCellRef.data.threats)
                    ? targetCellRef.data.threats
                    : [];
            }

            const existingThreats = [];
            for (const cell of sourceDiagram.cells) {
                if (!this.isComponentCell(cell)) continue;
                const threats =
                    cell && cell.data && Array.isArray(cell.data.threats) ? cell.data.threats : [];
                const component = this.getCellName(cell) || cell.id || '';
                for (const threat of threats) {
                    existingThreats.push({
                        ...threat,
                        component,
                    });
                }
            }

            return existingThreats;
        },
        applySuggestionsToTargetCell(suggestions, targetCellRef, targetCellId) {
            if (!targetCellId) return;

            const liveCell = this.getLiveCellById(targetCellId, targetCellRef);
            const liveData =
                liveCell && typeof liveCell.getData === 'function'
                    ? liveCell.getData() || {}
                    : targetCellRef && targetCellRef.data
                    ? targetCellRef.data
                    : {};

            const existingSuggestions = Array.isArray(liveData.suggestions)
                ? liveData.suggestions
                : [];
            const mergedSuggestions = this.mergeSuggestionLists(existingSuggestions, suggestions);

            if (liveCell && typeof liveCell.setData === 'function') {
                liveCell.setData(
                    Object.assign({}, liveData, {
                        suggestions: mergedSuggestions,
                    })
                );
            }

            const selectedCellId = this.getCellIdentifier(this.selectedCellRef);
            if (selectedCellId && selectedCellId === targetCellId) {
                const selectedData =
                    this.selectedCellRef && typeof this.selectedCellRef.getData === 'function'
                        ? this.selectedCellRef.getData() || {}
                        : Object.assign({}, liveData, {
                              suggestions: mergedSuggestions,
                          });
                this.$store.dispatch(CELL_DATA_UPDATED, selectedData);
            }
            this.$store.dispatch(tmActions.modified);

            try {
                const liveDiagram = this.getCurrentDiagramSnapshot(targetCellRef);

                if (liveDiagram && Array.isArray(liveDiagram.cells)) {
                    const updated = Object.assign({}, liveDiagram);
                    updated.cells = (liveDiagram.cells || []).map((c) => {
                        const matchesId =
                            c.id === targetCellId ||
                            (c.data && c.data.id && c.data.id === targetCellId);

                        if (matchesId) {
                            const nc = Object.assign({}, c);
                            const existingCellSuggestions =
                                nc.data && Array.isArray(nc.data.suggestions)
                                    ? nc.data.suggestions
                                    : [];
                            nc.data = Object.assign({}, nc.data, {
                                suggestions: this.mergeSuggestionLists(
                                    existingCellSuggestions,
                                    suggestions
                                ),
                            });
                            return nc;
                        }

                        return c;
                    });

                    this.$store.dispatch(tmActions.diagramModified, updated);
                }
            } catch (e) {
                console.warn('Failed to update target diagram cell with suggestions', e);
            }
        },
        resolveComponentCellBySuggestion(componentValue, diagramSnapshot = null) {
            const sourceDiagram = diagramSnapshot || this.getCurrentDiagramSnapshot();

            if (!componentValue || !sourceDiagram || !Array.isArray(sourceDiagram.cells))
                return null;

            const normalized = this.normalizeComponentIdentifier(componentValue);
            if (!normalized) return null;

            const components = sourceDiagram.cells.filter((c) => this.isComponentCell(c));
            const byId = components.find(
                (c) => this.normalizeComponentIdentifier(c.id || '') === normalized
            );
            if (byId) return byId;

            const byName =
                components.find(
                    (c) =>
                        this.normalizeComponentIdentifier(this.getCellName(c) || '') === normalized
                ) || null;
            if (byName) return byName;

            const partialMatches = components.filter((c) => {
                const name = this.normalizeComponentIdentifier(this.getCellName(c) || '');
                return name && (name.includes(normalized) || normalized.includes(name));
            });

            return partialMatches.length === 1 ? partialMatches[0] : null;
        },
        getLiveCellById(cellId, fallbackCellRef = null) {
            if (!cellId) return null;

            const model = this.getLiveModel(fallbackCellRef);
            if (!model) return null;

            if (model && typeof model.getCell === 'function') {
                return model.getCell(cellId) || null;
            }
            if (model && typeof model.getCellById === 'function') {
                return model.getCellById(cellId) || null;
            }
            if (model && model.collection && typeof model.collection.get === 'function') {
                return model.collection.get(cellId) || null;
            }

            return null;
        },
        applyFullDiagramSuggestionsToComponents(suggestions, requestCellRef) {
            const liveDiagram = this.getCurrentDiagramSnapshot(requestCellRef);

            if (!liveDiagram || !Array.isArray(liveDiagram.cells)) {
                return;
            }

            const bucketByCellId = new Map();
            for (const suggestion of suggestions) {
                const targetCell = this.resolveComponentCellBySuggestion(
                    suggestion.component,
                    liveDiagram
                );
                if (!targetCell) continue;
                const current = bucketByCellId.get(targetCell.id) || [];
                current.push(suggestion);
                bucketByCellId.set(targetCell.id, current);
            }

            for (const cell of liveDiagram.cells) {
                if (!this.isComponentCell(cell)) continue;
                const nextSuggestions = bucketByCellId.get(cell.id) || [];
                const liveCell = this.getLiveCellById(cell.id, requestCellRef);
                if (!liveCell || typeof liveCell.setData !== 'function') continue;

                const existingData =
                    typeof liveCell.getData === 'function'
                        ? liveCell.getData() || {}
                        : liveCell.data || {};

                const existingLiveSuggestions = Array.isArray(existingData.suggestions)
                    ? existingData.suggestions
                    : [];

                liveCell.setData(
                    Object.assign({}, existingData, {
                        suggestions: this.mergeSuggestionLists(
                            existingLiveSuggestions,
                            nextSuggestions
                        ),
                    })
                );
            }

            const updated = Object.assign({}, liveDiagram);
            updated.cells = (liveDiagram.cells || []).map((cell) => {
                if (!this.isComponentCell(cell)) return cell;

                const nextCell = Object.assign({}, cell);
                const nextSuggestions = bucketByCellId.get(cell.id) || [];
                const existingCellSuggestions =
                    nextCell.data && Array.isArray(nextCell.data.suggestions)
                        ? nextCell.data.suggestions
                        : [];

                nextCell.data = Object.assign({}, nextCell.data, {
                    suggestions: this.mergeSuggestionLists(
                        existingCellSuggestions,
                        nextSuggestions
                    ),
                });

                return nextCell;
            });

            this.$store.dispatch(tmActions.diagramModified, updated);
            this.$store.dispatch(tmActions.diagramSelected, updated);

            if (this.selectedCellRef && typeof this.selectedCellRef.getData === 'function') {
                this.$store.dispatch(CELL_DATA_UPDATED, this.selectedCellRef.getData() || {});
            }

            this.$store.dispatch(tmActions.modified);
        },
        suggestionSelected(suggestion, state) {
            this.$emit('suggestionSelected', suggestion, state);
        },
        extractContextForConfirmation(prompt) {
            if (!prompt) return '';

            let value = String(prompt).replace(/\r\n/g, '\n');

            value = value.replace(/^\s*\*\*Task\.\*\*[\s\S]*?(?:\n\s*\n|$)/i, '');

            const outputGuidanceMatch = value.match(/\*\*Output guidance\.\*\*/i);
            if (outputGuidanceMatch && outputGuidanceMatch.index !== undefined) {
                value = value.slice(0, outputGuidanceMatch.index);
            }

            const cleaned = value.trim();
            return cleaned || '(No context available for preview.)';
        },
        openGenerateSuggestionsConfirm(prompt) {
            this.confirmationPromptPreview = this.extractContextForConfirmation(prompt);

            return new Promise((resolve) => {
                this.confirmGenerationResolver = resolve;
                this.$refs.generateSuggestionsConfirmModal.show();
            });
        },
        resolveGenerateSuggestionsConfirm(confirmed) {
            if (this.confirmGenerationResolver) {
                this.confirmGenerationResolver(confirmed);
                this.confirmGenerationResolver = null;
            }
            this.$refs.generateSuggestionsConfirmModal.hide();
        },
        confirmGenerateSuggestions() {
            this.resolveGenerateSuggestionsConfirm(true);
        },
        cancelGenerateSuggestions() {
            this.resolveGenerateSuggestionsConfirm(false);
        },
        onGenerateSuggestionsConfirmHidden() {
            if (this.confirmGenerationResolver) {
                this.confirmGenerationResolver(false);
                this.confirmGenerationResolver = null;
            }
        },
        async addSuggestions() {
            if (this.isGeneratingSuggestions) {
                return;
            }

            const promptTarget =
                this.llmSuggestionsMode && this.llmSuggestionsMode.includes('_full')
                    ? 'diagram'
                    : 'single';

            if (promptTarget === 'single' && !this.selectedCellRef) {
                if (this.$toast) {
                    this.$toast.warning('Please select an element first.');
                }
                return;
            }

            const isBasicMode =
                this.llmSuggestionsMode === 'basic_full' ||
                this.llmSuggestionsMode === 'basic_single';
            const council = Array.isArray(this.councilMembers) ? this.councilMembers : [];
            let requestCouncil = council;

            if (isBasicMode) {
                if (!this.basicModel || typeof this.basicModel !== 'object') {
                    if (this.$toast) {
                        this.$toast.warning(
                            'Basic mode requires a selected model. Please select one in LLM Settings.'
                        );
                    }
                    return;
                }
                requestCouncil = [this.basicModel];
            }

            if (requestCouncil.length === 0) {
                if (this.$toast)
                    this.$toast.warning('Please check LLM settings: council mode and members');
                return;
            }

            const requestCellRef = this.selectedCellRef || null;
            const requestDiagram = this.getCurrentDiagramSnapshot(requestCellRef);

            if (!requestDiagram || !Array.isArray(requestDiagram.cells)) {
                throw new Error('diagram is missing or does not contain cells[]');
            }

            const requestCellId = this.getCellIdentifier(requestCellRef);
            const requestCellName =
                this.getCellName(requestCellRef) ||
                requestCellId ||
                (promptTarget === 'diagram' ? 'diagram' : 'selected element');

            const prompt = buildPromptFromDiagram(requestDiagram, requestCellRef, promptTarget, {
                useJsonPrompt: this.useJsonPrompt,
            });

            const confirmed = await this.openGenerateSuggestionsConfirm(prompt);
            if (!confirmed) {
                return;
            }

            this.activeSuggestionRequest = {
                promptTarget,
                cellId: requestCellId,
                elementName: requestCellName,
            };
            this.isGeneratingSuggestions = true;

            try {
                const client = httpClient.get();
                const selectedElementClassification =
                    promptTarget === 'diagram'
                        ? null
                        : resolveElementClassificationFromCell(requestCellRef);

                let allowedThreatTypes = [];
                if (requestDiagram && requestDiagram.diagramType) {
                    if (promptTarget === 'diagram') {
                        allowedThreatTypes = allowedThreatTypesForDiagram(
                            requestDiagram.diagramType
                        );
                    } else {
                        allowedThreatTypes = allowedThreatTypesForElement(
                            requestDiagram.diagramType,
                            selectedElementClassification
                        );
                    }
                }

                const payload = {
                    threats: this.collectExistingThreatsForRequest(
                        promptTarget,
                        requestCellRef,
                        requestDiagram
                    ),
                    cellId: requestCellId,
                    prompt,
                    council: requestCouncil,
                    llmSuggestionsMode: this.llmSuggestionsMode,
                    allowedThreatTypes,
                    diagramType:
                        requestDiagram && requestDiagram.diagramType
                            ? requestDiagram.diagramType
                            : null,
                };

                if (!this.isBasicMode) {
                    payload.useRoles = this.useRoles;
                    payload.useRolesFor = this.useRolesFor;
                }

                const resp = await client.post('/api/llm/suggestions', payload, {
                    disableGlobalLoader: true,
                });
                const message =
                    resp?.data?.message || resp?.data?.data?.message || 'No message from server';
                if (this.$toast && message) {
                    this.$toast.success(message);
                }

                const suggestions =
                    resp?.data?.suggestions || resp?.data?.data?.suggestions || null;
                if (Array.isArray(suggestions)) {
                    const fallbackModelType =
                        requestDiagram && requestDiagram.diagramType
                            ? requestDiagram.diagramType
                            : '';
                    const normalized = suggestions.map((s) =>
                        this.normalizeSuggestionRecord(s, fallbackModelType)
                    );

                    if (promptTarget === 'diagram') {
                        this.applyFullDiagramSuggestionsToComponents(normalized, requestCellRef);
                    } else {
                        this.applySuggestionsToTargetCell(
                            normalized,
                            requestCellRef,
                            requestCellId
                        );
                    }
                }
            } catch (err) {
                console.error('Error requesting suggestions', err);
                if (this.$toast) this.$toast.error('Failed to get suggestions');
            } finally {
                this.isGeneratingSuggestions = false;
                this.activeSuggestionRequest = null;
            }
        },

        addSuggestionsMock() {
            if (!this.diagram || !Array.isArray(this.diagram.cells)) {
                throw new Error('diagram is missing or does not contain cells[]');
            }
            if (!this.selectedCellRef) {
                throw new Error('No focus component selected (cellRef is null/undefined)');
            }

            const suggestions = [
                {
                    title: 'Data Exposure via Unencrypted Flow',
                    status: 'Open',
                    severity: 'Medium',
                    type: 'Information disclosure',
                    description:
                        "The 'private' network exposure for this flow does not prevent data exposure due to lack of encryption. Assumption: This flow crosses the 'Internet' trust boundary. The Cloud integration communicates with MySQL database over a private network without encryption, exposing sensitive data to interception if network security is compromised.",
                    mitigation:
                        'Implement end-to-end encryption for this specific flow using a secure protocol, and encrypt data in transit using secure protocols to prevent unauthorized access.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.75,
                },
                {
                    title: 'Social Media API Information Disclosure',
                    status: 'Open',
                    severity: 'Medium',
                    type: 'Information disclosure',
                    description:
                        "The 'no' communication encryption status for this flow and the fact that it crosses the 'Internet' trust boundary may expose sensitive information. The 'Cloud integration' component sends data to 'Social networks, Weather data, etc' which crosses the 'Internet' trust boundary. Since no encryption is specified for this flow, it is vulnerable to interception or tampering.",
                    mitigation:
                        'Use HTTPS for this specific API interaction, and enforce secure communication protocols (e.g., HTTPS, TLS) for all outbound flows that cross trust boundaries.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.9,
                },
                {
                    title: 'MySQL Database Access without Authentication',
                    status: 'Open',
                    severity: 'Low',
                    type: 'Information disclosure',
                    description:
                        "This 'private' flow does not prevent information disclosure due to lack of authentication and authorization. The 'Cloud integration' component is a process that communicates with external systems without known authentication or authorization mechanisms.",
                    mitigation:
                        'Implement authentication and authorization mechanisms for this specific database access interface, and implement secure authentication and authorization mechanisms for all interactions with external services.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.35,
                },
                {
                    title: 'Spoofing via Unencrypted Internet Communication',
                    status: 'Open',
                    severity: 'High',
                    type: 'Spoofing',
                    description:
                        "The Cloud integration communicates with Social networks, Weather data, etc. over the Internet with no encryption. An attacker could impersonate the Cloud integration or the external service, leading to unauthorized data interception or manipulation. Assumption: Protocol is insecure. The 'Cloud integration' process communicates with external systems using unknown protocols without encryption, increasing the risk of man-in-the-middle attacks.",
                    mitigation:
                        'Implement TLS/SSL encryption for all Internet-facing communications to prevent spoofing and eavesdropping, and ensure all communication with external systems uses secure protocols such as TLS to prevent tampering.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.8,
                },
                {
                    title: 'Tampering via Unencrypted Data Transfer',
                    status: 'Open',
                    severity: 'High',
                    type: 'Tampering',
                    description:
                        "The Cloud integration sends data to MySQL database over a private network with no encryption. Attackers could modify data in transit, leading to data corruption. Assumption: Protocol is insecure. The 'Cloud integration' receives data from Web site over a private network without encryption, allowing an attacker to spoof the Web site to send malicious data.",
                    mitigation:
                        'Use encrypted protocols (e.g., TLS) for all database communications to prevent tampering, and implement secure authentication mechanisms and encrypt communications to prevent spoofing.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.65,
                },
                {
                    title: 'Cloud integration exposed to unencrypted data transfer',
                    status: 'Open',
                    severity: 'High',
                    type: 'Information disclosure',
                    description:
                        "The 'Cloud integration' process communicates with 'Web site' and 'MySQL database' using unknown protocols with no encryption. This exposes sensitive data to interception, especially since the 'Cloud integration' component is a process that handles data exchange without any encryption in place. Assumption: Data exchanged may include user credentials or personal information.",
                    mitigation:
                        "Implement end-to-end encryption (e.g., TLS) for all communication flows involving the 'Cloud integration' component.",
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.5,
                },
                {
                    title: 'Lack of authentication or authorization in cloud integration',
                    status: 'Open',
                    severity: 'High',
                    type: 'Elevation of privilege',
                    description:
                        "The 'Cloud integration' component is a process that communicates with external systems without known authentication or authorization mechanisms. Since it handles data flows with no encryption or access control, it may be vulnerable to unauthorized access or manipulation. Assumption: The component does not implement secure authentication for incoming or outgoing data.",
                    mitigation:
                        'Implement secure authentication and authorization mechanisms for all interactions with external services.',
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.65,
                },
                {
                    title: 'No input validation in cloud integration',
                    status: 'Open',
                    severity: 'Medium',
                    type: 'Tampering',
                    description:
                        "The 'Cloud integration' component is a process that receives data from 'Web site' and sends data to 'MySQL database'. If input validation is not enforced, it could be vulnerable to injection attacks or malformed data causing system instability. Assumption: The component does not perform input validation on incoming data.",
                    mitigation:
                        "Implement strict input validation and sanitization for all data received by the 'Cloud integration' component.",
                    modelType: 'STRIDE',
                    new: true,
                    number: 0,
                    score: '',
                    rating: 0.55,
                },
            ];

            const prepared = suggestions.map((s, i) => ({
                id: s.id || `mock_${i}_${s.title.replace(/\s+/g, '_')}`,
                ...s,
                mitigation: s.mitigation || s.mitigations || '',
                llmRating: s.llmRating !== undefined ? s.llmRating : s.rating,
                llmModelName: s.llmModelName || 'mock/model',
            }));

            if (this.selectedCellRef && this.selectedCellRef.data) {
                const existingSelectedSuggestions = Array.isArray(
                    this.selectedCellRef.data.suggestions
                )
                    ? this.selectedCellRef.data.suggestions
                    : [];
                this.selectedCellRef.data.suggestions = this.mergeSuggestionLists(
                    existingSelectedSuggestions,
                    prepared
                );
                this.$store.dispatch(CELL_DATA_UPDATED, this.selectedCellRef.data);
                this.$store.dispatch(tmActions.modified);

                try {
                    const liveDiagram = this.getCurrentDiagramSnapshot(this.selectedCellRef);

                    if (liveDiagram && Array.isArray(liveDiagram.cells)) {
                        const updated = Object.assign({}, liveDiagram);
                        updated.cells = (liveDiagram.cells || []).map((c) => {
                            const matchesId =
                                c.id === this.selectedCellRef.id ||
                                (c.data && c.data.id && c.data.id === this.selectedCellRef.data.id);

                            if (matchesId) {
                                const nc = Object.assign({}, c);
                                const existingCellSuggestions =
                                    nc.data && Array.isArray(nc.data.suggestions)
                                        ? nc.data.suggestions
                                        : [];
                                nc.data = Object.assign({}, nc.data, {
                                    suggestions: this.mergeSuggestionLists(
                                        existingCellSuggestions,
                                        prepared
                                    ),
                                });
                                return nc;
                            }

                            return c;
                        });

                        this.$store.dispatch(tmActions.diagramModified, updated);
                    }
                } catch (e) {
                    console.warn('Failed to update selected diagram with mock suggestions', e);
                }
            }
        },
    },
};
</script>
