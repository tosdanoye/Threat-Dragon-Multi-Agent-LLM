import {
  deduplicatedThreatSuggestionsOutput,
  anthropicDeduplicatedThreatSuggestionsOutput,
  parseDeduplicatedThreatSuggestionsFromText,
} from './llmOutputs.js';
import { sendLLMRequest } from './sendLLMRequest.js';
import { limiterFor } from './providerLimiters.js';

const getMitigationText = (obj) => (obj?.mitigation || obj?.mitigations || '').toString();

const getComponentText = (obj) => (obj?.component || '').toString();

const normalizeText = (value) => (typeof value === 'string' ? value.trim() : '');

const severityRank = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  informational: 0,
  info: 0,
};

const canBeDedupeCandidate = (suggestion) =>
  normalizeText(suggestion?.title) &&
  normalizeText(suggestion?.description) &&
  normalizeText(getMitigationText(suggestion));

export const filterDuplicatesAmongSuggestions = async (suggestionsArray, llm, options = {}) => {
  if (!Array.isArray(suggestionsArray) || suggestionsArray.length === 0) return [];
  if (!llm?.provider || !llm?.model) return suggestionsArray;

  const splitByComponent = options?.splitByComponent === true;

  const groups = buildThreatGroups(suggestionsArray, { splitByComponent });
  const limit = limiterFor(llm);

  groups.forEach((g) => {
    console.log(`${g.component}/${g.type} includes ${g.items.length} suggestions`);
  });

  const groupedResults = await Promise.all(
    groups.map((group) => limit(() => processThreatGroup(group, llm))),
  );
  const finalResults = groupedResults.flat();

  return finalResults
    .sort((a, b) => a.__dedupeOrder - b.__dedupeOrder)
    .map(({ __dedupeOrder, ...suggestion }) => suggestion);
};

function buildThreatGroups(suggestionsArray, { splitByComponent = false } = {}) {
  const groupsByKey = new Map();

  suggestionsArray.forEach((suggestion, originalIndex) => {
    const modelType = normalizeText(suggestion?.modelType);
    const type = normalizeText(suggestion?.type);
    const component = normalizeText(getComponentText(suggestion));

    const key = splitByComponent
      ? `${modelType}|||${type}|||${component}`
      : `${modelType}|||${type}`;

    if (!groupsByKey.has(key)) {
      groupsByKey.set(key, {
        key,
        modelType,
        type,
        component: splitByComponent ? component : '',
        items: [],
      });
    }

    groupsByKey.get(key).items.push({
      originalIndex,
      suggestion,
    });
  });

  return Array.from(groupsByKey.values());
}

async function processThreatGroup(group, llm) {
  const validItems = group.items.filter(({ suggestion }) => canBeDedupeCandidate(suggestion));
  const passthroughItems = group.items.filter(
    ({ suggestion }) => !canBeDedupeCandidate(suggestion),
  );

  if (validItems.length <= 1) {
    return group.items.map(({ suggestion, originalIndex }) => ({
      ...suggestion,
      __dedupeOrder: originalIndex,
    }));
  }

  const compact = validItems.map(({ suggestion }, sourceIndex) => ({
    sourceIndex,
    title: normalizeText(suggestion?.title),
    description: normalizeText(suggestion?.description),
    mitigation: normalizeText(getMitigationText(suggestion)),
    component: normalizeText(getComponentText(suggestion)),
    llmModelName: normalizeText(suggestion?.llmModelName),
    modelType: normalizeText(suggestion?.modelType),
    type: normalizeText(suggestion?.type),
    severity: normalizeText(suggestion?.severity),
    status: normalizeText(suggestion?.status),
  }));

  const prompt = buildDedupeAndMergePrompt({
    modelType: group.modelType,
    type: group.type,
    component: group.component,
    compactArray: compact,
  });

  const normalizedProvider = String(llm?.provider || '')
    .trim()
    .toLowerCase();

  const dedupeOutput =
    normalizedProvider === 'anthropic'
      ? anthropicDeduplicatedThreatSuggestionsOutput
      : deduplicatedThreatSuggestionsOutput;

  const reply = await sendLLMRequest(
    llm,
    prompt,
    dedupeOutput,
    parseDeduplicatedThreatSuggestionsFromText,
    0.1,
  );

  const normalizedReply = Array.isArray(reply) ? { suggestions: reply } : reply;

  if (!normalizedReply || !Array.isArray(normalizedReply?.suggestions)) {
    return group.items.map(({ suggestion, originalIndex }) => ({
      ...suggestion,
      __dedupeOrder: originalIndex,
    }));
  }

  const validatedPlan = validateDedupePlan(normalizedReply.suggestions, validItems);

  if (!validatedPlan) {
    console.warn(
      `LLM dedupe produced invalid output for ${group.modelType || 'Unknown'}/${group.type || 'Unknown'}${group.component ? `/${group.component}` : ''}. Returning originals for this group.`,
    );

    return group.items.map(({ suggestion, originalIndex }) => ({
      ...suggestion,
      __dedupeOrder: originalIndex,
    }));
  }

  const dedupedValidItems = validatedPlan.map((entry) =>
    buildMergedOrOriginalSuggestion(
      entry,
      validItems,
      group.modelType,
      group.type,
      group.component,
    ),
  );

  const untouchedInvalidItems = passthroughItems.map(({ suggestion, originalIndex }) => ({
    ...suggestion,
    __dedupeOrder: originalIndex,
  }));

  return [...dedupedValidItems, ...untouchedInvalidItems];
}

