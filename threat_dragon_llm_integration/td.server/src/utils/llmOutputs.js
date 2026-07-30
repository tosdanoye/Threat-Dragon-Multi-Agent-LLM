import { Output } from 'ai';
import { z } from 'zod';

export const ALLOWED_RATINGS = [1, 0.75, 0.5, 0.25, 0];

const ratingValueSchema = z.union([
  z.literal(1),
  z.literal(0.75),
  z.literal(0.5),
  z.literal(0.25),
  z.literal(0),
]);

const normalizeComparableText = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const createCanonicalStringSchema = (allowedValues, label) => {
  const canonicalMap = new Map(
    (allowedValues || []).map((value) => [normalizeComparableText(value), value]),
  );

  return z
    .string()
    .min(1)
    .superRefine((value, ctx) => {
      if (!canonicalMap.has(normalizeComparableText(value))) {
        ctx.addIssue({
          code: 'custom',
          message: `${label} must be one of: ${allowedValues.join(', ')}`,
        });
      }
    })
    .transform((value) => canonicalMap.get(normalizeComparableText(value)));
};

const parseJsonFromText = (text) => {
  if (typeof text !== 'string') return null;

  let s = text.trim();
  if (!s) return null;

  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    s = fenced[1].trim();
  }

  try {
    return JSON.parse(s);
  } catch {
    // continue
  }

  const firstArray = s.indexOf('[');
  const lastArray = s.lastIndexOf(']');
  if (firstArray !== -1 && lastArray !== -1 && lastArray > firstArray) {
    const candidate = s.slice(firstArray, lastArray + 1).trim();
    try {
      return JSON.parse(candidate);
    } catch {
      // continue
    }
  }

  const firstObject = s.indexOf('{');
  const lastObject = s.lastIndexOf('}');
  if (firstObject !== -1 && lastObject !== -1 && lastObject > firstObject) {
    const candidate = s.slice(firstObject, lastObject + 1).trim();
    try {
      return JSON.parse(candidate);
    } catch {
      // continue
    }
  }

  return null;
};

const toNonEmptyStringOrNull = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const looseIndexSchema = z
  .number()
  .describe(
    '0-based integer index from the input list. Validate integer/range in post-processing.',
  );

export const createThreatSuggestionElementSchema = ({ allowedThreatTypes, requireComponent }) => {
  const allowedTypes = Array.isArray(allowedThreatTypes) ? allowedThreatTypes.filter(Boolean) : [];

  const threatTypeSchema =
    allowedTypes.length > 0
      ? createCanonicalStringSchema(allowedTypes, 'Threat type')
      : z.string().min(1);

  const severitySchema = createCanonicalStringSchema(
    ['Low', 'Medium', 'High', 'Critical'],
    'Severity',
  );

  const baseShape = {
    title: z.string().min(1).describe('Short, non-empty threat title.'),

    severity: severitySchema.describe('Threat severity.'),

    type: threatTypeSchema.describe(
      allowedTypes.length > 0
        ? `Threat type. Must be one of: ${allowedTypes.join(', ')}.`
        : 'Threat type.',
    ),

    description: z
      .string()
      .min(1)
      .describe(
        'Explain why the threat applies. Reference relevant components, flows, trust boundaries, protocols, or properties when useful. If something is unknown, include at most one sentence prefixed with "Assumption:".',
      ),

    mitigation: z
      .string()
      .min(1)
      .describe('Concrete mitigation actions for the relevant component or interface.'),
  };

  if (requireComponent) {
    return z
      .object({
        ...baseShape,
        component: z
          .string()
          .min(1)
          .describe('Name or id of the component the threat is aimed at.'),
      })
      .strict();
  }

  return z.object(baseShape).strict();
};

export const createThreatSuggestionsSchema = ({ allowedThreatTypes, requireComponent }) =>
  z.object({
    threats: z.array(
      createThreatSuggestionElementSchema({
        allowedThreatTypes,
        requireComponent,
      }),
    ),
  });

export const createThreatSuggestionsOutput = ({ allowedThreatTypes, requireComponent }) =>
  Output.object({
    name: requireComponent ? 'diagram_component_threats' : 'focus_component_threats',
    description: requireComponent
      ? 'Return threat suggestions for the full diagram. Each threat must include a component field. If no threats apply, return an empty threats array.'
      : 'Return threat suggestions for the Focus component only. Do not include a component field on each threat. If no threats apply, return an empty threats array.',
    schema: createThreatSuggestionsSchema({
      allowedThreatTypes,
      requireComponent,
    }),
  });

