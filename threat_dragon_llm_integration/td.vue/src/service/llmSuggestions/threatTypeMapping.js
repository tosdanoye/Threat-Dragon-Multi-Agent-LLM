/* eslint-disable indent */
import { cleanInline } from './textHelpers';

const STRIDE = [
    'Spoofing',
    'Tampering',
    'Repudiation',
    'Information disclosure',
    'Denial of service',
    'Elevation of privilege',
];

const LINDDUN = [
    'Linkability',
    'Identifiability',
    'Non-repudiation',
    'Detectability',
    'Disclosure of information',
    'Unawareness',
    'Non-compliance',
];

const PLOT4AI = [
    'Technique & Processes',
    'Accessibility',
    'Identifiability & Linkability',
    'Security',
    'Safety',
    'Unawareness',
    'Ethics & Human Rights',
    'Non-compliance',
];

const CIA = ['Confidentiality', 'Integrity', 'Availability'];
const DIE = ['Distributed', 'Immutable', 'Ephemeral'];

const STRIDE_THREAT_TYPES_BY_ELEMENT = {
    actor: ['Spoofing', 'Repudiation'],
    process: STRIDE,
    flow: ['Tampering', 'Information disclosure', 'Denial of service'],
    store: ['Tampering', 'Repudiation', 'Information disclosure', 'Denial of service'],
};

const LINDDUN_THREAT_TYPES_BY_ELEMENT = {
    actor: ['Linkability', 'Identifiability', 'Unawareness'],
    flow: [
        'Linkability',
        'Identifiability',
        'Non-repudiation',
        'Detectability',
        'Disclosure of information',
        'Non-compliance',
    ],
    store: [
        'Linkability',
        'Identifiability',
        'Non-repudiation',
        'Detectability',
        'Disclosure of information',
        'Non-compliance',
    ],
    process: [
        'Linkability',
        'Identifiability',
        'Non-repudiation',
        'Detectability',
        'Disclosure of information',
        'Non-compliance',
    ],
};

const PLOT4AI_THREAT_TYPES_BY_ELEMENT = {
    actor: [
        'Accessibility',
        'Identifiability & Linkability',
        'Security',
        'Safety',
        'Unawareness',
        'Ethics & Human Rights',
    ],
    store: [
        'Technique & Processes',
        'Accessibility',
        'Identifiability & Linkability',
        'Security',
        'Non-compliance',
    ],
    flow: ['Technique & Processes', 'Identifiability & Linkability', 'Security', 'Non-compliance'],
    process: [
        'Technique & Processes',
        'Accessibility',
        'Identifiability & Linkability',
        'Security',
        'Non-compliance',
    ],
};

// -------------------------
// Threat type mapping
// -------------------------
export function normalizeDiagramType(diagramType) {
    return cleanInline(diagramType)
        .replace(/[^A-Za-z0-9]/g, '')
        .toUpperCase();
}

export function normalizeElementClassification(elementClassification) {
    const normalized = cleanInline(elementClassification)
        .replace(/[^A-Za-z0-9]/g, '')
        .toLowerCase();

    if (
        normalized === 'externalentity' ||
        normalized === 'external' ||
        normalized === 'entity' ||
        normalized === 'actor'
    ) {
        return 'actor';
    }
    if (normalized === 'process') return 'process';
    if (normalized === 'dataflow' || normalized === 'flow') return 'flow';
    if (normalized === 'datastore' || normalized === 'store') return 'store';

    return '';
}

export function resolveElementClassificationFromCell(cell) {
    const shape = cleanInline(cell?.shape || '')
        .replace(/[^A-Za-z0-9]/g, '')
        .toLowerCase();
    const type = cleanInline(cell?.data?.type || '')
        .replace(/[^A-Za-z0-9]/g, '')
        .toLowerCase();

    if (shape === 'actor' || type === 'tmactor') return 'actor';
    if (shape === 'process' || type === 'tmprocess') return 'process';
    if (shape === 'store' || type === 'tmstore') return 'store';
    if (shape === 'flow' || type === 'tmflow') return 'flow';

    return '';
}

export function allowedThreatTypesForDiagram(diagramType) {
    const GENERIC = Array.from(new Set([...STRIDE, ...LINDDUN, ...CIA, ...DIE, ...PLOT4AI]));
    const norm = normalizeDiagramType(diagramType);

    if (norm === 'STRIDE') return STRIDE;
    if (norm === 'LINDDUN') return LINDDUN;
    if (norm === 'CIA') return CIA;
    if (norm === 'CIADIE' || norm === 'DIE') return Array.from(new Set([...CIA, ...DIE]));
    if (norm === 'PLOT4AI') return PLOT4AI;
    if (norm === 'GENERIC') return GENERIC;

    return GENERIC;
}

