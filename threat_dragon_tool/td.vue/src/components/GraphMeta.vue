<template>
    <div>
        <b-row>
            <b-col md="6">
                <b-card :header="`${$t('threatmodel.properties.title')}`">
                    <b-card-body>
                        <td-graph-properties />
                    </b-card-body>
                </b-card>
            </b-col>
            <b-col md="6">
                <b-card header-tag="header">
                    <template #header>
                        {{ $t('threatmodel.threats') }}
                        <b-btn
                            :disabled="disableNewThreat" 
                            @click="newThreat()"
                            v-if="!!cellRef"
                            variant="primary"
                            size="sm"
                            class="float-right"
                        >
                            <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                            {{ $t('threats.newThreat') }}
                        </b-btn>
                    </template>
                    <b-card-body>
                        <b-card-text v-if="!!cellRef">
                            <b-row>
                                <b-col
                                    md="4"
                                    v-for="(threat, idx) in threats || []"
                                    :key="idx"
                                >
                                    <td-graph-threats
                                        :id="threat.id"
                                        :status="threat.status"
                                        :severity="threat.severity"
                                        :description="threat.description"
                                        :title="threat.title"
                                        :type="threat.type"
                                        :mitigation="threat.mitigation"
                                        :modelType="threat.modelType"
                                        :number=threat.number
                                        @threatSelected="threatSelected" />
                                </b-col>
                            </b-row>
                        </b-card-text>
                        <b-card-text
                            v-if="!cellRef || !cellRef.data">
                            {{ $t('threats.emptyThreat') }}
                        </b-card-text>
                    </b-card-body>
                </b-card>
                <a href="javascript:void(0)"
                    v-if="!disableNewThreat"
                    @click="AddThreatByType()"
                    class="new-threat-by-type m-2"
                >
                        <font-awesome-icon icon="plus"></font-awesome-icon>
                        {{ $t('threats.newThreatByType') }}
                </a>
                <a href="javascript:void(0)"
                    v-if="!disableNewThreat"
                    @click="AddThreatByContext()"
                    class="new-threat-by-type m-2"
                >
                        <font-awesome-icon icon="plus"></font-awesome-icon>
                        {{ $t('threats.newThreatByContext') }}
                </a>
            </b-col>
        </b-row>
        <b-row>
            <b-col md="6" mt="4">
                <b-card header-tag="header">
                    <template #header>
                        Suggestions
                        <b-btn
                            :disabled="disableNewThreat" 
                            @click="addSuggestionsClick()"
                            v-if="!!cellRef"
                            variant="primary"
                            size="sm"
                            class="float-right"
                        >
                            <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                            Add suggestions
                        </b-btn>
                    </template>
                    <b-card-body>
                        <b-card-text v-if="!!cellRef && suggestions && suggestions.length">
                            <b-row>
                                <b-col md="4" v-for="(suggestion, idx) in suggestions" :key="idx">
                                    <td-graph-threats
                                        :id="suggestion.id"
                                        :status="suggestion.status"
                                        :severity="suggestion.severity || 'TBD'"
                                        :description="suggestion.description"
                                        :title="suggestion.title"
                                        :type="suggestion.type"
                                        :mitigation="suggestion.mitigation"
                                        :modelType="suggestion.modelType"
                                        :number="suggestion.number"
                                        @threatSelected="threatSelected" />
                                </b-col>
                            </b-row>
                        </b-card-text>
                        <b-card-text v-else>
                            no suggestions
                        </b-card-text>
                    </b-card-body>
                </b-card>
            </b-col>
        </b-row>    
    </div>
</template>

<style lang="scss" scoped>
.new-threat-by-type {
    color: $orange;
    font-size: 16px;
    padding: 15px;
}
.props-header {
    a {
        font-size: 12px;
        font-weight: bolder;
        text-decoration: none;
        margin-left: 5px;
    }
}
.down-icon {
    margin-left: 3px;
}
.collapsed > .when-open,
.not-collapsed > .when-closed {
  display: none;
}
</style>

<script>
import { mapState } from 'vuex';

import { createNewTypedThreat } from '@/service/threats/index.js';
import { CELL_DATA_UPDATED, CELL_UNSELECTED } from '@/store/actions/cell.js';
import dataChanged from '@/service/x6/graph/data-changed.js';
import tmActions from '@/store/actions/threatmodel.js';
import TdGraphProperties from '@/components/GraphProperties.vue';
import TdGraphThreats from '@/components/GraphThreats.vue';
import addSuggestions from '../service/suggestions/addsuggestions';

