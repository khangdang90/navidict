# Tạo data/extra.json (dạng từ, cụm từ, câu ví dụ) từ cùng bản trích Wiktionary tiếng Việt với build_dict.py (CC BY-SA 4.0)
# Chạy: python tools/build_extra.py vi-extract.jsonl.gz data/general.json data/extra.json
import gzip, json, re, sys

LABEL = [  # thứ tự hiển thị
    ('plural', 'Số nhiều'), ('third', 'Ngôi thứ ba số ít'), ('past', 'Quá khứ đơn'), ('pp', 'Quá khứ phân từ'),
    ('ing', 'Hiện tại phân từ (V-ing)'), ('comp', 'So sánh hơn'), ('sup', 'So sánh nhất')]
TAG = {'plural': ['plural'], 'số nhiều': ['plural'], 'so sánh hơn': ['comp'], 'so sánh nhất': ['sup'], 'phân từ hiện tại': ['ing'],
       'hiện tại đơn ở ngôi thứ ba số ít': ['third'], 'quá khứ đơn và phân từ quá khứ': ['past', 'pp'], 'phân từ quá khứ': ['pp'], 'quá khứ đơn': ['past']}
# Động từ bất quy tắc thông dụng: nguyên mẫu, quá khứ đơn, quá khứ phân từ. Nguồn dữ liệu thiếu nhiều từ loại này nên ghi sẵn.
IRREG = '''arise arose arisen|awake awoke awoken|be was/were been|bear bore borne|beat beat beaten|become became become|begin began begun|bend bent bent|bind bound bound|bite bit bitten|bleed bled bled|blow blew blown|break broke broken|bring brought brought|build built built|burst burst burst|buy bought bought|cast cast cast|catch caught caught|choose chose chosen|come came come|cost cost cost|creep crept crept|cut cut cut|deal dealt dealt|dig dug dug|do did done|draw drew drawn|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feed fed fed|feel felt felt|fight fought fought|find found found|fly flew flown|forbid forbade forbidden|forget forgot forgotten|freeze froze frozen|get got got/gotten|give gave given|go went gone|grind ground ground|grow grew grown|have had had|hear heard heard|heave heaved/hove heaved/hove|hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|know knew known|lay laid laid|lead led led|leave left left|lend lent lent|let let let|light lit/lighted lit/lighted|lose lost lost|make made made|mean meant meant|meet met met|pay paid paid|put put put|read read read|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said said|see saw seen|seek sought sought|sell sold sold|send sent sent|set set set|shake shook shaken|shine shone shone|shoot shot shot|show showed shown/showed|shrink shrank shrunk|shut shut shut|sink sank sunk|sit sat sat|sleep slept slept|slide slid slid|speak spoke spoken|spend spent spent|spin spun spun|split split split|spread spread spread|stand stood stood|steal stole stolen|stick stuck stuck|strike struck struck|swear swore sworn|sweep swept swept|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|tell told told|think thought thought|throw threw thrown|understand understood understood|wake woke woken|wear wore worn|weave wove woven|win won won|wind wound wound|withdraw withdrew withdrawn|withstand withstood withstood|write wrote written'''

DOUBLE = 'begin forbid forget get hit let put run set shut sit spin split swim win cut dig'.split()
NOUN = '''man men|woman women|child children|foot feet|tooth teeth|goose geese|mouse mice|ox oxen|leaf leaves|knife knives|life lives|half halves|shelf shelves|wolf wolves|wife wives|loaf loaves|thief thieves|calf calves|sheep sheep|fish fish|aircraft aircraft|seaman seamen|helmsman helmsmen|fireman firemen|fisherman fishermen|axis axes|basis bases|crisis crises|analysis analyses|hypothesis hypotheses|criterion criteria|phenomenon phenomena|medium media|datum data|radius radii'''
UNCOUNT = 'information equipment advice machinery luggage baggage furniture weather traffic knowledge money news rice sand ballast'.split()


def clean(s):
    return re.sub(r'\s+([,.;:?!)])', r'\1', re.sub(r'\s+', ' ', s or '')).strip(' ,;:')


