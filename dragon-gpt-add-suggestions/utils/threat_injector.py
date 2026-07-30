import json
import uuid
import re
from typing import List, Dict, Any


def _norm(s: str) -> str:
    if s is None:
        return ""
    # collapse whitespace + casefold to be robust to newlines/extra spaces
    return re.sub(r"\s+", " ", str(s)).strip().casefold()


def _ensure_suggestions_list(cell: Dict[str, Any]) -> list:
    """
    Ensure a `suggestions` list exists on the same level as `threats` and return it.
    We do not touch the existing `threats` array — suggestions are kept separate.
    """
    data = cell.setdefault("data", {})
    suggestions = data.get("suggestions")
    if not isinstance(suggestions, list):
        suggestions = []
        data["suggestions"] = suggestions
    return suggestions


def _to_entry(t: Dict[str, Any]) -> Dict[str, Any]:
    """
    Build a Threat Dragon-compatible entry using only the threats array.
    We keep this minimal and avoid touching anything else in the diagram.
    """
    title = t.get("title") or "Untitled threat"
    description = t.get("description") or ""
    pm = t.get("preventive_measures", [])
    if isinstance(pm, str):
        pm = [pm]
    mitigation = "; ".join([str(x).strip() for x in pm if str(x).strip()]) or "TBD"

    # Optional fields if provided; otherwise set simple defaults.
    entry = {
        "id": t.get("id") or str(uuid.uuid4()),
        "title": title,
        "description": description,
        "mitigation": mitigation,
        "status": t.get("status") or "Open",
        "severity": t.get("severity") or "Medium",
    }
    # Preserve model/type hints if they exist, but don't invent or change anything else.
    if "type" in t and t["type"]:
        entry["type"] = t["type"]
    if "stride" in t and t["stride"]:
        # If caller uses STRIDE labels in 'stride', surface it as 'type' if type not provided
        entry.setdefault("type", t["stride"])
    if "modelType" in t and t["modelType"]:
        entry["modelType"] = t["modelType"]

    return entry


def _is_duplicate(existing: Dict[str, Any], new_entry: Dict[str, Any]) -> bool:
    # Dedup by normalized (title, description)
    a = (_norm(existing.get("title")), _norm(existing.get("description")))
    b = (_norm(new_entry.get("title")), _norm(new_entry.get("description")))
    return a == b


def inject_threats_into_diagram_file(diagram_path: str, threats: List[Dict[str, Any]]) -> None:
    """
    In-place: open `diagram_path`, insert threats as suggestion entries into matching
    cells' `data.suggestions` (on the same level as `threats`), and write back to the
    same file. No other changes to the JSON. Matching is done by exact component
    name (case/whitespace-insensitive).
    """
    with open(diagram_path, "r", encoding="utf-8") as f:
        doc = json.load(f)

    diagrams = doc.get("detail", {}).get("diagrams", [])
    if not diagrams:
        # Nothing to do; write back untouched
        with open(diagram_path, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=2)
        return

    # Build an index: normalized name -> list of cell references
    index = {}
    for d in diagrams:
        for cell in d.get("cells", []):
            data = cell.get("data", {})
            name = data.get("name")
            if not isinstance(name, str):
                continue
            key = _norm(name)
            if not key:
                continue
            index.setdefault(key, []).append(cell)

    # Insert each threat into all cells whose name matches the threat's component
    for t in threats:
        comp = t.get("component")
        if not comp:
            continue
        k = _norm(comp)
        targets = index.get(k, [])
        if not targets:
            # No exact match; do nothing (per your requirement)
            continue

        new_entry = _to_entry(t)
        for cell in targets:
            # Add to `suggestions` instead of modifying the `threats` array.
            slist = _ensure_suggestions_list(cell)
            # Deduplicate per component (compare against existing suggestions)
            if any(_is_duplicate(ex, new_entry) for ex in slist):
                continue
            slist.append(new_entry)

    # Write back the SAME file
    with open(diagram_path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=2)
