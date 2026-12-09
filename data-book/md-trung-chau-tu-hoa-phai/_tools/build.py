"""Dựng MD cho 'Trung Châu Tử Vi Đẩu Số — Tứ Hóa phái' (2 tập) từ kết quả OCR (ocr1/, ocr2/ : pNNN.txt, pNNN.zh.txt).
Không dùng LLM. Dùng: python3 build.py
Bước: bỏ trang trùng/bìa/mục lục -> lọc tiêu đề chạy trang -> gộp ô cùng dòng -> thay cụm rác bằng chữ Hán từ .zh.txt
-> dựng lá số (H. n) thành bảng 4x4 -> sửa dấu (fixvi) -> ghép đoạn theo thụt lề -> chia file theo headings.py.
"""
import os, re, sys, glob, difflib, unicodedata, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fixvi import fix_line, base, UNI, CANDS
import headings

OUT = os.path.join(HERE, '..')
BODY_LO, BODY_HI = 0.128, 0.965     # vùng thân trang (dưới: chân trang + số trang)
FOOT_HI = 0.125
# first/last: trang PDF có nội dung; skip: trang bỏ có chủ đích (kèm lí do)
VOLS = {
    1: dict(dir='ocr1', first=4, last=815, H=headings.H1, tag='t1', name='Tập 1',
            skip={6: 'trang bìa PHẦN 1'}),
    2: dict(dir='ocr2', first=7, last=806, H=headings.H2, tag='t2', name='Tập 2',
            skip={5: 'Thay lời tựa lặp lại y hệt tập 1', 6: 'trang trống (bìa PHẦN 2)'}),
}
TAIL = {1: 'mục lục cuối tập (p816–824), bìa/trống (p1–3)',
        2: 'sách tham khảo (p807–810), mục lục cuối tập (p811–817), bìa/trống (p1–4)'}
CJK = re.compile(r'[㐀-鿿豈-﫿]')
RUNNING = ['khamthienbinghi', 'trungchautuvidausotuhoaphai', 'thiencoluan']

def squash(t): return re.sub(r'[^a-z]', '', base(t))

def is_running(t):
    s = squash(t)
    if len(s) < 6: return False
    return len(s) < 50 and any(difflib.SequenceMatcher(None, s, r).ratio() > 0.7 or (r in s) for r in RUNNING)

_cache = {}
def load(v, n, zh=False):
    key = (v, n, zh)
    if key in _cache: return _cache[key]
    f = os.path.join(HERE, VOLS[v]['dir'], f'p{n:03d}{".zh" if zh else ""}.txt')
    rows = []
    if os.path.exists(f):
        for l in open(f).read().splitlines():
            p = l.split('\t')
            if len(p) == 4:
                rows.append([float(p[0]), float(p[1]), float(p[2]), p[3].strip()])
    _cache[key] = rows
    return rows

def tok_ok(t):
    w = re.sub(r'^[^\wÀ-ỹ]+|[^\wÀ-ỹ]+$', '', t)
    if not w: return not re.search(r'[#*+$^&%@₴™•<>=~|]', t)
    if re.fullmatch(r'[\d.,:/-]+', w): return True
    if re.search(r'[#*+$^&%@₴™•<>=~|/]', t): return False
    return w.lower() in UNI or base(w) in CANDS

# ---------- trang trùng ----------
def shingles(v, n, k=5):
    t = ' '.join(r[3] for r in load(v, n) if BODY_LO < r[1] < BODY_HI)
    s = re.sub(r'[^a-z]', '', base(t))
    return {s[i:i + k] for i in range(len(s) - k + 1)}

def find_dups(v):
    """Trả về {trang_trùng: trang_gốc}: giống >= 0.85 (Jaccard khung chữ không dấu) với 1 trong 6 trang trước."""
    V = VOLS[v]; S = {}; dups = {}
    for n in range(V['first'], V['last'] + 1):
        if n in V['skip']: continue
        S[n] = shingles(v, n)
        if len(S[n]) < 150: continue
        for m in range(n - 1, max(V['first'] - 1, n - 7), -1):
            if m in dups or m not in S or len(S[m]) < 150: continue
            if len(S[n] & S[m]) / len(S[n] | S[m]) > 0.85:
                dups[n] = m; break
    return dups