def main(src, gen, dst):
    general = json.load(open(gen, encoding='utf-8'))
    forms, phr, ex, unc = {}, {}, {}, set()

    def add_form(w, keys, f):
        f = clean(f)
        if w in general and re.fullmatch(r"[A-Za-z][A-Za-z '\-/]*", f):
            for k in keys:
                l = forms.setdefault(w, {}).setdefault(k, [])
                if f not in l: l.append(f)

    def add(d, w, en, vi, cap):
        en, vi = clean(en), clean(vi)
        if not en or not vi or len(en) > 110 or len(vi) > 160 or re.match(r'xem\b', vi, re.I): return
        l = d.setdefault(w, [])
        if len(l) < cap and all(en.lower() != x[0].lower() for x in l): l.append([en, vi])

    for line in gzip.open(src, 'rt', encoding='utf-8'):
        if '"lang_code": "en"' not in line: continue
        r = json.loads(line)
        w = r.get('word', '').strip()
        if w not in general: continue
        if any('không đếm được' in c for c in r.get('categories') or []) and r.get('pos') == 'noun': unc.add(w)
        for f in r.get('forms') or []:
            t = f.get('tags') or f.get('raw_tags') or []
            if len(t) == 1 and t[0] in TAG: add_form(w, TAG[t[0]], f['form'])
        for s in r.get('senses') or []:
            for e in s.get('examples') or []:
                if e.get('translation'): add(ex, w, e.get('text'), e['translation'], 12)
            # "Số nhiều của child" ở mục children → số nhiều của child là children
            for g in s.get('glosses') or []:
                m = re.match(r'^(.{3,70}?) của ([A-Za-z][A-Za-z \'\-]*?)\.?$', g.strip())
                if not m or re.search(r'cổ|không|chủ yếu|thứ hai', m[1]): continue
                a, k = m[1].lower(), []
                if re.search('ngôi thứ ba số ít', a): k = ['third']
                elif re.fullmatch('(danh từ |dạng )?số nhiều', a): k = ['plural']
                elif 'phân từ hiện tại' in a: k = ['ing']
                elif 'so sánh hơn' in a: k = ['comp']
                elif 'so sánh nhất' in a: k = ['sup']
                else:
                    if re.search('quá khứ phân từ|phân từ quá khứ|quá khứ hoàn thành', a): k.append('pp')
                    if re.search('quá khứ(?! phân từ| hoàn thành)', re.sub('phân từ quá khứ', '', a)): k.append('past')
                add_form(m[2], k, w)
        for p in r.get('related') or []:
            if 'idiomatic' not in (p.get('tags') or []): continue
            defs = []
            for s in p.get('senses') or [p.get('sense') or '']:
                head, *rest = s.split('\n')
                defs.append(clean(head).rstrip('.'))
                for t in rest:
                    a, sep, b = t.lstrip('*#: ').partition(' — ')
                    if sep: add(ex, w, a, b, 12)
            add(phr, w, p['word'], '; '.join(x for x in defs if x)[:160], 24)

    for row in IRREG.split('|'):
        b, p, pp = row.split(' ')
        if b not in general: continue
        f = forms.setdefault(b, {})
        f.update({'past': [p], 'pp': [pp]})
        stem = b + b[-1] if b in DOUBLE else b[:-1] if re.search('[^eio]e$', b) else b
        f['ing'] = [{'lie': 'lying', 'be': 'being'}.get(b, stem + 'ing')]
        f['third'] = [{'be': 'is', 'have': 'has', 'do': 'does', 'go': 'goes', 'fly': 'flies'}.get(b, b + ('es' if re.search('(ch|sh|s|x)$', b) else 's'))]
    # lie có hai động từ khác nhau
    forms['lie'].update({'past': ['lay (nằm)', 'lied (nói dối)'], 'pp': ['lain (nằm)', 'lied (nói dối)']})
    for row in NOUN.split('|'):
        b, p = row.split(' ')
        if b in general: forms.setdefault(b, {})['plural'] = [p]
    unc.update(w for w in UNCOUNT if w in general)

    out = {}
    for w in set(forms) | set(phr) | set(ex) | unc:
        o, f = {}, forms.get(w, {})
        if f: o['f'] = [[t, ' / '.join(f[k][:3])] for k, t in LABEL if k in f]
        if w in unc and 'plural' not in f: o['u'] = 1
        if phr.get(w): o['ph'] = phr[w]
        if ex.get(w): o['ex'] = ex[w]
        if o: out[w] = o
    with open(dst, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(out, h, ensure_ascii=False, separators=(',', ':'), sort_keys=True); h.write('\n')
    print(len(out), 'từ |', len(forms), 'có dạng từ |', len(phr), 'có cụm từ |', len(ex), 'có ví dụ |', len(unc), 'không đếm được')


if __name__ == '__main__': main(*sys.argv[1:4])
