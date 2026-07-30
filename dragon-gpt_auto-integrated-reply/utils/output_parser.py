import json
import ast
import re

def extract_array_like_block(text: str) -> str:
    """
    Extract the first top-level [...] block from text (balanced brackets).
    """
    start = text.find('[')
    if start == -1:
        return text.strip()
    depth = 0
    for i in range(start, len(text)):
        if text[i] == '[':
            depth += 1
        elif text[i] == ']':
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return text[start:]  # fallback if unbalanced


def heal_json(text: str) -> str:
    """
    Clean up the most common model formatting issues.
    """
    # Remove markdown fences
    text = re.sub(r'```(?:json)?', '', text).strip()

    # Replace Python-like booleans/null
    text = re.sub(r'\bNone\b', 'null', text)
    text = re.sub(r'\bTrue\b', 'true', text)
    text = re.sub(r'\bFalse\b', 'false', text)

    # Replace single quotes with double quotes when it looks safe
    text = re.sub(r"(?<!\\)'", '"', text)

    # Remove trailing commas before ] or }
    text = re.sub(r',(\s*[\]}])', r'\1', text)

    return text


def safe_parse_array(text: str):
    """
    Try parsing the response into Python objects as best as possible.
    """
    block = extract_array_like_block(text)
    healed = heal_json(block)

    candidates = [block, healed, text]

    def flatten_once(lst):
        # If the model returned [[...]] or [[{...}, ...]] flatten a single level
        if isinstance(lst, list) and len(lst) == 1 and isinstance(lst[0], list):
            return lst[0]
        return lst

    for candidate in candidates:
        if not isinstance(candidate, str) or candidate.strip() == "":
            continue

        # Try pure JSON
        try:
            parsed = json.loads(candidate)
            # If top-level is a dict maybe model returned a single object -> wrap
            if isinstance(parsed, dict):
                return [parsed]
            if isinstance(parsed, list):
                parsed = flatten_once(parsed)
                # If elements are JSON-encoded strings, try to decode them
                if all(isinstance(x, str) for x in parsed):
                    decoded = []
                    for s in parsed:
                        try:
                            v = json.loads(s)
                            decoded.append(v)
                        except Exception:
                            decoded.append(s)
                    parsed = decoded
                return parsed
        except Exception:
            pass

        # Try Python literal (for tuples/lists style)
        try:
            parsed = ast.literal_eval(candidate)
            if isinstance(parsed, dict):
                return [parsed]
            if isinstance(parsed, list):
                parsed = flatten_once(parsed)
                # If list items are strings representing JSON/dicts, try to parse them
                new_list = []
                for it in parsed:
                    if isinstance(it, str):
                        s = it.strip()
                        try:
                            new_list.append(json.loads(s))
                            continue
                        except Exception:
                            pass
                        try:
                            new_list.append(ast.literal_eval(s))
                            continue
                        except Exception:
                            new_list.append(s)
                    else:
                        new_list.append(it)
                return new_list
        except Exception:
            pass

    return []


def normalize_threats(raw_list):
    """
    Normalize arbitrary model threat outputs to a consistent structure.
    - Keeps unknown fields
    - Tries to infer title/component/description/preventive_measures
    """
    normalized = []

    for item in raw_list:
        # If item is a string that contains a JSON/dict, try to parse it
        if isinstance(item, str):
            s = item.strip()
            # remove surrounding quotes if it's a quoted JSON
            if (s.startswith("'") and s.endswith("'")) or (s.startswith('"') and s.endswith('"')):
                s = s[1:-1].strip()
            # try JSON
            parsed = None
            try:
                parsed = json.loads(s)
            except Exception:
                try:
                    parsed = ast.literal_eval(s)
                except Exception:
                    parsed = None
            if parsed is not None:
                # recurse/handle parsed value in next iteration
                if isinstance(parsed, list):
                    # extend main loop with parsed members
                    for sub in parsed:
                        raw_list.append(sub)
                    continue
                item = parsed

        if isinstance(item, dict):
            # Normalize keys to lower-case tokens
            keys = {k.lower().strip(': '): v for k, v in item.items()}
            obj = {
                "title": keys.get("title", keys.get("name", "")),
                "component": keys.get("component", ""),
                "description": keys.get("description", ""),
                "preventive_measures": keys.get("preventive_measures", []),
            }

            # Keep any extra fields (lowercased keys)
            extras = {k: v for k, v in keys.items() if k not in obj}
            obj.update(extras)

        elif isinstance(item, (list, tuple)):
            # Heuristic: [title, component, description, preventive_measures]
            title = str(item[0]) if len(item) > 0 else ""
            component = str(item[1]) if len(item) > 1 else ""
            description = str(item[2]) if len(item) > 2 else ""
            measures = item[3] if len(item) > 3 and isinstance(item[3], (list, tuple)) else []
            obj = {
                "title": title.replace("Title:", "").strip(),
                "component": component.strip(),
                "description": description.strip(),
                "preventive_measures": [str(x).strip() for x in measures],
            }
        else:
            continue

        # Final cleaning
        # normalize title/component/description: strip stray surrounding quotes and whitespace
        def clean_str(v):
            if v is None:
                return ""
            s = str(v).strip()
            if (s.startswith("\"") and s.endswith("\"")) or (s.startswith("'") and s.endswith("'")):
                s = s[1:-1].strip()
            return s

        obj["title"] = clean_str(obj.get("title", ""))
        obj["component"] = clean_str(obj.get("component", ""))
        obj["description"] = clean_str(obj.get("description", ""))

        # Ensure preventive_measures is a list of strings
        pm = obj.get("preventive_measures", [])
        if isinstance(pm, str):
            # split comma-separated values as a heuristic
            if pm.strip() == "":
                pm_list = []
            else:
                pm_list = [p.strip() for p in re.split(r"[,;\\n]", pm) if p.strip()]
        elif isinstance(pm, (list, tuple)):
            pm_list = [clean_str(x) for x in pm]
        else:
            pm_list = [clean_str(pm)]

        obj["preventive_measures"] = pm_list
        normalized.append(obj)

    return normalized


def parse_threat_model_response(response_text: str):
    """
    Master function: extracts, parses, and normalizes threat model output.
    """
    raw = safe_parse_array(response_text)
    return normalize_threats(raw)
