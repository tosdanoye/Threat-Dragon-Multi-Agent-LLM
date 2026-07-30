import { findComponent, listComponents } from './componentLookup';
import { cleanInline, cleanText } from './textHelpers';
import { extractName, extractLabelText } from './labelOrNameExtraction';
import {
    componentKind,
    isComponentCell,
    isFlowCell,
    isTrustBoundaryBox,
    isTrustBoundaryCurve,
} from './cellTypeHelpers';
import { extractPropsString } from './propertyExtraction';
import {
    getCellCenter,
    pointInRect,
    boundaryCurvePoints,
    segmentIntersectsPolyline,
} from './geometryHelpers';
import { quoteList } from './componentLookup';
import {
    allowedThreatTypesForDiagram,
    allowedThreatTypesForElement,
    buildFrameworkElementThreatTypeRulesLine,
    resolveElementClassificationFromCell,
} from './threatTypeMapping';
import { normalizeYesNoUnknown, normalizePublicPrivateUnknown } from './flowPropertiesConverters';
import {
    ALL_COMPONENTS_SECTION_INTRO,
    ALL_FLOWS_SECTION_INTRO,
    buildDiagramContextDescriptionSentence,
    buildDiagramContextGlobalNotesSentence,
    buildDiagramContextIntroSentences,
    buildDiagramFlowConnectionSentence,
    buildDiagramFlowCrossedTrustBoundariesSentence,
    buildDiagramFlowDirectionSentence,
    buildDiagramFlowPropertiesSentence,
    buildFullDiagramComponentDescriptionSentence,
    buildFullDiagramComponentInsideBoundaryBoxesSentence,
    buildFullDiagramComponentKindSentence,
    buildFullDiagramComponentNameSentence,
    buildFullDiagramComponentPropertiesSentence,
    buildOutputGuidanceRulesForFullDiagram,
    buildFlowConnectionSentence,
    buildFlowDirectionRelativeToFocusSentence,
    buildFlowOtherComponentOutOfScopeSentence,
    buildExistingThreatDescriptionLine,
    buildExistingThreatInlineItem,
    buildExistingThreatMitigationLine,
    buildExistingThreatTitleLine,
    buildExistingThreatTypeLine,
    buildFocusComponentDescriptionSentence,
    buildFocusFlowConnectionSentence,
    buildFocusFlowCrossedTrustBoundariesSentence,
    buildFocusFlowDirectionSentence,
    buildFocusFlowDoesNotCrossTrustBoundariesSentence,
    buildFocusFlowEndpointKindsSentence,
    buildFocusFlowEndpointOutOfScopeSentence,
    buildFocusFlowMissingEndpointsSentence,
    buildFocusFlowNormalizedSecuritySentence,
    buildFocusComponentInsideBoundaryBoxesSentence,
    buildFocusComponentKindSentence,
    buildFocusComponentNameSentence,
    buildFocusComponentPropertiesSentence,
    buildOutputGuidanceRules,
    CONNECTED_FLOWS_SECTION_INTRO,
    EXISTING_THREATS_DO_NOT_DUPLICATE_OR_EDIT_SENTENCE,
    EXISTING_THREATS_INLINE_INTRO,
    EXISTING_THREATS_SECTION_INTRO,
    FOCUS_COMPONENT_OUTSIDE_ANY_TRUST_BOUNDARY_SENTENCE,
    NO_EXISTING_THREATS_FOR_FOCUS_COMPONENT_SENTENCE,
    NO_COMPONENTS_FOUND_IN_DIAGRAM_SENTENCE,
    NO_CONNECTED_FLOWS_FOR_FOCUS_COMPONENT_SENTENCE,
    NO_FLOWS_FOUND_IN_DIAGRAM_SENTENCE,
    TASK_SECTION_FULL_DIAGRAM,
    TASK_SECTION_SINGLE_FOCUS_COMPONENT,
} from './promptTextConstants';

/**
 * This function builds a detailed prompt string for LLM threat modeling suggestions
 * based on the given Threat Dragon diagram and focus component.
 *
 * It extracts relevant information about the diagram, the focus component,
 * and its connected flows, and formats it into a structured prompt
 * with clear instructions and context for the LLM.
 *
 * The function is provided with a diagram object
 * and a focus selector (which can be an id, name, or cell object).
 *
 * It can be targeted to generate suggestions for either a single focus component
 * or the entire diagram.
 *
 * @param {Object} diagram - The Threat Dragon diagram object
 * @param {*} focusSelectorOrCell - The focus component selector (id, name, or cell object)
 * @param {(string|Object)} target - Target mode selector (single or diagram/full)
 * @param {Object} options - Additional options for prompt generation
 * @returns {string} - The built prompt string
 */
