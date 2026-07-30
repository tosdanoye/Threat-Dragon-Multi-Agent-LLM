import { generateFullRatingsPrompt } from './generateFullRatingsPrompt.js';
import { generateSingleRatingsPrompt } from './generateSingleRatingsPrompt.js';

export const generateRatingsPrompt = (
  context,
  suggestions,
  allowedThreatTypes,
  diagramType,
  mode = 'single',
  options = {},
) => {
  const toJson = (v) => {
    try {
      return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
    } catch {
      return String(v ?? '');
    }
  };

  const ctx = toJson(context).trim();

  const typesArr = Array.isArray(allowedThreatTypes) ? allowedThreatTypes : [];
  const typesText = JSON.stringify(typesArr, null, 0);
  const dt = String(diagramType ?? '').trim();

  const compactSuggestions = Array.isArray(suggestions)
    ? suggestions.map((s, i) => ({
        i,
        title: s?.title ?? '',
        type: s?.type ?? '',
        description: s?.description ?? '',
        mitigation: s?.mitigation ?? s?.mitigations ?? '',
        component: s?.component ?? '',
      }))
    : [];

  const sugText = JSON.stringify(compactSuggestions, null, 2);
  const n = compactSuggestions.length;

  const useRoles = options?.useRoles === true;
  const useRolesFor = String(options?.useRolesFor ?? 'making_and_rating');
  const role = String(options?.role ?? '').trim();
  const shouldUseRoleForRating =
    useRoles &&
    (useRolesFor === 'rating' || useRolesFor === 'making_and_rating') &&
    role.length > 0;

  const roleToken = shouldUseRoleForRating ? role : '<ROLE>';

  const promptArgs = {
    n,
    ctx,
    dt,
    typesText,
    sugText,
    shouldUseRoleForRating,
    roleToken,
  };

  if (mode === 'full') {
    return generateFullRatingsPrompt(promptArgs);
  }

  return generateSingleRatingsPrompt(promptArgs);
};
