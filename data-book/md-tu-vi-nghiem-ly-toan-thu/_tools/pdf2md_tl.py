"""Chuyển 'Tử Vi Nghiệm Lý Toàn Thư' (Thiên Lương) PDF -> Markdown, không dùng LLM.
Dùng: python3 pdf2md_tl.py <file.pdf> <thư mục xuất>
"""
import re, sys, os, unicodedata
import pypdf

pdf, out = sys.argv[1], sys.argv[2]
reader = pypdf.PdfReader(pdf)

HEADER = re.compile(r'^\s*(TỬ VI NGHIỆM LÝ TOÀN THƯ)?\s*(THIÊN LƯƠNG)?\s*$')
NOT_HEADING = {'NGUYỄN XUÂN QUANG', 'HẾT'}
TOC_START_PAGE = None   # trang bắt đầu mục lục gốc (số trang in cũ) -> bỏ

def is_upper_line(t):
    t = t.replace(' Và ', ' VÀ ')
    letters = [c for c in t if c.isalpha()]
    return (len(letters) >= 3 and t == t.upper() and len(t) < 90
            and not re.match(r'^[A-ZĐ]\s*=', t) and t not in NOT_HEADING)

PATCH_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'patches_tl')
RAW = '\x00RAW'
raw_blocks = []

def load_patches(n):
    f = os.path.join(PATCH_DIR, f'p{n}.md')
    if not os.path.exists(f):
        return []
    res = []
    for chunk in re.split(r'^@@ ', open(f).read(), flags=re.M)[1:]:
        head, _, body = chunk.partition('\n')
        a, b = (int(x) for x in head.strip().split('-'))
        res.append((a, b, body.strip('\n')))
    return sorted(res)

def page_lines(i):
    global TOC_START_PAGE
    txt = reader.pages[i].extract_text() or ''
    if '……' in txt and re.search(r'Nguyên lý của Hoa Giáp…', txt):
        TOC_START_PAGE = i
    if TOC_START_PAGE is not None and i >= TOC_START_PAGE:
        if i == TOC_START_PAGE:
            txt = txt.split('Nguyên lý của Hoa Giáp…')[0]
            txt = re.sub(r'M[ỤU]C L[ỤU]C\s*$', '', txt.rstrip())
        else:
            txt = ''
    res = []
    for ln in txt.split('\n'):
        s = ln.strip()
        if not s or HEADER.match(s) or re.fullmatch(r'[\d ]+', s):
            continue
        s = re.sub(r'\bT u ế\b', 'Tuế', s)
        res.append(s)
    return res

if len(sys.argv) > 3 and sys.argv[3] == '--dump':
    for n in map(int, sys.argv[4].split(',')):
        print(f'===== PAGE {n}')
        for k, l in enumerate(page_lines(n - 1)):
            print(f'{k:3d}| {l}')
    sys.exit()

lines = []          # (page, text)
for i in range(len(reader.pages)):
    pl = page_lines(i)
    k = 0
    for a, b, body in load_patches(i + 1):
        lines += [(i + 1, x) for x in pl[k:a]]
        raw_blocks.append(body)
        lines.append((i + 1, f'{RAW}{len(raw_blocks) - 1}'))
        k = b + 1
    lines += [(i + 1, x) for x in pl[k:]]

# Gom các dòng in hoa liên tiếp thành 1 tiêu đề bài
blocks, para = [], []
def flush():
    if para:
        blocks.append(('p', para[:])); para.clear()

k = 0
while k < len(lines):
    pg, s = lines[k]
    if s.startswith(RAW):
        flush(); blocks.append(('r', raw_blocks[int(s[len(RAW):])])); k += 1; continue
    if is_upper_line(s) and pg >= 2:
        flush()
        title = [s]
        while k + 1 < len(lines) and is_upper_line(lines[k + 1][1]):
            k += 1; title.append(lines[k][1])
        blocks.append(('h', re.sub(r'\s+', ' ', ' '.join(title)).strip()))
    else:
        if para and re.match(r'^([-+•*]\s|\d+[.)]\s|[a-zđ][-.)]\s)', s):
            flush()
        para.append(s)
    k += 1
flush()

END_PUNCT = re.compile(r'[.:!?;…»”")]\s*$')
def join_para(ls):
    out_lines, cur = [], ''
    for idx, s in enumerate(ls):
        cur = (cur + ' ' + s).strip() if cur else s
        nxt = ls[idx + 1] if idx + 1 < len(ls) else ''
        if len(s) >= 60 and (not END_PUNCT.search(s) or (nxt[:1].islower() and not s.endswith('.'))):
            continue
        out_lines.append(cur); cur = ''
    if cur:
        out_lines.append(cur)
    return '  \n'.join(re.sub(r'\s{2,}', ' ', x) for x in out_lines)