export function buildPromptFromDiagram(diagram, focusSelectorOrCell, target, options = {}) {
    // If diagram or cells array is missing, we cannot proceed
    if (!diagram || !Array.isArray(diagram.cells)) {
        throw new Error('diagram must be a Threat Dragon diagram object with a cells[] array');
    }

    const targetMode = resolveTargetMode(target);
    const useJsonPrompt = resolveUseJsonPrompt(target, options);

    if (useJsonPrompt) {
        if (isFullDiagramTarget(targetMode)) {
            return buildFullDiagramJsonPrompt(diagram);
        }

        return buildSingleFocusJsonPrompt(diagram, focusSelectorOrCell);
    }

    if (isFullDiagramTarget(targetMode)) {
        return buildFullDiagramPrompt(diagram);
    }

    return buildSingleFocusPrompt(diagram, focusSelectorOrCell);
}

function resolveUseJsonPrompt(target, options = {}) {
    if (options && typeof options === 'object' && options.useJsonPrompt === true) {
        return true;
    }
    if (!target || typeof target !== 'object') return false;
    return target.useJsonPrompt === true;
}

function resolveTargetMode(target) {
    if (!target) return 'single';
    if (typeof target === 'string') return target.toLowerCase();

    if (typeof target === 'object') {
        const mode = target?.mode || target?.type || target?.target || target?.scope;
        if (typeof mode === 'string') return mode.toLowerCase();

        if (target?.diagram === true || target?.fullDiagram === true || target?.all === true) {
            return 'diagram';
        }
    }

    return 'single';
}

function isFullDiagramTarget(targetMode) {
    return targetMode === 'diagram' || targetMode === 'full' || targetMode === 'all';
}

function safeJsonStringify(value) {
    const seen = new WeakSet();

    return JSON.stringify(
        value,
        (key, current) => {
            if (typeof current === 'function') return undefined;
            if (current && typeof current === 'object') {
                if (seen.has(current)) return '[Circular]';
                seen.add(current);
            }
            return current;
        },
        2
    );
}

function pickDiagramMeta(diagram, cells) {
    const title = cleanInline(diagram?.title || 'Untitled');
    const diagramType = cleanInline(diagram?.diagramType || 'Unknown');
    const diagramDescription = cleanText(diagram?.placeholder || diagram?.description || '');
    const globalTextBlocks = (cells || [])
        .filter((c) => c?.data?.type === 'tm.Text' || c?.shape === 'td-text-block')
        .map((c) => ({
            id: c?.id || null,
            shape: c?.shape || null,
            data: c?.data || {},
            attrs: c?.attrs || {},
        }));

    return {
        title,
        diagramType,
        diagramDescription,
        globalTextBlocks,
    };
}

function pickComponentSummary(cell) {
    if (!cell) return null;

    return {
        id: cell?.id || null,
        shape: cell?.shape || null,
        name: extractName(cell) || '',
        kind: componentKind(cell),
        data: {
            outOfScope: cell?.data?.outOfScope === true,
            reasonOutOfScope: cleanText(cell?.data?.reasonOutOfScope || ''),
        },
    };
}

function pickTrustBoundarySummary(boundary) {
    return {
        id: boundary?.id || null,
        shape: boundary?.shape || null,
        name: cleanInline(
            boundary?.data?.name || boundary?.attrs?.label?.text || extractLabelText(boundary)
        ),
        data: {
            isTrustBoundary: boundary?.data?.isTrustBoundary === true,
        },
    };
}

