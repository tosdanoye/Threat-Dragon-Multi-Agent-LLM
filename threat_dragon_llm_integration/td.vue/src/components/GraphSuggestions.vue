<template>
    <b-card :class="'threat-card'" :style="ratingCardStyle">
        <b-card-text>
            <b-row>
                <b-col>
                    <a href="javascript:void(0)" @click="suggestionSelected()">{{
                        title || 'Unknown Threat'
                    }}</a>
                </b-col>
            </b-row>
            <b-row>
                <b-col>
                    {{ type }}
                </b-col>
            </b-row>
            <b-row>
                <b-col>
                    <div class="suggestion-badges">
                        <b-badge v-if="!!modelType" class="model-badge">{{ modelType }}</b-badge>
                        <b-badge
                            v-if="resolvedRating !== null && resolvedRating !== undefined"
                            :class="['rating-badge', ratingClass]"
                            >{{ ratingText }}</b-badge
                        >
                    </div>
                </b-col>
            </b-row>
            <b-row v-if="!!llmModelName">
                <b-col>
                    <small class="llm-model-name">{{ llmModelName }}</small>
                </b-col>
            </b-row>
        </b-card-text>
    </b-card>
</template>

<style lang="scss" scoped>
.threat-card {
    font-size: 14px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
}

.threat-title {
    margin-bottom: 5px;
}
.threat-card a,
.threat-card .card-text,
.threat-card .row,
.threat-card .col {
    min-width: 0;
}
.threat-card a,
.threat-card .llm-model-name,
.threat-card .col {
    overflow-wrap: anywhere;
    word-break: break-word;
}
.llm-model-name {
    color: #666666;
}
/* badges row: keep badges on single line and vertically centered */
.suggestion-badges {
    display: flex;
    align-items: center;
    gap: 8px;
}
.rating-badge {
    margin-left: auto;
}
/* Rating color classes */
.rating-dark-green {
    background-color: #006400; /* dark green */
    color: #ffffff;
}
.rating-light-green {
    background-color: #8bc34a; /* light green */
    color: #000000;
}
.rating-yellow {
    background-color: #ffd54f; /* yellow/amber */
    color: #000000;
}
.rating-light-red {
    background-color: #ffcdd2; /* light red */
    color: #000000;
}
</style>

<script>
export default {
    name: 'TdGraphSuggestions',
    props: {
        suggestion: { type: Object, default: null },
        status: { type: String },
        severity: { type: String },
        description: { type: String },
        title: { type: String },
        type: { type: String },
        mitigation: { type: String },
        modelType: { type: String },
        number: { type: Number },
        rating: { type: Number },
        llmRating: { type: Number },
        llmModelName: { type: String },
    },
    computed: {
        resolvedRating() {
            return this.llmRating !== undefined && this.llmRating !== null
                ? this.llmRating
                : this.rating;
        },
        ratingClass() {
            const r = this.resolvedRating || 0;
            if (r >= 0.9) return 'rating-dark-green';
            if (r >= 0.7) return 'rating-light-green';
            if (r >= 0.5) return 'rating-yellow';
            return 'rating-light-red';
        },
        ratingCardStyle() {
            if (this.resolvedRating === null || this.resolvedRating === undefined) {
                return { backgroundColor: '#ffffff' };
            }
            const r = this.resolvedRating || 0;
            if (r >= 0.9) return { backgroundColor: '#f0fff0' };
            if (r >= 0.7) return { backgroundColor: '#f9fff7' };
            if (r >= 0.5) return { backgroundColor: '#fffef9' };
            return { backgroundColor: '#fffbfb' };
        },
        ratingText() {
            const r = Number(this.resolvedRating) || 0;
            const pct = r <= 1 ? r * 100 : r;
            const rounded = Math.round(pct * 10) / 10; // one decimal
            if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
                return `${Math.round(rounded)}%`;
            }
            return `${rounded.toFixed(1)}%`;
        },
    },
    methods: {
        suggestionSelected() {
            const payload = this.suggestion || {
                status: this.status,
                severity: this.severity,
                description: this.description,
                title: this.title,
                type: this.type,
                mitigation: this.mitigation,
                modelType: this.modelType,
                number: this.number,
                llmRating: this.resolvedRating,
                llmModelName: this.llmModelName,
            };
            this.$emit('suggestionSelected', payload, 'old');
        },
    },
};
</script>
