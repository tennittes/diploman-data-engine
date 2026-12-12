def extract_state_from_item(item, registry, v_key="governancescore"):
    raw_state = item.get("stateName") or item.get("state") or item.get("jurisdiction")
    if raw_state:
        cleaned = str(raw_state).strip()
        if cleaned.lower() == "fct abuja":
            cleaned = "FCT"
        for s_name in registry.keys():
            if s_name.lower() == cleaned.lower():
                return s_name
        return cleaned

    title_text = (item.get("headline") or item.get("title") or "").lower()
    lead_text = (item.get("lead_narrative") or "").lower()

    for search_text in (title_text, lead_text):
        if not search_text:
            continue
        earliest_pos = len(search_text) + 1
        matched_state = None

        if v_key == "governancescore":
            for alias, state_name in GOVERNOR_ALIASES.items():
                m = re.search(rf"\b{re.escape(alias)}\b", search_text)
                if m and m.start() < earliest_pos:
                    earliest_pos = m.start()
                    matched_state = state_name

        for s_name in sorted(registry.keys(), key=len, reverse=True):
            m = re.search(rf"\b{re.escape(s_name.lower())}\b", search_text)
            if m and m.start() < earliest_pos:
                earliest_pos = m.start()
                matched_state = s_name

        if matched_state:
            return matched_state

    return "Unknown"
