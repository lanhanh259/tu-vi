"""Chuyển 'Tử Vi Đầu Số Tân Biên' (PDF có lớp chữ) sang Markdown, không dùng LLM.
Dùng: python3 pdf2md.py <file.pdf> <thư mục xuất>
"""
import re, sys, os, unicodedata
import pypdf

pdf, out = sys.argv[1], sys.argv[2]
reader = pypdf.PdfReader(pdf)

HEADER = 'Vân Đằng Thái Thứ Lang Tử Vi đẩu số tân biên'
PAGENO = re.compile(r'^\s*-\s*\d+\s*-\s*$')
UPPER_V_FIX = re.compile(r'V ([ÀÂÁẢẬẦẤĂẠẪẨẮẰẲẴẶ])')  # lỗi font: "V À" -> "VÀ"

# Bỏ trang 1-3 (bìa + mục lục cũ); mục lục mới sẽ sinh lại từ heading
def page_lines(i):
    res = []
    for ln in (reader.pages[i].extract_text() or '').split('\n'):
        s = ln.rstrip()
        if s.strip() == HEADER or PAGENO.match(s) or s.strip().isdigit():
            continue
        res.append(UPPER_V_FIX.sub(r'V\1', s))
    return res

# Bảng/sơ đồ chép tay từ ảnh trang: patches/p<N>.md, mỗi khối bắt đầu bằng
#   @@ <dòng đầu>-<dòng cuối>   (chỉ số dòng 0-based của trang, sau khi bỏ header)
# các dòng trong khoảng đó được thay bằng nội dung Markdown của khối.
PATCH_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'patches')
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
    return res

if len(sys.argv) > 3 and sys.argv[3] == '--dump':
    for n in map(int, sys.argv[4].split(',')):
        print(f'===== PAGE {n}')
        for k, l in enumerate(page_lines(n - 1)):
            print(f'{k:3d}| {l}')
    sys.exit()

lines = []
for i in range(3, len(reader.pages)):
    pl = page_lines(i)
    patches = sorted(load_patches(i + 1))
    k = 0
    for a, b, body in patches:
        lines.extend(pl[k:a])
        raw_blocks.append(body)
        lines += ['', f'{RAW}{len(raw_blocks) - 1}', '']
        k = b + 1
    lines.extend(pl[k:])

H_PART = re.compile(r'^PHẦN\s+\d+\s*-')
H1 = re.compile(r'^(\d+)\.\s+\S')           # "7. ĐIỀN TRẠCH" (toàn chữ hoa)
H2 = re.compile(r'^\d+\.\d+\.\s+\S')                            # "3.26. Hóa Kỵ"
H3 = re.compile(r'^\d+\.\d+\.\d+\.\s+\S')                       # "8.6.1. Kình Dương"
H4 = re.compile(r'^\d+\.\d+\.\d+\.\d+\.?\s+\S')
SPECIAL = {'LỜI NÓI ĐẦU'}

def heading(s):
    t = s.strip()
    if H_PART.match(t):
        return 1, t
    if t in SPECIAL:
        return 1, t
    if H4.match(t):
        return 5, t
    if H3.match(t):
        return 4, t
    if H2.match(t):
        return 3, t
    if H1.match(t) and t == t.upper() and any(c.isalpha() for c in t) and len(t) < 90:
        return 2, t
    return None

BREAK_BEFORE = re.compile(r'^\s*([-+•*]\s|Thí dụ|Ví dụ|Phú:|Giải:|\(\d+\)|[a-zđ]\)\s)')
END_PUNCT = re.compile(r'[.:!?;…»”"]\s*$')

blocks = []          # (kind, text)  kind: 'h', 'p'
para = []

def flush():
    if para:
        blocks.append(('p', para[:]))
        para.clear()

for raw in lines:
    s = raw.strip()
    if not s:
        flush(); continue
    if s.startswith(RAW):
        flush(); blocks.append(('r', raw_blocks[int(s[len(RAW):])])); continue
    h = heading(s)
    if h:
        flush(); blocks.append(('h', h)); continue
    if para and BREAK_BEFORE.match(raw):
        flush()
    para.append(s)
flush()

