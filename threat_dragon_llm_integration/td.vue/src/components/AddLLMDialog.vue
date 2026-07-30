<template>
    <div>
        <b-modal
            id="add-llm"
            size="lg"
            ok-variant="primary"
            header-bg-variant="primary"
            header-text-variant="light"
            :title="editing ? 'Edit LLM' : 'Add LLM'"
            ref="editModal"
            @hidden="onHidden"
        >
            <b-form>
                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="provider-group"
                            :label="'Provider'"
                            label-for="provider-select"
                        >
                            <b-form-select
                                id="provider-select"
                                v-model="provider"
                                :options="providers"
                            ></b-form-select>
                        </b-form-group>

                        <b-alert v-if="provider === 'deepseek'" show variant="warning" class="mb-3">
                            Structured-output results may be unreliable when using DeepSeek
                            reasoning models such as <code>deepseek-reasoner</code> / R1. For this
                            application, chat models such as <code>deepseek-chat</code> are
                            recommended.
                        </b-alert>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col>
                        <b-form-group id="model-group" :label="'Model Name'" label-for="model-name">
                            <b-form-input
                                id="model-name"
                                v-model="modelName"
                                type="text"
                                :placeholder="
                                    provider === 'deepseek'
                                        ? 'e.g. deepseek-chat'
                                        : 'e.g. ggml-model.bin'
                                "
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row>
                    <b-col>
                        <b-form-group
                            id="temperature-group"
                            :label="'Temperature'"
                            label-for="temperature-input"
                        >
                            <b-form-input
                                id="temperature-input"
                                v-model="temperature"
                                type="number"
                                inputmode="decimal"
                                placeholder="0.0 - 2.0 (max 2 decimals)"
                                min="0"
                                max="2"
                                step="0.01"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <!-- Ollama-specific options -->
                <b-form-row v-if="provider === 'ollama'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="localModel"
                                >Model runs locally</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group"
                            :label="'Custom base URL'"
                            label-for="baseurl-input"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. http://localhost:11434"
                            ></b-form-input>
                        </b-form-group>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group"
                            :label="'API Key'"
                            label-for="apikey-input"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row v-else-if="provider === 'openai'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group-openai"
                            :label="'API Key'"
                            label-for="apikey-input-openai"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input-openai"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group-openai"
                            :label="'Custom base URL'"
                            label-for="baseurl-input-openai"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input-openai"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. https://api.openai.com/v1"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row v-else-if="provider === 'anthropic'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group-anthropic"
                            :label="'API Key'"
                            label-for="apikey-input-anthropic"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input-anthropic"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group-anthropic"
                            :label="'Custom base URL'"
                            label-for="baseurl-input-anthropic"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input-anthropic"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. https://api.anthropic.com"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row v-else-if="provider === 'google'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group-google"
                            :label="'API Key'"
                            label-for="apikey-input-google"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input-google"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group-google"
                            :label="'Custom base URL'"
                            label-for="baseurl-input-google"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input-google"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. https://generativelanguage.googleapis.com/v1beta"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row v-else-if="provider === 'xai'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group-xai"
                            :label="'API Key'"
                            label-for="apikey-input-xai"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input-xai"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group-xai"
                            :label="'Custom base URL'"
                            label-for="baseurl-input-xai"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input-xai"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. https://api.x.ai/v1"
                            ></b-form-input>
                        </b-form-group>
                    </b-col>
                </b-form-row>

                <b-form-row v-else-if="provider === 'deepseek'">
                    <b-col>
                        <div class="d-flex align-items-center" style="gap: 12px">
                            <b-form-checkbox v-model="localModel"
                                >Model runs locally</b-form-checkbox
                            >
                            <b-form-checkbox v-model="customBaseUrl"
                                >Model uses custom baseurl</b-form-checkbox
                            >
                            <b-form-checkbox v-model="apiKeyRequired"
                                >Model requires API key</b-form-checkbox
                            >
                        </div>

                        <b-form-group
                            v-if="customBaseUrl"
                            id="baseurl-group-deepseek"
                            :label="'Custom base URL'"
                            label-for="baseurl-input-deepseek"
                            class="mt-2"
                        >
                            <b-form-input
                                id="baseurl-input-deepseek"
                                v-model="baseUrl"
                                type="text"
                                placeholder="e.g. https://api.deepseek.com or http://localhost:8000"
                            ></b-form-input>
                        </b-form-group>

                        <b-form-group
                            v-if="apiKeyRequired"
                            id="apikey-group-deepseek"
                            :label="'API Key'"
                            label-for="apikey-input-deepseek"
                            class="mt-2"
                        >
                            <b-input-group>
                                <b-form-input
                                    id="apikey-input-deepseek"
                                    v-model="apiKey"
                                    :type="showApiKeyInput ? 'text' : 'password'"
                                    placeholder="Enter API key"
                                ></b-form-input>
                                <b-input-group-append>
                                    <b-button
                                        variant="outline-secondary"
                                        @click="toggleApiKeyVisibility"
                                        :aria-label="
                                            showApiKeyInput
                                                ? 'Hide API key input'
                                                : 'Show API key input'
                                        "
                                    >
                                        <svg
                                            v-if="!showApiKeyInput"
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8a13.133 13.133 0 0 1-1.66 2.043C11.879 11.332 10.12 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.133 13.133 0 0 1 1.172 8z"
                                            ></path>
                                            <path
                                                d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
                                            ></path>
                                        </svg>
                                        <svg
                                            v-else
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path
                                                d="M13.359 11.238l1.387 1.387-.707.707-1.415-1.414A8.81 8.81 0 0 1 8 13.5C3 13.5 0 8 0 8a15.89 15.89 0 0 1 3.042-3.862L1.146 2.243l.708-.707 12.505 12.505-.707.707-1.293-1.293zM4.1 5.094A13.133 13.133 0 0 0 1.172 8a13.133 13.133 0 0 0 1.66 2.043C4.121 11.332 5.88 12.5 8 12.5a7.77 7.77 0 0 0 3.36-.738l-1.27-1.27A2.5 2.5 0 0 1 5.51 5.91L4.1 5.094z"
                                            ></path>
                                            <path
                                                d="M8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.37.65-.85 1.35-1.455 2.043l-.721-.721A12.07 12.07 0 0 0 13.828 8a12.07 12.07 0 0 0-1.367-1.678C11.238 5.1 9.74 4.146 8 4.02z"
                                            ></path>
                                        </svg>
                                    </b-button>
                                </b-input-group-append>
                            </b-input-group>
                            <small
                                v-if="originalModel && originalModel.APIKey"
                                class="text-muted d-block mt-1"
                            >
                                {{ maskedOriginalApiKey() }}. Enter a new API key to override
                            </small>
                        </b-form-group>
                    </b-col>
                </b-form-row>
            </b-form>

            <template #modal-footer>
                <div class="w-100">
                    <b-button variant="secondary" class="float-left" @click="hideModal()">
                        Cancel
                    </b-button>
                    <b-button variant="danger" class="float-right" @click="submit()">
                        {{ editing ? 'Update' : 'Add' }}
                    </b-button>
                </div>
            </template>
        </b-modal>
    </div>