def slug(t):
    t = unicodedata.normalize('NFD', t.replace('Đ', 'D').replace('đ', 'd'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:60]

NOTE = ('> **Sách bổ trợ.** Khi nội dung mâu thuẫn với sách chuẩn '
        '*Tử Vi Đẩu Số Tân Biên* (Vân Đằng Thái Thứ Lang) thì **theo sách chuẩn**; '
        'sách này chỉ dùng để bổ sung những chỗ sách chuẩn không nói tới.')

import difflib
def norm(t):
    t = unicodedata.normalize('NFD', t.replace('Đ', 'D').replace('đ', 'd'))
    return re.sub(r'[^a-z0-9 ]', '', ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower())
toc_text = ' '.join((reader.pages[i].extract_text() or '') for i in range(TOC_START_PAGE, len(reader.pages)))
toc_text = toc_text.split('Nguyên lý của Hoa Giáp', 1)[1]
toc_text = 'Nguyên lý của Hoa Giáp' + toc_text
TOC = [re.sub(r'\s+', ' ', m).strip(' .') for m in re.findall(r'(.+?)…[….\s]*[\d ]+', toc_text.replace('\n', ' '))]
TOC = [re.sub(r'^.*THIÊN LƯƠNG\s*', '', t) for t in TOC]
TERMS = """tử vi|thiên phủ|thái dương|thái âm|vũ khúc|thiên đồng|liêm trinh|thiên cơ|tham lang|cự môn|
thiên tướng|thiên lương|thất sát|phá quân|lộc tồn|văn xương|văn khúc|tả hữu|xương khúc|tả phụ|hữu bật|
thiên khôi|thiên việt|khôi việt|khoa quyền lộc|tứ hóa|tam hóa liên châu|long phượng|quốc ấn|đường phù|
đẩu quân|thiên la|địa võng|lưu niên văn tinh|văn tinh|thiên trù|hình riêu|không kiếp|lục sát tinh|bại lục tinh|
bạch hổ|tài thọ|thương sứ|thiên ất|tứ đức|mệnh thân|phúc đức|nhật nguyệt|chính tinh|tuần triệt|nhị hợp|
tam hợp|tràng sinh|thái tuế|tam hợp cục|tật ách|phụ mẩu|bào|nô|di|cô thân|quả tú|hoa giáp|giáp|
thiên hi|hồng loan|tam minh|mộ cung|ất|mậu|tân|tả hữu|thổ ngũ cục|lương nguyệt|đồng cơ|cự nhật|nhâm|canh|thổ ngũ cục|cục|càn khôn|đồng nhân|đại hữu|
tam tài|âm dương|ngũ hành|nạp âm|lương nguyệt đồng cơ cự nhật|liêm tham|liêm sát|tỵ hợi|sửu mùi|
tứ sinh|tứ chính|tứ mộ|thiên can|dịch lý|kê mã chư long ngưu hổ|lộc"""
TERMS = sorted({unicodedata.normalize('NFC', x.strip()) for x in TERMS.replace('\n', '').split('|') if x.strip()}, key=len, reverse=True)
def nice_title(t):
    t = unicodedata.normalize('NFC', t).lower()
    for term in TERMS:
        t = re.sub(r'(?<![\wÀ-ỹ])' + re.escape(term) + r'(?![\wÀ-ỹ])',
                   lambda m: ' '.join(w[:1].upper() + w[1:] for w in m.group(0).split()), t)
    return t[:1].upper() + t[1:]

chapters, cur = [], {'title': 'Lời giới thiệu & Tiểu sử', 'items': []}
chapters.append(cur)
for kind, val in blocks:
    if kind == 'h' and norm(val).strip() == 'muc luc':
        cur = {'title': None, 'items': []}; continue
    if kind == 'h' and val not in ('LỜI GIỚI THIỆU',):
        cur = {'title': val, 'items': []}; chapters.append(cur); continue
    if kind == 'h':
        continue
    cur['items'].append(val if kind == 'r' else join_para(val))

os.makedirs(os.path.join(out, 'bai'), exist_ok=True)
for _f in os.listdir(os.path.join(out, 'bai')):
    if _f.endswith('.md'):
        os.remove(os.path.join(out, 'bai', _f))
title = '# Tử Vi Nghiệm Lý Toàn Thư — Thiên Lương'
full, index = [title, '', NOTE, ''], []
chapters = [c for c in chapters if c['title']]
for n, ch in enumerate(chapters):
    body = '\n\n'.join(ch['items']).strip()
    t = ch['title']
    t_disp = t if n == 0 else nice_title(t)
    name = f'{n:02d}-{slug(t)}.md'
    with open(os.path.join(out, 'bai', name), 'w') as f:
        f.write(f'## {t_disp}\n\n*{title[2:]}* — {NOTE[2:]}\n\n{body}\n')
    full += [f'## {t_disp}', '', body, '']
    index.append((name, t_disp, len(body)))

with open(os.path.join(out, 'tu-vi-nghiem-ly-toan-thu-full.md'), 'w') as f:
    f.write('\n'.join(full))
toc = [title, '', NOTE, '',
       'Chuyển tự động từ PDF bằng script (pypdf), không qua LLM. Mỗi bài một file trong `bai/`. '
       'Token là ước lượng (~2,3 ký tự/token).', '',
       'Chạy lại: `python3 _tools/pdf2md_tl.py <file.pdf> <thư mục xuất>`', '',
       '| # | Bài | ~Token |', '|---|---|---|']
for name, t, c in index:
    toc.append(f'| {name[:2]} | [{t}](bai/{name}) | {c / 2.3 / 1000:.1f}k |')
tot = sum(c for *_, c in index)
toc.append(f'\n**Tổng:** {len(index)} bài, ~{tot / 2.3 / 1000:.0f}k token — '
           'file gộp: [tu-vi-nghiem-ly-toan-thu-full.md](tu-vi-nghiem-ly-toan-thu-full.md)')
with open(os.path.join(out, 'README.md'), 'w') as f:
    f.write('\n'.join(toc) + '\n')
print('chapters', len(index), 'chars', tot)
