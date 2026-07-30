<template>
    <div>
        <div class="graph-wrapper" ref="graph_wrapper">
            <div
                id="graph-container"
                ref="graph_container"
                style="height: 92.7vh; width: 100%; flex: 1"
            ></div>

            <!-- Floating stencil palette -->
            <div
                class="floating-stencil"
                :class="{ closed: !stencilVisible }"
                :style="stencilStyle"
                ref="floating_stencil"
            >
                <div ref="stencil_container"></div>
            </div>

            <div class="graph-buttons" ref="graph_buttons">
                <td-graph-buttons
                    :graph="graph"
                    @saved="saved"
                    @closed="closed"
                    @stencilGroup="openStencilGroup"
                />
            </div>

            <div class="graph-properties" :class="{ closed: !propertiesOpen }">
                <td-graph-meta
                    :diagram-title="diagram.title"
                    @threatSelected="threatSelected"
                    @threatSuggest="threatSuggest"
                    @suggestionSelected="suggestionSelected"
                    @openAddLlm="openAddLlm"
                    @editLlm="openEditLlm"
                />
            </div>

            <div
                class="graph-properties-open-close"
                :class="{ closed: !propertiesOpen, disabled: animating }"
                @click="toggleProperties"
                role="button"
                :aria-expanded="propertiesOpen"
            >
                <font-awesome-icon :icon="propertiesOpen ? 'arrow-right' : 'arrow-left'" />
            </div>
        </div>

        <div>
            <td-keyboard-shortcuts />
            <td-threat-edit-dialog ref="threatEditDialog" />
            <td-threat-suggest-dialog ref="threatSuggestDialog" />
            <td-llm-suggestion-dialog ref="llmSuggestionDialog" />
            <td-add-llm-dialog ref="addLlmDialog" />
        </div>
    </div>
</template>

<style lang="scss" scoped>
.graph-wrapper {
    position: relative;
    overflow: hidden;
}

.graph-buttons {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: 4vh;
    z-index: 998;
}

.graph-properties {
    position: absolute;
    right: 0;
    top: 0;
    z-index: 1000;
    width: 500px;
    height: 92.7vh;
    background-color: white;
    overflow: auto;
    border-left: 1px solid #ddd;
    transition: transform 300ms ease;
    transform: translateX(0);
}

.graph-properties.closed {
    transform: translateX(500px);
}

.graph-properties-open-close {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%) translateX(-500px);
    z-index: 1000;
    background-color: $gray;
    padding: 12px;
    cursor: pointer;
    transition: transform 300ms ease;
    color: white;
    display: flex;
    justify-content: center;
    align-items: center;
}

.graph-properties-open-close.closed {
    transform: translateY(-50%) translateX(0);
}

.graph-properties-open-close.disabled {
    pointer-events: none;
    opacity: 0.7;
}

/* Floating stencil panel (positioned by JS) */
.floating-stencil {
    position: absolute;
    bottom: 10vh;
    z-index: 999;

    padding: 0;
    background: white;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);

    /* IMPORTANT: kill ANY possible internal scrolling */
    overflow: hidden;

    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition: opacity 120ms ease, visibility 120ms ease;
}

.floating-stencil.closed {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
}
</style>

<!-- GLOBAL (not scoped) overrides, scoped by .floating-stencil -->
<style lang="scss">
/* Make the stencil itself non-scrollable and transparent */
.floating-stencil .x6-stencil,
.floating-stencil .x6-widget-stencil {
    border: 0 !important;
    background: transparent !important;
    overflow: hidden !important;
}

/* Remove the top bar / header / search (robust across X6 versions) */
.floating-stencil [class*='stencil-title'],
.floating-stencil [class*='stencil-header'],
.floating-stencil [class*='stencil-search'],
.floating-stencil [class*='stencil-group-title'],
.floating-stencil [class*='stencil-group-header'],
.floating-stencil .x6-widget-stencil-group-title,
.floating-stencil .x6-widget-stencil-title,
.floating-stencil .x6-stencil-title,
.floating-stencil .x6-stencil-search,
.floating-stencil .x6-stencil-group-title,
.floating-stencil .x6-stencil-group-header {
    display: none !important;
    height: 0 !important;
    min-height: 0 !important;
    max-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
}