</template>

<script>
import llmActions from '@/store/actions/llmsettings.js';

export default {
    name: 'TdAddLlmDialog',
    data() {
        return {
            provider: 'ollama',
            modelName: '',
            providers: [
                { value: 'ollama', text: 'Ollama' },
                { value: 'openai', text: 'OpenAI' },
                { value: 'anthropic', text: 'Anthropic' },
                { value: 'google', text: 'Google Gemini' },
                { value: 'xai', text: 'xAI Grok' },
                { value: 'deepseek', text: 'DeepSeek' },
            ],
            temperature: 0.1,
            localModel: true,
            customBaseUrl: false,
            apiKeyRequired: false,
            baseUrl: '',
            apiKey: '',
            showApiKeyInput: false,
            editing: false,
            editIndex: null,
            originalModel: null,
        };
    },
    watch: {
        provider(newProvider) {
            this.applyProviderDefaults(newProvider);
        },
    },
    methods: {
        applyProviderDefaults(provider) {
            if (
                provider === 'openai' ||
                provider === 'anthropic' ||
                provider === 'google' ||
                provider === 'xai'
            ) {
                this.localModel = false;
                this.apiKeyRequired = true;
                this.customBaseUrl = false;
                return;
            }

            if (provider === 'deepseek') {
                this.localModel = false;
                this.apiKeyRequired = true;
                this.customBaseUrl = false;
                return;
            }

            if (provider === 'ollama') {
                this.localModel = true;
                this.apiKeyRequired = false;
                this.customBaseUrl = false;
            }
        },
        showModalForEdit(modelObj, index) {
            if (!modelObj) return;
            // populate fields from existing model
            this.provider = modelObj.provider || this.provider;
            this.modelName = modelObj.model || this.modelName;
            this.temperature =
                typeof modelObj.temperature !== 'undefined'
                    ? modelObj.temperature
                    : this.temperature;
            this.localModel = !!modelObj.localModel;
            this.customBaseUrl = !!modelObj.baseUrl;
            this.apiKeyRequired = !!modelObj.APIKey;
            this.baseUrl = modelObj.baseUrl || '';
            // do NOT prefill APIKey into UI for security, leave empty
            this.apiKey = '';
            this.showApiKeyInput = false;
            this.editing = true;
            this.editIndex = index;
            // keep original for API key checks
            try {
                this.originalModel = JSON.parse(JSON.stringify(modelObj));
            } catch (e) {
                this.originalModel = Object.assign({}, modelObj);
            }
            this.showModal();
        },
        showModal() {
            // If not in editing mode, reset fields to defaults so no previous object is shown
            if (!this.editing) this.resetFields();
            if (this.$refs.editModal && typeof this.$refs.editModal.show === 'function') {
                this.$refs.editModal.show();
            }
        },
        hideModal() {
            if (this.$refs.editModal && typeof this.$refs.editModal.hide === 'function') {
                this.$refs.editModal.hide();
            }
            // reset edit state when hiding
            this.editing = false;
            this.editIndex = null;
            this.originalModel = null;
            this.showApiKeyInput = false;
        },

        onHidden() {
            // Ensure closing via the close button or backdrop behaves like Cancel
            this.editing = false;
            this.editIndex = null;
            this.originalModel = null;
            this.showApiKeyInput = false;
        },

        resetFields() {
            this.provider = 'ollama';
            this.modelName = '';
            this.temperature = 0.1;
            this.localModel = true;
            this.customBaseUrl = false;
            this.apiKeyRequired = false;
            this.baseUrl = '';
            this.apiKey = '';
            this.showApiKeyInput = false;
            this.editing = false;
            this.editIndex = null;
            this.originalModel = null;
        },

        toggleApiKeyVisibility() {
            this.showApiKeyInput = !this.showApiKeyInput;
        },

        maskedOriginalApiKey() {
            if (!this.originalModel || !this.originalModel.APIKey) return null;
            try {
                const k = String(this.originalModel.APIKey);
                return `${k.substr(0, 6)}... api key is already configured`;
            } catch (e) {
                return 'api key is already configured';
            }
        },
        parseTemperature() {
            if (this.temperature === null) return null;
            const normalized = String(this.temperature).replace(',', '.').trim();
            if (normalized === '') return null;
            // Reject non-numeric strings early
            if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
            const parts = normalized.split('.');
            if (parts[1] && parts[1].length > 2) return null; // more than 2 decimals
            const num = Number(normalized);
            if (!isFinite(num)) return null;
            if (num < 0 || num > 2) return null;
            // Round to two decimals for storage
            return Math.round(num * 100) / 100;
        },
        submit() {
            const temp = this.parseTemperature();
            if (
                temp === null ||
                isNaN(temp) ||
                !this.modelName ||
                this.modelName.trim() === '' ||
                !this.provider ||
                this.provider.trim() === ''
            ) {
                // keep modal open so user can fix
                return;
            }

            // If user enabled custom fields, they must supply values
            if (this.customBaseUrl && (!this.baseUrl || this.baseUrl.trim() === '')) {
                return;
            }
            // API key requirement:
            // - If not editing, and apiKeyRequired -> must provide API key
            // - If editing and originalModel has APIKey, user may leave field blank (keep existing)
            // - If editing and originalModel has no APIKey, must provide API key when apiKeyRequired
            if (this.apiKeyRequired) {
                const hasNew = this.apiKey && String(this.apiKey).trim() !== '';
                const hasOld = !!(this.originalModel && this.originalModel.APIKey);
                if (!hasNew && !hasOld) return;
            }

            const payload = { provider: this.provider, model: this.modelName, temperature: temp };
            // Add booleans/optional values
            payload.localModel =
                this.provider === 'ollama' || this.provider === 'deepseek'
                    ? !!this.localModel
                    : false;
            if (this.baseUrl && this.baseUrl.trim() !== '') payload.baseUrl = this.baseUrl.trim();
            if (this.apiKey && this.apiKey.trim() !== '') payload.APIKey = this.apiKey;
            else if (this.editing && this.originalModel && this.originalModel.APIKey) {
                // preserve existing API key when editing and user did not enter a new one
                payload.APIKey = this.originalModel.APIKey;
            }
            try {
                if (this.editing && Number.isInteger(this.editIndex)) {
                    // update existing model in store
                    const current = JSON.parse(
                        JSON.stringify(this.$store.state.llmsettings || { models: [] })
                    );
                    if (!Array.isArray(current.models)) current.models = [];
                    if (this.editIndex >= 0 && this.editIndex < current.models.length) {
                        current.models.splice(this.editIndex, 1, payload);
                        this.$store.dispatch(llmActions.set, current);
                    } else {
                        // fallback to add
                        this.$store.dispatch(llmActions.addModel, payload);
                    }
                } else {
                    this.$store.dispatch(llmActions.addModel, payload);
                }
            } catch (e) {
                console.warn('Failed to save LLM model', e);
            }
            this.hideModal();
        },
    },
};
</script>

<style scoped></style>
