"""Sửa dấu tiếng Việt cho chữ OCR, không dùng LLM.
Học từ vựng + cặp từ (bigram) từ 2 sách đã chuyển sạch; với mỗi âm tiết OCR, chọn dạng
cùng 'khung chữ không dấu' hợp ngữ cảnh nhất. Âm tiết có sẵn trong từ vựng chỉ bị đổi khi
ngữ cảnh ủng hộ dạng khác rất rõ.
"""
import re, os, math, unicodedata, collections, pickle

HERE = os.path.dirname(os.path.abspath(__file__))
BOOKS = os.path.join(HERE, '..', '..')
CORPUS = ['md-tu-vi-dau-so-tan-bien/tu-vi-dau-so-tan-bien-full.md',
          'md-tu-vi-nghiem-ly-toan-thu/tu-vi-nghiem-ly-toan-thu-full.md']
WORD = re.compile(r"[A-Za-zÀ-ỹĐđ]+")

def base(w):
    w = unicodedata.normalize('NFD', w.lower().replace('đ', 'd'))
    return ''.join(c for c in w if unicodedata.category(c) != 'Mn')

def load_model():
    cache = os.path.join(HERE, '.fixvi.pkl')
    if os.path.exists(cache):
        return pickle.load(open(cache, 'rb'))
    uni, bi, cands = collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter)
    for f in CORPUS:
        txt = unicodedata.normalize('NFC', open(os.path.join(BOOKS, f)).read())
        for line in txt.split('\n'):
            for seg in re.split(r'[.,;:!?()\[\]"“”«»|*—–-]', line):
                ws = [w.lower() for w in WORD.findall(seg)]
                for w in ws:
                    uni[w] += 1; cands[base(w)][w] += 1
                for a, b in zip(ws, ws[1:]):
                    bi[a, b] += 1
    m = (uni, bi, dict(cands))
    pickle.dump(m, open(cache, 'wb'))
    return m

UNI, BI, CANDS = load_model()

TERMS = """Tử Vi Đẩu Số|Bắc Đẩu|Nam Đẩu|Đẩu Số|Tử Vi|Thiên Cơ|Thái Dương|Vũ Khúc|Thiên Đồng|Liêm Trinh|Thiên Phủ|Thái Âm|Tham Lang|Cự Môn|
Thiên Tướng|Thiên Lương|Thất Sát|Phá Quân|Văn Xương|Văn Khúc|Tả Phụ|Hữu Bật|Thiên Khôi|Thiên Việt|Lộc Tồn|Thiên Mã|
Kình Dương|Đà La|Hỏa Tinh|Linh Tinh|Địa Không|Địa Kiếp|Thiên Không|Hóa Lộc|Hóa Quyền|Hóa Khoa|Hóa Kị|Hóa Kỵ|
Hồng Loan|Thiên Hỉ|Thiên Hình|Thiên Diêu|Thiên Khốc|Thiên Hư|Thiên Thương|Thiên Sứ|Tam Thai|Bát Tọa|Long Trì|Phượng Các|
Ân Quang|Thiên Quý|Thiên Tài|Thiên Thọ|Thiên Quan|Thiên Phúc|Cô Thần|Quả Tú|Kiếp Sát|Hoa Cái|Đào Hoa|Đại Hao|Phá Toái|
Thiên Đức|Nguyệt Đức|Giải Thần|Thiên Vu|Phi Liêm|Thiên Nguyệt|Âm Sát|Tuần Không|Triệt Không|Thái Tuế|Tang Môn|Bạch Hổ|
Điếu Khách|Quan Phù|Tấu Thư|Tướng Quân|Trực Phù|Bác Sĩ|Lực Sĩ|Thanh Long|Tiểu Hao|Hỉ Thần|Bệnh Phù|Phục Binh|Quan Phủ|
Tràng Sinh|Trường Sinh|Mộc Dục|Quan Đới|Lâm Quan|Đế Vượng|Thai Phụ|Phong Cáo|Thiên Trù|Thiên La|Địa Võng|
Phúc Đức|Điền Trạch|Quan Lộc|Nô Bộc|Thiên Di|Tật Ách|Tài Bạch|Tử Nữ|Phu Thê|Huynh Đệ|Phụ Mẫu|
Tứ Hóa|Lộc Quyền Khoa Kị|Tam Hợp|Tử Bình|Tam Phương Tứ Chính|Mệnh Cung|Thân Cung|Lưu Niên|Đại Hạn|Tiểu Hạn"""
PHRASES = {}
for t in TERMS.replace('\n', '').split('|'):
    t = t.strip()
    PHRASES[tuple(base(w) for w in t.split())] = t.split()