function buildSingleFocusJsonPrompt(diagram, focusSelectorOrCell) {
    const cells = diagram.cells;
    const focusCell = resolveFocusCell(diagram, focusSelectorOrCell);

    if (focusCell && isFlowCell(focusCell)) {
        return buildSingleFlowJsonPrompt(diagram, focusCell);
    }

    const focusComponentCell = findComponent(diagram, focusSelectorOrCell, isComponentCell);
    if (!focusComponentCell) {
        const names = listComponents(diagram, isComponentCell)
            .map((c) => `${c.kind}: ${c.name} (id=${c.id})`)
            .join('\n');
        throw new Error(`Focus component not found.\nAvailable components:\n${names}`);
    }

    const cellById = new Map();
    for (const c of cells) {
        if (c?.id && !cellById.has(c.id)) cellById.set(c.id, c);
    }

    const flows = cells.filter(isFlowCell);
    const seenFlowIds = new Set();
    const connectedFlows = [];
    const relatedComponentIds = new Set();

    for (const f of flows) {
        if (f?.id) {
            if (seenFlowIds.has(f.id)) continue;
            seenFlowIds.add(f.id);
        }

        const srcId = f?.source?.cell;
        const tgtId = f?.target?.cell;
        if (!srcId || !tgtId) continue;
        if (srcId !== focusComponentCell.id && tgtId !== focusComponentCell.id) continue;

        connectedFlows.push(f);
        if (srcId !== focusComponentCell.id) relatedComponentIds.add(srcId);
        if (tgtId !== focusComponentCell.id) relatedComponentIds.add(tgtId);
    }

    const relatedComponents = Array.from(relatedComponentIds)
        .map((id) => pickComponentSummary(cellById.get(id)))
        .filter(Boolean);

    const focusCenter = getCellCenter(focusComponentCell);
    const containingBoundaryBoxes = cells
        .filter(isTrustBoundaryBox)
        .filter((b) => b?.data?.isTrustBoundary === true)
        .filter((b) => (focusCenter ? pointInRect(focusCenter, b) : false))
        .map((b) => pickTrustBoundarySummary(b));

    const diagramMeta = pickDiagramMeta(diagram, cells);
    const allowedThreatTypes = allowedThreatTypesForElement(
        diagramMeta.diagramType,
        resolveElementClassificationFromCell(focusComponentCell)
    );
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    const payload = {
        diagramContext: diagramMeta,
        focusComponent: focusComponentCell,
        connectedFlows,
        relatedComponents,
        containingTrustBoundaryBoxes: containingBoundaryBoxes,
    };

    return [
        TASK_SECTION_SINGLE_FOCUS_COMPONENT,
        '**Relevant raw JSON context.**',
        safeJsonStringify(payload),
        buildOutputGuidanceRules(diagramMeta.diagramType, allowedThreatTypesText),
    ].join('\n\n');
}

function buildSingleFlowJsonPrompt(diagram, flowCell) {
    const cells = diagram.cells;
    const cellById = new Map();
    for (const c of cells) {
        if (c?.id && !cellById.has(c.id)) cellById.set(c.id, c);
    }

    const srcId = flowCell?.source?.cell;
    const tgtId = flowCell?.target?.cell;
    const srcCell = srcId ? cellById.get(srcId) : null;
    const tgtCell = tgtId ? cellById.get(tgtId) : null;

    const boundaryBoxes = cells
        .filter(isTrustBoundaryBox)
        .filter((b) => b?.data?.isTrustBoundary === true);
    const boundaryCurves = cells
        .filter(isTrustBoundaryCurve)
        .filter((b) => b?.data?.isTrustBoundary === true);

    const srcCenter = srcCell ? getCellCenter(srcCell) : null;
    const tgtCenter = tgtCell ? getCellCenter(tgtCell) : null;
    const crossedBoundaries = [];

    if (srcCenter && tgtCenter) {
        for (const box of boundaryBoxes) {
            const insideSource = pointInRect(srcCenter, box);
            const insideTarget = pointInRect(tgtCenter, box);
            if (insideSource !== insideTarget) {
                crossedBoundaries.push(pickTrustBoundarySummary(box));
            }
        }

        for (const curve of boundaryCurves) {
            const pts = boundaryCurvePoints(curve);
            if (pts.length >= 2 && segmentIntersectsPolyline(srcCenter, tgtCenter, pts)) {
                crossedBoundaries.push(pickTrustBoundarySummary(curve));
            }
        }
    }

    const diagramMeta = pickDiagramMeta(diagram, cells);
    const allowedThreatTypes = allowedThreatTypesForElement(diagramMeta.diagramType, 'flow');
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    const payload = {
        diagramContext: diagramMeta,
        focusFlow: flowCell,
        sourceComponent: pickComponentSummary(srcCell),
        targetComponent: pickComponentSummary(tgtCell),
        crossedTrustBoundaries: crossedBoundaries,
        normalizedFlowSecurity: {
            encrypted: normalizeYesNoUnknown(flowCell?.data?.isEncrypted),
            networkExposure: normalizePublicPrivateUnknown(flowCell?.data?.isPublicNetwork),
        },
    };

    return [
        TASK_SECTION_SINGLE_FOCUS_COMPONENT,
        '**Relevant raw JSON context.**',
        safeJsonStringify(payload),
        buildOutputGuidanceRules(diagramMeta.diagramType, allowedThreatTypesText),
    ].join('\n\n');
}