export const parseThreatSuggestionsFromText = (
  text,
  { allowedThreatTypes, requireComponent } = {},
) => {
  const parsed = parseJsonFromText(text);
  if (parsed == null) return null;

  let candidate = parsed;

  if (Array.isArray(parsed)) {
    candidate = { threats: parsed };
  } else if (Array.isArray(parsed?.threats)) {
    candidate = { threats: parsed.threats };
  } else if (Array.isArray(parsed?.elements)) {
    candidate = { threats: parsed.elements };
  } else if (Array.isArray(parsed?.suggestions)) {
    candidate = { threats: parsed.suggestions };
  }

  const normalizedThreats = Array.isArray(candidate?.threats)
    ? candidate.threats.map((th) => {
        if (!th || typeof th !== 'object') return th;

        const mitigationText = th.mitigation ?? th.mitigations ?? '';

        if (requireComponent) {
          return {
            title: th.title,
            type: th.type,
            severity: th.severity,
            description: th.description,
            mitigation: mitigationText,
            component: th.component,
          };
        }

        return {
          title: th.title,
          type: th.type,
          severity: th.severity,
          description: th.description,
          mitigation: mitigationText,
        };
      })
    : [];

  const schema = createThreatSuggestionsSchema({ allowedThreatTypes, requireComponent });
  const result = schema.safeParse({ threats: normalizedThreats });

  return result.success ? result.data : null;
};

export const keepRemoveOutput = Output.choice({
  name: 'duplicate_decision',
  description: 'Return exactly one word: KEEP or REMOVE. If unsure, choose KEEP.',
  options: ['KEEP', 'REMOVE'],
});

export const mergedThreatSuggestionElementSchema = z
  .object({
    title: z.string().min(1).describe('Must exactly match one of the original titles.'),
    description: z
      .string()
      .min(1)
      .describe('Merged description with distinct important details, no repetition.'),
    mitigation: z.string().min(1).describe('Merged mitigation text as a short paragraph.'),
    component: z
      .string()
      .min(1)
      .nullable()
      .describe(
        'Component name/id if the threat is scoped to a specific component, otherwise null.',
      ),
  })
  .strict();

export const mergedThreatSuggestionsSchema = z.object({
  suggestions: z.array(mergedThreatSuggestionElementSchema),
});

export const mergedThreatSuggestionsOutput = Output.object({
  name: 'deduplicated_threat_suggestions',
  description:
    'Return the deduplicated list of kept suggestions. Each item must use an original title and contain merged description and mitigation text.',
  schema: mergedThreatSuggestionsSchema,
});

export const parseMergedThreatSuggestionsFromText = (text) => {
  const parsed = parseJsonFromText(text);
  if (parsed == null) return null;

  let candidate = parsed;

  if (Array.isArray(parsed)) {
    candidate = { suggestions: parsed };
  } else if (Array.isArray(parsed?.suggestions)) {
    candidate = { suggestions: parsed.suggestions };
  } else if (Array.isArray(parsed?.elements)) {
    candidate = { suggestions: parsed.elements };
  }

  const normalizedSuggestions = Array.isArray(candidate?.suggestions)
    ? candidate.suggestions.map((item) => {
        if (!item || typeof item !== 'object') return item;

        return {
          title: item.title,
          description: item.description,
          mitigation: item.mitigation ?? item.mitigations ?? '',
          component: toNonEmptyStringOrNull(item.component),
        };
      })
    : [];

  const result = mergedThreatSuggestionsSchema.safeParse({ suggestions: normalizedSuggestions });
  return result.success ? result.data : null;
};

export const createRatingsSchema = (suggestionCount) =>
  z.object({
    ratings: z.array(
      z
        .object({
          index: looseIndexSchema,
          rating: ratingValueSchema.describe('One of: 1, 0.75, 0.5, 0.25, 0.'),
        })
        .strict(),
    ),
  });

export const createRatingsOutput = (suggestionCount) =>
  Output.object({
    name: 'suggestion_ratings',
    description: `Return exactly ${suggestionCount} rating items in a "ratings" array.`,
    schema: createRatingsSchema(suggestionCount),
  });

