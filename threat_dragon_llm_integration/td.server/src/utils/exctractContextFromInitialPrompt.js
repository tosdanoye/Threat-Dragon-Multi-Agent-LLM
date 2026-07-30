export const extractContextFromInitialPrompt = (prompt) => {
  const DIAGRAM_MARKER = '**Diagram context.**';
  const TASK_MARKER = '**Task.**';
  const TASK_MARKER_ALT = '**Task**';
  const OUTPUT_MARKERS = [
    '**Output guidance.**',
    '**Output requirements.**',
    '**Output format (STRICT).**',
  ];

  const findFirstMarkerIndex = (text, markers, start = 0) => {
    let best = -1;

    for (const marker of markers) {
      const idx = text.indexOf(marker, start);
      if (idx !== -1 && (best === -1 || idx < best)) {
        best = idx;
      }
    }

    return best;
  };

  let promptContext = prompt;

  try {
    const text = String(prompt || '');

    let start = text.indexOf(DIAGRAM_MARKER);
    if (start !== -1) {
      start = text.indexOf(DIAGRAM_MARKER) + DIAGRAM_MARKER.length;
      const end = findFirstMarkerIndex(text, OUTPUT_MARKERS, start);
      promptContext = end !== -1 ? text.substring(start, end).trim() : text.substring(start).trim();
    } else {
      start = text.indexOf(TASK_MARKER);
      let marker = TASK_MARKER;

      if (start === -1) {
        start = text.indexOf(TASK_MARKER_ALT);
        marker = TASK_MARKER_ALT;
      }

      if (start !== -1) {
        start = text.indexOf(marker) + marker.length;
        const end = findFirstMarkerIndex(text, OUTPUT_MARKERS, start);
        promptContext =
          end !== -1 ? text.substring(start, end).trim() : text.substring(start).trim();
      }
    }
  } catch (e) {
    console.warn('Failed to extract promptContext from prompt; using full prompt', e);
    promptContext = prompt;
  }

  return promptContext;
};
