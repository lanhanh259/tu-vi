"""Lập danh sách trang cần ảnh chụp lại -> ../CAN-ANH.md (chạy sau build.py)."""
import re, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from build import load, tok_ok, FIRST, LAST, PATCH

def printed(n):
    """Số trang in: đọc số ở chân trang; không có thì nội suy từ trang lân cận."""
    for r in load(n):
        if r[1] < 0.075 and re.fullmatch(r'\d{1,3}', r[3]):
            return int(r[3])
    return None

pp = {n: printed(n) for n in range(FIRST, LAST + 1)}
offs = {n: v - n for n, v in pp.items() if v and 0 <= v - n <= 6}
def pnum(n):
    if pp.get(n) and n in offs: return pp[n]
    near = sorted(offs, key=lambda k: abs(k - n))
    return n + offs[near[0]] if near else None

def bad_ratio(n):
    rows = [r for r in load(n) if r[2] > 0.45 and 0.07 < r[1] < 0.965]
    w = [t for r in rows for t in r[3].split() if re.search(r'[A-Za-zÀ-ỹ]', t)]
    if len(w) < 40: return None
    return sum(not tok_ok(t) for t in w) / len(w)

rep = json.load(open(os.path.join(HERE, 'report.json')))
done = {int(f[1:4]) for f in os.listdir(PATCH)} if os.path.isdir(PATCH) else set()
q = {n: bad_ratio(n) for n in range(FIRST, LAST + 1)}
A = [n for n, v in q.items() if v is not None and v > 0.20 and n not in done]
B = [n for n, v in q.items() if v is not None and 0.10 < v <= 0.20 and n not in done]
fmt = lambda ns: ', '.join(f'{n} (in ~{pnum(n)})' for n in ns)
L = ['# Trang cần ảnh chụp lại', '',
     'Số đầu là trang PDF, trong ngoặc là số trang in trên sách (ước lượng từ OCR số chân trang, có thể lệch 1–2). Gửi ảnh trang nào thì tôi chép tay '
     'thành `_tools/patches/p<trang PDF>.md` và chạy lại `build.py`; trang đã vá tự rời khỏi danh sách.', '',
     f'## A. Chữ gần như không đọc được — {len(A)} trang (ưu tiên)', '', fmt(A), '',
     f'## B. Sai nhiều (10–20% từ lỗi) — {len(B)} trang', '', fmt(B), '',
     '## C. Không tìm thấy tiêu đề mục (cần ảnh để biết mục bắt đầu ở đâu)', '']
L += [f'- {m}' for m in rep['missing']]
ch = rep['stats']['charts']
L += ['', f'## D. Lá số minh họa dựng tự động — {len(ch)} hình (không bắt buộc)', '',
      'Đã dựng thành bảng 4×4 từ OCR, kèm ⚠️; tên sao trong ô có thể sai. Cần chính xác hình nào thì gửi ảnh hình đó.', '',
      ', '.join(f'H.{h} (tr. {n})' for n, h in ch)]
open(os.path.join(HERE, '..', 'CAN-ANH.md'), 'w').write('\n'.join(L) + '\n')
print('A', len(A), 'B', len(B), 'C', len(rep['missing']), 'D', len(ch))
