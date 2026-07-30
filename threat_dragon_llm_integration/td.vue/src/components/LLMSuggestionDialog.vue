<template>
    <div>
        <b-modal
            id="threat-edit"
            size="lg"
            ok-variant="primary"
            header-bg-variant="primary"
            header-text-variant="light"
            :title="modalTitle"
            ref="editModal"
        >
            <b-form>
                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="title-group"
                            :label="$t('threats.properties.title')"
                            label-for="title"
                        >
                            <b-form-input
                                id="title"
                                v-model="threat.title"
                                type="text"
                                required
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="threat-type-group"
                            :label="$t('threats.properties.type')"
                            label-for="threat-type"
                        >
                            <b-form-select id="threat-type" v-model="threat.type" :options="types">
                            </b-form-select>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col md="5">
                        <b-form-group
                            id="status-group"
                            class="float-left"
                            :label="$t('threats.properties.status')"
                            label-for="status"
                        >
                            <b-form-radio-group
                                id="status"
                                v-model="threat.status"
                                :options="statuses"
                                buttons
                            ></b-form-radio-group>
                        </b-form-group>
                    </b-col>

                    <b-col md="2">
                        <b-form-group
                            id="score-group"
                            :label="$t('threats.properties.score')"
                            label-for="score"
                        >
                            <b-form-input
                                id="score"
                                v-model="threat.score"
                                type="text"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>

                    <b-col md="5">
                        <b-form-group
                            id="severity-group"
                            class="float-right"
                            :label="$t('threats.properties.severity')"
                            label-for="severity"
                        >
                            <b-form-radio-group
                                id="severity"
                                v-model="threat.severity"
                                :options="priorities"
                                buttons
                            ></b-form-radio-group>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="description-group"
                            :label="$t('threats.properties.description')"
                            label-for="description"
                        >
                            <b-form-textarea id="description" v-model="threat.description" rows="5">
                            </b-form-textarea>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="mitigation-group"
                            :label="$t('threats.properties.mitigation')"
                            label-for="mitigation"
                        >
                            <b-form-textarea id="mitigation" v-model="threat.mitigation" rows="5">
                            </b-form-textarea>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <div>
                    <template v-if="hasLlmRating">
                        LLM Rating:
                        <b-badge :class="llmRatingClass">{{ llmRatingText }}</b-badge>
                    </template>
                    <span :class="{ 'ml-2': hasLlmRating }">LLM Model: {{ llmModelNameText }}</span>
                </div>
            </b-form>

            <template #modal-footer>
                <div class="w-100">
                    <b-button variant="secondary" class="float-left" @click="hideModal()">
                        {{ $t('forms.cancel') }}
                    </b-button>
                    <b-button variant="success" class="float-right" @click="acceptSuggestion()">
                        Accept Suggestion
                    </b-button>
                    <b-button variant="danger" class="float-right mr-2" @click="rejectSuggestion()">
                        Reject Suggestion
                    </b-button>
                </div>
            </template>
        </b-modal>
    </div>
</template>

