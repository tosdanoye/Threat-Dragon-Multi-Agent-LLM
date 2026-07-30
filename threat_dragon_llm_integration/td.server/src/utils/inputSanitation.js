export const inputSanitation = (input, options = {}) => {
  const requireComponent = options?.requireComponent === true;

  // Server-side sanitization: remove illegitimate suggestions
  if (Array.isArray(input)) {
    const allowedSeverities = new Set(['Low', 'Medium', 'High', 'Critical']);
    const cleaned = [];
    const seen = new Set();
    for (const it of input) {
      if (!it || typeof it !== 'object') continue;
      const title = (it.title || '').toString().trim();
      const description = (it.description || '').toString().trim();
      const mitigation = (it.mitigation || it.mitigations || '').toString().trim();
      const type = (it.type || '').toString().trim();
      const severity = (it.severity || '').toString().trim();
      const component = (it.component || '').toString().trim();

      // Drop if any required field is missing or empty
      if (!title || !description || !mitigation || !type) continue;
      if (requireComponent && !component) continue;

      // Drop if severity is present but invalid
      if (severity && !allowedSeverities.has(severity)) continue;

      const key = `${title}|||${description}|||${component}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const normalized = {
        ...it,
        title,
        description,
        type,
        severity,
        mitigation,
      };

      if (component) {
        normalized.component = component;
      }

      cleaned.push(normalized);
    }
    return cleaned;
  }
  return input;
};
