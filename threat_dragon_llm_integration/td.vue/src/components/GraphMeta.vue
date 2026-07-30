<template>
    <div class="td-graph-meta-container">
        <h3 class="td-graph-title" v-if="diagramTitle">{{ diagramTitle }}</h3>
        <div class="menubar">
            <div
                class="menubar-item"
                :class="{ active: activeTab === 'properties' }"
                @click="selectTab('properties')"
            >
                Properties
            </div>
            <div
                class="menubar-item"
                :class="{ active: activeTab === 'threats' }"
                @click="selectTab('threats')"
            >
                Threats
            </div>
            <div
                class="menubar-item"
                :class="{ active: activeTab === 'suggestions' }"
                @click="selectTab('suggestions')"
            >
                LLM Suggestions
            </div>
            <div
                class="menubar-item"
                :class="{ active: activeTab === 'settings' }"
                @click="selectTab('settings')"
            >
                LLM Settings
            </div>
        </div>

        <div class="td-graph-properties-container" v-show="activeTab === 'properties'">
            <td-graph-properties />
        </div>

        <div class="td-graph-threats-container" v-show="activeTab === 'threats'">
            <div class="td-graph-new-threats-container">
                <button
                    :disabled="disableNewThreat"
                    @click="newThreat()"
                    v-if="!!cellRef"
                    class="td-graph-new-threat-btn"
                >
                    <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                    {{ $t('threats.newThreat') }}
                </button>
                <button
                    href="javascript:void(0)"
                    v-if="!disableNewThreat"
                    @click="AddThreatByType()"
                    class="td-graph-new-threat-btn"
                >
                    <font-awesome-icon icon="plus"></font-awesome-icon>
                    {{ $t('threats.newThreatByType') }}
                </button>
                <button
                    href="javascript:void(0)"
                    v-if="!disableNewThreat"
                    @click="AddThreatByContext()"
                    class="td-graph-new-threat-btn"
                >
                    <font-awesome-icon icon="plus"></font-awesome-icon>
                    {{ $t('threats.newThreatByContext') }}
                </button>
            </div>
            <div v-if="!!cellRef">
                <div class="td-graph-threats-grid">
                    <div
                        class="td-graph-threat-item"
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
                            :number="threat.number"
                            @threatSelected="threatSelected"
                        />
                    </div>
                </div>
            </div>
            <div v-if="!cellRef || !cellRef.data">
                {{ $t('threats.emptyThreat') }}
            </div>
        </div>
        <graph-suggestions-tab
            v-show="activeTab === 'suggestions'"
            :suggestions="suggestions"
            :disable-new-threat="disableNewThreat"
            :llm-suggestions-mode="llmSuggestionsMode"
            @suggestionSelected="suggestionSelected"
        />
        <graph-llm-settings
            v-show="activeTab === 'settings'"
            :llm-suggestions-mode="llmSuggestionsMode"
            @update:llmSuggestionsMode="llmSuggestionsMode = $event"
            @openAddLlm="$emit('openAddLlm')"
            @editLlm="forwardEditLlm"
        />
    </div>
</template>

<style lang="scss" scoped>
.td-graph-meta-container {
    display: flex;
    flex-direction: column;
    width: 100%;
}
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
.td-graph-title {
    margin-left: 16px;
    font-size: 24px;
}
.menubar {
    display: flex;
    flex-direction: row;
    height: 40px;
}
.menubar-item {
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    border: 1px solid #ddd;
    padding: 0 12px;
    cursor: pointer;
    background-color: #f5f5f5;
}
.menubar-item.active {
    background-color: #ffffff;
    border-bottom: 2px solid $orange;
}
.td-graph-properties-container,
.td-graph-threats-container {
    padding: 16px;
}
.td-graph-new-threats-container {
    display: flex;
    flex-direction: row;
    gap: 4px;
}
.td-graph-new-threat-btn {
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

.td-graph-threats-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
}

.td-graph-threat-item {
    width: 100%;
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
import GraphSuggestionsTab from '@/components/GraphSuggestionsTab.vue';
import GraphLLMSettings from '@/components/GraphLLMSettings.vue';

export default {
    name: 'TdGraphMeta',
    computed: {
        ...mapState({
            cellRef: (state) => state.cell.ref,
            threats: (state) => state.cell.threats,
            suggestions: (state) => state.cell.suggestions || [],
            diagram: (state) => state.threatmodel.selectedDiagram,
            threatTop: (state) => state.threatmodel.data.detail.threatTop,
            disableNewThreat: function (state) {
                if (!state.cell?.ref?.data) {
                    return true;
                }
                return (
                    state.cell.ref.data.outOfScope ||
                    state.cell.ref.data.isTrustBoundary ||
                    state.cell.ref.data.type === 'tm.Text'
                );
            },
        }),
    },
    components: {
        TdGraphProperties,
        TdGraphThreats,
        GraphSuggestionsTab,
        'graph-llm-settings': GraphLLMSettings,
    },
    props: {
        diagramTitle: {
            type: String,
            default: '',
        },
    },
    async mounted() {
        this.init();
        // Listen for desktop save confirmations (if running under Electron)
        if (
            window &&
            window.electronAPI &&
            typeof window.electronAPI.onSaveLlmConfirmed === 'function'
        ) {
            window.electronAPI.onSaveLlmConfirmed((_event, filePath) => {
                if (this.$toast) this.$toast.success('Models saved: ' + filePath);
            });
        }
        if (
            window &&
            window.electronAPI &&
            typeof window.electronAPI.onSaveLlmFailed === 'function'
        ) {
            window.electronAPI.onSaveLlmFailed((_event, filePath, message) => {
                if (this.$toast) this.$toast.error(message || 'Failed to save models');
            });
        }
    },
    data() {
        return {
            activeTab: 'properties',
            llmSuggestionsMode: 'llm_council_single',
        };
    },
    methods: {
        selectTab(tab) {
            this.activeTab = tab;
        },
        init() {
            this.$store.dispatch(CELL_UNSELECTED);
        },
        threatSelected(threatId, state) {
            console.debug('selected threat ID: ' + threatId);
            this.$emit('threatSelected', threatId, state);
        },
        suggestionSelected(suggestion, state) {
            // Forward suggestion selection to parent so it can open the LLM suggestion dialog
            this.$emit('suggestionSelected', suggestion, state);
        },
        forwardEditLlm(model, index) {
            this.$emit('editLlm', model, index);
        },
        newThreat() {
            const threat = createNewTypedThreat(
                this.diagram.diagramType,
                this.cellRef.data.type,
                this.threatTop + 1
            );
            console.debug('new threat ID: ' + threat.id);
            this.cellRef.data.threats.push(threat);
            this.cellRef.data.hasOpenThreats = this.cellRef.data.threats.length > 0;
            this.$store.dispatch(tmActions.update, {
                threatTop: this.threatTop + 1,
            });
            this.$store.dispatch(tmActions.modified);
            this.$store.dispatch(CELL_DATA_UPDATED, this.cellRef.data);
            dataChanged.updateStyleAttrs(this.cellRef);
            this.threatSelected(threat.id, 'new');
        },
        AddThreatByType() {
            this.$emit('threatSuggest', 'type');
        },
        AddThreatByContext() {
            this.$emit('threatSuggest', 'context');
        },
    },
};
</script>
