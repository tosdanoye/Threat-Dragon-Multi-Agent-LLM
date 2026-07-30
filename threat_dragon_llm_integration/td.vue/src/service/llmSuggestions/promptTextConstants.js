export function buildOutputGuidanceRules(diagramType, allowedThreatTypesText) {
    return [
        `**Output guidance.** The caller validates the response structure. Follow these content rules when filling each threat object:`,
        `- Focus ONLY on the Focus component. Do not give threats for other components.`,
        `- If no threats are supported by the diagram context, return an empty array.`,
        `- "type" MUST be one of: ${allowedThreatTypesText}.`,
        `- "severity" MUST be one of: "Low", "Medium", "High", "Critical".`,
        `- "title" MUST be a short, non-empty summary of the threat. Do NOT leave "title" blank — provide a concise descriptive headline for each threat.`,
        `- "description" MUST explain why the threat applies to the Focus component and should reference the relevant flow, boundary crossing, protocol, or property when useful. If the justification is affected by an out-of-scope connected component, mention that explicitly in "description". If something is unknown, include at most one sentence prefixed with "Assumption:".`,
        `- "mitigation" MUST be a concrete action for the Focus component (or its immediate configuration/interface).`,
        `- Return ONLY these properties per item: "title", "type", "severity", "description", "mitigation".`,
        `- Output as many relevant threats as you can fit while keeping each threat concise.`,
        `- Do not invent diagram facts that are not supported by the prompt. If something is missing, be explicit and conservative.`,
    ].join('\n');
}

export const EXISTING_THREATS_SECTION_INTRO =
    '**Existing threats on the Focus component.** The following threats already exist:';

export const NO_EXISTING_THREATS_FOR_FOCUS_COMPONENT_SENTENCE =
    '(No existing threats are currently defined on the Focus component.)';

export const EXISTING_THREATS_DO_NOT_DUPLICATE_OR_EDIT_SENTENCE =
    'Do not suggest anything already covered by these threats, and do not propose any changes to the existing threats.';

export const EXISTING_THREATS_INLINE_INTRO = 'The following threats already exist:';

export const NO_EXISTING_THREATS_FOR_ELEMENT_SENTENCE =
    '(No existing threats are currently defined for this element.)';

export function buildExistingThreatTitleLine(title) {
    return `Title: ${title}`;
}

export function buildExistingThreatTypeLine(type) {
    return `Type: ${type}`;
}

export function buildExistingThreatDescriptionLine(description) {
    return `Description: ${description}`;
}

export function buildExistingThreatMitigationLine(mitigation) {
    return `Mitigation: ${mitigation}`;
}

export function buildExistingThreatInlineItem(title, type, description, mitigation) {
    return `Title: ${title}; Type: ${type}; Description: ${description}; Mitigation: ${mitigation}.`;
}

export const TASK_SECTION_SINGLE_FOCUS_COMPONENT = `**Task.** You will provide threat-modeling suggestions only for the Focus component. Every threat must be justified using the diagram context (flows, boundaries, and properties). If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with “Assumption:”.`;

export const TASK_SECTION_FULL_DIAGRAM =
    '**Task.** You will provide threat-modeling suggestions for the full diagram. Every threat must be justified using the listed components, flows, trust boundaries, and properties. If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with “Assumption:”.';

export function buildDiagramContextIntroSentences(title, diagramType) {
    return [
        `**Diagram context.** The system title is “${title}”.`,
        `The diagram type/framework is “${diagramType}”.`,
    ];
}

export function buildDiagramContextDescriptionSentence(diagramDescription) {
    return `The diagram description is “${diagramDescription}”.`;
}

export function buildDiagramContextGlobalNotesSentence(globalTextBlocks) {
    return `Global notes relevant to the whole diagram are: “${globalTextBlocks}”.`;
}

export function buildFocusComponentNameSentence(focusName) {
    return `**Focus component.** The Focus component is named “${focusName}”.`;
}

export function buildFocusComponentKindSentence(focusKind) {
    return `The Focus component is a “${focusKind}”.`;
}

