#!/usr/bin/env python3
import json
import os
import re

INPUT = os.path.join(os.path.dirname(__file__), "..", "etymwn.tsv")
OUTPUT = os.path.join(os.path.dirname(__file__), "..", "data", "etymology.json")

GERMANIC = {
    "ang", "enm", "goh", "gmh", "deu", "nds", "nld", "afr",
    "swe", "dan", "nor", "nno", "nob", "isl", "fry", "gos", "osx", "ofs",
}

FRENCH = {"fra", "fre", "frm", "fro", "frp", "oci"}

LATIN = {
    "lat", "itc", "ita", "spa", "por", "ron", "cat", "glg", "lad", "oci", "pro",
}

GREEK = {"grc", "ell", "gre"}

WORD_RE = re.compile(r"^[a-z][a-z'\-]*$")
SRC_RE = re.compile(r"^([a-z]{3}):\s*(.+)$")
DST_RE = re.compile(r"^([a-z]{3}):\s*(.+)$")


def classify_origin(lang):
    if lang in FRENCH:
        return "french"
    if lang in GREEK:
        return "greek"
    if lang in LATIN:
        return "latin"
    if lang in GERMANIC:
        return "germanic"
    return None


def normalize_word(word):
    lower = word.lower()
    if not WORD_RE.match(lower):
        return None
    return lower


def normalize_key(word):
    return word.strip().lower()


REL_PRIORITY = {
    "rel:etymological_origin_of": 0,
    "rel:etymology": 1,
    "rel:is_derived_from": 2,
    "rel:etymologically_related": 3,
}


def build_origin_map():
    origin_map = {}
    with open(INPUT, "r", encoding="utf8") as handle:
        for line in handle:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 3:
                continue
            src, rel, dst = parts[0], parts[1], parts[2]
            if rel not in REL_PRIORITY:
                continue
            src_match = SRC_RE.match(src)
            dst_match = DST_RE.match(dst)
            if not src_match or not dst_match:
                continue
            src_lang = src_match.group(1)
            src_word = normalize_key(src_match.group(2))
            dst_lang = dst_match.group(1)
            dst_word = normalize_key(dst_match.group(2))
            if rel == "rel:etymology" and src_lang == dst_lang:
                continue
            if (
                rel == "rel:is_derived_from"
                and src_lang == dst_lang
                and is_simple_inflection(src_word, dst_word)
            ):
                continue
            if rel == "rel:etymological_origin_of":
                pairs = [((dst_lang, dst_word), (src_lang, src_word))]
            elif rel in {"rel:etymology", "rel:is_derived_from"}:
                pairs = [((src_lang, src_word), (dst_lang, dst_word))]
            else:
                pairs = [
                    ((dst_lang, dst_word), (src_lang, src_word)),
                    ((src_lang, src_word), (dst_lang, dst_word)),
                ]

            priority = REL_PRIORITY[rel]
            for key, parent_key in pairs:
                if key not in origin_map:
                    origin_map[key] = {}
                existing = origin_map[key].get(parent_key)
                if existing is None or priority < existing:
                    origin_map[key][parent_key] = priority
    return origin_map


def is_simple_inflection(source, base):
    if source == base:
        return True
    if source == base + "s":
        return True
    if source == base + "es":
        return True
    if base.endswith("y") and source == base[:-1] + "ies":
        return True
    if source == base + "ed":
        return True
    if source == base + "ing":
        return True
    return False


def resolve_origin_langs(lang, word, origin_map, cache):
    key = (lang, word)
    if key in cache:
        return cache[key]

    local_state = {}
    stack = [(lang, word, 0)]

    while stack:
        current_lang, current_word, stage = stack.pop()
        current_key = (current_lang, current_word)

        if stage == 0:
            if current_key in cache:
                continue
            if local_state.get(current_key) == 1:
                cache[current_key] = {current_lang}
                continue
            local_state[current_key] = 1
            stack.append((current_lang, current_word, 1))

            parents = origin_map.get(current_key)
            if not parents:
                cache[current_key] = {current_lang}
                local_state[current_key] = 2
                continue
            best_priority = min(parents.values())
            for (parent_lang, parent_word), priority in parents.items():
                if priority != best_priority:
                    continue
                if (parent_lang, parent_word) not in cache:
                    stack.append((parent_lang, parent_word, 0))
        else:
            if current_key in cache:
                local_state[current_key] = 2
                continue
            parents = origin_map.get(current_key)
            if not parents:
                cache[current_key] = {current_lang}
                local_state[current_key] = 2
                continue
            best_priority = min(parents.values())
            resolved = set()
            for (parent_lang, parent_word), priority in parents.items():
                if priority != best_priority:
                    continue
                resolved.update(cache.get((parent_lang, parent_word), {parent_lang}))
            if not resolved:
                resolved = {current_lang}
            cache[current_key] = resolved
            local_state[current_key] = 2

    return cache.get(key, {lang})


def build():
    word_map = {}
    kept = 0
    origin_map = build_origin_map()
    resolve_cache = {}

    for (dst_lang, dst_word_raw), parents in origin_map.items():
        if dst_lang != "eng":
            continue
        dst_word = normalize_word(dst_word_raw)
        if not dst_word:
            continue
        best_priority = min(parents.values())
        origin_langs = set()
        for (parent_lang, parent_word), priority in parents.items():
            if priority != best_priority:
                continue
            origin_langs.update(
                resolve_origin_langs(
                parent_lang, parent_word, origin_map, resolve_cache
            ))
        if origin_langs:
            if any(lang not in {"eng", "enm"} for lang in origin_langs):
                origin_langs = {lang for lang in origin_langs if lang not in {"eng", "enm"}}
            for origin_lang in origin_langs:
                origin = classify_origin(origin_lang)
                if not origin:
                    continue
                kept += 1
                if dst_word not in word_map:
                    word_map[dst_word] = set()
                word_map[dst_word].add(origin)

    out = {}
    for word, origins in word_map.items():
        if len(origins) == 1:
            out[word] = next(iter(origins))
        elif len(origins) > 1:
            out[word] = "mixed"

    with open(OUTPUT, "w", encoding="utf8") as handle:
        json.dump(out, handle, indent=2, sort_keys=True)
        handle.write("\n")

    print(f"Processed {len(origin_map):,} origin entries")
    print(f"Kept {kept:,} English origin entries")
    print(f"Wrote {len(out):,} words to {OUTPUT}")


if __name__ == "__main__":
    build()