function buildFullDiagramJsonPrompt(diagram) {
    const diagramType = cleanInline(diagram?.diagramType || 'Unknown');
    const allowedThreatTypes = allowedThreatTypesForDiagram(diagramType);
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    return [
        TASK_SECTION_FULL_DIAGRAM,
        '**Relevant raw JSON context.**',
        safeJsonStringify(diagram),
        buildOutputGuidanceRulesForFullDiagram(
            diagramType,
            allowedThreatTypesText,
            buildFrameworkElementThreatTypeRulesLine(diagramType)
        ),
    ].join('\n\n');
}

function buildSingleFocusPrompt(diagram, focusSelectorOrCell) {
    const cells = diagram.cells;

    const focusCell = resolveFocusCell(diagram, focusSelectorOrCell);
    if (focusCell && isFlowCell(focusCell)) {
        return buildSingleFlowPrompt(diagram, focusCell);
    }

    // Find the focus component cell using the provided selector or cell object
    const focusComponentCell = findComponent(diagram, focusSelectorOrCell, isComponentCell);
    if (!focusComponentCell) {
        // If we can't find the focus component, we cannot build a meaningful prompt
        const names = listComponents(diagram, isComponentCell)
            .map((c) => `${c.kind}: ${c.name} (id=${c.id})`)
            .join('\n');
        throw new Error(`Focus component not found.\nAvailable components:\n${names}`);
    }

    // Map cells by id (first occurrence wins, helps older exports)
    // Used to find the "other" component in flows connected to the focus
    const cellById = new Map();
    for (const c of cells) {
        if (c?.id && !cellById.has(c.id)) cellById.set(c.id, c);
    }

    // Configure the diagram metadata to include in the prompt
    const title = cleanInline(diagram?.title || 'Untitled');
    const diagramType = cleanInline(diagram?.diagramType || 'Unknown');
    const diagramDescription = cleanText(diagram?.placeholder || diagram?.description || '');
    const globalTextBlocks = cleanText(
        cells
            .filter((c) => c?.data?.type === 'tm.Text' || c?.shape === 'td-text-block')
            .map((c) => cleanText(c?.data?.name || c?.attrs?.text?.text || ''))
            .filter(Boolean)
            .join('\n---\n')
    );

    // Configure the focus component metadata to include in the prompt
    const focusName = extractName(focusComponentCell) || '';
    const focusKind = componentKind(focusComponentCell);
    const focusDescription = cleanText(focusComponentCell?.data?.description || '');
    const focusProps = extractPropsString(focusComponentCell?.data) || 'none';

    // If there is no name, there is no focus component, so no point continuing
    if (!focusName || focusName === '') {
        throw new Error(
            'Focus component must have a name (extracted from name or label) to build the prompt'
        );
    }

    // Trust boundary boxes containing focus
    const focusCenter = getCellCenter(focusComponentCell);
    const boundaryBoxes = cells
        .filter(isTrustBoundaryBox)
        .filter((b) => b?.data?.isTrustBoundary === true);
    const boundaryBoxNames = boundaryBoxes
        .filter((b) => (focusCenter ? pointInRect(focusCenter, b) : false))
        .map((b) => cleanInline(b?.data?.name || b?.attrs?.label?.text || extractLabelText(b)))
        .filter(Boolean);

    // Flows involving focus
    const flows = cells.filter(isFlowCell);
    const seenFlowIds = new Set();
    const focusFlows = [];

    for (const f of flows) {
        if (f?.id) {
            if (seenFlowIds.has(f.id)) continue;
            seenFlowIds.add(f.id);
        }

        const srcId = f?.source?.cell;
        const tgtId = f?.target?.cell;
        if (!srcId || !tgtId) continue;
        if (srcId !== focusComponentCell.id && tgtId !== focusComponentCell.id) continue;

        const otherId = srcId === focusComponentCell.id ? tgtId : srcId;
        const otherCell = cellById.get(otherId);
        if (!otherCell) continue;

        const isBidi = f?.data?.isBidirectional === true;
        const direction = isBidi ? 'bidirectional' : srcId === focusComponentCell.id ? 'out' : 'in';

        const otherName = extractName(otherCell) || '(unnamed)';

        const otherOutOfScope = otherCell?.data?.outOfScope === true;
        const reasonIfTrue = cleanText(otherCell?.data?.reasonOutOfScope || '') || 'unknown';

        focusFlows.push({
            focusName,
            otherName,
            direction,
            otherOutOfScope,
            reasonIfTrue,
        });
    }

    const focusElementClassification = resolveElementClassificationFromCell(focusComponentCell);
    const allowedThreatTypes = allowedThreatTypesForElement(
        diagramType,
        focusElementClassification
    );
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    // Prompt construction: combine all the above into a single prompt string
    const parts = [];

    // Task
    parts.push(TASK_SECTION_SINGLE_FOCUS_COMPONENT);

    // Diagram context
    const diagramSentences = buildDiagramContextIntroSentences(title, diagramType);
    if (diagramDescription) {
        diagramSentences.push(buildDiagramContextDescriptionSentence(diagramDescription));
    }
    if (globalTextBlocks) {
        diagramSentences.push(buildDiagramContextGlobalNotesSentence(globalTextBlocks));
    }
    parts.push(diagramSentences.join(' '));

    // Focus component
    const focusSentences = [
        buildFocusComponentNameSentence(focusName),
        buildFocusComponentKindSentence(focusKind),
    ];
    if (focusDescription) {
        focusSentences.push(buildFocusComponentDescriptionSentence(focusDescription));
    }
    focusSentences.push(buildFocusComponentPropertiesSentence(focusProps));
    if (boundaryBoxNames.length) {
        focusSentences.push(
            buildFocusComponentInsideBoundaryBoxesSentence(quoteList(boundaryBoxNames))
        );
    } else {
        focusSentences.push(FOCUS_COMPONENT_OUTSIDE_ANY_TRUST_BOUNDARY_SENTENCE);
    }
    parts.push(focusSentences.join(' '));

    // Connected flows section
    parts.push(CONNECTED_FLOWS_SECTION_INTRO);

    if (focusFlows.length === 0) {
        parts.push(NO_CONNECTED_FLOWS_FOR_FOCUS_COMPONENT_SENTENCE);
    } else {
        for (const fl of focusFlows) {
            const flowSentences = [
                buildFlowConnectionSentence(fl.focusName, fl.otherName),
                buildFlowDirectionRelativeToFocusSentence(fl.direction),
            ];

            if (fl.otherOutOfScope) {
                flowSentences.push(buildFlowOtherComponentOutOfScopeSentence(fl.reasonIfTrue));
            }

            parts.push(flowSentences.join(' ') + '  ');
        }
    }

    parts.push(buildOutputGuidanceRules(diagramType, allowedThreatTypesText));
    parts.push(buildExistingThreatsSection(focusComponentCell));

    return parts.join('\n\n');
}

