export const ALLOWED_RATING_VALUES = ['1', '0.75', '0.5', '0.25', '0'];

export const COMMON_RESPONSE_FORMAT_LINES = [
  'Your entire response MUST be valid JSON and match this schema exactly:',
  '[number, number, ...]',
  'No extra keys. No objects. No text. No markdown.',
  'Do not output explanations, comments, internal reasoning, or the internal question answers.',
];

export const COMMON_OUTPUT_MAPPING_LINES = (n) => [
  'Output:',
  'Return a JSON array of ratings where the rating at index k corresponds to suggestion with i=k.',
  `The array length MUST be EXACTLY ${n}. (N=${n})`,
];

export const COMMON_ALLOWED_RATINGS_LINES = [
  'Allowed rating values (ONLY):',
  ...ALLOWED_RATING_VALUES,
];

export const COMMON_CONTEXT_DISCIPLINE_LINES = [
  'Use only the provided CONTEXT, DIAGRAM_TYPE, ALLOWED_THREAT_TYPES, and SUGGESTIONS.',
  'A threat may be technically possible in general, but it must be rated for its relevance to the modeled component in the provided context.',
  'Do not ignore the provided context when judging relevance, attachment, responsibility, or assumptions.',
];

export const COMMON_ASSUMPTION_GUIDANCE_LINES = [
  'Assumption guidance:',
  '- Do NOT require the suggestion text to literally contain an "Assumption:" sentence.',
  '- A reasonable and common assumption may still support a high rating when the threat is otherwise strongly grounded and well attached to the modeled component.',
  '- A notable but still plausible assumption usually limits the rating to around 0.5 or 0.75 depending on the rest of the fit.',
  '- A far-fetched, highly specific, or weakly supported assumption should push the rating down to 0.25 or 0.',
];

export const COMMON_ANTI_FLATTENING_LINES = [
  'Calibration guidance:',
  '- Do NOT flatten all suggestions to the same score unless they truly have the same strength and fit.',
  '- Use the full scale when justified.',
  '- Distinguish carefully between direct component threats, shared-responsibility threats, flow-centric threats, and weakly supported threats.',
];

export const COMMON_IMPORTANT_LINES = (n) => [
  'IMPORTANT:',
  '- Every array element MUST be exactly one of: 1, 0.75, 0.5, 0.25, 0',
  `- Return ONLY the JSON array of length ${n}.`,
  '- All suggestions MUST be rated, rated in the correct order, and rated according to the rules above.',
];

export const buildRoleLensLines = ({ shouldUseRoleForRating, roleToken }) => {
  if (!shouldUseRoleForRating) return [];

  return [
    'Viewpoint lens:',
    `Use ${roleToken} only as a lens for emphasis and tie-breaking.`,
    `The viewpoint should influence how compelling, important, or well-justified a suggestion appears to ${roleToken}, but it MUST NOT override the diagram context, component fit, or scoring rules.`,
    `Do NOT give a low score only because a suggestion is not a typical priority for ${roleToken} if it is still strongly supported by the context and well attached to the modeled component.`,
    `Do give a lower score when a suggestion is generic, weakly justified, or framed in a way that would be unconvincing from the viewpoint of ${roleToken}.`,
    `The viewpoint may shift a score by at most one step and must never raise a suggestion above what the context and component fit support.`,
  ];
};

export const buildCommonInputSectionLines = ({ ctx, dt, typesText, sugText }) => [
  'CONTEXT:',
  ctx,
  '',
  'DIAGRAM_TYPE:',
  dt,
  '',
  'ALLOWED_THREAT_TYPES:',
  typesText,
  '',
  'SUGGESTIONS (compact, indexed by i):',
  sugText,
];
