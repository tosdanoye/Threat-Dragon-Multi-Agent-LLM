import { generateRatingsPrompt } from './generateRatingsPrompt.js';
import { sendLLMRequest } from './sendLLMRequest.js';
import { limiterFor } from './providerLimiters.js';
import {
  ALLOWED_RATINGS,
  createStrictRatingsOutput,
  createAnthropicRatingsOutput,
  createGoogleRatingsOutput,
  parseRatingsFromText,
} from './llmOutputs.js';

const ALLOWED_RATING_SET = new Set(ALLOWED_RATINGS);

const extractJsonArrayString = (text) => {
  if (typeof text !== 'string') return null;

  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced?.[1] ? fenced[1].trim() : trimmed;

  const first = candidate.indexOf('[');
  const last = candidate.lastIndexOf(']');

  if (first === -1 || last === -1 || last <= first) return null;

  return candidate.slice(first, last + 1);
};

const normalizeRatingsReply = (reply, suggestionCount) => {
  if (reply == null) return null;

  // Legacy shape: numeric array
  if (Array.isArray(reply) && reply.every((v) => typeof v === 'number')) {
    if (reply.length !== suggestionCount) return null;
    if (!reply.every((v) => ALLOWED_RATING_SET.has(v))) return null;
    return reply;
  }

  // Structured shape: [{ index, rating }]
  if (Array.isArray(reply)) {
    const byIndex = new Map();

    for (const item of reply) {
      const index = Number(item?.index);
      const rating = item?.rating;

      if (!Number.isInteger(index) || index < 0 || index >= suggestionCount) {
        return null;
      }

      if (!ALLOWED_RATING_SET.has(rating)) return null;
      if (byIndex.has(index)) return null;

      byIndex.set(index, rating);
    }

    if (byIndex.size !== suggestionCount) return null;

    return Array.from({ length: suggestionCount }, (_, i) => byIndex.get(i));
  }

  if (typeof reply === 'string') {
    try {
      return normalizeRatingsReply(JSON.parse(reply.trim()), suggestionCount);
    } catch (e) {
      const arrText = extractJsonArrayString(reply);
      if (!arrText) return null;

      try {
        return normalizeRatingsReply(JSON.parse(arrText), suggestionCount);
      } catch (e2) {
        return null;
      }
    }
  }

  return null;
};

export const rateSuggestions = async (
  suggestions,
  context,
  allowedThreats,
  diagramType,
  council,
  mode = 'single',
  useRoles = false,
  useRolesFor = 'making_and_rating',
) => {
  if (!Array.isArray(suggestions) || suggestions.length === 0) {
    return [];
  }

  const parseRatingsFallback = (text) => parseRatingsFromText(text, suggestions.length);

  const memberReplies = await Promise.all(
    (council || []).map((member) => {
      const limit = limiterFor(member);

      return limit(async () => {
        try {
          const memberRatingPrompt = generateRatingsPrompt(
            context,
            suggestions,
            allowedThreats,
            diagramType,
            mode,
            {
              useRoles,
              useRolesFor,
              role: member?.role || '',
            },
          );

          const shouldUseRoleForRating =
            useRoles &&
            (useRolesFor === 'rating' || useRolesFor === 'making_and_rating') &&
            typeof member?.role === 'string' &&
            member.role.trim().length > 0;

          console.log(
            `Requesting ratings array from council member ${member.provider}/${member.model}`,
          );

          const normalizedProvider = String(member?.provider || '')
            .trim()
            .toLowerCase();

          const output =
            normalizedProvider === 'anthropic'
              ? createAnthropicRatingsOutput(suggestions.length)
              : normalizedProvider === 'google'
                ? createGoogleRatingsOutput(suggestions.length)
                : createStrictRatingsOutput(suggestions.length);

          const reply = await sendLLMRequest(
            member,
            memberRatingPrompt,
            output,
            parseRatingsFallback,
            0.1,
          );

          console.log(`Received ratings response from ${member.provider}/${member.model}`);

          const replyPayload = Array.isArray(reply?.ratings) ? reply.ratings : reply;

          const parsed = normalizeRatingsReply(replyPayload, suggestions.length);

          if (!parsed) return null;

          console.log('Accepted:', member.model);
          return parsed;
        } catch (e) {
          console.error(`Failed to rate suggestions with ${member.provider}/${member.model}`, e);
          return null;
        }
      });
    }),
  );

  const validReplies = memberReplies.filter((r) => Array.isArray(r));
  const n = suggestions.length;
  const perIndex = Array.from({ length: n }, () => []);

  for (const arr of validReplies) {
    for (let i = 0; i < n; i++) {
      perIndex[i].push(arr[i]);
    }
  }

  const ratedSuggestions = suggestions.map((s, i) => {
    const vals = perIndex[i];
    const average = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;

    return {
      ...s,
      llmRating: average,
    };
  });

  return ratedSuggestions;
};
