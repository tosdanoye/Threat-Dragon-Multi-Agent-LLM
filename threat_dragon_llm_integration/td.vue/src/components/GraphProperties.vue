<template>
    <div id="props-card">
        <!--
            All entities have the following properties:
                - Name (text input)
                - Description (text area)
                - type (not shown in properties)

            Process, Store, Actor, Flow share the following (not boundaries):
                - outOfScope
                - reasonOutOfScope
                - hasOpenThreats
                - threats

            Process:
                - handlesCardPayment
                - handlesGoodsOrServices
                - isWebApplication
                - privilegeLevel

            Store:
                - isALog
                - storesCredentials
                - isEncrypted
                - isSigned
                - storesInventory

            Actor:
                - providesAuthentication

            Flow:
                - isBidirectional
                - protocol
                - isEncrypted
                - isPublicNetwork
        -->

        <div v-show="!cellRef" class="empty-state">
            <p>{{ $t('threatmodel.properties.emptyState') }}</p>
        </div>

        <b-form v-if="!!cellRef && cellRef.data" class="props-form">
            <!-- Name + Description columns -->
            <div class="props-grid" aria-hidden="false">
                <div class="field name-field">
                    <label for="name">
                        {{
                            cellRef.data && cellRef.data.type === 'tm.Text'
                                ? $t('threatmodel.properties.text')
                                : $t('threatmodel.properties.name')
                        }}
                    </label>
                    <b-form-textarea
                        id="name"
                        v-model="cellRef.data.name"
                        @update="onChangeName()"
                        :rows="cellRef.data.type === 'tm.Text' ? 7 : 2"
                        class="full-width"
                        graphPro
                    ></b-form-textarea>
                </div>

                <div class="field description-field" v-if="cellRef.data.type !== 'tm.Text'">
                    <label for="description">{{ $t('threatmodel.properties.description') }}</label>
                    <b-form-textarea
                        id="description"
                        v-model="cellRef.data.description"
                        @change="onChangeProperties()"
                        rows="6"
                        class="full-width"
                    ></b-form-textarea>
                </div>
            </div>

            <!-- Scoped controls and other properties -->
            <div class="props-controls">
                <!-- Out of scope for non-flow entities -->
                <div
                    v-if="
                        !cellRef.data.isTrustBoundary &&
                        cellRef.data.type !== 'tm.Text' &&
                        cellRef.data.type !== 'tm.Flow'
                    "
                    class="stacked"
                >
                    <div class="checkbox-line">
                        <b-form-checkbox
                            id="outofscope"
                            v-model="cellRef.data.outOfScope"
                            @change="onChangeScope()"
                            >{{ $t('threatmodel.properties.outOfScope') }}</b-form-checkbox
                        >
                    </div>
                    <div v-if="cellRef.data.outOfScope" class="reason-line">
                        <label for="reasonoutofscope">{{
                            $t('threatmodel.properties.reasonOutOfScope')
                        }}</label>
                        <b-form-textarea
                            id="reasonoutofscope"
                            v-model="cellRef.data.reasonOutOfScope"
                            @change="onChangeProperties()"
                            rows="3"
                            class="full-width"
                        ></b-form-textarea>
                    </div>
                </div>

                <!-- Flow-specific: outOfScope + bidirectional on separate lines -->
                <div v-if="cellRef.data.type === 'tm.Flow'" class="stacked">
                    <div class="checkbox-line">
                        <b-form-checkbox
                            id="flowoutofscope"
                            v-model="cellRef.data.outOfScope"
                            @change="onChangeScope()"
                            >{{ $t('threatmodel.properties.outOfScope') }}</b-form-checkbox
                        >
                    </div>
                    <div class="field">
                        <label for="protocol">{{ $t('threatmodel.properties.protocol') }}</label>
                        <b-form-input
                            id="protocol"
                            v-model="cellRef.data.protocol"
                            @change="onChangeProperties()"
                            type="text"
                            class="full-width"
                        ></b-form-input>
                    </div>
                    <div class="checkbox-grid">
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="bidirection"
                                v-model="cellRef.data.isBidirectional"
                                @change="onChangeBidirection()"
                                >{{ $t('threatmodel.properties.bidirection') }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isEncrypted"
                                v-model="cellRef.data.isEncrypted"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.isEncrypted') }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isPublicNetwork"
                                v-model="cellRef.data.isPublicNetwork"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.publicNetwork') }}</b-form-checkbox
                            >
                        </div>
                    </div>
                </div>

                <!-- Process-specific fields -->
                <div v-if="cellRef.data.type === 'tm.Process'" class="stacked">
                    <div class="field">
                        <label for="privilegelevel">{{
                            $t('threatmodel.properties.privilegeLevel')
                        }}</label>
                        <b-form-input
                            id="privilegelevel"
                            v-model="cellRef.data.privilegeLevel"
                            @change="onChangeProperties()"
                            type="text"
                            class="full-width"
                        ></b-form-input>
                    </div>
                    <div class="checkbox-grid">
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="handlesCardPayment"
                                v-model="cellRef.data.handlesCardPayment"
                                @change="onChangeProperties()"
                                >{{
                                    $t('threatmodel.properties.handlesCardPayment')
                                }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="handlesGoodsOrServices"
                                v-model="cellRef.data.handlesGoodsOrServices"
                                @change="onChangeProperties()"
                                >{{
                                    $t('threatmodel.properties.handlesGoodsOrServices')
                                }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isWebApplication"
                                v-model="cellRef.data.isWebApplication"
                                @change="onChangeProperties()"
                                >{{
                                    $t('threatmodel.properties.isWebApplication')
                                }}</b-form-checkbox
                            >
                        </div>
                    </div>
                </div>

                <!-- Store-specific fields -->
                <div v-if="cellRef.data.type === 'tm.Store'" class="stacked">
                    <div class="checkbox-grid">
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isalog"
                                v-model="cellRef.data.isALog"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.isALog') }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="storesCredentials"
                                v-model="cellRef.data.storesCredentials"
                                @change="onChangeProperties()"
                                >{{
                                    $t('threatmodel.properties.storesCredentials')
                                }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isEncrypted"
                                v-model="cellRef.data.isEncrypted"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.isEncrypted') }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="isSigned"
                                v-model="cellRef.data.isSigned"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.isSigned') }}</b-form-checkbox
                            >
                        </div>
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="storesInventory"
                                v-model="cellRef.data.storesInventory"
                                @change="onChangeProperties()"
                                >{{ $t('threatmodel.properties.storesInventory') }}</b-form-checkbox
                            >
                        </div>
                    </div>
                </div>

                <!-- Actor-specific -->
                <div v-if="cellRef.data.type === 'tm.Actor'" class="stacked">
                    <div class="checkbox-grid">
                        <div class="checkbox-line">
                            <b-form-checkbox
                                id="providesAuthentication"
                                v-model="cellRef.data.providesAuthentication"
                                @change="onChangeProperties()"
                                >{{
                                    $t('threatmodel.properties.providesAuthentication')
                                }}</b-form-checkbox
                            >
                        </div>
                    </div>
                </div>
            </div>
        </b-form>
    </div>
</template>

<style lang="scss">
.props-card {
    overflow: auto;
}
.props-form {
    display: block;
}

.props-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    align-items: start;
    margin-bottom: 12px;
    width: 100%;
}

.field label {
    display: block;
    font-size: 12px;
    margin-bottom: 6px;
    color: #333;
}

.full-width {
    width: 100%;
}

.props-controls .stacked {
    margin-bottom: 12px;
}

.checkbox-line {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 0;
}

.checkbox-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 12px;
    align-items: start;
}

.reason-line {
    margin-top: 6px;
}

.reason-line label {
    margin-bottom: 6px;
}

/* Ensure inputs take available width */
.props-controls .field .full-width,
.props-grid .field .full-width {
    box-sizing: border-box;
}

/* Slightly smaller label font globally in this component */
label {
    font-size: 13px !important;
}
</style>

<script>
import { mapState } from 'vuex';
import dataChanged from '@/service/x6/graph/data-changed.js';

export default {
    name: 'TdGraphProperties',
    computed: mapState({
        cellRef: (state) => state.cell.ref,
    }),
    methods: {
        updateComponent() {
            // should not need to need to force an update
            this.$forceUpdate();
        },
        onChangeName() {
            dataChanged.updateName(this.cellRef);
            this.updateComponent();
        },
        onChangeBidirection() {
            dataChanged.updateProperties(this.cellRef);
            dataChanged.updateStyleAttrs(this.cellRef);
            this.updateComponent();
        },
        onChangeProperties() {
            dataChanged.updateProperties(this.cellRef);
            this.updateComponent();
        },
        onChangeScope() {
            dataChanged.updateProperties(this.cellRef);
            dataChanged.updateStyleAttrs(this.cellRef);
            this.updateComponent();
        },
    },
};
</script>