MAXP = max(len(k) for k in PHRASES)
# biến thể OCR làm hỏng cả khung chữ của cụm hay gặp
BASE_ALIAS = {'tir': 'tu', 'tr': 'tu', 'ti': 'tu', 'ta': 'tu', 'tu': 'tu', 'dan': 'dau', 'dien': 'dau',
              'difu': 'dau', 'dai': 'dau', 'dau': 'dau', 'deu': 'dau', 'dfu': 'dau', 'dau': 'dau',
              'sa': 'so', 'si': 'so', 'so': 'so', 'su': 'so'}

EXTRA = {}  # bảng sửa tay: dạng sai lặp lại -> dạng đúng (thêm sau khi thống kê)

def recase(src, w):
    if src.isupper() and len(src) > 1: return w.upper()
    if src[:1].isupper(): return w[:1].upper() + w[1:]
    return w

def fix_segment(ws):
    """ws: list từ (giữ hoa/thường). Trả về list đã sửa."""
    low = [EXTRA.get(w.lower(), w.lower()) for w in ws]
    for _ in range(2):
        for i, w in enumerate(low):
            cs = CANDS.get(base(w))
            if not cs: continue
            prev = low[i - 1] if i else None
            nxt = low[i + 1] if i + 1 < len(low) else None
            def ctx(c):
                return (BI.get((prev, c), 0) if prev else 0) + (BI.get((c, nxt), 0) if nxt else 0)
            def score(c):
                return 2.5 * math.log1p(ctx(c)) + 0.6 * math.log1p(cs[c])
            best = max(cs, key=score)
            if best == w: continue
            if w not in UNI:
                low[i] = best
            elif ctx(w) == 0 and ctx(best) >= 3 and cs[best] >= 5 * max(1, UNI[w]) / 5:
                low[i] = best
    return [recase(s, w) for s, w in zip(ws, low)]


def fix_terms(ws):
    """Khớp cụm thuật ngữ theo khung không dấu (chỉ với từ viết hoa chữ đầu)."""
    out, i = list(ws), 0
    while i < len(ws):
        done = False
        for n in range(MAXP, 0, -1):
            seg = ws[i:i + n]
            if len(seg) < n or not all(w[:1].isupper() for w in seg): continue
            key = tuple(base(w) for w in seg)
            hit = PHRASES.get(key)
            if not hit and n >= 2 and key[:2] in {('tu', 'vi'), ('dau', 'so')} | set():
                pass
            if not hit and n >= 2:
                alias = tuple(BASE_ALIAS.get(b, b) for b in key)
                cand = PHRASES.get(alias)
                if cand and ' '.join(cand) in ('Tử Vi', 'Đẩu Số', 'Tử Vi Đẩu Số'):
                    hit = cand
            if hit and (n >= 2 or len(seg[0]) > 3):
                out[i:i + n] = [recase(s, h) for s, h in zip(seg, hit)]
                i += n; done = True; break
        if not done: i += 1
    return out

def fix_line(line):
    parts = re.split(r'([.,;:!?()\[\]"“”«»|*—–]|\s-\s)', line)
    out = []
    for p in parts:
        toks = re.split(r'(\s+)', p)
        idx = [k for k, t in enumerate(toks) if WORD.fullmatch(t)]
        fixed = fix_terms(fix_segment([toks[k] for k in idx]))
        for k, f in zip(idx, fixed):
            toks[k] = f
        out.append(''.join(toks))
    return ''.join(out)

if __name__ == '__main__':
    import sys
    for l in open(sys.argv[1]):
        print(fix_line(l.rstrip('\n').split('\t')[-1]))
