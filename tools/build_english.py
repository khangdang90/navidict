# Tạo data/english.json (giải nghĩa Anh-Anh + ví dụ) từ Princeton WordNet 3.1 (npm wordnet-db 3.1.14)
# Chạy: python tools/build_english.py <thư mục dict> data/general.json data/maritime.json data/english.json
# Dạng file: { "s": [[định nghĩa, ví dụ...], ...], "w": { từ: [[từ loại, [chỉ số trong s]], ...] } }
import json, re, sys

POS = [('noun', 'noun'), ('verb', 'verb'), ('adj', 'adjective'), ('adv', 'adverb')]


def main(root, gen, mar, dst):
    want = {}
    for w in [*json.load(open(gen, encoding='utf-8')), *(e['en'] for e in json.load(open(mar, encoding='utf-8')))]:
        want.setdefault(w.lower(), w)
    S, W = [], {}
    for pos, name in POS:
        gloss, seen = {}, {}
        for l in open(f'{root}/data.{pos}', encoding='latin-1'):
            if l[0] != ' ': gloss[l[:8]] = l.split(' | ', 1)[1].strip()
        for l in open(f'{root}/index.{pos}', encoding='latin-1'):
            if l[0] == ' ': continue
            f = l.split()
            w = f[0].replace('_', ' ')
            if w not in want: continue
            ids = []
            for o in f[-int(f[2]):][:6]:  # WordNet xếp nghĩa thông dụng trước
                if o not in seen:
                    g = gloss[o]
                    d = re.split(r'(?:;|:|,)?\s*"(?=[^"]*"\s*(?:;|$))', g)[0].strip(' ;')
                    if re.search(r'\b(in|phrase|as|from|of|for)$', d) and len(d) < len(g): d += g[len(d):][:g[len(d):].find('"', 3) + 1]
                    ex = [x.strip() for x in re.findall(r'"([^"]+)"', g[len(d):]) if ' ' in x.strip()]
                    seen[o] = len(S); S.append([d, *ex[:2]])
                ids.append(seen[o])
            W.setdefault(w, []).append([name, ids])
    with open(dst, 'w', encoding='utf-8', newline='\n') as h:
        json.dump({'s': S, 'w': W}, h, ensure_ascii=False, separators=(',', ':')); h.write('\n')
    print(len(W), 'từ có giải nghĩa |', len(S), 'nghĩa |', sum(len(s) > 1 for s in S), 'nghĩa có ví dụ')


if __name__ == '__main__': main(*sys.argv[1:5])