function validateDedupePlan(parsedSuggestions, validItems) {
  if (!Array.isArray(parsedSuggestions)) return null;

  const usedIndexes = new Set();
  const validated = [];

  for (const rawItem of parsedSuggestions) {
    const sourceIndexes = normalizeSourceIndexes(rawItem?.sourceIndexes, validItems.length);
    if (!sourceIndexes || sourceIndexes.length === 0) return null;

    for (const idx of sourceIndexes) {
      if (usedIndexes.has(idx)) return null;
      usedIndexes.add(idx);
    }

    if (sourceIndexes.length === 1) {
      validated.push({
        sourceIndexes,
        merged: false,
      });
      continue;
    }

    const title = normalizeText(rawItem?.title);
    const description = normalizeText(rawItem?.description);
    const mitigation = normalizeText(getMitigationText(rawItem));
    const component = normalizeText(getComponentText(rawItem));

    if (!title || !description || !mitigation) {
      return null;
    }

    validated.push({
      sourceIndexes,
      merged: true,
      title,
      description,
      mitigation,
      component,
    });
  }

  if (usedIndexes.size !== validItems.length) {
    return null;
  }

  return validated;
}

function normalizeSourceIndexes(value, max) {
  if (!Array.isArray(value)) return null;

  const result = [];
  const seen = new Set();

  for (const item of value) {
    if (!Number.isInteger(item)) return null;
    if (item < 0 || item >= max) return null;
    if (seen.has(item)) continue;

    seen.add(item);
    result.push(item);
  }

  return result.sort((a, b) => a - b);
}

function buildMergedOrOriginalSuggestion(entry, validItems, modelType, type, groupComponent = '') {
  const sourceItems = entry.sourceIndexes.map((idx) => validItems[idx]);
  const originals = sourceItems.map((x) => x.suggestion);
  const minOriginalIndex = Math.min(...sourceItems.map((x) => x.originalIndex));

  if (!entry.merged) {
    return {
      ...originals[0],
      __dedupeOrder: minOriginalIndex,
    };
  }

  const base = chooseBaseSuggestion(originals);

  return {
    ...base,
    modelType: base?.modelType || modelType,
    type: base?.type || type,
    title: entry.title,
    description: entry.description,
    mitigation: entry.mitigation,
    component: inferMergedComponent(entry.component, originals, groupComponent),
    severity: chooseHighestSeverity(originals) || base?.severity,
    llmRating: chooseHighestRating(originals),
    llmModelName: mergeModelNames(originals.map((s) => s?.llmModelName)),
    __dedupeOrder: minOriginalIndex,
  };
}

function chooseBaseSuggestion(suggestions) {
  return (
    suggestions.slice().sort((a, b) => {
      const ratingDiff = (Number(b?.llmRating) || 0) - (Number(a?.llmRating) || 0);
      if (ratingDiff !== 0) return ratingDiff;

      const severityDiff =
        (severityRank[normalizeText(b?.severity).toLowerCase()] ?? -1) -
        (severityRank[normalizeText(a?.severity).toLowerCase()] ?? -1);

      return severityDiff;
    })[0] ?? suggestions[0]
  );
}