/* Remove leftover padding/background + force no scroll */
.floating-stencil .x6-stencil-content,
.floating-stencil .x6-widget-stencil-content,
.floating-stencil .x6-stencil-group,
.floating-stencil .x6-stencil-group-content,
.floating-stencil .x6-stencil-group-body {
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    background: transparent !important;
    overflow: hidden !important;
}

/* ALSO disable scroll on internal graph scrollers */
.floating-stencil .x6-graph,
.floating-stencil .x6-graph-container,
.floating-stencil .x6-graph-scroller,
.floating-stencil .x6-graph-scroller-content,
.floating-stencil .x6-graph-svg {
    background: transparent !important;
    overflow: hidden !important;
}

/* Hide scrollbars even if browser tries */
.floating-stencil * {
    scrollbar-width: none;
}
.floating-stencil *::-webkit-scrollbar {
    width: 0 !important;
    height: 0 !important;
}
</style>

<script>
import { mapState } from 'vuex';

import TdGraphButtons from '@/components/GraphButtons.vue';
import TdGraphMeta from '@/components/GraphMeta.vue';
import TdKeyboardShortcuts from '@/components/KeyboardShortcuts.vue';
import TdThreatEditDialog from '@/components/ThreatEditDialog.vue';
import TdThreatSuggestDialog from './ThreatSuggestDialog.vue';
import LLMSuggestionDialog from './LLMSuggestionDialog.vue';
import AddLLMDialog from './AddLLMDialog.vue';

import { getProviderType } from '@/service/provider/providers.js';
import diagramService from '@/service/diagram/diagram.js';
import stencil from '@/service/x6/stencil.js';
import tmActions from '@/store/actions/threatmodel.js';