# ---------- dòng ----------
def merge_rows(rows):
    rows = sorted(rows, key=lambda r: (-r[1], r[0]))
    lines = []
    for r in rows:
        if lines and abs(lines[-1]['y'] - r[1]) < 0.0065:
            lines[-1]['boxes'].append(r)
        else:
            lines.append({'y': r[1], 'boxes': [r]})
    for L in lines:
        L['boxes'].sort(key=lambda b: b[0])
        L['x'] = L['boxes'][0][0]
        L['x2'] = max(b[0] + b[2] for b in L['boxes'])
        L['w'] = L['x2'] - L['x']
        L['text'] = ' '.join(b[3] for b in L['boxes'])
    return lines

def zh_fix(text, y, zh):
    """Thay các cụm rác (chữ Hán bị đọc thành ký tự lạ) bằng chữ Hán từ lượt OCR tiếng Trung."""
    toks = text.split()
    bad = [not tok_ok(t) for t in toks]
    if not any(bad): return text
    zl = [z for z in zh if abs(z[1] - y) < 0.009 and CJK.search(z[3])]
    if not zl: return text
    ztxt = ' '.join(z[3] for z in sorted(zl, key=lambda z: z[0]))
    runs_zh = re.findall(r'[㐀-鿿豈-﫿][㐀-鿿豈-﫿，、。：；！？“”（）《》\s]*', ztxt)
    runs_zh = [r.strip() for r in runs_zh if r.strip()]
    if sum(bad) / len(toks) >= 0.6:
        return ztxt if len(CJK.findall(ztxt)) >= 2 else text
    runs, i = [], 0
    while i < len(toks):
        if bad[i]:
            j = i
            while j + 1 < len(toks) and (bad[j + 1] or (len(toks[j + 1]) <= 2 and j + 2 < len(toks) and bad[j + 2])):
                j += 1
            runs.append((i, j)); i = j + 1
        else: i += 1
    if not runs_zh: return text
    if len(runs) != len(runs_zh):
        if len(runs) == 1: runs_zh = [' '.join(runs_zh)]
        else: return text
    out, k = [], 0
    for idx, (a, b) in enumerate(runs):
        out += toks[k:a]
        tail = re.search(r'[,.;:)]+$', toks[b])
        out.append(runs_zh[idx] + (tail.group(0) if tail else ''))
        k = b + 1
    out += toks[k:]
    return ' '.join(out)

CAP = re.compile(r'^(H|Hình)\s*[.,:]?\s*(\d{1,3})\s*[a-z]?\.?$')
NUMHEAD = re.compile(r'^\d+\.\d+(\.\d+)*\.?\s+\w')

def render_chart(boxes, label, page):
    xs0 = min(b[0] for b in boxes); xs1 = max(b[0] + b[2] for b in boxes)
    ys0 = min(b[1] for b in boxes); ys1 = max(b[1] for b in boxes)
    cw = (xs1 - xs0) / 4 or 1; rh = (ys1 - ys0) / 4 or 1
    grid = [[[] for _ in range(4)] for _ in range(4)]
    for b in boxes:
        c = min(3, int((b[0] + 0.01 - xs0) / cw)); r = min(3, int((ys1 + 0.012 - b[1]) / rh))
        grid[r][c].append(b)
    center = grid[1][1] + grid[1][2] + grid[2][1] + grid[2][2]
    def cell(bs):
        bs = sorted(bs, key=lambda b: (-round(b[1], 2), b[0]))
        return '<br>'.join(fix_line(b[3]).replace('|', '/') for b in bs)
    rows = []
    for r in range(4):
        row = []
        for c in range(4):
            if 1 <= r <= 2 and 1 <= c <= 2:
                row.append(cell(center) if (r, c) == (1, 1) else '')
            else:
                row.append(cell(grid[r][c]))
        rows.append('| ' + ' | '.join(row) + ' |')
    note = (f'> ⚠️ **Ghi chú của người chuyển đổi:** {label} (trang PDF {page}) là lá số/hình trong sách, '
            'được dựng lại tự động từ OCR nên tên sao/hóa/độ sáng có thể sai — cần đối chiếu ảnh trang.')
    return '\n'.join([f'**{label}**', '', note, '', '| | | | |', '|---|---|---|---|'] + rows)

