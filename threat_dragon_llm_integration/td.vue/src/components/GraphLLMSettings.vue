<template>
    <div class="td-graph-settings-container">
        <div>
            <h5>LLM Suggestions Settings</h5>
            <div class="td-graph-llm-suggestions-settings-container">
                <b-form-group
                    id="llm-suggestions-mode-group"
                    :label="'Suggestions Mode'"
                    label-for="llm-suggestions-mode-select"
                >
                    <b-form-select
                        id="llm-suggestions-mode-select"
                        v-model="selectedMode"
                        :options="llmSuggestionsModeOptions"
                    ></b-form-select>
                </b-form-group>
                <b-form-checkbox v-model="useJsonPromptSelected" class="mb-3">
                    Use JSON Prompt
                </b-form-checkbox>
                <hr />
                <div
                    class="llm-council-configuration-container"
                    v-show="
                        selectedMode === 'llm_council_full' || selectedMode === 'llm_council_single'
                    "
                >
                    <h5>LLM Council Configuration</h5>

                    <div v-if="llmModels.length" class="llm-council-add-container">
                        <b-form-select
                            id="llm-council-member-select"
                            v-model="selectedCouncilModelIndex"
                            :options="llmModelSelectOptions"
                        ></b-form-select>
                        <button
                            href="javascript:void(0)"
                            class="td-graph-add-llm-suggestions-btn"
                            @click="addCouncilMember"
                        >
                            <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                            Add
                        </button>
                    </div>
                    <div v-else class="llm-council-no-models">
                        No configured models found. Configure a model below first.
                    </div>

                    <div v-if="llmModels.length" class="llm-council-roles-header">
                        <b-form-checkbox
                            v-model="useRolesSelected"
                            class="mb-0 llm-use-roles-checkbox"
                        >
                            Use roles
                        </b-form-checkbox>
                        <div v-if="useRolesSelected" class="llm-roles-for-group">
                            <b-form-select
                                id="llm-roles-for-select"
                                v-model="useRolesForSelected"
                                :options="useRolesForOptions"
                                class="llm-roles-for-select"
                            ></b-form-select>
                        </div>
                    </div>

                    <div v-if="llmModels.length" class="llm-council-members-list">
                        <h6>Council Members</h6>
                        <div v-if="councilMembers.length">
                            <div
                                class="llm-council-member-row"
                                v-for="(member, i) in councilMembers"
                                :key="`${member.provider}-${member.model}-${i}`"
                            >
                                <b-form-select
                                    v-if="useRolesSelected"
                                    class="llm-council-role-select"
                                    :value="member.role || 'general_security_expert'"
                                    :options="roleOptions"
                                    @change="(val) => setCouncilMemberRole(i, val)"
                                ></b-form-select>
                                <span class="llm-model-name">{{
                                    member.provider + '/' + member.model
                                }}</span>
                                <div class="llm-model-actions">
                                    <input
                                        type="radio"
                                        name="council-chairman"
                                        :checked="!!member.chairman"
                                        @change="setCouncilChairman(i)"
                                        :title="'Set as chairman'"
                                    />
                                    <button
                                        class="llm-model-action delete"
                                        @click="removeCouncilMember(i)"
                                        :title="'Delete'"
                                    >
                                        <font-awesome-icon icon="trash" />
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="llm-council-no-models" v-else>
                            No council members configured
                        </div>
                    </div>
                </div>
                <div
                    class="basic-configuration-container"
                    v-show="selectedMode === 'basic_full' || selectedMode === 'basic_single'"
                >
                    <h5>Basic Configuration</h5>
                    <div v-if="llmModels.length" class="llm-basic-select-container">
                        <b-form-group
                            id="llm-basic-member-select-group"
                            :label="'Basic mode model'"
                            label-for="llm-basic-member-select"
                        >
                            <b-form-select
                                id="llm-basic-member-select"
                                v-model="selectedBasicModelIndex"
                                :options="llmModelSelectOptions"
                                @change="setBasicModel"
                            ></b-form-select>
                        </b-form-group>
                    </div>
                    <div v-else class="llm-council-no-models">
                        No configured models found. Configure a model below first.
                    </div>
                </div>
            </div>
        </div>
        <hr />
        <div class="td-graph-configured-ll-models-container">
            <h5>Configure LLM Models</h5>
            <div class="td-graph-new-llm-settings-container">
                <button
                    href="javascript:void(0)"
                    class="td-graph-add-llm-suggestions-btn"
                    @click="addLLM"
                >
                    <font-awesome-icon icon="plus" class="mr-1"></font-awesome-icon>
                    Add LLM
                </button>
                <button class="td-graph-add-llm-suggestions-btn" @click="importModels">
                    <font-awesome-icon icon="file-import" class="mr-1"></font-awesome-icon>
                    Import models
                </button>
                <button class="td-graph-add-llm-suggestions-btn" @click="saveModels">
                    <font-awesome-icon icon="save" class="mr-1"></font-awesome-icon>
                    Save models
                </button>
            </div>
            <div class="llm-models-list">
                <div v-if="llmModels && llmModels.length">
                    <div class="llm-model-item" v-for="(m, i) in llmModels" :key="i">
                        <span class="llm-model-name">{{ m.provider + '/' + m.model }}</span>
                        <div class="llm-model-actions">
                            <button
                                class="llm-model-action edit"
                                @click="editLlm(m, i)"
                                :title="'Edit'"
                            >
                                <font-awesome-icon icon="edit" />
                            </button>
                            <button
                                class="llm-model-action delete"
                                @click="deleteLlm(m, i)"
                                :title="'Delete'"
                            >
                                <font-awesome-icon icon="trash" />
                            </button>
                        </div>
                    </div>
                </div>
                <div v-else>No LLM models configured</div>
            </div>
        </div>
    </div>