export const parseRatingsFromText = (text, suggestionCount) => {
  const parsed = parseJsonFromText(text);
  if (parsed == null) return null;

  let ratings = null;

  if (Array.isArray(parsed)) {
    ratings = parsed;
  } else if (Array.isArray(parsed?.ratings)) {
    ratings = parsed.ratings;
  } else if (Array.isArray(parsed?.elements)) {
    ratings = parsed.elements;
  }

  if (!Array.isArray(ratings)) {
    return null;
  }

  const normalizedRatings =
    ratings.length > 0 && ratings.every((v) => typeof v === 'number')
      ? ratings.map((rating, index) => ({ index, rating }))
      : ratings;

  const candidate = { ratings: normalizedRatings };
  const schema = createRatingsSchema(suggestionCount);
  const result = schema.safeParse(candidate);

  if (!result.success) return null;

  const seen = new Set();

  for (const item of result.data.ratings) {
    if (!Number.isInteger(item.index)) return null;
    if (item.index < 0 || item.index >= suggestionCount) return null;
    if (!ALLOWED_RATINGS.includes(item.rating)) return null;
    if (seen.has(item.index)) return null;
    seen.add(item.index);
  }

  if (result.data.ratings.length !== suggestionCount) return null;
  if (seen.size !== suggestionCount) return null;

  return result.data;
};

export const deduplicatedThreatSuggestionElementSchema = z
  .object({
    sourceIndexes: z
      .array(looseIndexSchema)
      .describe(
        'Indexes of the original suggestions represented by this kept item. One index means unchanged/original. Multiple indexes means merged.',
      ),

    title: z
      .string()
      .min(1)
      .nullable()
      .describe(
        'Required for merged items. Use null for unchanged items when the caller should preserve the original wording.',
      ),

    description: z
      .string()
      .min(1)
      .nullable()
      .describe(
        'Required for merged items. Use null for unchanged items when the caller should preserve the original wording.',
      ),

    mitigation: z
      .string()
      .min(1)
      .nullable()
      .describe(
        'Required for merged items. Use null for unchanged items when the caller should preserve the original wording.',
      ),

    component: z
      .string()
      .min(1)
      .nullable()
      .describe(
        'Component name/id when the kept or merged result is scoped to a component, otherwise null.',
      ),
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.sourceIndexes.length > 1) {
      if (!item.title) {
        ctx.addIssue({
          code: 'custom',
          path: ['title'],
          message: 'Merged items must include a title.',
        });
      }

      if (!item.description) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: 'Merged items must include a description.',
        });
      }

      if (!item.mitigation) {
        ctx.addIssue({
          code: 'custom',
          path: ['mitigation'],
          message: 'Merged items must include a mitigation.',
        });
      }
    }
  });

export const deduplicatedThreatSuggestionsSchema = z.object({
  suggestions: z.array(deduplicatedThreatSuggestionElementSchema),
});

export const deduplicatedThreatSuggestionsOutput = Output.json({
  name: 'deduplicated_threat_suggestions_plan',
  description:
    'Return JSON only. Prefer the shape { "suggestions": [...] }. Every input sourceIndex must appear exactly once in sourceIndexes. Unchanged items must use exactly one source index. Merged items must use multiple source indexes and must include non-null title, description, and mitigation. component must be null or a non-empty string.',
});

export const parseDeduplicatedThreatSuggestionsFromText = (text) => {
  const parsed = parseJsonFromText(text);
  if (parsed == null) return null;

  let candidate = parsed;

  if (Array.isArray(parsed)) {
    candidate = { suggestions: parsed };
  } else if (Array.isArray(parsed?.suggestions)) {
    candidate = { suggestions: parsed.suggestions };
  } else if (Array.isArray(parsed?.elements)) {
    candidate = { suggestions: parsed.elements };
  }

  const normalizedSuggestions = Array.isArray(candidate?.suggestions)
    ? candidate.suggestions.map((item) => {
        if (!item || typeof item !== 'object') return item;

        return {
          sourceIndexes: Array.isArray(item.sourceIndexes) ? item.sourceIndexes : [],
          title: toNonEmptyStringOrNull(item.title),
          description: toNonEmptyStringOrNull(item.description),
          mitigation: toNonEmptyStringOrNull(item.mitigation ?? item.mitigations),
          component: toNonEmptyStringOrNull(item.component),
        };
      })
    : [];

  const result = deduplicatedThreatSuggestionsSchema.safeParse({
    suggestions: normalizedSuggestions,
  });

  if (!result.success) return null;

  for (const item of result.data.suggestions) {
    if (!Array.isArray(item.sourceIndexes) || item.sourceIndexes.length === 0) {
      return null;
    }

    for (const idx of item.sourceIndexes) {
      if (!Number.isInteger(idx) || idx < 0) {
        return null;
      }
    }
  }

  return result.data;
};