def render_table(lines, page):
    rows = []
    for L in lines:
        rows.append('| ' + ' | '.join(fix_line(b[3]).replace('|', '/') for b in L['boxes']) + ' |')
    n = max(r.count('|') - 1 for r in rows)
    note = (f'> ⚠️ **Ghi chú của người chuyển đổi:** bảng ở trang PDF {page} được dựng tự động từ OCR, '
            'cột có thể lệch — cần đối chiếu ảnh trang.')
    return '\n'.join([note, '', '|' + ' |' * n, '|' + '---|' * n] + rows)

def fixv(t):
    """fix_line nhưng giữ nguyên 'tự hóa' mà OCR đã đọc đúng (từ vựng sách chuẩn thiên về 'tứ hóa' nên fixvi hay đổi nhầm)."""
    t = re.sub(r'\b([Tt])ự(\s+)([Hh])óa', r'\1uzzph\2\3ozzph', t)
    t = fix_line(t)
    return re.sub(r'([Hh])ozzph', r'\1óa', re.sub(r'([Tt])uzzph', r'\1ự', t))

def page_items(v, n, stats):
    """Trả về list item: ('line', text, is_indent, x_rel, short) | ('raw', md)."""
    rows = [r for r in load(v, n) if BODY_LO < r[1] < BODY_HI and not re.fullmatch(r'[\dIl ]{1,4}', r[3])]
    rows = [r for r in rows if not (r[1] < 0.15 and is_running(r[3]))]
    zh = load(v, n, True)
    lines = merge_rows(rows)
    ws = sorted(L['w'] for L in lines if len(L['boxes']) == 1 and L['w'] > 0.15)
    full = min(FULLW[v], ws[int(len(ws) * 0.85)]) if len(ws) >= 8 else FULLW[v]
    body = [L for L in lines if L['w'] > 0.6 * full]
    margin = sorted(L['x'] for L in body)[len(body) // 5] if body else (min(L['x'] for L in lines) if lines else 0.2)
    items, used = [], set()
    for i, L in enumerate(lines):
        m = CAP.match(L['text'].strip())
        if not m: continue
        j = i - 1; blk = []
        while j >= 0 and j not in used and (lines[j]['w'] < 0.45 or len(lines[j]['boxes']) > 1) \
                and not CAP.match(lines[j]['text'].strip()) and not NUMHEAD.match(lines[j]['text']):
            blk.append(j); j -= 1
        while blk and lines[blk[-1]]['x'] <= margin + 0.02 and len(lines[blk[-1]]['boxes']) == 1 \
                and re.search(r'[.:;]$', lines[blk[-1]]['text']) and lines[blk[-1]]['w'] > 0.25:
            blk.pop()
        if len(blk) >= 4:
            used.update(blk); used.add(i)
            boxes = [b for k in blk for b in lines[k]['boxes']]
            lines[i]['chart'] = render_chart(boxes, f'H. {m.group(2)}', n)
            stats['charts'].append((v, n, m.group(2)))
    k = 0
    while k < len(lines):
        if k in used or len(lines[k]['boxes']) < 3: k += 1; continue
        j = k
        while j + 1 < len(lines) and j + 1 not in used and len(lines[j + 1]['boxes']) >= 2: j += 1
        if j - k + 1 >= 3:
            for t in range(k, j + 1): used.add(t)
            lines[k]['table'] = render_table(lines[k:j + 1], n)
            stats['tables'].append((v, n))
        k = j + 1
    for i, L in enumerate(lines):
        if 'chart' in L: items.append(('raw', L['chart'])); continue
        if 'table' in L: items.append(('raw', L['table'])); continue
        if i in used: continue
        t = zh_fix(L['text'], L['y'], zh)
        t = fixv(t) if not CJK.search(t) or len(CJK.findall(t)) < len(t) / 2 else t
        items.append(('line', t, L['x'] > margin + 0.033, L['x'] - margin, L['w'] < 0.93 * full))
    return items

def quality(v, n):
    toks = [t for r in load(v, n) if BODY_LO < r[1] < BODY_HI for t in r[3].split()]
    words = [t for t in toks if re.search(r'[A-Za-zÀ-ỹ]', t)]
    if len(words) < 30: return None
    return sum(1 for t in words if not tok_ok(t)) / len(words)

def slug(t):
    t = unicodedata.normalize('NFD', t.replace('Đ', 'D').replace('đ', 'd'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:60]

def numkey(s):
    s = s.upper().replace('S', '5').replace('A', '4').replace('Q', '0')
    s = re.sub(r'[IL|]', '1', s)
    return re.sub(r'\D', '', s)

def match_heads(items, hs):
    """Gán mỗi tiêu đề của trang cho đúng 1 dòng: neo regex > số mục ở đầu dòng > giống chữ >= 0.72."""
    res, taken = {}, set()
    lines = [(i, it[1]) for i, it in enumerate(items) if it[0] == 'line']
    for h in hs:
        best = None
        cm = re.match(r'^Chương (\d+)', h[1]) if h[0] == 0 else None
        if cm:
            best = next((i for i, t in lines if i not in taken and len(t) < 14 and
                         (m := re.match(r'^CH[UƯ]ƠNG\s*([\dSAIl]{1,2})', t.upper())) and numkey(m.group(1)) == cm.group(1)), None)
        if best is not None: pass
        elif len(h) > 2:
            best = next((i for i, t in lines if i not in taken and re.search(h[2], t)), None)
        else:
            dn = re.match(r'^(\d+(?:\.\d+)+)', h[1])
            if dn:
                want = dn.group(1).replace('.', '')
                for i, t in lines:
                    m = re.match(r'^([\dSAIL]{1,2}[.,]?\s?[\dSAQIlL]{1,2}[.,]?\s?(?:[\dQIlL]{1,2}[.,]?)?)\s*\S', t)
                    if m and i not in taken and len(t) < 110 and numkey(m.group(1)) == want:
                        best = i; break
            if best is None:
                hb = squash(h[1].split('—')[-1])
                sc = [(difflib.SequenceMatcher(None, squash(t), hb).ratio(), i) for i, t in lines
                      if i not in taken and len(t) < 110]
                if sc and max(sc)[0] >= 0.72: best = max(sc)[1]
        if best is not None:
            res[best] = h; taken.add(best)
    return res

FULLW = {}
def calc_fullw(v):
    ws = []
    V = VOLS[v]
    for n in range(V['first'], V['last'] + 1, 7):
        rows = [r for r in load(v, n) if BODY_LO < r[1] < BODY_HI]
        ws += [L['w'] for L in merge_rows(rows) if L['w'] > 0.4 and len(L['boxes']) == 1]
    ws.sort()
    FULLW[v] = ws[int(len(ws) * 0.75)] if ws else 0.57

UPPER = 'AÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬBCDĐEÈÉẺẼẸÊỀẾỂỄỆFGHIÌÍỈĨỊJKLMNOÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢPQRSTUÙÚỦŨỤƯỪỨỬỮỰVWXYỲÝỶỸỴZ'
SUB = re.compile(r'^(\(\d{1,2}\)\s|-\s)?[^.!?;]{3,64}:$')

def process_volume(v, stats):
    V = VOLS[v]
    calc_fullw(v)
    dups = find_dups(v)
    stats['dups'][v] = dups
    heads, missing = {}, []
    for h in V['H']:
        p, lv, t = h[:3]
        if p is None: missing.append(f'Tập {v}: {t}')
        else: heads.setdefault(p, []).append((lv, t) + tuple(h[3:]))
    blocks, para, last = [], [], {'short': False}
    def flush():
        if para: blocks.append(('p', ' '.join(para), len(para))); para.clear()
    for n in range(V['first'], V['last'] + 1):
        if n in V['skip'] or n in dups: continue
        items = page_items(v, n, stats)
        hs = list(heads.get(n, []))
        start = len(blocks) + (1 if para else 0)
        hmap = match_heads(items, hs)
        for ii, it in enumerate(items):
            if it[0] == 'raw':
                flush(); blocks.append(('r', it[1])); continue
            _, t, indent, xr, short = it
            hit = hmap.get(ii)
            if hit and hit in hs:
                hs.remove(hit); flush(); blocks.append(('h', hit[0], hit[1]))
                if len(hit) > 2 and hit[0] > 0 and False: para.append(t)
                last['short'] = False
                continue
            if hs and hs[0][0] == 0 and hs[0] not in hmap.values() and re.match(r'^(CH[UƯ]ƠNG|PHẦN)\b', t.upper()):
                h = hs.pop(0); flush(); blocks.append(('h', h[0], h[1])); continue
            if re.fullmatch(r'[\W\dA-ZÀ-ỸĐ ]+', t) and blocks and blocks[-1][0] == 'h' and blocks[-1][1] == 0 and not para:
                continue  # dòng tên chương in hoa ngay sau 'CHƯƠNG n'
            new = indent or re.match(r'^(- |\(\d+\)|\d+[.)] |\* |[a-zđ]\) )', t) \
                or (para and last['short'] and re.search(r'[.:!?"”;)]$', para[-1]))
            if new: flush()
            para.append(t); last['short'] = short
        for h in hs:  # không khớp dòng nào: chèn ở đầu trang (vị trí ước lượng)
            blocks.insert(start, ('h', h[0], h[1])); start += 1
            stats['approx'].append(f'Tập {v}: {h[1]} (trang {n})')
    flush()
    # tiêu đề con (mức 4): dòng đứng riêng, ngắn, kết thúc bằng ':' (vd '(4) Cung thiên di phi Hóa Kị:', '- Đại vận 15-24 tuổi:')
    for i, bl in enumerate(blocks):
        if bl[0] != 'p' or bl[2] != 1: continue
        t = bl[1].strip()
        if len(t) <= 66 and SUB.fullmatch(t) and t[:1] in '(-' + UPPER and \
                not re.match(r'^(Ví dụ|Như|Sau đây|Cụ thể|Lưu ý|Chú ý|Tức|Tóm lại|Do đó|Vì vậy)\b', t):
            blocks[i] = ('h', 3, re.sub(r'^-\s*', '', t).rstrip(':').strip())
    return blocks, missing

def split_files(blocks, v, default_title):
    files, cur = [], None
    for b in blocks:
        if b[0] == 'h' and b[1] <= 1:
            pre = None
            if cur is not None and cur['lv'] == 0 and not cur['body'] and b[1] == 1:
                pre = cur['title']; files.remove(cur)   # chương chỉ có tiêu đề: gộp vào file mục đầu tiên
            cur = {'title': b[2], 'lv': b[1], 'body': [], 'pre': pre}; files.append(cur); continue
        if cur is None: cur = {'title': default_title, 'lv': 1, 'body': []}; files.append(cur)
        if b[0] == 'h':
            cur['body'].append(('#' * (b[1] + 1)) + ' ' + b[2]); cur.setdefault('subs', []).append((len(cur['body']) - 1, b[1], b[2]))
        else: cur['body'].append(b[1])  # 'p' hoặc 'r'
    LIMIT = 25000 * 2.3
    out = []
    for f in files:
        size = sum(len(x) for x in f['body'])
        cuts = [k for k, lv, _ in f.get('subs', []) if lv == 2]
        if size <= LIMIT or not cuts:
            out.append(f); continue
        parts, curp, acc = [], [], 0
        bounds = [0] + cuts + [len(f['body'])]
        for a, z in zip(bounds, bounds[1:]):
            seg = f['body'][a:z]; sz = sum(len(x) for x in seg)
            if curp and acc + sz > LIMIT * 0.7:
                parts.append(curp); curp, acc = [], 0
            curp += seg; acc += sz
        if curp: parts.append(curp)
        for k, body in enumerate(parts, 1):
            heads2 = [x[4:] for x in body if x.startswith('### ')]
            rng = f' — {heads2[0]} … {heads2[-1]}' if heads2 else ''
            out.append({'title': f"{f['title']} (phần {k}/{len(parts)}{rng})", 'lv': f['lv'], 'pre': f.get('pre') if k == 1 else None, 'body': body, 'slug': f"{slug(f['title'])[:48]}-p{k}"})
    return out

TITLE = 'Trung Châu Tử Vi Đẩu Số — Tứ Hóa phái (Nguyễn Anh Vũ biên dịch)'
NOTE = ('> **Sách bổ trợ, bản OCR.** Chuyển từ bản scan bằng OCR nên còn lỗi chính tả/dấu; '
        'chỗ quan trọng cần đối chiếu sách gốc. Khi mâu thuẫn với sách chuẩn *Tử Vi Đẩu Số Tân Biên* '
        '(Vân Đằng Thái Thứ Lang) thì **theo sách chuẩn**. Sách theo phái Tứ Hóa (Bắc phái, phi tinh) nên '
        'phương pháp (Tứ Hóa phi tinh, cung chức hoán vị, tự hóa...) khác sách chuẩn.')

def main():
    stats = {'charts': [], 'tables': [], 'approx': [], 'dups': {}}
    os.makedirs(os.path.join(OUT, 'chuong'), exist_ok=True)
    for f in glob.glob(os.path.join(OUT, 'chuong', '*.md')): os.remove(f)
    index, full, missing = [], [f'# {TITLE}', '', NOTE, ''], []
    for v in (1, 2):
        V = VOLS[v]
        blocks, miss = process_volume(v, stats); missing += miss
        files = split_files(blocks, v, 'Mở đầu')
        full += [f'# {V["name"]}', '']
        for i, f in enumerate(files):
            body = '\n\n'.join(f['body']).strip()
            name = f'{V["tag"]}-{i:03d}-{f.get("slug") or slug(f["title"])}.md'
            pre = f.get('pre')
            hd = '#' * (f['lv'] + 1)
            head = f'# {pre}\n\n{hd} {f["title"]}' if pre else f'{hd} {f["title"]}'
            with open(os.path.join(OUT, 'chuong', name), 'w') as fh:
                fh.write(f'{head}\n\n*{TITLE} — {V["name"]}* — {NOTE[2:]}\n\n{body}\n')
            if pre: full += [f'## {pre}', '']
            full += [f'{"#" * (f["lv"] + 2)} {f["title"]}', '', body, '']
            index.append((name, f['title'], f['lv'], len(body), v, pre))
    open(os.path.join(OUT, 'trung-chau-tu-hoa-phai-full.md'), 'w').write('\n'.join(full))
    q = {f'{v}:{n}': quality(v, n) for v in (1, 2) for n in range(VOLS[v]['first'], VOLS[v]['last'] + 1)}
    json.dump({'stats': {'charts': stats['charts'], 'tables': stats['tables'],
                         'dups': {str(v): {str(k): m for k, m in d.items()} for v, d in stats['dups'].items()}},
               'approx': stats['approx'], 'missing': missing, 'quality': q,
               'skip': {str(v): {str(k): s for k, s in VOLS[v]['skip'].items()} for v in VOLS}},
              open(os.path.join(HERE, 'report.json'), 'w'), ensure_ascii=False, indent=0)
    toc = [f'# {TITLE}', '', NOTE, '',
           'Hai tập: *Tập 1* (Phần 1 Khâm Thiên Bí Nghi: nhập môn, tứ hóa, cung phi hóa, tự hóa, luận đoán, ví dụ) và '
           '*Tập 2* (Phần 2 Thiên Cơ Luận: cung vị/cung chức, tinh diệu, hình phú, luận đoán chuyên đề). '
           'Chuyển từ PDF scan bằng OCR của macOS (Apple Vision) + sửa dấu tự động theo từ vựng 2 sách đã chuyển, '
           'không qua LLM. Mỗi mục một file trong `chuong/`. Token là ước lượng (~2,3 ký tự/token). '
           'Đã bỏ: trang scan lặp (xem `_tools/report.json`), bìa, mục lục cuối tập, sách tham khảo. '
           'Trang cần đối chiếu ảnh: [CAN-ANH.md](CAN-ANH.md).', '',
           'Chạy lại: `python3 _tools/build.py` rồi `python3 _tools/can_anh.py` (OCR nằm sẵn ở `_tools/ocr1`, `_tools/ocr2`).', '']
    for v in (1, 2):
        toc += [f'## {VOLS[v]["name"]}', '', '| # | Mục | ~Token |', '|---|---|---|']
        for name, t, lv, c, vv, pre in index:
            if vv != v: continue
            if pre: toc.append(f'| {name.split("-")[1]} | **{pre}** → | |')
            t2 = f'**{t}**' if lv == 0 else t
            toc.append(f'| {name.split("-")[1]} | [{t2}](chuong/{name}) | {c / 2.3 / 1000:.1f}k |')
        sub = sum(x[3] for x in index if x[4] == v)
        toc.append(f'\n**{VOLS[v]["name"]}:** {sum(1 for x in index if x[4] == v)} file, ~{sub / 2.3 / 1000:.0f}k token\n')
    tot = sum(x[3] for x in index)
    toc.append(f'**Tổng:** {len(index)} file, ~{tot / 2.3 / 1000:.0f}k token — file gộp: '
               '[trung-chau-tu-hoa-phai-full.md](trung-chau-tu-hoa-phai-full.md)')
    open(os.path.join(OUT, 'README.md'), 'w').write('\n'.join(toc) + '\n')
    print('files', len(index), 'chars', tot, 'charts', len(stats['charts']), 'tables', len(stats['tables']))
    print('dups', stats['dups']); print('missing', missing); print('approx', stats['approx'])

if __name__ == '__main__':
    main()