</template>

<style lang="scss" scoped>
.td-graph-settings-container {
    padding: 16px;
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

.td-graph-new-llm-settings-container {
    display: flex;
    flex-direction: row;
    gap: 4px;
    margin-bottom: 4px;
}

.llm-model-item {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 4px;
}

.llm-council-add-container {
    display: flex;
    flex-direction: row;
    align-items: flex-start;
    gap: 8px;
}

.llm-council-add-container > *:first-child {
    flex: 1;
}

.llm-council-members-list {
    margin-top: 8px;
}

.llm-council-roles-header {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
}

.llm-use-roles-checkbox {
    white-space: nowrap;
    flex-shrink: 0;
}

.llm-roles-for-group {
    flex-grow: 1;
}

.llm-roles-for-select {
    flex-grow: 1;
}

.llm-council-member-row {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    gap: 8px;
}

.llm-council-role-select {
    width: 200px;
    flex-shrink: 0;
}

.llm-council-no-models {
    font-size: 14px;
}

h6 {
    font-size: 18px;
}

.llm-model-name {
    font-size: 16px;
    flex-grow: 1;
    word-break: break-word;
}

.llm-model-action {
    border: none;
    background: none;
    cursor: pointer;
}

.llm-model-actions {
    display: flex;
    gap: 8px;
}

.llm-model-action.edit {
    color: $yellow;
}

.llm-model-action.delete {
    color: $red;
}
</style>

<script>
import { mapState } from 'vuex';
import llmActions from '@/store/actions/llmsettings.js';

const ROLES = [
    'General security expert',
    'System architect',
    'Penetration tester',
    'Security analyst',
    'Governance, risk and compliance specialist',
    'Security engineer',
    'Software developer',
    'Tech lead',
    'Machine learning engineer',
    'Data engineer',
    'QA engineer',
    'Product manager',
    'Product owner',
    'Business analyst',
    'End user',
    'System administrator',
    'Internal employee',
    'Data protection officer',
    'Privacy officer',
    'Compliance officer',
    'Ethics officer',
    'External attacker',
    'Open-source maintainer',
    'Safety lead',
    'Site reliability engineer',
    'Infrastructure engineer',
    'Incident responder',
    'Identity and access management specialist',
    'Database administrator',
    'Platform engineer',
    'Trust and safety specialist',
    'Integration partner',
    'Customer support',
    'Disgruntled employee',
    'Device engineer',
    'Legal counsel',
];

const roleToKey = (role) => role.toLowerCase().replace(/[\s,]/g, '_');
const keyToRole = (key) => ROLES.find((r) => roleToKey(r) === key) || 'General security expert';

export default {
    name: 'GraphLLMSettings',
    props: {
        llmSuggestionsMode: {
            type: String,
            required: true,
        },
    },
    data() {
        return {
            llmSuggestionsModeOptions: [
                {
                    value: 'llm_council_single',
                    text: 'LLM Council (single element)',
                },
                {
                    value: 'llm_council_full',
                    text: 'LLM Council (full diagram)',
                },
                { value: 'basic_single', text: 'Basic (single element)' },
                { value: 'basic_full', text: 'Basic (full diagram)' },
            ],
            selectedCouncilModelIndex: '__none__',
            selectedBasicModelIndex: '__none__',
            useRolesForOptions: [
                {
                    value: 'making_and_rating',
                    text: 'Making and rating suggestions',
                },
                { value: 'making', text: 'Making suggestions' },
                { value: 'rating', text: 'Rating suggestions' },
            ],
        };
    },
    computed: {
        ...mapState({
            llmModels: (state) => (state.llmsettings && state.llmsettings.models) || [],
            councilMembers: (state) => (state.llmsettings && state.llmsettings.council) || [],
            basicModel: (state) => (state.llmsettings && state.llmsettings.basicModel) || null,
            useJsonPrompt: (state) =>
                (state.llmsettings && state.llmsettings.useJsonPrompt) || false,
            useRoles: (state) => (state.llmsettings && state.llmsettings.useRoles) || false,
            useRolesFor: (state) =>
                (state.llmsettings && state.llmsettings.useRolesFor) || 'making_and_rating',
        }),
        selectedMode: {
            get() {
                return this.llmSuggestionsMode;
            },
            set(value) {
                this.$emit('update:llmSuggestionsMode', value);
            },
        },
        llmModelSelectOptions() {
            const options = [{ value: '__none__', text: 'Select model' }];
            (this.llmModels || []).forEach((m, i) => {
                options.push({
                    value: i,
                    text: `${m.provider || 'unknown'}/${m.model || 'unknown'}`,
                });
            });
            return options;
        },
        useJsonPromptSelected: {
            get() {
                return !!this.useJsonPrompt;
            },
            set(value) {
                const current = this.llmSettingsCopy();
                current.useJsonPrompt = !!value;
                this.$store.dispatch(llmActions.set, current);
            },
        },
        useRolesSelected: {
            get() {
                return !!this.useRoles;
            },
            set(value) {
                const current = this.llmSettingsCopy();
                current.useRoles = !!value;
                if (value) {
                    current.council = current.council.map((m) => {
                        if (m.role) return Object.assign({}, m);
                        return Object.assign({}, m, {
                            role: 'general_security_expert',
                        });
                    });
                }
                this.$store.dispatch(llmActions.set, current);
            },
        },
        useRolesForSelected: {
            get() {
                return this.useRolesFor || 'making_and_rating';
            },
            set(value) {
                const current = this.llmSettingsCopy();
                current.useRolesFor = value;
                this.$store.dispatch(llmActions.set, current);
            },
        },
        roleOptions() {
            return ROLES.map((role) => ({
                value: roleToKey(role),
                text: role,
            }));
        },
    },
    watch: {
        llmModels: {
            immediate: true,
            handler() {
                this.syncSelectedBasicModelIndex();
            },
        },
        basicModel: {
            immediate: true,
            handler() {
                this.syncSelectedBasicModelIndex();
            },
        },
    },
    methods: {
        llmSettingsCopy() {
            const current = JSON.parse(
                JSON.stringify(
                    this.$store.state.llmsettings || {
                        models: [],
                        council: [],
                        basicModel: null,
                        useJsonPrompt: false,
                        useRoles: false,
                        useRolesFor: 'making_and_rating',
                    }
                )
            );
            if (!Array.isArray(current.models)) current.models = [];
            if (!Array.isArray(current.council)) current.council = [];
            if (!current.basicModel || typeof current.basicModel !== 'object')
                current.basicModel = null;
            if (typeof current.useJsonPrompt !== 'boolean') current.useJsonPrompt = false;
            if (typeof current.useRoles !== 'boolean') current.useRoles = false;
            if (typeof current.useRolesFor !== 'string') current.useRolesFor = 'making_and_rating';
            return current;
        },
        llmModelIdentity(model) {
            if (!model) return '';
            const identity = {
                provider: model.provider || '',
                model: model.model || '',
                temperature: model.temperature,
                localModel: !!model.localModel,
                baseUrl: model.baseUrl || '',
                APIKey: model.APIKey || '',
            };
            return JSON.stringify(identity);
        },
        addCouncilMember() {
            if (
                this.selectedCouncilModelIndex === null ||
                this.selectedCouncilModelIndex === undefined ||
                this.selectedCouncilModelIndex === '' ||
                this.selectedCouncilModelIndex === '__none__'
            ) {
                return;
            }

            const idx = Number(this.selectedCouncilModelIndex);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.llmModels.length) return;

            const selectedModel = this.llmModels[idx];
            const current = this.llmSettingsCopy();
            const selectedIdentity = this.llmModelIdentity(selectedModel);
            const exists = current.council.some(
                (member) => this.llmModelIdentity(member) === selectedIdentity
            );
            if (exists) {
                if (this.$toast) this.$toast.info('Model already exists in council; adding again');
            }

            const member = Object.assign({}, selectedModel, {
                chairman: current.council.length === 0,
            });
            current.council.push(member);
            this.$store.dispatch(llmActions.set, current);
            this.selectedCouncilModelIndex = '__none__';
        },
        syncSelectedBasicModelIndex() {
            if (!this.basicModel || !Array.isArray(this.llmModels) || this.llmModels.length === 0) {
                this.selectedBasicModelIndex = '__none__';
                return;
            }

            const selectedIdentity = this.llmModelIdentity(this.basicModel);
            const foundIndex = this.llmModels.findIndex(
                (m) => this.llmModelIdentity(m) === selectedIdentity
            );
            this.selectedBasicModelIndex = foundIndex >= 0 ? foundIndex : '__none__';
        },
        setBasicModel() {
            const current = this.llmSettingsCopy();

            if (
                this.selectedBasicModelIndex === null ||
                this.selectedBasicModelIndex === undefined ||
                this.selectedBasicModelIndex === '' ||
                this.selectedBasicModelIndex === '__none__'
            ) {
                current.basicModel = null;
                this.$store.dispatch(llmActions.set, current);
                return;
            }

            const idx = Number(this.selectedBasicModelIndex);
            if (!Number.isInteger(idx) || idx < 0 || idx >= this.llmModels.length) {
                return;
            }

            current.basicModel = Object.assign({}, this.llmModels[idx]);
            this.$store.dispatch(llmActions.set, current);
        },
        setCouncilChairman(index) {
            const current = this.llmSettingsCopy();
            if (!Number.isInteger(index) || index < 0 || index >= current.council.length) return;

            current.council = current.council.map((member, i) => ({
                ...member,
                chairman: i === index,
            }));
            this.$store.dispatch(llmActions.set, current);
        },
        removeCouncilMember(index) {
            const current = this.llmSettingsCopy();
            if (!Number.isInteger(index) || index < 0 || index >= current.council.length) return;

            current.council.splice(index, 1);
            if (current.council.length > 0 && !current.council.some((m) => !!m.chairman)) {
                current.council[0] = Object.assign({}, current.council[0], {
                    chairman: true,
                });
            }
            this.$store.dispatch(llmActions.set, current);
        },
        setCouncilMemberRole(index, roleKey) {
            const current = this.llmSettingsCopy();
            if (!Number.isInteger(index) || index < 0 || index >= current.council.length) return;

            const role = keyToRole(roleKey);
            current.council[index] = Object.assign({}, current.council[index], {
                role: roleKey,
            });
            this.$store.dispatch(llmActions.set, current);
        },
        addLLM() {
            this.$emit('openAddLlm');
        },
        editLlm(model, index) {
            console.debug('editLlm clicked', model, index);
            this.$emit('editLlm', model, index);
        },
        async deleteLlm(model, index) {
            try {
                const confirmMessage = 'Are you sure you want to delete this LLM model?';
                const confirmTitle = 'Confirm Delete';
                const okTitle = 'Delete';
                const cancelTitle = 'Cancel';

                const confirmed = await this.$bvModal.msgBoxConfirm(confirmMessage, {
                    title: confirmTitle,
                    okTitle: okTitle,
                    cancelTitle: cancelTitle,
                    okVariant: 'danger',
                });

                if (!confirmed) return;

                const current = this.llmSettingsCopy();
                if (index >= 0 && index < current.models.length) {
                    const removedModel = current.models[index];
                    current.models.splice(index, 1);
                    if (
                        current.basicModel &&
                        this.llmModelIdentity(current.basicModel) ===
                            this.llmModelIdentity(removedModel)
                    ) {
                        current.basicModel = null;
                    }
                    this.$store.dispatch(llmActions.set, current);
                    if (this.$toast) this.$toast.success('LLM model removed');
                } else {
                    console.warn('deleteLlm: index out of range', index);
                }
            } catch (e) {
                console.error('Failed to remove LLM model', e);
                if (this.$toast) this.$toast.error('Failed to remove LLM model');
            }
        },
        async saveModels() {
            let models =
                (this.$store.state.llmsettings && this.$store.state.llmsettings.models) || [];
            try {
                if (Array.isArray(models)) {
                    models = JSON.parse(JSON.stringify(models)).map((m) => {
                        const copy = Object.assign({}, m);
                        if (Object.prototype.hasOwnProperty.call(copy, 'APIKey'))
                            delete copy.APIKey;
                        if (Object.prototype.hasOwnProperty.call(copy, 'apiKey'))
                            delete copy.apiKey;
                        return copy;
                    });
                } else {
                    models = [];
                }
            } catch (e) {
                models = [];
            }
            if (window && window.electronAPI && typeof window.electronAPI.llmSave === 'function') {
                try {
                    const fileName = `llm-models-${new Date().toISOString()}.json`;
                    window.electronAPI.llmSave(models, fileName);
                } catch (e) {
                    console.error('Failed to request desktop save for models', e);
                    if (this.$toast) this.$toast.error('Failed to export models');
                }
                return;
            }

            try {
                const payload = JSON.stringify(models, null, 2);
                if (window.showSaveFilePicker) {
                    const opts = {
                        suggestedName: `llm-models-${new Date().toISOString()}.json`,
                        types: [
                            {
                                description: 'JSON',
                                accept: { 'application/json': ['.json'] },
                            },
                        ],
                    };
                    const handle = await window.showSaveFilePicker(opts);
                    const writable = await handle.createWritable();
                    await writable.write(payload);
                    await writable.close();
                    if (this.$toast) this.$toast.success('Models exported');
                    return;
                }

                const blob = new Blob([payload], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `llm-models-${new Date().toISOString()}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                if (this.$toast) this.$toast.success('Models exported');
            } catch (e) {
                console.error('Failed to save models', e);
                if (this.$toast) this.$toast.error('Failed to export models');
            }
        },
        importModels() {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            input.addEventListener('change', async (ev) => {
                const file = ev.target.files && ev.target.files[0];
                if (!file) return;
                try {
                    const text = await file.text();
                    let parsed = null;
                    try {
                        parsed = JSON.parse(text);
                    } catch (err) {
                        if (this.$toast) this.$toast.error('Invalid JSON file');
                        return;
                    }
                    let importedModels = null;
                    if (Array.isArray(parsed)) {
                        importedModels = parsed;
                    } else if (
                        parsed &&
                        typeof parsed === 'object' &&
                        Array.isArray(parsed.models)
                    ) {
                        importedModels = parsed.models;
                    }
                    if (!Array.isArray(importedModels)) {
                        if (this.$toast)
                            this.$toast.error(
                                'Imported JSON must be a model array or { models: [] }'
                            );
                        return;
                    }

                    const current = this.llmSettingsCopy();
                    current.models = importedModels;
                    if (
                        current.basicModel &&
                        !current.models.some(
                            (m) =>
                                this.llmModelIdentity(m) ===
                                this.llmModelIdentity(current.basicModel)
                        )
                    ) {
                        current.basicModel = null;
                    }
                    this.$store.dispatch(llmActions.set, current);
                    if (this.$toast) this.$toast.success('Models imported');
                } catch (e) {
                    console.error('Failed to import models', e);
                    if (this.$toast) this.$toast.error('Failed to import models');
                }
            });
            input.click();
        },
    },
};
</script>