function resolveFocusCell(diagram, focusSelectorOrCell) {
    const cells = Array.isArray(diagram?.cells) ? diagram.cells : [];
    if (!focusSelectorOrCell) return null;

    if (typeof focusSelectorOrCell === 'object' && focusSelectorOrCell?.id) {
        return cells.find((c) => c?.id === focusSelectorOrCell.id) || focusSelectorOrCell;
    }

    const selector = String(focusSelectorOrCell);
    const byId = cells.find((c) => c?.id === selector);
    if (byId) return byId;

    const normalizedSelector = cleanInline(selector).toLowerCase();
    return (
        cells.find((c) => cleanInline(extractName(c) || '').toLowerCase() === normalizedSelector) ||
        null
    );
}

function buildSingleFlowPrompt(diagram, flowCell) {
    const cells = diagram.cells;

    const cellById = new Map();
    for (const c of cells) {
        if (c?.id && !cellById.has(c.id)) cellById.set(c.id, c);
    }

    const title = cleanInline(diagram?.title || 'Untitled');
    const diagramType = cleanInline(diagram?.diagramType || 'Unknown');
    const diagramDescription = cleanText(diagram?.placeholder || diagram?.description || '');
    const globalTextBlocks = cleanText(
        cells
            .filter((c) => c?.data?.type === 'tm.Text' || c?.shape === 'td-text-block')
            .map((c) => cleanText(c?.data?.name || c?.attrs?.text?.text || ''))
            .filter(Boolean)
            .join('\n---\n')
    );

    const flowName = extractName(flowCell) || 'Data Flow';
    const flowDescription = cleanText(flowCell?.data?.description || '');
    const flowProps = extractPropsString(flowCell?.data) || 'none';

    const srcId = flowCell?.source?.cell;
    const tgtId = flowCell?.target?.cell;
    const srcCell = srcId ? cellById.get(srcId) : null;
    const tgtCell = tgtId ? cellById.get(tgtId) : null;
    const srcName = srcCell ? extractName(srcCell) || '(unnamed)' : '(unknown source)';
    const tgtName = tgtCell ? extractName(tgtCell) || '(unnamed)' : '(unknown target)';
    const isBidi = flowCell?.data?.isBidirectional === true;
    const sourceKind = srcCell ? componentKind(srcCell) : 'Unknown';
    const targetKind = tgtCell ? componentKind(tgtCell) : 'Unknown';
    const sourceOutOfScope = srcCell?.data?.outOfScope === true;
    const targetOutOfScope = tgtCell?.data?.outOfScope === true;
    const sourceOutOfScopeReason = cleanText(srcCell?.data?.reasonOutOfScope || '') || 'none';
    const targetOutOfScopeReason = cleanText(tgtCell?.data?.reasonOutOfScope || '') || 'none';
    const normalizedEncrypted = normalizeYesNoUnknown(flowCell?.data?.isEncrypted);
    const normalizedNetworkExposure = normalizePublicPrivateUnknown(
        flowCell?.data?.isPublicNetwork
    );

    const boundaryBoxes = cells
        .filter(isTrustBoundaryBox)
        .filter((b) => b?.data?.isTrustBoundary === true);
    const boundaryCurves = cells
        .filter(isTrustBoundaryCurve)
        .filter((b) => b?.data?.isTrustBoundary === true);

    const srcCenter = srcCell ? getCellCenter(srcCell) : null;
    const tgtCenter = tgtCell ? getCellCenter(tgtCell) : null;
    const crossedBoundaries = new Set();

    if (srcCenter && tgtCenter) {
        for (const box of boundaryBoxes) {
            const insideSource = pointInRect(srcCenter, box);
            const insideTarget = pointInRect(tgtCenter, box);
            if (insideSource !== insideTarget) {
                const boundaryName =
                    cleanInline(
                        box?.data?.name || box?.attrs?.label?.text || extractLabelText(box)
                    ) || '(unnamed trust boundary)';
                crossedBoundaries.add(boundaryName);
            }
        }

        for (const curve of boundaryCurves) {
            const pts = boundaryCurvePoints(curve);
            if (pts.length >= 2 && segmentIntersectsPolyline(srcCenter, tgtCenter, pts)) {
                const boundaryName =
                    cleanInline(curve?.data?.name || extractLabelText(curve)) || 'Trust Boundary';
                crossedBoundaries.add(boundaryName);
            }
        }
    }

    const crossedBoundaryNames = Array.from(crossedBoundaries);

    const allowedThreatTypes = allowedThreatTypesForElement(diagramType, 'flow');
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    const parts = [];

    parts.push(TASK_SECTION_SINGLE_FOCUS_COMPONENT);

    const diagramSentences = buildDiagramContextIntroSentences(title, diagramType);
    if (diagramDescription) {
        diagramSentences.push(buildDiagramContextDescriptionSentence(diagramDescription));
    }
    if (globalTextBlocks) {
        diagramSentences.push(buildDiagramContextGlobalNotesSentence(globalTextBlocks));
    }
    parts.push(diagramSentences.join(' '));

    const focusSentences = [
        buildFocusComponentNameSentence(flowName),
        buildFocusComponentKindSentence('Flow'),
    ];
    if (flowDescription) {
        focusSentences.push(buildFocusComponentDescriptionSentence(flowDescription));
    }
    focusSentences.push(buildFocusComponentPropertiesSentence(flowProps));

    if (crossedBoundaryNames.length) {
        focusSentences.push(
            buildFocusFlowCrossedTrustBoundariesSentence(quoteList(crossedBoundaryNames))
        );
    } else {
        focusSentences.push(buildFocusFlowDoesNotCrossTrustBoundariesSentence());
    }

    focusSentences.push(buildFocusFlowConnectionSentence(srcName, tgtName));
    focusSentences.push(buildFocusFlowEndpointKindsSentence(sourceKind, targetKind));
    focusSentences.push(
        buildFocusFlowEndpointOutOfScopeSentence(
            sourceOutOfScope,
            sourceOutOfScopeReason,
            targetOutOfScope,
            targetOutOfScopeReason
        )
    );
    focusSentences.push(
        buildFocusFlowNormalizedSecuritySentence(normalizedEncrypted, normalizedNetworkExposure)
    );
    if (!isBidi) {
        focusSentences.push(buildFocusFlowDirectionSentence(srcName, tgtName));
    }
    if (!srcCell || !tgtCell) {
        focusSentences.push(buildFocusFlowMissingEndpointsSentence());
    }

    parts.push(focusSentences.join(' '));
    parts.push(buildOutputGuidanceRules(diagramType, allowedThreatTypesText));
    parts.push(buildExistingThreatsSection(flowCell));

    return parts.join('\n\n');
}