function chooseHighestSeverity(suggestions) {
  const ranked = suggestions
    .map((s) => normalizeText(s?.severity))
    .filter(Boolean)
    .sort((a, b) => {
      return (
        (severityRank[normalizeText(b).toLowerCase()] ?? -1) -
        (severityRank[normalizeText(a).toLowerCase()] ?? -1)
      );
    });

  return ranked[0] || '';
}

function chooseHighestRating(suggestions) {
  const values = suggestions.map((s) => Number(s?.llmRating)).filter((n) => Number.isFinite(n));

  if (values.length === 0) return null;
  return Math.max(...values);
}

function inferMergedComponent(modelProvidedComponent, originals, fallbackComponent = '') {
  const explicit = normalizeText(modelProvidedComponent);
  if (explicit) return explicit;

  const uniqueComponents = Array.from(
    new Set(originals.map((s) => normalizeText(getComponentText(s))).filter(Boolean)),
  );

  if (uniqueComponents.length === 1) return uniqueComponents[0];
  if (normalizeText(fallbackComponent)) return normalizeText(fallbackComponent);
  return normalizeText(getComponentText(originals[0]));
}

function mergeModelNames(names) {
  const merged = [];
  const seen = new Set();

  for (const raw of names) {
    const value = normalizeText(raw);
    if (!value) continue;

    for (const part of value
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)) {
      if (!seen.has(part)) {
        seen.add(part);
        merged.push(part);
      }
    }
  }

  return merged.join(', ');
}

function buildDedupeAndMergePrompt({ modelType, type, component, compactArray }) {
  return `
You are deduplicating threat suggestions for a SINGLE threat-model category batch.

Framework/modelType: ${modelType || 'Unknown'}
Threat category/type: ${type || 'Unknown'}
${component ? `Component scope for this batch: ${component}` : ''}

Input is a JSON array. Each item has:
- sourceIndex
- title
- description
- mitigation
- component
- llmModelName
- modelType
- type
- severity
- status

You are ONLY deduplicating within this one framework/type batch.
${component ? 'All suggestions in this batch belong to the same component scope. Do not generalize them to other components.' : ''}

Two suggestions are duplicates ONLY if ALL FOUR are the same:

1) SAME primary target/context
- The same component, asset, data flow, actor relationship, trust interaction, or data-handling context.
- If the suggestions point to different concrete targets/contexts, they are NOT duplicates.

2) SAME threat mechanism / failure mode
- The same attacker action, misuse pattern, or security/privacy failure.
- Similar consequences with different mechanisms are NOT duplicates.

3) SAME harmed property in this category
- The same underlying property is harmed in the same way.
- Even within the same category, do NOT merge materially different risks.

4) SAME mitigation family
- Paraphrases are allowed.
- Do NOT merge different control intents such as:
  authentication vs authorization,
  encryption/confidentiality vs integrity protection,
  validation/sanitization vs logging/auditing,
  rate limiting/availability protection vs access control,
  privacy minimisation vs secret management.

Additional rules:
- Direction, source, destination, actor, and endpoint matter when explicitly present.
  If those differ in a way that changes the threat meaning, they are NOT duplicates.
- A broader and a narrower suggestion may be merged ONLY if the broader one fully covers the narrower one without changing the risk meaning.
- If unsure, keep both.

Output rules:
- Return ONLY JSON.
- Return either { "suggestions": [...] } or a raw JSON array.
- Every input sourceIndex must appear EXACTLY ONCE in the output via "sourceIndexes".

For suggestions that are NOT merged:
- sourceIndexes must contain exactly one index.
- Keep title, description, mitigation, and component EXACTLY unchanged.
- Do NOT rewrite, improve, shorten, or paraphrase unchanged suggestions.

For MERGED suggestions:
- sourceIndexes must contain all merged source indexes.
- title, description, and mitigation MUST all be non-null, non-empty strings.
- title may reuse one original title or be a new merged title.
- component must be null or a non-empty string. Never use an empty string.

The caller will merge llmModelName values from the referenced sourceIndexes, so you do NOT need to output llmModelName.

Input suggestions:
${JSON.stringify(compactArray, null, 2)}
  `.trim();
}