export default {
    name: 'TdGraph',
    components: {
        TdGraphButtons,
        TdGraphMeta,
        TdKeyboardShortcuts,
        TdThreatEditDialog,
        TdThreatSuggestDialog,
        TdLlmSuggestionDialog: LLMSuggestionDialog,
        TdAddLlmDialog: AddLLMDialog,
    },
    computed: mapState({
        diagram: (state) => state.threatmodel.selectedDiagram,
        providerType: (state) => getProviderType(state.provider.selected),
        cellRef: (state) => state.cell.ref,
    }),
    watch: {
        cellRef(newVal) {
            if (newVal) this.openProperties();
        },
    },
    data() {
        return {
            graph: null,
            stencilInstance: null,

            stencilVisible: false,
            activeStencilGroup: null,
            outsideClickHandler: null,

            // dynamically set: left/width/height
            stencilStyle: { left: '0px', width: '0px', height: '0px' },

            // auto-close-on-drag wiring
            stencilDragCloseDisposers: [],

            propertiesOpen: false,
            animating: false,
            propertiesTransitionMs: 300,
        };
    },
    mounted() {
        this.init();
    },
    beforeDestroy() {
        this.detachOutsideClick();
        this.detachStencilCloseOnDrag();
    },
    methods: {
        init() {
            this.graph = diagramService.edit(this.$refs.graph_container, this.diagram);

            // mounts stencil.container into stencil_container and returns stencil instance
            this.stencilInstance = stencil.get(this.graph, this.$refs.stencil_container);

            // Close palette when user starts dragging an item from stencil
            this.attachStencilCloseOnDrag();

            this.$store.dispatch(tmActions.notModified);

            this.graph.getPlugin('history').on('change', () => {
                const updated = Object.assign({}, this.diagram);
                updated.cells = this.graph.toJSON().cells;
                this.$store.dispatch(tmActions.diagramModified, updated);
            });
        },

        openStencilGroup(groupName) {
            if (!this.stencilInstance) return;

            // toggle close if same
            if (this.stencilVisible && this.activeStencilGroup === groupName) {
                this.stencilVisible = false;
                this.detachOutsideClick();
                return;
            }

            this.stencilVisible = true;
            this.activeStencilGroup = groupName;

            // show only the group
            stencil.showOnlyGroup(this.stencilInstance, groupName);

            // wait for DOM + x6 internal render, then size & position
            this.$nextTick(() => {
                requestAnimationFrame(() => {
                    const size = stencil.fitToGroup(this.stencilInstance, groupName);
                    this.positionAndSizeStencil(size);
                });
            });

            this.attachOutsideClick();
        },

        positionAndSizeStencil(size) {
            const wrapper = this.$refs.graph_wrapper;
            const buttons = this.$refs.graph_buttons;
            if (!wrapper || !buttons) return;

            const wRect = wrapper.getBoundingClientRect();
            const bRect = buttons.getBoundingClientRect();

            // desired: palette left edge == buttons left edge
            let left = bRect.left - wRect.left;

            // clamp width to wrapper
            const width = Math.min(size.width, Math.max(0, wRect.width));
            const height = size.height;

            // clamp left so the palette stays within wrapper
            const maxLeft = Math.max(0, wRect.width - width);
            left = Math.max(0, Math.min(left, maxLeft));

            this.stencilStyle = {
                left: `${Math.round(left)}px`,
                width: `${Math.round(width)}px`,
                height: `${Math.round(height)}px`,
            };
        },

        // ----------------------------
        // Close palette when dragging starts
        // ----------------------------
        attachStencilCloseOnDrag() {
            this.detachStencilCloseOnDrag();
            if (!this.stencilInstance) return;

            const graphs = this.stencilInstance.graphs || this.stencilInstance['graphs'] || {};
            const groupNames = Object.keys(graphs);

            groupNames.forEach((name) => {
                const g = graphs[name];
                if (!g || typeof g.on !== 'function') return;

                const handler = (args = {}) => {
                    if (!this.stencilVisible) return;

                    const e =
                        args.e ||
                        args.originalEvent ||
                        (args.event && args.event.e) ||
                        args.event ||
                        null;

                    // If we don't have a native event, safest fallback is: close immediately.
                    if (!e) {
                        this.stencilVisible = false;
                        this.detachOutsideClick();
                        return;
                    }

                    const startX =
                        typeof e.clientX === 'number'
                            ? e.clientX
                            : e.touches && e.touches[0]
                            ? e.touches[0].clientX
                            : 0;

                    const startY =
                        typeof e.clientY === 'number'
                            ? e.clientY
                            : e.touches && e.touches[0]
                            ? e.touches[0].clientY
                            : 0;

                    const threshold = 4;

                    const onMove = (evt) => {
                        const x =
                            typeof evt.clientX === 'number'
                                ? evt.clientX
                                : evt.touches && evt.touches[0]
                                ? evt.touches[0].clientX
                                : startX;

                        const y =
                            typeof evt.clientY === 'number'
                                ? evt.clientY
                                : evt.touches && evt.touches[0]
                                ? evt.touches[0].clientY
                                : startY;

                        const dx = Math.abs(x - startX);
                        const dy = Math.abs(y - startY);

                        if (dx + dy >= threshold) {
                            this.stencilVisible = false;
                            this.detachOutsideClick();
                            cleanup();
                        }
                    };

                    const onUp = () => cleanup();

                    const cleanup = () => {
                        document.removeEventListener('mousemove', onMove, true);
                        document.removeEventListener('mouseup', onUp, true);
                        document.removeEventListener('touchmove', onMove, true);
                        document.removeEventListener('touchend', onUp, true);
                    };

                    document.addEventListener('mousemove', onMove, true);
                    document.addEventListener('mouseup', onUp, true);
                    document.addEventListener('touchmove', onMove, true);
                    document.addEventListener('touchend', onUp, true);
                };

                // Stencil graphs are mostly nodes, but cell:* is most compatible across versions
                g.on('cell:mousedown', handler);

                this.stencilDragCloseDisposers.push(() => {
                    try {
                        g.off('cell:mousedown', handler);
                    } catch (e) {
                        // ignore
                    }
                });
            });
        },

        detachStencilCloseOnDrag() {
            if (!this.stencilDragCloseDisposers || this.stencilDragCloseDisposers.length === 0)
                return;
            this.stencilDragCloseDisposers.forEach((fn) => {
                try {
                    fn();
                } catch (e) {
                    // ignore
                }
            });
            this.stencilDragCloseDisposers = [];
        },

        // ----------------------------
        // Outside click to close
        // ----------------------------
        attachOutsideClick() {
            if (this.outsideClickHandler) return;

            this.outsideClickHandler = (evt) => {
                const palette = this.$refs.floating_stencil;
                const buttons = this.$refs.graph_buttons;

                const inPalette = palette && palette.contains(evt.target);
                const inButtons = buttons && buttons.contains(evt.target);

                if (!inPalette && !inButtons) {
                    this.stencilVisible = false;
                    this.detachOutsideClick();
                }
            };

            document.addEventListener('mousedown', this.outsideClickHandler, true);
        },

        detachOutsideClick() {
            if (!this.outsideClickHandler) return;
            document.removeEventListener('mousedown', this.outsideClickHandler, true);
            this.outsideClickHandler = null;
        },

        threatSelected(threatId, state) {
            this.$refs.threatEditDialog.editThreat(threatId, state);
        },
        threatSuggest(type) {
            this.$refs.threatSuggestDialog.showModal(type);
        },
        saved() {
            const updated = Object.assign({}, this.diagram);
            updated.cells = this.graph.toJSON().cells;
            this.$store.dispatch(tmActions.diagramSaved, updated);
            this.$store.dispatch(tmActions.saveModel);
        },
        async closed() {
            if (!this.$store.getters.modelChanged || (await this.getConfirmModal())) {
                await this.$store.dispatch(tmActions.diagramClosed);
                this.$router.push({
                    name: `${this.providerType}ThreatModel`,
                    params: this.$route.params,
                });
            }
        },
        getConfirmModal() {
            return this.$bvModal.msgBoxConfirm(this.$t('forms.discardMessage'), {
                title: this.$t('forms.discardTitle'),
                okVariant: 'danger',
                okTitle: this.$t('forms.ok'),
                cancelTitle: this.$t('forms.cancel'),
                hideHeaderClose: true,
                centered: true,
            });
        },
        toggleProperties() {
            if (this.animating) return;
            this.animating = true;
            this.propertiesOpen = !this.propertiesOpen;
            setTimeout(() => (this.animating = false), this.propertiesTransitionMs);
        },
        openProperties() {
            if (this.animating || this.propertiesOpen) return;
            this.animating = true;
            this.propertiesOpen = true;
            setTimeout(() => (this.animating = false), this.propertiesTransitionMs);
        },
        openAddLlm() {
            try {
                if (
                    this.$refs.addLlmDialog &&
                    typeof this.$refs.addLlmDialog.showModal === 'function'
                ) {
                    this.$refs.addLlmDialog.showModal();
                } else {
                    console.warn('Add LLM dialog ref not available');
                }
            } catch (e) {
                console.warn('Failed to open Add LLM dialog', e);
            }
        },

        openEditLlm(model, index) {
            try {
                if (
                    this.$refs.addLlmDialog &&
                    typeof this.$refs.addLlmDialog.showModalForEdit === 'function'
                ) {
                    this.$refs.addLlmDialog.showModalForEdit(model, index);
                } else {
                    console.warn('Add LLM dialog ref not available for edit');
                }
            } catch (e) {
                console.warn('Failed to open Add LLM dialog for edit', e);
            }
        },

        suggestionSelected(suggestion) {
            try {
                const s = suggestion || {};
                if (
                    this.$refs.llmSuggestionDialog &&
                    typeof this.$refs.llmSuggestionDialog.showSuggestion === 'function'
                ) {
                    this.$refs.llmSuggestionDialog.showSuggestion(s);
                } else {
                    console.warn('LLM suggestion dialog not available');
                }
            } catch (e) {
                console.warn('Failed to open LLM suggestion dialog', e);
            }
        },
    },
    destroyed() {
        diagramService.dispose(this.graph);
    },
};
</script>