function buildExistingThreatsSection(focusCell) {
    const threats =
        focusCell && focusCell.data && Array.isArray(focusCell.data.threats)
            ? focusCell.data.threats
            : [];

    const lines = [EXISTING_THREATS_SECTION_INTRO];

    if (threats.length === 0) {
        lines.push(NO_EXISTING_THREATS_FOR_FOCUS_COMPONENT_SENTENCE);
    } else {
        for (const threat of threats) {
            const title = cleanText(threat?.title || '') || '(missing title)';
            const type = cleanText(threat?.type || '') || '(missing type)';
            const description = cleanText(threat?.description || '') || '(missing description)';
            const mitigation =
                cleanText(threat?.mitigation || threat?.mitigations || '') ||
                '(missing mitigation)';

            lines.push(buildExistingThreatTitleLine(title));
            lines.push(buildExistingThreatTypeLine(type));
            lines.push(buildExistingThreatDescriptionLine(description));
            lines.push(buildExistingThreatMitigationLine(mitigation));
            lines.push('');
        }
    }

    lines.push(EXISTING_THREATS_DO_NOT_DUPLICATE_OR_EDIT_SENTENCE);

    return lines.join('\n');
}

function buildFullDiagramPrompt(diagram) {
    const cells = diagram.cells;

    // Map cells by id (first occurrence wins, helps older exports)
    const cellById = new Map();
    for (const c of cells) {
        if (c?.id && !cellById.has(c.id)) cellById.set(c.id, c);
    }

    // Configure the diagram metadata to include in the prompt
    const title = cleanInline(diagram?.title || 'Untitled');
    const diagramType = cleanInline(diagram?.diagramType || 'Unknown');
    const diagramDescription = cleanText(diagram?.placeholder || diagram?.description || '');
    const globalTextBlocks = cleanText(
        cells
            .filter((c) => c?.data?.type === 'tm.Text' || c?.shape === 'td-text-block')
            .map((c) => cleanText(c?.data?.name || c?.attrs?.text?.text || ''))
            .filter(Boolean)
            .join('\n---\n')
    );

    const boundaryBoxes = cells
        .filter(isTrustBoundaryBox)
        .filter((b) => b?.data?.isTrustBoundary === true);
    const boundaryCurves = cells
        .filter(isTrustBoundaryCurve)
        .filter((b) => b?.data?.isTrustBoundary === true);

    const components = cells.filter(isComponentCell).map((componentCell) => {
        const componentName = extractName(componentCell) || '(unnamed)';
        const componentType = componentKind(componentCell);
        const componentDescription = cleanText(componentCell?.data?.description || '');
        const componentProps = extractPropsString(componentCell?.data) || 'none';

        const componentCenter = getCellCenter(componentCell);
        const boundaryBoxNames = boundaryBoxes
            .filter((b) => (componentCenter ? pointInRect(componentCenter, b) : false))
            .map((b) => cleanInline(b?.data?.name || b?.attrs?.label?.text || extractLabelText(b)))
            .filter(Boolean);

        return {
            componentName,
            componentType,
            componentDescription,
            componentProps,
            boundaryBoxNames,
            threats: Array.isArray(componentCell?.data?.threats) ? componentCell.data.threats : [],
        };
    });

    const seenFlowIds = new Set();
    const fullDiagramFlows = [];

    for (const f of cells.filter(isFlowCell)) {
        if (f?.id) {
            if (seenFlowIds.has(f.id)) continue;
            seenFlowIds.add(f.id);
        }

        const srcId = f?.source?.cell;
        const tgtId = f?.target?.cell;
        if (!srcId || !tgtId) continue;

        const srcCell = cellById.get(srcId);
        const tgtCell = cellById.get(tgtId);
        const srcName = srcCell ? extractName(srcCell) || '(unnamed)' : `(unknown cell: ${srcId})`;
        const tgtName = tgtCell ? extractName(tgtCell) || '(unnamed)' : `(unknown cell: ${tgtId})`;

        const isBidi = f?.data?.isBidirectional === true;
        const flowDirection = isBidi ? 'bidirectional' : `from “${srcName}” to “${tgtName}”`;
        const flowProps = extractPropsString(f?.data) || 'none';
        const encrypted = normalizeYesNoUnknown(f?.data?.isEncrypted);
        const networkExposure = normalizePublicPrivateUnknown(f?.data?.isPublicNetwork);

        const srcCenter = srcCell ? getCellCenter(srcCell) : null;
        const tgtCenter = tgtCell ? getCellCenter(tgtCell) : null;
        const crossedBoundaries = [];

        if (srcCenter && tgtCenter) {
            for (const box of boundaryBoxes) {
                const insideSource = pointInRect(srcCenter, box);
                const insideTarget = pointInRect(tgtCenter, box);
                if (insideSource !== insideTarget) {
                    const boundaryName =
                        cleanInline(
                            box?.data?.name || box?.attrs?.label?.text || extractLabelText(box)
                        ) || '(unnamed trust boundary)';
                    crossedBoundaries.push(boundaryName);
                }
            }

            for (const curve of boundaryCurves) {
                const pts = boundaryCurvePoints(curve);
                if (pts.length >= 2 && segmentIntersectsPolyline(srcCenter, tgtCenter, pts)) {
                    const boundaryName =
                        cleanInline(curve?.data?.name || extractLabelText(curve)) ||
                        'Trust Boundary';
                    crossedBoundaries.push(boundaryName);
                }
            }
        }

        fullDiagramFlows.push({
            srcName,
            tgtName,
            flowDirection,
            flowProps,
            encrypted,
            networkExposure,
            crossedBoundaries,
            threats: Array.isArray(f?.data?.threats) ? f.data.threats : [],
        });
    }

    const allowedThreatTypes = allowedThreatTypesForDiagram(diagramType);
    const allowedThreatTypesText = allowedThreatTypes.map((t) => `"${t}"`).join(', ');

    const parts = [];

    // Task
    parts.push(TASK_SECTION_FULL_DIAGRAM);

    // Diagram context
    const diagramSentences = buildDiagramContextIntroSentences(title, diagramType);
    if (diagramDescription) {
        diagramSentences.push(buildDiagramContextDescriptionSentence(diagramDescription));
    }
    if (globalTextBlocks) {
        diagramSentences.push(buildDiagramContextGlobalNotesSentence(globalTextBlocks));
    }
    parts.push(diagramSentences.join(' '));

    // Components section
    parts.push(ALL_COMPONENTS_SECTION_INTRO);
    if (components.length === 0) {
        parts.push(NO_COMPONENTS_FOUND_IN_DIAGRAM_SENTENCE);
    } else {
        for (const c of components) {
            const componentSentences = [
                buildFullDiagramComponentNameSentence(c.componentName),
                buildFullDiagramComponentKindSentence(c.componentType),
            ];

            if (c.componentDescription) {
                componentSentences.push(
                    buildFullDiagramComponentDescriptionSentence(c.componentDescription)
                );
            }

            componentSentences.push(buildFullDiagramComponentPropertiesSentence(c.componentProps));

            if (c.boundaryBoxNames.length) {
                componentSentences.push(
                    buildFullDiagramComponentInsideBoundaryBoxesSentence(
                        quoteList(c.boundaryBoxNames)
                    )
                );
            }

            const existingComponentThreats = buildExistingThreatsInlineSentence(c.threats);
            if (existingComponentThreats) {
                componentSentences.push(existingComponentThreats);
            }

            parts.push(componentSentences.join(' ') + '  ');
        }
    }

    // Flows section
    parts.push(ALL_FLOWS_SECTION_INTRO);
    if (fullDiagramFlows.length === 0) {
        parts.push(NO_FLOWS_FOUND_IN_DIAGRAM_SENTENCE);
    } else {
        for (const fl of fullDiagramFlows) {
            const flowSentences = [
                buildDiagramFlowConnectionSentence(fl.srcName, fl.tgtName),
                buildDiagramFlowDirectionSentence(fl.flowDirection),
                buildDiagramFlowPropertiesSentence(
                    `${fl.flowProps}; normalizedEncrypted=${fl.encrypted}; normalizedNetworkExposure=${fl.networkExposure}`
                ),
            ];

            if (fl.crossedBoundaries.length) {
                flowSentences.push(
                    buildDiagramFlowCrossedTrustBoundariesSentence(quoteList(fl.crossedBoundaries))
                );
            }

            const existingFlowThreats = buildExistingThreatsInlineSentence(fl.threats);
            if (existingFlowThreats) {
                flowSentences.push(existingFlowThreats);
            }

            parts.push(flowSentences.join(' ') + '  ');
        }
    }

    parts.push(
        buildOutputGuidanceRulesForFullDiagram(
            diagramType,
            allowedThreatTypesText,
            buildFrameworkElementThreatTypeRulesLine(diagramType)
        )
    );

    return parts.join('\n\n');
}

function buildExistingThreatsInlineSentence(threats) {
    const safeThreats = Array.isArray(threats) ? threats : [];
    if (safeThreats.length === 0) {
        return '';
    }

    const threatItems = safeThreats.map((threat) => {
        const title = cleanText(threat?.title || '') || '(missing title)';
        const type = cleanText(threat?.type || '') || '(missing type)';
        const description = cleanText(threat?.description || '') || '(missing description)';
        const mitigation =
            cleanText(threat?.mitigation || threat?.mitigations || '') || '(missing mitigation)';

        return buildExistingThreatInlineItem(title, type, description, mitigation);
    });

    return `${EXISTING_THREATS_INLINE_INTRO} ${threatItems.join(' ')}`;
}
