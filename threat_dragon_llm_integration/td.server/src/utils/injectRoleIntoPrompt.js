/**
 * Injects a role context into an existing prompt string.
 * Replaces the task section and output guidance to include role-specific instructions.
 *
 * @param {string} prompt - The original prompt string
 * @param {string} role - The role/perspective to inject (e.g., "Security analyst")
 * @param {Object} context - Context about the prompt and settings
 * @param {string} context.diagramType - The diagram type/framework
 * @param {string[]} context.allowedThreatTypes - Allowed threat types
 * @param {boolean} context.fullMode - Whether this is full diagram mode
 * @param {boolean} context.useRoles - Whether roles are enabled
 * @param {string} context.useRolesFor - When to use roles ('making_and_rating', 'making', 'rating')
 * @returns {string} - The prompt with role injected, or original if conditions not met
 */
export function injectRoleIntoPrompt(prompt, role, context = {}) {
  if (!prompt || typeof prompt !== 'string') {
    return prompt;
  }

  // Extract context values with defaults
  const {
    diagramType = 'GENERIC',
    allowedThreatTypes = [],
    fullMode = false,
    useRoles = false,
    useRolesFor = 'making_and_rating',
  } = context;

  // Only inject role if:
  // 1. useRoles is true
  // 2. useRolesFor includes 'making' (either 'making_and_rating' or just 'making')
  // 3. role is provided and non-empty
  if (!useRoles || !useRolesFor.includes('making') || !role || role.trim() === '') {
    return prompt;
  }

  const cleanRole = role.trim();
  let injectedPrompt = prompt;

  // Replace Task section
  injectedPrompt = replaceTaskSection(injectedPrompt, cleanRole, fullMode);

  // Replace Output Guidance section
  injectedPrompt = replaceOutputGuidanceSection(
    injectedPrompt,
    cleanRole,
    diagramType,
    allowedThreatTypes,
    fullMode,
  );

  return injectedPrompt;
}

/**
 * Replaces the **Task.** section in the prompt with a role-aware version.
 * Handles both single focus component and full diagram modes.
 * @param {string} prompt - The prompt text
 * @param {string} role - The role to inject
 * @param {boolean} fullMode - Whether in full diagram mode
 * @returns {string} - Prompt with updated task section
 */
function replaceTaskSection(prompt, role, fullMode) {
  // Pattern to match task sections
  // Matches "**Task.**" followed by content until the next "**" marker
  const taskPattern = /\*\*Task\.\*\*[^]*?(?=\n\n\*\*|$)/;

  if (!taskPattern.test(prompt)) {
    return prompt;
  }

  // Choose task section builder based on mode
  const newTaskSection = fullMode
    ? buildTaskSectionFullDiagramWithRole(role)
    : buildTaskSectionWithRole(role);

  return prompt.replace(taskPattern, newTaskSection);
}

/**
 * Replaces the **Output guidance.** section with a role-aware version.
 * Handles both single focus component and full diagram modes.
 * @param {string} prompt - The prompt text
 * @param {string} role - The role to inject
 * @param {string} diagramType - The diagram type
 * @param {string[]} allowedThreatTypes - Allowed threat types
 * @param {boolean} fullMode - Whether in full diagram mode
 * @returns {string} - Prompt with updated output guidance section
 */
function replaceOutputGuidanceSection(prompt, role, diagramType, allowedThreatTypes, fullMode) {
  // Pattern to match output guidance sections
  // Matches "**Output guidance.**" followed by all bullet points until the next section
  const guidancePattern = /\*\*Output guidance\.\*\*[^]*?(?=\n\n(?:\*\*|$))/;

  if (!guidancePattern.test(prompt)) {
    return prompt;
  }

  const allowedThreatTypesText =
    allowedThreatTypes.length > 0
      ? allowedThreatTypes.map((t) => `"${t}"`).join(', ')
      : '"Unknown"';

  // Choose guidance builder based on mode
  const newGuidanceSection = fullMode
    ? buildOutputGuidanceWithRoleFullDiagram(diagramType, allowedThreatTypesText, role)
    : buildOutputGuidanceWithRole(diagramType, allowedThreatTypesText, role);

  return prompt.replace(guidancePattern, newGuidanceSection);
}

/**
 * Builds a task section with role context engaged for single focus threats.
 * This version includes the role as a lens through which to prioritize threats.
 * @param {string} role - The role/perspective to use
 * @returns {string} - The task section with role embedded
 */
function buildTaskSectionWithRole(role) {
  return `**Task.** You will provide threat-modeling suggestions only for the Focus component. Every threat must be justified using the diagram context (flows, boundaries, and properties). If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with "Assumption:". Generate threats from the viewpoint of: ${role}. Use that viewpoint to prioritize which threats to surface and how to describe their concerns, but do not invent facts beyond the provided diagram context.`;
}

/**
 * Builds output guidance rules with role context awareness.
 * Adds guidance to emphasize role-relevant threats while maintaining rigor.
 * @param {string} diagramType - The diagram type/framework
 * @param {string} allowedThreatTypesText - Formatted threat types
 * @param {string} role - The role/perspective to use
 * @returns {string} - Output guidance with role emphasis
 */
function buildOutputGuidanceWithRole(diagramType, allowedThreatTypesText, role) {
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
 * Builds a task section with role context for full diagram threats.
 * This version includes the role as a lens through which to prioritize threats across all components.
 * @param {string} role - The role/perspective to use
 * @returns {string} - The full diagram task section with role embedded
 */
function buildTaskSectionFullDiagramWithRole(role) {
  return `**Task.** You will provide threat-modeling suggestions for the full diagram. Every threat must be justified using the listed components, flows, trust boundaries, and properties. If something is unknown, you may include a short assumption sentence inside the threat description, prefixed with "Assumption:". Generate threats from the viewpoint of: ${role}. Use that viewpoint to prioritize which threats to surface and how to describe their concerns, but do not invent facts beyond the provided diagram context.`;
}

/**
 * Builds output guidance rules for full diagram mode with role context awareness.
 * Adds guidance to emphasize role-relevant threats while maintaining rigor across all components.
 * @param {string} diagramType - The diagram type
 * @param {string} allowedThreatTypesText - Formatted threat types
 * @param {string} role - The role/perspective to use
 * @returns {string} - Output guidance with role emphasis for full diagram
 */
function buildOutputGuidanceWithRoleFullDiagram(diagramType, allowedThreatTypesText, role) {
  return [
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
  ].join('\n');
}