export function allowedThreatTypesForElement(diagramType, elementClassification) {
    const normDiagramType = normalizeDiagramType(diagramType);
    const normElement = normalizeElementClassification(elementClassification);

    if (normDiagramType === 'STRIDE' && normElement) {
        return STRIDE_THREAT_TYPES_BY_ELEMENT[normElement] || STRIDE;
    }
    if (normDiagramType === 'LINDDUN' && normElement) {
        return LINDDUN_THREAT_TYPES_BY_ELEMENT[normElement] || LINDDUN;
    }
    if (normDiagramType === 'PLOT4AI' && normElement) {
        return PLOT4AI_THREAT_TYPES_BY_ELEMENT[normElement] || PLOT4AI;
    }
    if (normDiagramType === 'GENERIC' && normElement) {
        const genericElementTypes = [
            ...(STRIDE_THREAT_TYPES_BY_ELEMENT[normElement] || STRIDE),
            ...(LINDDUN_THREAT_TYPES_BY_ELEMENT[normElement] || LINDDUN),
            ...(PLOT4AI_THREAT_TYPES_BY_ELEMENT[normElement] || PLOT4AI),
            ...CIA,
            ...DIE,
        ];
        return Array.from(new Set(genericElementTypes));
    }

    return allowedThreatTypesForDiagram(diagramType);
}

export function buildStrideElementThreatTypeRulesLine(diagramType) {
    if (normalizeDiagramType(diagramType) !== 'STRIDE') return '';

    return 'For STRIDE, apply element-specific type mapping: actor -> "Spoofing", "Repudiation"; process -> "Spoofing", "Tampering", "Repudiation", "Information disclosure", "Denial of service", "Elevation of privilege"; flow -> "Tampering", "Information disclosure", "Denial of service"; store -> "Tampering", "Repudiation", "Information disclosure", "Denial of service".';
}

export function buildLinddunElementThreatTypeRulesLine(diagramType) {
    if (normalizeDiagramType(diagramType) !== 'LINDDUN') return '';

    return 'For LINDDUN, apply element-specific type mapping (Entity means Actor): actor/entity -> "Linkability", "Identifiability", "Unawareness"; flow/data flow -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance"; store/data store -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance"; process -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance".';
}

export function buildPlot4aiElementThreatTypeRulesLine(diagramType) {
    if (normalizeDiagramType(diagramType) !== 'PLOT4AI') return '';

    return 'For PLOT4AI, apply element-specific type mapping: actor -> "Accessibility", "Identifiability & Linkability", "Security", "Safety", "Unawareness", "Ethics & Human Rights"; flow -> "Technique & Processes", "Identifiability & Linkability", "Security", "Non-compliance"; store -> "Technique & Processes", "Accessibility", "Identifiability & Linkability", "Security", "Non-compliance"; process -> "Technique & Processes", "Accessibility", "Identifiability & Linkability", "Security", "Non-compliance".';
}

export function buildGenericElementThreatTypeRulesLine(diagramType) {
    if (normalizeDiagramType(diagramType) !== 'GENERIC') return '';

    return 'For GENERIC, apply these explicit element-specific mappings. STRIDE: actor -> "Spoofing", "Repudiation"; process -> "Spoofing", "Tampering", "Repudiation", "Information disclosure", "Denial of service", "Elevation of privilege"; flow -> "Tampering", "Information disclosure", "Denial of service"; store -> "Tampering", "Repudiation", "Information disclosure", "Denial of service". LINDDUN: actor/entity -> "Linkability", "Identifiability", "Unawareness"; flow/data flow -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance"; store/data store -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance"; process -> "Linkability", "Identifiability", "Non-repudiation", "Detectability", "Disclosure of information", "Non-compliance". PLOT4AI: actor -> "Accessibility", "Identifiability & Linkability", "Security", "Safety", "Unawareness", "Ethics & Human Rights"; flow -> "Technique & Processes", "Identifiability & Linkability", "Security", "Non-compliance"; store -> "Technique & Processes", "Accessibility", "Identifiability & Linkability", "Security", "Non-compliance"; process -> "Technique & Processes", "Accessibility", "Identifiability & Linkability", "Security", "Non-compliance". CIA and DIE do not have element mappings, so all CIA/DIE threat types are allowed for any element.';
}

export function buildFrameworkElementThreatTypeRulesLine(diagramType) {
    const norm = normalizeDiagramType(diagramType);

    switch (norm) {
        case 'STRIDE':
            return buildStrideElementThreatTypeRulesLine(diagramType);
        case 'LINDDUN':
            return buildLinddunElementThreatTypeRulesLine(diagramType);
        case 'PLOT4AI':
            return buildPlot4aiElementThreatTypeRulesLine(diagramType);
        case 'GENERIC':
            return buildGenericElementThreatTypeRulesLine(diagramType);
        default:
            return 'All elements can use any allowed threat type.';
    }
}