<script>
import { mapState } from 'vuex';
import { CELL_DATA_UPDATED } from '@/store/actions/cell.js';
import tmActions from '@/store/actions/threatmodel.js';
import dataChanged from '@/service/x6/graph/data-changed.js';
import threatModels from '@/service/threats/models/index.js';
import { v4 as uuidv4 } from 'uuid';
export default {
    name: 'TdThreatSuggest',
    computed: {
        ...mapState({
            cellRef: (state) => state.cell.ref,
            diagram: (state) => state.threatmodel.selectedDiagram,
            modelType: (state) => state.threatmodel.selectedDiagram.diagramType,
            threatTop: (state) => state.threatmodel.data.detail.threatTop,
        }),
        threatTypes() {
            const targetCellRef = this.dialogCellRef || this.cellRef;
            if (!targetCellRef || !this.threat || !this.modelType) return [];
            const res = [];
            const threattypes = threatModels.getThreatTypesByElement(
                this.modelType,
                targetCellRef.data.type
            );
            Object.keys(threattypes).forEach((type) => {
                res.push(this.$t(type));
            }, this);
            return res;
        },
        statuses() {
            return [
                { value: 'NotApplicable', text: this.$t('threats.status.notApplicable') },
                { value: 'Open', text: this.$t('threats.status.open') },
                { value: 'Mitigated', text: this.$t('threats.status.mitigated') },
            ];
        },
        priorities() {
            return [
                { value: 'TBD', text: this.$t('threats.severity.tbd') },
                { value: 'Low', text: this.$t('threats.severity.low') },
                { value: 'Medium', text: this.$t('threats.severity.medium') },
                { value: 'High', text: this.$t('threats.severity.high') },
                { value: 'Critical', text: this.$t('threats.severity.critical') },
            ];
        },
        modalTitle() {
            return this.$t('threats.newThreat') + ' #' + (this.threatTop + 1);
        },
        hasLlmRating() {
            const r =
                this.threat && this.threat.llmRating !== undefined
                    ? this.threat.llmRating
                    : this.threat && this.threat.rating;
            return !(r === null || r === undefined || r === '');
        },
        llmRatingText() {
            const r =
                this.threat && this.threat.llmRating !== undefined
                    ? this.threat.llmRating
                    : this.threat && this.threat.rating;
            if (r === null || r === undefined || r === '') return 'N/A';
            const num = Number(r);
            if (Number.isNaN(num)) return 'N/A';
            return `${(num * 100).toFixed(1)}%`;
        },
        llmRatingClass() {
            const raw =
                this.threat && this.threat.llmRating !== undefined
                    ? this.threat.llmRating
                    : this.threat && this.threat.rating;
            const r = Number(raw || 0);
            if (r >= 0.9) return 'rating-dark-green';
            if (r >= 0.7) return 'rating-light-green';
            if (r >= 0.5) return 'rating-yellow';
            return 'rating-light-red';
        },
        llmModelNameText() {
            const name = this.threat && this.threat.llmModelName;
            return name ? String(name) : 'N/A';
        },
    },
    data() {
        return {
            suggestions: [],
            types: [],
            threat: {},
            index: 0,
            currentSuggestion: null,
            dialogCellRef: null,
            dialogCellId: null,
            dialogCellDataId: null,
        };
    },
    methods: {
        getDialogCellRef() {
            return this.dialogCellRef || this.cellRef || null;
        },
        isSameSuggestion(candidate, selected) {
            if (!candidate || !selected) return false;

            if (selected.id && candidate.id) {
                return candidate.id === selected.id;
            }

            return (
                candidate.title === selected.title &&
                candidate.type === selected.type &&
                candidate.description === selected.description &&
                candidate.mitigation === selected.mitigation
            );
        },
        removeSuggestionFromStores(selectedSuggestion) {
            const targetCellRef = this.getDialogCellRef();
            if (!targetCellRef || !targetCellRef.data || !selectedSuggestion) return;

            const currentSuggestions = Array.isArray(targetCellRef.data.suggestions)
                ? targetCellRef.data.suggestions
                : [];

            const filteredSuggestions = currentSuggestions.filter(
                (candidate) => !this.isSameSuggestion(candidate, selectedSuggestion)
            );

            targetCellRef.data.suggestions = filteredSuggestions;

            try {
                if (this.diagram && Array.isArray(this.diagram.cells)) {
                    const updatedDiagram = Object.assign({}, this.diagram);
                    updatedDiagram.cells = (this.diagram.cells || []).map((cell) => {
                        const matchesSelectedCell =
                            cell.id === this.dialogCellId ||
                            (cell.data &&
                                cell.data.id &&
                                this.dialogCellDataId &&
                                cell.data.id === this.dialogCellDataId);

                        if (!matchesSelectedCell) return cell;

                        const nextCell = Object.assign({}, cell);
                        const cellSuggestions = Array.isArray(nextCell.data?.suggestions)
                            ? nextCell.data.suggestions
                            : [];

                        nextCell.data = Object.assign({}, nextCell.data, {
                            suggestions: cellSuggestions.filter(
                                (candidate) => !this.isSameSuggestion(candidate, selectedSuggestion)
                            ),
                        });

                        return nextCell;
                    });

                    this.$store.dispatch(tmActions.diagramModified, updatedDiagram);
                }
            } catch (err) {
                console.warn('Failed to remove accepted suggestion from diagram JSON', err);
            }
        },
        getAvailableThreatTypes() {
            const targetCellRef = this.getDialogCellRef();
            if (!targetCellRef || !this.modelType) return [];
            const threattypes = threatModels.getThreatTypesByElement(
                this.modelType,
                targetCellRef.data.type
            );
            if (!threattypes) return [];

            return Object.keys(threattypes).map((typeKey) => this.$t(typeKey));
        },
        normalizeSuggestionType(type) {
            if (!type) return '';
            const incoming = String(type).trim();
            if (!incoming) return '';

            const available = this.getAvailableThreatTypes();
            if (available.includes(incoming)) return incoming;

            const translatedIncoming = this.$t(incoming);
            if (available.includes(translatedIncoming)) return translatedIncoming;

            const incomingLower = incoming.toLowerCase();
            const caseInsensitiveMatch = available.find(
                (candidate) => String(candidate).toLowerCase() === incomingLower
            );
            if (caseInsensitiveMatch) return caseInsensitiveMatch;

            return incoming;
        },
        buildSuggestionQueue(selectedSuggestion) {
            const targetCellRef = this.getDialogCellRef();
            const sourceSuggestions =
                targetCellRef && targetCellRef.data && Array.isArray(targetCellRef.data.suggestions)
                    ? targetCellRef.data.suggestions
                    : [];

            if (!sourceSuggestions.length) {
                return selectedSuggestion ? [selectedSuggestion] : [];
            }

            return sourceSuggestions.map((suggestion) => ({
                ...suggestion,
                type: this.normalizeSuggestionType(suggestion.type),
                mitigation: suggestion.mitigation || suggestion.mitigations || '',
            }));
        },
        setCurrentSuggestionAtIndex(index) {
            if (!Array.isArray(this.suggestions) || this.suggestions.length === 0) {
                this.hideModal();
                return;
            }

            const safeIndex = Math.max(0, Math.min(index, this.suggestions.length - 1));
            this.index = safeIndex;
            this.currentSuggestion = { ...this.suggestions[safeIndex] };
            this.threat = { ...this.currentSuggestion };
        },
        advanceAfterDecision() {
            const targetCellRef = this.getDialogCellRef();
            this.suggestions = this.buildSuggestionQueue();

            // Always sync store after suggestion removal, including when queue is now empty.
            if (targetCellRef && targetCellRef.data) {
                this.$store.dispatch(CELL_DATA_UPDATED, targetCellRef.data);
            }

            if (!this.suggestions.length) {
                this.hideModal();
                return;
            }

            // Removing the current item shifts the next item into the same index.
            if (this.index >= this.suggestions.length) {
                this.index = 0;
            }

            this.setCurrentSuggestionAtIndex(this.index);
        },
        showSuggestion(suggestion) {
            if (!suggestion) return;

            const targetCellRef = this.cellRef;
            if (!targetCellRef || !targetCellRef.data) return;
            this.dialogCellRef = targetCellRef;
            this.dialogCellId = targetCellRef.id || null;
            this.dialogCellDataId = targetCellRef.data.id || null;

            this.types = [...this.threatTypes];
            this.suggestions = this.buildSuggestionQueue(suggestion);

            if (!this.suggestions.length) {
                return;
            }

            const selectedIndex = this.suggestions.findIndex((candidate) =>
                this.isSameSuggestion(candidate, suggestion)
            );

            this.setCurrentSuggestionAtIndex(selectedIndex >= 0 ? selectedIndex : 0);

            this.suggestions.forEach((item) => {
                if (item.type && !this.types.includes(item.type)) {
                    this.types.push(item.type);
                }
            });

            this.$refs.editModal.show();
        },
        hideModal() {
            this.threat = {};
            this.suggestions = [];
            this.types = [];
            this.index = 0;
            this.currentSuggestion = null;
            this.dialogCellRef = null;
            this.dialogCellId = null;
            this.dialogCellDataId = null;
            this.$refs.editModal.hide();
        },
        async acceptSuggestion() {
            const confirmed = await this.$bvModal.msgBoxConfirm(
                'Are you sure you want to accept this suggestion?',
                {
                    title: 'Confirm Accept Suggestion',
                    okTitle: 'Accept',
                    cancelTitle: this.$t('forms.cancel'),
                    okVariant: 'success',
                }
            );

            if (!confirmed) {
                return;
            }

            const targetCellRef = this.getDialogCellRef();
            if (!targetCellRef || !targetCellRef.data) return;
            const objRef = targetCellRef.data;
            const selectedSuggestion = this.currentSuggestion
                ? { ...this.currentSuggestion }
                : { ...this.threat };
            this.threat.number = this.threatTop + 1;
            this.threat.id = uuidv4();
            if (!objRef.threatFrequency) {
                const tmpfreq = threatModels.getFrequencyMapByElement(
                    this.threat.modelType,
                    targetCellRef.data.type
                );
                if (tmpfreq !== null) objRef.threatFrequency = tmpfreq;
            }
            if (objRef.threatFrequency) {
                Object.keys(objRef.threatFrequency).forEach((k) => {
                    if (
                        this.$t(`threats.model.${this.modelType.toLowerCase()}.${k}`) ===
                            this.threat.type &&
                        this.threatTypes.includes(this.threat.type)
                    )
                        objRef.threatFrequency[k]++;
                });
            }
            this.threat.new = false;
            targetCellRef.data.threats.push(this.threat);
            this.removeSuggestionFromStores(selectedSuggestion);
            targetCellRef.data.hasOpenThreats = targetCellRef.data.threats.length > 0;
            this.$store.dispatch(tmActions.update, { threatTop: this.threatTop + 1 });
            this.$store.dispatch(tmActions.modified);
            dataChanged.updateStyleAttrs(targetCellRef);
            this.advanceAfterDecision();
        },
        async rejectSuggestion() {
            const confirmed = await this.$bvModal.msgBoxConfirm(
                'Are you sure you want to reject this suggestion?',
                {
                    title: 'Confirm Reject Suggestion',
                    okTitle: 'Reject',
                    cancelTitle: this.$t('forms.cancel'),
                    okVariant: 'danger',
                }
            );

            if (!confirmed) {
                return;
            }

            const selectedSuggestion = this.currentSuggestion
                ? { ...this.currentSuggestion }
                : { ...this.threat };
            this.removeSuggestionFromStores(selectedSuggestion);
            this.$store.dispatch(tmActions.modified);
            this.advanceAfterDecision();
        },
    },
};
</script>

<style lang="scss" scoped>
.rating-dark-green {
    background-color: #006400;
    color: #ffffff;
}
.rating-light-green {
    background-color: #8bc34a;
    color: #000000;
}
.rating-yellow {
    background-color: #ffd54f;
    color: #000000;
}
.rating-light-red {
    background-color: #ffcdd2;
    color: #000000;
}
</style>