export default {
    name: 'TdGraphMeta',
    computed: mapState({
        cellRef: (state) => state.cell.ref,
        threats: (state) => state.cell.threats,
        suggestions: (state) => {
            try {
                return state.cell.ref.data.suggestions || [];
            } catch (e) {
                return [];
            }
        },
        diagram: (state) => state.threatmodel.selectedDiagram,
        threatTop: (state) => state.threatmodel.data.detail.threatTop,
        disableNewThreat: function (state) {
            if (!state.cell?.ref?.data) {
                return true;
            }
            return state.cell.ref.data.outOfScope || state.cell.ref.data.isTrustBoundary || state.cell.ref.data.type === 'tm.Text';
        }
    }),
    components: {
        TdGraphProperties,
        TdGraphThreats
    },
    async mounted() {
        this.init();
    },
    methods: {
        init() {
            this.$store.dispatch(CELL_UNSELECTED);
        },
        threatSelected(threatId,state) {
            console.debug('selected threat ID: ' + threatId);
            this.$emit('threatSelected', threatId,state);
        },
        newThreat() {
            const threat = createNewTypedThreat(this.diagram.diagramType, this.cellRef.data.type,this.threatTop+1);
            console.debug('new threat ID: ' + threat.id);
            this.cellRef.data.threats.push(threat);
            this.cellRef.data.hasOpenThreats = this.cellRef.data.threats.length > 0;
            this.$store.dispatch(tmActions.update, { threatTop: this.threatTop+1 });
            this.$store.dispatch(tmActions.modified);
            this.$store.dispatch(CELL_DATA_UPDATED, this.cellRef.data);
            dataChanged.updateStyleAttrs(this.cellRef);
            this.threatSelected(threat.id,'new');
        },
        AddThreatByType(){
            this.$emit('threatSuggest','type');
        },
        AddThreatByContext(){
            this.$emit('threatSuggest','context');
        },
        async addSuggestionsClick() {
            try {
                // Prefer asking the main process (Electron) for the absolute model path
                // so the helper server (or direct exec) can open the correct file.
                let diagramPath = this.$store.state.threatmodel.fileName;
                try {
                    if (window && window.electronAPI && typeof window.electronAPI.getModelPath === 'function') {
                        const abs = await window.electronAPI.getModelPath();
                        if (abs && abs.length) {
                            diagramPath = abs;
                        }
                    }
                } catch (e) {
                    console.warn('Could not retrieve model path from main process', e);
                }

                if (!diagramPath) {
                    if (this.$toast) {
                        this.$toast.info('No model file path available; suggestions tool will use default path.');
                    }
                }

                const res = await addSuggestions(diagramPath);
                console.log('Suggestions result:', res);
                // If the server returned an updated model, reload it into the store
                if (res && res.modelJson) {
                    try {
                        const modelObj = JSON.parse(res.modelJson);
                        // Replace the stored model
                        this.$store.dispatch(tmActions.selected, modelObj);
                        // If we have a currently selected diagram, re-select the corresponding
                        // diagram from the updated model so the graph component will reload.
                        try {
                            const currentDiagramId = this.diagram && this.diagram.id;
                            let newDiagram = null;
                            if (currentDiagramId && modelObj.detail && modelObj.detail.diagrams) {
                                newDiagram = modelObj.detail.diagrams.find(d => d.id === currentDiagramId);
                            }
                            if (!newDiagram && modelObj.detail && modelObj.detail.diagrams && modelObj.detail.diagrams.length) {
                                newDiagram = modelObj.detail.diagrams[0];
                            }
                            if (newDiagram) {
                                this.$store.dispatch(tmActions.diagramSelected, newDiagram);
                            }
                        } catch (e) {
                            console.error('Failed to select diagram after model reload', e);
                        }
                        console.debug('Threat model reloaded from suggestions server');
                    } catch (e) {
                        console.error('Failed to parse modelJson from suggestions server', e);
                    }
                }
            } catch (err) {
                console.error('addSuggestions error:', err);
                if (this.$toast && err && err.error) {
                    this.$toast.error(typeof err.error === 'string' ? err.error : JSON.stringify(err));
                }
            }
        }
    },
};

</script>