def join_para(ls):
    """Nối dòng bị ngắt do khổ giấy; giữ dòng ngắn (bảng) thành dòng riêng."""
    out_lines, cur = [], ''
    for idx, s in enumerate(ls):
        cur = (cur + ' ' + s).strip() if cur else s
        long_line = len(s) >= 55
        nxt = ls[idx + 1] if idx + 1 < len(ls) else ''
        if long_line and (not END_PUNCT.search(s) or (nxt[:1].islower() and not s.endswith('.'))):
            continue                     # dòng dài, chưa hết câu -> nối tiếp
        out_lines.append(cur); cur = ''
    if cur:
        out_lines.append(cur)
    out_lines = [re.sub(r'\s{2,}', ' ', x) for x in out_lines]
    # nhiều dòng ngắn liên tiếp (bảng) -> xuống dòng cứng
    return '  \n'.join(out_lines)

md = []
for kind, val in blocks:
    if kind == 'h':
        lvl, t = val
        md.append('#' * lvl + ' ' + t)
    elif kind == 'r':
        md.append(val)
    else:
        md.append(join_para(val))
body = '\n\n'.join(md) + '\n'
body = re.sub(r'\n{3,}', '\n\n', body)

title = '# Tử Vi Đẩu Số Tân Biên — Vân Đằng Thái Thứ Lang (Sài Gòn, 1956)\n\n'
os.makedirs(out, exist_ok=True)

def slug(t):
    t = unicodedata.normalize('NFD', t.replace('Đ', 'D').replace('đ', 'd'))
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:60]

# ---- Tách chương: mỗi heading cấp 1 (Phần) / cấp 2 (mục lớn) thành một file
chapters, cur, part = [], None, ''
for kind, val in blocks:
    if kind == 'h' and val[0] <= 2:
        if val[0] == 1:
            part = val[1]
        cur = {'part': part if val[0] == 2 else val[1], 'title': val[1], 'items': []}
        chapters.append(cur)
    if cur is None:
        cur = {'part': '', 'title': 'Mở đầu', 'items': []}; chapters.append(cur)
    cur['items'].append((kind, val))

# gộp heading "PHẦN" rỗng vào chương đầu của phần đó
merged = []
for ch in chapters:
    if merged and len(merged[-1]['items']) == 1 and merged[-1]['items'][0][1][0] == 1:
        ch['items'] = merged[-1]['items'] + ch['items']; merged[-1] = ch
    else:
        merged.append(ch)

def render(items):
    r = []
    for kind, val in items:
        r.append('#' * val[0] + ' ' + val[1] if kind == 'h' else val if kind == 'r' else join_para(val))
    return re.sub(r'\n{3,}', '\n\n', '\n\n'.join(r)) + '\n'

chdir = os.path.join(out, 'chuong')
os.makedirs(chdir, exist_ok=True)
index = []
part_no = 0
for n, ch in enumerate(merged):
    if ch['part'].startswith('PHẦN'):
        part_no = int(re.search(r'\d+', ch['part']).group())
    m = re.match(r'(\d+)\.', ch['title'])
    sec = int(m.group(1)) if m else 0
    name = f'p{part_no}-{sec:02d}-{slug(ch["title"])}.md'
    text = render(ch['items'])
    with open(os.path.join(chdir, name), 'w') as f:
        f.write(text)
    index.append((name, ch['part'], ch['title'], len(text)))

with open(os.path.join(out, 'tu-vi-dau-so-tan-bien-full.md'), 'w') as f:
    f.write(title + body)

# ---- Mục lục + ước lượng token (~2.3 ký tự/token cho tiếng Việt có dấu)
toc = [title.strip(), '',
       'Chữ thường: trích tự động từ PDF bằng script (pypdf), không qua LLM. '
       'Bảng và sơ đồ (~45 trang): chép lại từ ảnh trang, lưu ở `_tools/patches/p<trang>.md`; '
       'các bảng an sao/Can tháng/Can giờ đã đối chiếu với phép tính. '
       'Chỗ sách in sai được giữ nguyên văn và đánh dấu ⚠️ (tìm "Ghi chú của người chuyển đổi"). '
       'Token là ước lượng (~2,3 ký tự/token).', '',
       'Chạy lại: `python3 _tools/pdf2md.py <file.pdf> <thư mục xuất>`', '',
       '| File | Phần | Mục | ~Token |', '|---|---|---|---|']
for name, part, t, c in index:
    toc.append(f'| [{name}](chuong/{name}) | {part} | {t} | {c // 2.3 / 1000:.1f}k |')
toc.append(f'\n**Tổng:** ~{len(body) / 2.3 / 1000:.0f}k token — file gộp: '
           '[tu-vi-dau-so-tan-bien-full.md](tu-vi-dau-so-tan-bien-full.md)')
with open(os.path.join(out, 'README.md'), 'w') as f:
    f.write('\n'.join(toc) + '\n')
print('chapters', len(index), 'chars', len(body))