export function buildFocusComponentDescriptionSentence(focusDescription) {
    return `The Focus component description is “${focusDescription}”.`;
}

export function buildFocusComponentPropertiesSentence(focusProps) {
    return `The Focus component has these properties: “${focusProps}”.`;
}

export function buildFocusFlowDoesNotCrossTrustBoundariesSentence() {
    return 'The Focus component does not cross any trust boundaries.';
}

export function buildFocusFlowCrossedTrustBoundariesSentence(crossedBoundariesText) {
    return `The Focus component crosses the following trust boundaries: “${crossedBoundariesText}”.`;
}

export function buildFocusFlowConnectionSentence(sourceComponentName, targetComponentName) {
    return `The flow connects the components “${sourceComponentName}” and “${targetComponentName}”.`;
}

export function buildFocusFlowDirectionSentence(sourceComponentName, targetComponentName) {
    return `The data direction is from “${sourceComponentName}” to “${targetComponentName}”.`;
}

export function buildFocusFlowEndpointKindsSentence(sourceKind, targetKind) {
    return `The source endpoint type is “${sourceKind}” and the target endpoint type is “${targetKind}”.`;
}

export function buildFocusFlowEndpointOutOfScopeSentence(
    sourceOutOfScope,
    sourceReason,
    targetOutOfScope,
    targetReason
) {
    return `Endpoint out-of-scope status: source=${sourceOutOfScope} (reason: “${sourceReason}”), target=${targetOutOfScope} (reason: “${targetReason}”).`;
}

export function buildFocusFlowNormalizedSecuritySentence(encrypted, networkExposure) {
    return `Normalized flow security properties: encrypted=${encrypted}; networkExposure=${networkExposure}.`;
}

export function buildFocusFlowMissingEndpointsSentence() {
    return 'Warning: The flow is missing a resolvable source and/or target component; threat justification must stay conservative and avoid endpoint-specific claims.';
}

export function buildFocusComponentInsideBoundaryBoxesSentence(boundaryBoxNamesText) {
    return `The Focus component is inside the following trust boundary boxes: “${boundaryBoxNamesText}”.`;
}

export const FOCUS_COMPONENT_OUTSIDE_ANY_TRUST_BOUNDARY_SENTENCE =
    'The Focus component is not inside any trust boundaries.';

export const CONNECTED_FLOWS_SECTION_INTRO =
    "**Connected flows involving the Focus component.** The Focus component communicates with other components through the following flows. Each flow describes the Focus component's interaction with exactly one other component.";

export const NO_CONNECTED_FLOWS_FOR_FOCUS_COMPONENT_SENTENCE =
    '(No flows connect to the Focus component in this diagram.)';

export const ALL_COMPONENTS_SECTION_INTRO =
    '**All components in this diagram.** The following components are defined in the diagram.';

export const NO_COMPONENTS_FOUND_IN_DIAGRAM_SENTENCE =
    '(No components are defined in this diagram.)';

export function buildFullDiagramComponentNameSentence(componentName) {
    return `A component is named “${componentName}”.`;
}

export function buildFullDiagramComponentKindSentence(componentKind) {
    return `This component is a “${componentKind}”.`;
}

export function buildFullDiagramComponentDescriptionSentence(componentDescription) {
    return `The component description is “${componentDescription}”.`;
}

export function buildFullDiagramComponentPropertiesSentence(componentProps) {
    return `The component has these properties: “${componentProps}”.`;
}

export function buildFullDiagramComponentInsideBoundaryBoxesSentence(boundaryBoxNamesText) {
    return `This component is inside the following trust boundary boxes: “${boundaryBoxNamesText}”.`;
}

export const ALL_FLOWS_SECTION_INTRO =
    '**All flows in this diagram.** The following flows are defined in the diagram.';

export const NO_FLOWS_FOUND_IN_DIAGRAM_SENTENCE = '(No flows are defined in this diagram.)';

