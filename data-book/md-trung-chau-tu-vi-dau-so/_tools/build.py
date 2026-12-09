"""Dựng MD cho 'Trung Châu Tử Vi Đẩu Số - Tam Hợp phái' từ kết quả OCR (ocr/pNNN.txt, pNNN.zh.txt).
Không dùng LLM. Dùng: python3 build.py [--report]
Bước: lọc tiêu đề trang -> gộp ô cùng dòng -> thay dòng chữ Hán bằng lượt OCR tiếng Trung ->
dựng lại lá số (H.n) thành bảng 4x4 -> sửa dấu (fixvi) -> ghép đoạn -> chia file theo headings.py.
Trang có file vá patches/p<NNN>.md thì dùng nội dung vá (đã soát tay theo ảnh) thay cho OCR.
"""
import os, re, sys, glob, difflib, unicodedata, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fixvi import fix_line, base, UNI, CANDS
from headings import H

OUT = os.path.join(HERE, '..')
OCR = os.path.join(HERE, 'ocr')
PATCH = os.path.join(HERE, 'patches')
FIRST, LAST = 2, 852
CJK = re.compile(r'[㐀-鿿豈-﫿]')
RUNNING = ['khamthiengiambicap', 'trungchautuvidauso', 'tamhopphai', 'loigioithieu', 'loitua']

def squash(t): return re.sub(r'[^a-z]', '', base(t))

def is_running(t):
    s = squash(t)
    if len(s) < 6: return False
    return any(difflib.SequenceMatcher(None, s, r).ratio() > 0.7 or (r in s) for r in RUNNING) and len(s) < 50

def load(n, zh=False):
    f = os.path.join(OCR, f'p{n:03d}{".zh" if zh else ""}.txt')
    rows = []
    if not os.path.exists(f): return rows
    for l in open(f).read().splitlines():
        p = l.split('\t')
        if len(p) == 4:
            rows.append([float(p[0]), float(p[1]), float(p[2]), p[3].strip()])
    return rows

def tok_ok(t):
    w = re.sub(r'^[^\wÀ-ỹ]+|[^\wÀ-ỹ]+$', '', t)
    if not w: return not re.search(r'[#*+$^&%@₴™•<>=~|]', t)
    if re.fullmatch(r'[\d.,:/-]+', w): return True
    if re.search(r'[#*+$^&%@₴™•<>=~|/]', t): return False
    return w.lower() in UNI or base(w) in CANDS

def zh_fix(text, y, zh):
    """Thay các cụm rác (chữ Hán bị đọc thành ký tự lạ) bằng chữ Hán từ lượt OCR tiếng Trung."""
    toks = text.split()
    bad = [not tok_ok(t) for t in toks]
    if not any(bad): return text
    zl = [z for z in zh if abs(z[1] - y) < 0.009 and CJK.search(z[3])]
    if not zl: return text
    ztxt = ' '.join(z[3] for z in sorted(zl, key=lambda z: z[0]))
    runs_zh = re.findall(r'[㐀-鿿豈-﫿][㐀-鿿豈-﫿，、。：；！？“”（）《》\s]*', ztxt)
    runs_zh = [r.strip() for r in runs_zh if r.strip()]
    if sum(bad) / len(toks) >= 0.6:
        return ztxt if len(CJK.findall(ztxt)) >= 2 else text
    # các cụm rác liên tiếp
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

def merge_rows(rows):
    rows = sorted(rows, key=lambda r: (-r[1], r[0]))
    lines = []
    for r in rows:
        if lines and abs(lines[-1]['y'] - r[1]) < 0.0065:
            L = lines[-1]; L['boxes'].append(r)
        else:
            lines.append({'y': r[1], 'boxes': [r]})
    for L in lines:
        L['boxes'].sort(key=lambda b: b[0])
        L['x'] = L['boxes'][0][0]
        L['x2'] = max(b[0] + b[2] for b in L['boxes'])
        L['w'] = L['x2'] - L['x']
        L['text'] = ' '.join(b[3] for b in L['boxes'])
    return lines

CAP = re.compile(r'^(H|Hình)\s*[.,:]?\s*(\d{1,3})\s*[a-z]?\.?$')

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
    note = (f'> ⚠️ **Ghi chú của người chuyển đổi:** {label} (trang PDF {page}) là lá số trong sách, '
            'được dựng lại tự động từ OCR nên tên sao/độ sáng có thể sai — cần đối chiếu ảnh trang.')
    return '\n'.join([f'**{label}**', '', note, '', '| | | | |', '|---|---|---|---|'] + rows)

