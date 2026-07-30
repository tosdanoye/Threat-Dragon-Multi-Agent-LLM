export const buildArrayFromText = (input) => {
  if (Array.isArray(input)) {
    return input;
  }

  if (input && typeof input === 'object') {
    if (Array.isArray(input.suggestions)) {
      return input.suggestions;
    }

    return [input];
  }

  let array = [];

  if (input && typeof input === 'string') {
    const trimmed = input.trim();

    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        array = parsed;
      } else if (parsed && Array.isArray(parsed.suggestions)) {
        array = parsed.suggestions;
      }
    } catch (e) {
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length > 1) {
        array = lines;
      } else if (trimmed.includes(',')) {
        array = trimmed
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (trimmed) {
        array = [trimmed];
      }
    }
  }

  return array;
};