export function buildDiagramFlowConnectionSentence(sourceComponentName, targetComponentName) {
    return `A flow connects the component “${sourceComponentName}” with the component “${targetComponentName}”.`;
}

export function buildDiagramFlowDirectionSentence(flowDirection) {
    return `The direction of this flow is “${flowDirection}”.`;
}

export function buildDiagramFlowPropertiesSentence(flowPropertiesText) {
    return `This flow has these properties: “${flowPropertiesText}”.`;
}

export function buildDiagramFlowCrossedTrustBoundariesSentence(crossedBoundariesText) {
    return `This flow crosses the following trust boundaries: “${crossedBoundariesText}”.`;
}

export function buildFlowConnectionSentence(focusName, otherName) {
    return `A flow connects the Focus component “${focusName}” with the other component “${otherName}”.`;
}

export function buildFlowDirectionRelativeToFocusSentence(direction) {
    return `The direction of this flow relative to the Focus component is “${direction}”.`;
}

export function buildFlowOtherComponentOutOfScopeSentence(reasonIfTrue) {
    return `The other component out-of-scope status is “true” due to “${reasonIfTrue}”.`;
}

export function buildOutputGuidanceRulesForFullDiagram(
    diagramType,
    allowedThreatTypesText,
    frameworkSpecificTypeRulesLine = ''
) {
    const rules = [
        `**Output guidance.** The caller validates the response structure. Follow these content rules when filling each threat object:`,
        `- Focus ONLY on this diagram. Do not invent components or flows that are not listed above.`,
        `- If no threats are supported by the diagram context, return an empty array.`,
        `- "type" MUST be one of: ${allowedThreatTypesText}.`,
        `- "severity" MUST be one of: "Low", "Medium", "High", "Critical".`,
        `- "title" MUST be a short, non-empty summary of the threat.`,
        `- "description" MUST explain why the threat applies and should reference relevant component(s), flow(s), trust-boundary crossing(s), or property data when useful. If something is unknown, include at most one sentence prefixed with "Assumption:".`,
        `- "mitigation" MUST be a concrete action for the relevant component or interface in this diagram.`,
        `- "component" MUST be the name or id of the component the threat is aimed at.`,
        `- Return ONLY these properties per item: "title", "type", "severity", "description", "mitigation", "component".`,
        `- Output as many relevant threats as you can fit while keeping each threat concise.`,
        `- Do not invent diagram facts that are not supported by the prompt. If something is missing, be explicit and conservative.`,
    ];

    if (frameworkSpecificTypeRulesLine) {
        rules.splice(4, 0, `- ${frameworkSpecificTypeRulesLine}`);
    }

    return rules.join('\n');
}

/**
 * Builds a task section with role context injected for single focus component threats.
 * This version includes the role as a lens through which to prioritize threats.
 * @param {string} role - The role/perspective to use (e.g., "Security analyst", "Penetration tester")
 * @returns {string} - The task section with role embedded
 */
export function buildTaskSectionWithRole(role) {
    return `**Task.** You will provide threat-modeling suggestions only for the Focus component. Every threat must be justified using the diagram context (flows, boundaries, and properties). If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with "Assumption:". Generate threats from the viewpoint of: ${role}. Use that viewpoint to prioritize which threats to surface and how to describe their concerns, but do not invent facts beyond the provided diagram context.`;
}

/**
 * Builds a task section with role context injected for full diagram threats.
 * This version includes the role as a lens through which to prioritize threats across all components.
 * @param {string} role - The role/perspective to use (e.g., "Security analyst", "Penetration tester")
 * @returns {string} - The full diagram task section with role embedded
 */
export function buildTaskSectionFullDiagramWithRole(role) {
    return `**Task.** You will provide threat-modeling suggestions for the full diagram. Every threat must be justified using the listed components, flows, trust boundaries, and properties. If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with "Assumption:". Generate threats from the viewpoint of: ${role}. Use that viewpoint to prioritize which threats to surface and how to describe their concerns, but do not invent facts beyond the provided diagram context.`;
}

