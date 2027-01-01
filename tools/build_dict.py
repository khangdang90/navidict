# Tạo data/general.json từ bản trích Wiktionary tiếng Việt của kaikki.org (CC BY-SA 4.0)
# Nguồn: https://kaikki.org/dictionary/downloads/vi/vi-extract.jsonl.gz
import gzip
import json
import os
import re
import sys


def clean_gloss(value):
    if not isinstance(value, str):
        return ""
    text = re.sub(r"\s+", " ", value).strip()
    # Bỏ dấu phẩy, chấm... thừa ở đầu; giữ dấu ngoặc của "(Hàng hải) ..."
    text = text.lstrip(",.;: ")
    text = re.sub(r"\s+([,.;:)])", r"\1", text).strip()
    if not any(char.isalnum() for char in text):
        return ""
    return text[:300]


def clean_ipa(value):
    if not isinstance(value, str):
        return ""
    text = value.strip()
    while len(text) >= 2:
        if text[0] == text[-1] and text[0] in "/":
            text = text[1:-1].strip()
        elif text[0] == "[" and text[-1] == "]":
            text = text[1:-1].strip()
        else:
            break
    return text


def main():
    if len(sys.argv) != 3:
        print("Usage: python build_dict.py INPUT OUTPUT")
        return 2

    source, destination = sys.argv[1:]
    opener = gzip.open if source.lower().endswith(".gz") else open
    entries = {}

    with opener(source, "rt", encoding="utf-8", newline="\n") as handle:
        for line in handle:
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            if record.get("lang_code") != "en":
                continue

            word = record.get("word")
            if not isinstance(word, str):
                continue
            word = word.strip()
            if len(word) > 60 or not re.search(r"[A-Za-z]", word):
                continue

            entry = entries.setdefault(word, {})
            if "p" not in entry:
                for sound in record.get("sounds") or []:
                    ipa = clean_ipa(sound.get("ipa") if isinstance(sound, dict) else None)
                    if ipa:
                        entry["p"] = ipa
                        break

            pos = record.get("pos_title")
            if not isinstance(pos, str):
                continue
            pos = re.sub(r"\s+", " ", pos).strip()
            if not pos:
                continue

            meanings = entry.setdefault("m", {})
            glosses = meanings.setdefault(pos, [])
            for sense in record.get("senses") or []:
                if not isinstance(sense, dict):
                    continue
                tags = sense.get("tags") or []
                if "no-gloss" in tags:
                    continue
                values = sense.get("glosses") or []
                if not values:
                    continue
                gloss = clean_gloss(values[-1])
                if gloss and gloss not in glosses and len(glosses) < 8:
                    glosses.append(gloss)
            if not glosses:
                meanings.pop(pos, None)

    result = {}
    for word, entry in entries.items():
        if "m" in entry and entry["m"]:
            data = {"m": [[p, g] for p, g in entry["m"].items()]}
            if "p" in entry:
                data["p"] = entry["p"]
            result[word] = data

    with open(destination, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(result, handle, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        handle.write("\n")

    size = os.path.getsize(destination) / (1024 * 1024)
    print("Entry count:", len(result))
    print("Output size: {:.2f} MB".format(size))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
