#!/usr/bin/env python
"""
Threat Dragon v2 -> dragon-gpt normalizer
- Fixes schema fields dragon-gpt expects
- Drops/normalizes unsupported decorative cells
- Safe to run multiple times (idempotent-ish)

Usage:
  # in-place
  python td2dragon_normalize.py diagrams\example\demo_model.json

  # write alongside with .normalized.json
  python td2dragon_normalize.py diagrams\example\demo_model.json --no-inplace
"""
import json, pathlib, sys, re
from typing import Any, Dict, List, Tuple

DROP_PATTERNS = [
    r"trust[-_ ]?boundary",       # trust-boundary, trust_boundary, trust boundary
    r"\btd[-_ ]?text[-_ ]?block\b",
    r"\btext[-_ ]?block\b",
    r"\bannotation\b",
    r"\bnote\b",
    r"\bimage\b",
    r"\bgroup\b",
]

ALLOW_TYPES = {
    # Common model elements to keep
    "flow", "link", "edge",
    "process", "actor", "datastore", "store", "database", "server",
    # Threat Dragon prefixes (defensive keep)
    "tm.actor", "tm.process", "tm.store", "tm.datastore", "tm.flow",
}

TB_RE = re.compile(r"trust[-_ ]?boundary", re.I)

def _as_str(x: Any) -> str:
    return "" if x is None else str(x)

def _ensure_cell_endpoint(obj: Any) -> Dict[str, Any]:
    """Normalize link endpoints to {'cell': '...'}."""
    if obj is None:
        return {"cell": None}
    if isinstance(obj, str):
        return {"cell": obj}
    if isinstance(obj, dict):
        for k in ("cell", "id", "node"):
            if k in obj:
                return {"cell": obj[k]}
        # Sometimes TD uses {"port": "..."} without a cell id -> useless for our tool
        return {"cell": obj.get("cell")}  # likely None
    return {"cell": None}

def _looks_like_link(cell: Dict[str, Any]) -> bool:
    return ("source" in cell) or ("target" in cell)

def _kind_strings(cell: Dict[str, Any]) -> List[str]:
    data = cell.get("data") or {}
    return [
        _as_str(cell.get("type", "")).lower(),
        _as_str(cell.get("shape", "")).lower(),
        _as_str(data.get("name", "")).lower(),
        _as_str(data.get("text", "")).lower(),
    ]

def _matches_drop(cell: Dict[str, Any]) -> bool:
    s = " ".join(_kind_strings(cell))
    return any(re.search(p, s, re.I) for p in DROP_PATTERNS)

def _allowed(cell: Dict[str, Any]) -> bool:
    # Keep edges if they have endpoints regardless of type label
    if _looks_like_link(cell):
        return True
    t = _as_str(cell.get("type", "")).lower()
    sh = _as_str(cell.get("shape", "")).lower()
    return (t in ALLOW_TYPES) or (sh in ALLOW_TYPES)

def _remap_trust_boundary(cell: Dict[str, Any]) -> bool:
    """Return True if we remapped."""
    remapped = False
    if cell.get("shape") == "trust-boundary-curve":
        cell["shape"] = "trust-boundary"
        remapped = True
    if cell.get("type") == "trust-boundary-curve":
        cell["type"] = "trust-boundary"
        remapped = True
    return remapped

def normalize_file(path: pathlib.Path, inplace: bool = True) -> Tuple[pathlib.Path, Dict[str, int]]:
    with path.open(encoding="utf-8") as f:
        obj = json.load(f)

    stats = {
        "diagrams": 0,
        "cells_seen": 0,
        "cells_kept": 0,
        "cells_dropped": 0,
        "data_fixed": 0,
        "outOfScope_added_or_renamed": 0,
        "description_added": 0,
        "position_added": 0,
        "endpoints_fixed": 0,
        "tb_remapped": 0,
    }

    diagrams = (obj.get("detail") or {}).get("diagrams") or []
    stats["diagrams"] = len(diagrams)

    for d in diagrams:
        cells = d.get("cells") or []
        stats["cells_seen"] += len(cells)
        new_cells = []

        for c in cells:
            # 0) remap trust-boundary-curve -> trust-boundary (then we might drop it)
            if _remap_trust_boundary(c):
                stats["tb_remapped"] += 1

            # 1) drop decorative/unsupported things (boundaries, text, notes, groups, images)
            if _matches_drop(c) or not _allowed(c):
                stats["cells_dropped"] += 1
                continue

            # 2) ensure data dict
            if not isinstance(c.get("data"), dict):
                c["data"] = {}
                stats["data_fixed"] += 1

            data = c["data"]

            # 3) outOfScope default + alias support
            if "out_of_scope" in data and "outOfScope" not in data:
                data["outOfScope"] = bool(data["out_of_scope"])
                stats["outOfScope_added_or_renamed"] += 1
            if "outOfScope" not in data:
                data["outOfScope"] = False
                stats["outOfScope_added_or_renamed"] += 1

            # 4) description fallback
            if "description" not in data or data["description"] is None:
                fallback = data.get("name") or data.get("text") or ""
                data["description"] = str(fallback)
                stats["description_added"] += 1

            # 5) position default (some links/shapes lack it)
            if "position" not in c or not isinstance(c["position"], dict):
                c["position"] = {"x": 0, "y": 0}
                stats["position_added"] += 1

            # 6) normalize endpoints for links
            if "source" in c:
                c["source"] = _ensure_cell_endpoint(c.get("source"))
                stats["endpoints_fixed"] += 1
            if "target" in c:
                c["target"] = _ensure_cell_endpoint(c.get("target"))
                stats["endpoints_fixed"] += 1

            new_cells.append(c)

        d["cells"] = new_cells
        stats["cells_kept"] += len(new_cells)

    # output
    if inplace:
        out_path = path
    else:
        out_path = path.with_suffix("")  # drop .json
        out_path = out_path.with_name(out_path.name + ".normalized.json")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)

    return out_path, stats

def main():
    import argparse
    ap = argparse.ArgumentParser(description="Normalize Threat Dragon v2 JSON for dragon-gpt.")
    ap.add_argument("files", nargs="+", help="One or more TD JSON files (v2 schema)")
    ap.add_argument("--inplace", action="store_true", default=True, help="Rewrite files in place (default)")
    ap.add_argument("--no-inplace", dest="inplace", action="store_false", help="Write *.normalized.json instead")
    args = ap.parse_args()

    for file in args.files:
        p = pathlib.Path(file)
        out_path, s = normalize_file(p, inplace=args.inplace)
        print(f"{p.name} → {out_path.name} | "
              f"diagrams={s['diagrams']}, seen={s['cells_seen']}, kept={s['cells_kept']}, dropped={s['cells_dropped']}, "
              f"data_fixed={s['data_fixed']}, outOfScope+={s['outOfScope_added_or_renamed']}, "
              f"desc+={s['description_added']}, pos+={s['position_added']}, endpoints+={s['endpoints_fixed']}, "
              f"tb_remapped={s['tb_remapped']}")

if __name__ == "__main__":
    main()