/**
 * Builds output guidance rules specifically aware of a role context.
 * Adds guidance to emphasize role-relevant threats while maintaining rigor.
 * @param {string} diagramType - The diagram type/framework
 * @param {string} allowedThreatTypesText - Formatted threat types
 * @param {string} role - The role/perspective to use
 * @returns {string} - Output guidance with role emphasis
 */
export function buildOutputGuidanceRulesWithRole(diagramType, allowedThreatTypesText, role) {
    return [
        `**Output guidance.** The caller validates the response structure. Follow these content rules when filling each threat object:`,
        `- Focus ONLY on the Focus component. Do not give threats for other components.`,
        `- If no threats are supported by the diagram context, return an empty array.`,
        `- "type" MUST be one of: ${allowedThreatTypesText}.`,
        `- "severity" MUST be one of: "Low", "Medium", "High", "Critical".`,
        `- "title" MUST be a short, non-empty summary of the threat. Do NOT leave "title" blank — provide a concise descriptive headline for each threat.`,
        `- "description" MUST explain why the threat applies to the Focus component and should reference the relevant flow, boundary crossing, protocol, or property when useful. If the justification is affected by an out-of-scope connected component, mention that explicitly in "description". If something is unknown, include at most one sentence prefixed with "Assumption:".`,
        `- "mitigation" MUST be a concrete action for the Focus component (or its immediate configuration/interface).`,
        `- Return ONLY these properties per item: "title", "type", "severity", "description", "mitigation".`,
        `- Output as many relevant threats as you can fit while keeping each threat concise.`,
        `- Do not invent diagram facts that are not supported by the prompt. If something is missing, be explicit and conservative.`,
        `- Use the provided viewpoint (${role}) to emphasize relevant threats, priorities, and mitigations, but do not omit clearly supported threats solely because they are less central to that viewpoint.`,
    ].join('\n');
}

/**
 * Builds output guidance rules for full diagram mode with role context awareness.
 * Adds guidance to emphasize role-relevant threats while maintaining rigor across all components.
 * @param {string} diagramType - The diagram type/framework
 * @param {string} allowedThreatTypesText - Formatted threat types
 * @param {string} role - The role/perspective to use
 * @param {string} frameworkSpecificTypeRulesLine - Optional framework-specific rules
 * @returns {string} - Output guidance with role emphasis for full diagram
 */
export function buildOutputGuidanceRulesForFullDiagramWithRole(
    diagramType,
    allowedThreatTypesText,
    role,
    frameworkSpecificTypeRulesLine = ''
) {
    const rules = [
        `**Output guidance.** The caller validates the response structure. Follow these content rules when filling each threat object:`,
        `- Focus ONLY on this diagram. Do not invent components or flows that are not listed above.`,
        `- If no threats are supported by the diagram context, return an empty array.`,
        `- "type" MUST be one of: ${allowedThreatTypesText}.`,
        `- "severity" MUST be one of: "Low", "Medium", "High", "Critical".`,
        `- "title" MUST be a short, non-empty summary of the threat.`,
        `- "description" MUST explain why the threat applies and should reference relevant component(s), flow(s), trust-boundary crossing(s), or property data when useful. If something is unknown, include at most one sentence prefixed with "Assumption:".`,
        `- "mitigation" MUST be a concrete action for the relevant component or interface in this diagram.`,
        `- "component" MUST be the name or id of the component the threat is aimed at.`,
        `- Return ONLY these properties per item: "title", "type", "severity", "description", "mitigation", "component".`,
        `- Output as many relevant threats as you can fit while keeping each threat concise.`,
        `- Do not invent diagram facts that are not supported by the prompt. If something is missing, be explicit and conservative.`,
        `- Use the provided viewpoint (${role}) to emphasize relevant threats, priorities, and mitigations, but do not omit clearly supported threats solely because they are less central to that viewpoint.`,
    ];

    if (frameworkSpecificTypeRulesLine) {
        rules.splice(4, 0, `- ${frameworkSpecificTypeRulesLine}`);
    }

    return rules.join('\n');
}