export const createStrictRatingsSchema = (suggestionCount) =>
  z.object({
    ratings: z
      .array(
        z
          .object({
            index: z
              .number()
              .int()
              .min(0)
              .describe('0-based suggestion index from the input list.'),
            rating: ratingValueSchema.describe('One of: 1, 0.75, 0.5, 0.25, 0.'),
          })
          .strict(),
      )
      .length(suggestionCount),
  });

export const createStrictRatingsOutput = (suggestionCount) =>
  Output.object({
    name: 'suggestion_ratings',
    description: `Return exactly ${suggestionCount} rating items in a "ratings" array.`,
    schema: createStrictRatingsSchema(suggestionCount),
  });

export const createLooseRatingsOutput = (suggestionCount) =>
  Output.json({
    name: 'suggestion_ratings',
    description: `Return JSON only. Return an object with a "ratings" array. Include exactly ${suggestionCount} items, one per suggestion index from 0 to ${suggestionCount - 1}. Each item must be { "index": number, "rating": one of 1, 0.75, 0.5, 0.25, 0 }.`,
  });

export const anthropicDeduplicatedThreatSuggestionsSchema = z.looseObject({
  suggestions: z.array(
    z.looseObject({
      sourceIndexes: z
        .array(looseIndexSchema)
        .describe('Indexes of the original suggestions represented by this kept item.'),
      title: z
        .string()
        .nullable()
        .describe(
          'For merged items this should be a non-empty string. For unchanged items it may be null.',
        ),
      description: z
        .string()
        .nullable()
        .describe(
          'For merged items this should be a non-empty string. For unchanged items it may be null.',
        ),
      mitigation: z
        .string()
        .nullable()
        .describe(
          'For merged items this should be a non-empty string. For unchanged items it may be null.',
        ),
      component: z.string().nullable().describe('Component name/id, or null if not applicable.'),
    }),
  ),
});

export const anthropicDeduplicatedThreatSuggestionsOutput = Output.object({
  name: 'deduplicated_threat_suggestions_plan',
  description:
    'Return an object with a suggestions array. Every input sourceIndex must appear exactly once across all sourceIndexes. Use null for fields that do not apply. Do not include prose outside the object.',
  schema: anthropicDeduplicatedThreatSuggestionsSchema,
});

export const anthropicRatingsSchema = z.looseObject({
  ratings: z.array(
    z.looseObject({
      index: looseIndexSchema.describe(
        '0-based index from the input list. Validate integer/range in post-processing.',
      ),
      rating: ratingValueSchema.describe('One of: 1, 0.75, 0.5, 0.25, 0.'),
    }),
  ),
});

export const createAnthropicRatingsOutput = (suggestionCount) =>
  Output.object({
    name: 'suggestion_ratings',
    description: `Return an object with a ratings array containing exactly ${suggestionCount} items, one for each suggestion index from 0 to ${suggestionCount - 1}. Each item must contain index and rating.`,
    schema: anthropicRatingsSchema,
  });

export const googleRatingsSchema = z.looseObject({
  ratings: z.array(
    z.looseObject({
      index: looseIndexSchema.describe(
        '0-based index from the input list. Validate integer/range in post-processing.',
      ),
      rating: z
        .number()
        .describe('Rating value. Must later validate to one of 1, 0.75, 0.5, 0.25, 0.'),
    }),
  ),
});

export const createGoogleRatingsOutput = (suggestionCount) =>
  Output.object({
    name: 'suggestion_ratings',
    description: `Return an object with a ratings array containing exactly ${suggestionCount} items, one for each suggestion index from 0 to ${suggestionCount - 1}. Each item must contain index and rating.`,
    schema: googleRatingsSchema,
  });
