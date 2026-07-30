import { buildArrayFromText } from '../utils/buildArrayFromText.js';
import { inputSanitation } from '../utils/inputSanitation.js';
import { sendLLMRequest } from '../utils/sendLLMRequest.js';
import { filterDuplicatesAmongSuggestions } from '../utils/duplicateFilter.js';
import { limiterFor } from '../utils/providerLimiters.js';
import { extractContextFromInitialPrompt } from '../utils/exctractContextFromInitialPrompt.js';
import { rateSuggestions } from '../utils/rateSuggestions.js';
import { injectRoleIntoPrompt } from '../utils/injectRoleIntoPrompt.js';
import {
  createThreatSuggestionsOutput,
  parseThreatSuggestionsFromText,
} from '../utils/llmOutputs.js';

const isFullMode = (mode) => typeof mode === 'string' && mode.includes('_full');

const normalizeSuggestionRecord = (suggestion, defaults = {}) => {
  const mitigation = (suggestion?.mitigation || suggestion?.mitigations || '').toString().trim();
  const component = (suggestion?.component || '').toString().trim();

  const normalized = {
    title: (suggestion?.title || '').toString().trim(),
    modelType: defaults.modelType || suggestion?.modelType || 'GENERIC',
    type: (suggestion?.type || '').toString().trim(),
    status: 'Open',
    severity: (suggestion?.severity || '').toString().trim(),
    description: (suggestion?.description || '').toString().trim(),
    mitigation,
    llmRating:
      suggestion?.llmRating === null || suggestion?.llmRating === undefined
        ? (defaults.llmRating ?? null)
        : suggestion.llmRating,
    llmModelName: (suggestion?.llmModelName || defaults.llmModelName || '').toString().trim(),
  };

  if (component) {
    normalized.component = component;
  }

  return normalized;
};

const suggestions = async (req, res) => {
  const prompt =
    (req?.body && req.body.prompt) || 'Provide high-level security suggestions for this diagram.';
  const diagramType = (req?.body && req?.body?.diagramType) || 'GENERIC';
  const allowedThreats = (req?.body && req?.body?.allowedThreatTypes) || [];
  const llmSuggestionsMode = (req?.body && req?.body?.llmSuggestionsMode) || null;
  const useRoles = (req?.body && req?.body?.useRoles) === true;
  const useRolesFor = (req?.body && req?.body?.useRolesFor) || 'making_and_rating';
  const fullMode = isFullMode(llmSuggestionsMode);
  const basicMode = llmSuggestionsMode === 'basic_full' || llmSuggestionsMode === 'basic_single';
  const councilFromRequest = req?.body && Array.isArray(req.body.council) ? req.body.council : [];

  if (!Array.isArray(councilFromRequest) || councilFromRequest.length === 0) {
    return res.status(400).json({
      message: basicMode
        ? 'Basic mode model is not configured. Please check LLM settings.'
        : 'Council is empty or not configured. Please check LLM settings.',
      suggestions: [],
    });
  }

  const council = councilFromRequest;

  const chairman = council.find((member) => member.chairman) || council[0];

  const suggestionsOutput = createThreatSuggestionsOutput({
    allowedThreatTypes: allowedThreats,
    requireComponent: fullMode,
  });

  const parseThreatSuggestionsFallback = (text) =>
    parseThreatSuggestionsFromText(text, {
      allowedThreatTypes: allowedThreats,
      requireComponent: fullMode,
    });

  const collectMemberSuggestions = async (member) => {
    const limit = limiterFor(member);
    return limit(async () => {
      console.log(`Submitting request to council member ${member.provider}/${member.model}...`);
      const start = Date.now();

      // Inject role into prompt if enabled for this member
      let memberPrompt = prompt;
      if (member.role) {
        memberPrompt = injectRoleIntoPrompt(prompt, member.role, {
          diagramType,
          allowedThreatTypes: allowedThreats,
          fullMode,
          useRoles,
          useRolesFor,
        });
      }

      const reply = await sendLLMRequest(
        member,
        memberPrompt,
        suggestionsOutput,
        parseThreatSuggestionsFallback,
      );

      const ms = Date.now() - start;

      if (!reply) {
        console.warn(`Council member ${member.provider}/${member.model} failed after ${ms}ms`);
        return [];
      }

      let arr = Array.isArray(reply?.threats)
        ? reply.threats
        : Array.isArray(reply)
          ? reply
          : buildArrayFromText(reply);

      arr = inputSanitation(arr, { requireComponent: fullMode }).map((item) =>
        normalizeSuggestionRecord(item, {
          modelType: diagramType,
          llmRating: null,
          llmModelName: `${member.provider}/${member.model}`,
        }),
      );

      console.log(
        `Council member ${member.provider}/${member.model} has made ${arr.length} suggestions (${ms}ms)`,
      );

      return Array.isArray(arr) ? arr : [];
    });
  };

  if (basicMode) {
    const selectedModel = council[0];
    let suggestionsArray = await collectMemberSuggestions(selectedModel);

    suggestionsArray = (Array.isArray(suggestionsArray) ? suggestionsArray : []).map((item) =>
      normalizeSuggestionRecord(item, {
        modelType: diagramType,
        llmRating: null,
        llmModelName: `${selectedModel.provider}/${selectedModel.model}`,
      }),
    );

    (console.log('Basic mode generated ', suggestionsArray.length), ' suggestions.');

    return res.status(200).json({
      message: 'Here are some security suggestions based on the provided diagram and context.',
      suggestions: suggestionsArray,
    });
  }

  const settled = await Promise.allSettled(
    council.map((member) => collectMemberSuggestions(member)),
  );

  const responses = settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
  let suggestionsArray = responses.flat();

  console.log('Number of suggestions before duplicate filtering:', suggestionsArray.length);

  suggestionsArray = await filterDuplicatesAmongSuggestions(suggestionsArray, chairman, {
    splitByComponent: fullMode,
  });

  const context = extractContextFromInitialPrompt(prompt);

  suggestionsArray = await rateSuggestions(
    suggestionsArray,
    context,
    allowedThreats,
    diagramType,
    council,
    fullMode ? 'full' : 'single',
    useRoles,
    useRolesFor,
  );

  suggestionsArray = (Array.isArray(suggestionsArray) ? suggestionsArray : []).map((item) =>
    normalizeSuggestionRecord(item, {
      modelType: diagramType,
      llmRating: null,
      llmModelName: '',
    }),
  );

  console.log(
    'Generated',
    suggestionsArray.length,
    ' suggestions after rating and duplicate filtering.',
  );

  const payload = {
    message: 'Here are some security suggestions based on the provided diagram and context.',
    suggestions:
      req?.body && Array.isArray(req.body.suggestions) && req.body.suggestions.length > 0
        ? req.body.suggestions
        : suggestionsArray,
  };

  return res.status(200).json(payload);
};

export default { suggestions };