def render_table(lines, page):
    rows = []
    for L in lines:
        rows.append('| ' + ' | '.join(fix_line(b[3]).replace('|', '/') for b in L['boxes']) + ' |')
    n = max(r.count('|') - 1 for r in rows)
    note = (f'> ⚠️ **Ghi chú của người chuyển đổi:** bảng ở trang PDF {page} được dựng tự động từ OCR, '
            'cột có thể lệch — cần đối chiếu ảnh trang.')
    return '\n'.join([note, '', '|' + ' |' * n, '|' + '---|' * n] + rows)

def page_items(n, stats):
    """Trả về list item: ('line', text, indent) | ('raw', md)."""
    pf = os.path.join(PATCH, f'p{n:03d}.md')
    if os.path.exists(pf):
        stats['patched'].append(n)
        return [('raw', open(pf).read().strip())]
    rows = [r for r in load(n) if 0.07 < r[1] < 0.965 and not re.fullmatch(r'[\dIl ]{1,4}', r[3])]
    rows = [r for r in rows if not is_running(r[3])]
    zh = load(n, True)
    lines = merge_rows(rows)
    body = [L for L in lines if L['w'] > 0.5]
    margin = sorted(L['x'] for L in body)[len(body) // 5] if body else 0.12
    items, used = [], set()
    # lá số có chú thích H.n
    for i, L in enumerate(lines):
        m = CAP.match(L['text'].strip())
        if not m: continue
        j = i - 1; blk = []
        while j >= 0 and j not in used and (lines[j]['w'] < 0.5 or len(lines[j]['boxes']) > 1) \
                and not CAP.match(lines[j]['text'].strip()) \
                and not re.match(r'^\d+\.\d+(\.\d+)*\.?\s+\w', lines[j]['text']):
            blk.append(j); j -= 1
        # dòng cuối đoạn văn nằm sát trên lá số: bỏ ra
        while blk and lines[blk[-1]]['x'] <= margin + 0.02 and len(lines[blk[-1]]['boxes']) == 1 \
                and re.search(r'[.:;]$', lines[blk[-1]]['text']) and lines[blk[-1]]['w'] > 0.25:
            blk.pop()
        if len(blk) >= 4:
            used.update(blk); used.add(i)
            boxes = [b for k in blk for b in lines[k]['boxes']]
            lines[i]['chart'] = render_chart(boxes, f'H. {m.group(2)}', n)
            stats['charts'].append((n, m.group(2)))
    # bảng không có chú thích: >=3 dòng liên tiếp có >=3 ô
    k = 0
    while k < len(lines):
        if k in used or len(lines[k]['boxes']) < 3: k += 1; continue
        j = k
        while j + 1 < len(lines) and j + 1 not in used and len(lines[j + 1]['boxes']) >= 2: j += 1
        if j - k + 1 >= 3:
            for t in range(k, j + 1): used.add(t)
            lines[k]['table'] = render_table(lines[k:j + 1], n)
            stats['tables'].append(n)
        k = j + 1
    for i, L in enumerate(lines):
        if 'chart' in L: items.append(('raw', L['chart'])); continue
        if 'table' in L: items.append(('raw', L['table'])); continue
        if i in used: continue
        t = zh_fix(L['text'], L['y'], zh)
        t = fix_line(t) if not CJK.search(t) or len(CJK.findall(t)) < len(t) / 2 else t
        items.append(('line', t, L['x'] > margin + 0.04, L['x']))
    return items

def quality(n):
    toks = [t for r in load(n) for t in r[3].split()]
    words = [t for t in toks if re.search(r'[A-Za-zÀ-ỹ]', t)]
    if len(words) < 30: return None
    bad = sum(1 for t in words if not tok_ok(t))
    return bad / len(words)

def slug(t):
    t = unicodedata.normalize('NFD', t.replace('Đ', 'D').replace('đ', 'd'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:60]

def match_heads(items, hs):
    """Gán mỗi tiêu đề của trang cho đúng 1 dòng: neo regex > số mục ở đầu dòng > giống chữ >= 0.72."""
    res, taken = {}, set()
    lines = [(i, it[1]) for i, it in enumerate(items) if it[0] == 'line']
    for h in hs:
        best = None
        if len(h) > 2:
            best = next((i for i, t in lines if re.search(h[2], t)), None)
        else:
            dn = re.match(r'^(\d+(?:\.\d+)+)', h[1])
            if dn:
                want = dn.group(1).replace('.', '')
                for i, t in lines:
                    m = re.match(r'^([\dSA]{1,2}[.,]?\s?[\dSAQIl]{1,2}[.,]?\s?(?:[\dQIl]{1,2}[.,]?)?)\s*\S', t)
                    if m and i not in taken and len(t) < 90 and \
                            re.sub(r'\D', '', m.group(1).replace('S', '5').replace('A', '4').replace('Q', '0')) == want:
                        best = i; break
            if best is None:
                hb = squash(h[1].split('—')[-1])
                sc = [(difflib.SequenceMatcher(None, squash(t), hb).ratio(), i) for i, t in lines
                      if i not in taken and len(t) < 90]
                if sc and max(sc)[0] >= 0.72: best = max(sc)[1]
        if best is not None:
            res[best] = h; taken.add(best)
    return res

def main():
    stats = {'charts': [], 'tables': [], 'patched': []}
    heads = {}
    missing = []
    for h in H:
        p, lv, t = h[:3]
        if p is None: missing.append(t)
        else: heads.setdefault(p, []).append((lv, t) + tuple(h[3:]))
    # xử lý từng trang -> chuỗi block (('h', lv, t) | ('p', text) | ('r', md))
    blocks, para = [], []
    def flush():
        if para: blocks.append(('p', ' '.join(para))); para.clear()
    for n in range(FIRST, LAST + 1):
        items = page_items(n, stats)
        hs = list(heads.get(n, []))
        start = len(blocks) + (1 if para else 0)
        hmap = match_heads(items, hs)
        for ii, it in enumerate(items):
            if it[0] == 'raw':
                flush(); blocks.append(('r', it[1])); continue
            _, t, indent, x = it
            hit = hmap.get(ii)
            if hit and hit in hs:
                hs.remove(hit); flush(); blocks.append(('h', hit[0], hit[1]))
                if len(hit) > 2: para.append(t)
                continue
            if hs and hs[0][0] == 0 and hs[0] not in hmap.values() and re.match(r'^(CH[UƯ]ƠNG|PHẦN)\b', t.upper()):
                h = hs.pop(0); flush(); blocks.append(('h', h[0], h[1])); continue
            if re.fullmatch(r'[\W\dA-ZÀ-ỸĐ ]+', t) and any(b[0] == 'h' and b[1] == 0 for b in blocks[-1:]):
                continue  # dòng tên chương in hoa ngay sau 'CHƯƠNG n'
            new = indent or re.match(r'^(- |\(\d+\)|\d+[.)] |\* |[a-zđ]\) )', t) \
                or (para and re.search(r'[.:!?"”]$', para[-1]) and x < 0.3 and len(para[-1]) < 45)
            if new: flush()
            para.append(t)
        for h in hs:  # không khớp dòng nào: chèn ở đầu trang (vị trí ước lượng)
            blocks.insert(start, ('h', h[0], h[1])); start += 1
            stats.setdefault('approx', []).append(f'{h[1]} (trang {n})')
    flush()

    # tiêu đề con: '(n) Sao' (3.3.x), '- "Sao, Sao"' (3.3.x), '- ... cách' (4.1), 'Sao' + '- Nguyên văn' (4.2)
    sec = ''
    for i, bl in enumerate(blocks):
        if bl[0] == 'h':
            if bl[1] <= 1: sec = bl[2]
            continue
        if bl[0] != 'p': continue
        t = bl[1].strip(); nxt = blocks[i + 1][1] if i + 1 < len(blocks) and blocks[i + 1][0] == 'p' else ''
        if sec.startswith('3.3.') and re.fullmatch(r'\(?\d{1,2}\)\s*[A-ZĐ][\wÀ-ỹ ]{2,22}', t):
            blocks[i] = ('h', 2, t)
        elif sec.startswith('3.3.') and len(t) < 45 and re.fullmatch(r'[-•]\s*"?[A-ZĐ][^.!?]{3,40}', t):
            blocks[i] = ('h', 3, t.lstrip('-• '))
        elif sec.startswith('4.1.') and len(t) < 50 and re.fullmatch(r'-\s*[A-ZĐ][^.!?]{2,45}\bcách', t):
            blocks[i] = ('h', 2, t.lstrip('- '))
        elif sec.startswith('4.2.') and len(t) < 30 and not re.search(r'[.,:;!?]', t) \
                and nxt.startswith('- Nguy') and t[:1].isupper():
            blocks[i] = ('h', 2, t)
    # chia file
    os.makedirs(os.path.join(OUT, 'chuong'), exist_ok=True)
    for f in glob.glob(os.path.join(OUT, 'chuong', '*.md')): os.remove(f)
    files, cur = [], None
    for b in blocks:
        if b[0] == 'h' and b[1] <= 1:
            cur = {'title': b[2], 'lv': b[1], 'body': []}; files.append(cur); continue
        if cur is None: cur = {'title': 'Lời giới thiệu', 'lv': 1, 'body': []}; files.append(cur)
        if b[0] == 'h': cur['body'].append(('#' * (b[1] + 1)) + ' ' + b[2]); cur.setdefault('subs', []).append((len(cur['body']) - 1, b[1], b[2]))
        else: cur['body'].append(b[1])
    LIMIT = 25000 * 2.3
    out_files = []
    for f in files:
        size = sum(len(x) for x in f['body'])
        cuts = [k for k, lv, _ in f.get('subs', []) if lv == 2]
        if size <= LIMIT or not cuts:
            out_files.append(f); continue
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
            out_files.append({'title': f"{f['title']} (phần {k}/{len(parts)}{rng})", 'lv': f['lv'], 'body': body})
    files = out_files
    TITLE = 'Trung Châu Tử Vi Đẩu Số — Tam Hợp phái (Vương Đình Chi; Nguyễn Anh Vũ dịch)'
    NOTE = ('> **Sách bổ trợ, bản OCR.** Chuyển từ bản scan bằng OCR nên còn lỗi chính tả/dấu; '
            'chỗ quan trọng cần đối chiếu sách gốc. Khi mâu thuẫn với sách chuẩn *Tử Vi Đẩu Số Tân Biên* '
            '(Vân Đằng Thái Thứ Lang) thì **theo sách chuẩn**. Sách này theo phái Tam Hợp/Trung Châu, '
            'nhiều quy tắc (Tứ Hóa, an sao, tên sao) khác sách chuẩn.')
    index, full = [], [f'# {TITLE}', '', NOTE, '']
    for i, f in enumerate(files):
        body = '\n\n'.join(f['body']).strip()
        name = f'{i:03d}-{slug(f["title"])}.md'
        hd = '#' * (f['lv'] + 1)
        with open(os.path.join(OUT, 'chuong', name), 'w') as fh:
            fh.write(f'{hd} {f["title"]}\n\n*{TITLE}* — {NOTE[2:]}\n\n{body}\n')
        full += [f'{hd} {f["title"]}', '', body, '']
        index.append((name, f['title'], f['lv'], len(body)))
    open(os.path.join(OUT, 'trung-chau-tu-vi-dau-so-full.md'), 'w').write('\n'.join(full))
    q = {n: quality(n) for n in range(FIRST, LAST + 1)}
    json.dump({'stats': stats, 'approx': stats.get('approx', []), 'missing': missing, 'quality': q},
              open(os.path.join(HERE, 'report.json'), 'w'), ensure_ascii=False, indent=0)
    toc = [f'# {TITLE}', '', NOTE, '',
           'Chuyển từ PDF scan bằng OCR của macOS (Apple Vision) + sửa dấu tự động theo từ vựng 2 sách đã chuyển, '
           'không qua LLM. Mỗi mục một file trong `chuong/`. Token là ước lượng (~2,3 ký tự/token).', '',
           'Chạy lại: `swift _tools/ocr.swift <pdf> _tools/ocr 1 860` (+ `--zh`), rồi `python3 _tools/build.py`', '',
           '| # | Mục | ~Token |', '|---|---|---|']
    for name, t, lv, c in index:
        t2 = f'**{t}**' if lv == 0 else t
        toc.append(f'| {name[:3]} | [{t2}](chuong/{name}) | {c / 2.3 / 1000:.1f}k |')
    tot = sum(c for *_, c in index)
    toc.append(f'\n**Tổng:** {len(index)} file, ~{tot / 2.3 / 1000:.0f}k token — file gộp: '
               '[trung-chau-tu-vi-dau-so-full.md](trung-chau-tu-vi-dau-so-full.md)')
    open(os.path.join(OUT, 'README.md'), 'w').write('\n'.join(toc) + '\n')
    print('files', len(index), 'chars', tot, 'charts', len(stats['charts']), 'tables', len(stats['tables']))
    print('missing', missing); print('approx', stats.get('approx'))

if __name__ == '__main__':
    main()
