"""Lập danh sách trang cần ảnh chụp/soát lại -> ../CAN-ANH.md (chạy sau build.py)."""
import re, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from build import load, tok_ok, VOLS, BODY_LO, BODY_HI, merge_rows, CAP

def printed(v, n):
    """Số trang in: số ở chân trang (y < 0.125); không có thì nội suy từ trang lân cận."""
    for r in load(v, n):
        if r[1] < 0.125 and r[0] > 0.6 and re.fullmatch(r'\d{1,3}', r[3]):
            return int(r[3])
    return None

rep = json.load(open(os.path.join(HERE, 'report.json')))
def pages(v):
    V = VOLS[v]; skip = set(V['skip']) | {int(k) for k in rep['stats']['dups'][str(v)]}
    return [n for n in range(V['first'], V['last'] + 1) if n not in skip]

PN = {}
for v in (1, 2):
    pp = {n: printed(v, n) for n in pages(v)}
    offs = {n: x - n for n, x in pp.items() if x and -3 <= x - n <= 12}
    PN[v] = (pp, offs)
def pnum(v, n):
    pp, offs = PN[v]
    if pp.get(n) and n in offs: return pp[n]
    near = sorted(offs, key=lambda k: abs(k - n))
    return n + offs[near[0]] if near else None

def bad_ratio(v, n):
    rows = [r for r in load(v, n) if BODY_LO < r[1] < BODY_HI]
    for wmin in (0.45, 0.3):
        w = [t for r in rows if r[2] > wmin for t in r[3].split() if re.search(r'[A-Za-zÀ-ỹ]', t)]
        if len(w) >= 40: return sum(not tok_ok(t) for t in w) / len(w)
    return None

def has_gap(v, n):
    rows = [r for r in load(v, n) if BODY_LO < r[1] < BODY_HI]
    lines = merge_rows(rows)
    if len(lines) < 8 or any(len(L['boxes']) >= 3 or CAP.match(L['text'].strip()) for L in lines): return False
    return any(a['y'] - b['y'] > 0.07 and a['w'] > 0.2 and b['w'] > 0.2 for a, b in zip(lines, lines[1:]))

fmt = lambda ns: ', '.join(f'{n} (in ~{pnum(v, n)})' for v, n in ns)
q = {(v, n): bad_ratio(v, n) for v in (1, 2) for n in pages(v)}
A = [k for k, x in q.items() if x is not None and x > 0.20]
B = [k for k, x in q.items() if x is not None and 0.10 < x <= 0.20]
E = [(v, n) for v in (1, 2) for n in pages(v) if has_gap(v, n)]
empty = [(v, n) for v in (1, 2) for n in pages(v) if len([r for r in load(v, n) if BODY_LO < r[1] < BODY_HI]) < 4 and not any(re.match(r'CH[UƯ]ƠNG', r[3].upper()) for r in load(v, n))]
def grp(ns):
    out = []
    for v in (1, 2):
        s = [(vv, n) for vv, n in ns if vv == v]
        if s: out.append(f'- **Tập {v}:** ' + ', '.join(f'{n} (in ~{pnum(v, n)})' for _, n in s))
    return out or ['- (không có)']
L = ['# Trang cần ảnh chụp lại / đối chiếu', '',
     'Số đầu là trang PDF của từng tập, trong ngoặc là số trang in trên sách (ước lượng từ OCR số chân trang, có thể lệch 1–2). '
     'Tỉ lệ từ lỗi chỉ tính các dòng thân (rộng > 0.45; trang cột hẹp thì > 0.3), từ lỗi = không có trong từ vựng đã học.', '',
     f'## A. Chữ gần như không đọc được (> 20% từ lỗi) — {len(A)} trang (ưu tiên)', ''] + grp(A) + [
     '', f'## B. Sai nhiều (10–20% từ lỗi) — {len(B)} trang', ''] + grp(B) + [
     '', '## C. Tiêu đề không tìm thấy vị trí / mục có vấn đề', '']
C = [f'- {m}' for m in rep['missing']]
C += [f'- {m} — OCR không thấy dòng tiêu đề; đã chèn đầu trang (vị trí ước lượng)' for m in rep['approx']]
for v in (1, 2):
    for k, m in rep['stats']['dups'][str(v)].items():
        C.append(f'- Tập {v}: trang PDF {k} là bản scan lặp của trang {m} (đã bỏ) → trang thật {k} có thể bị THIẾU trong scan; nội dung giữa trang {int(k) - 1} và {int(k) + 1} có thể mất một đoạn' + (' (có thể gồm tiêu đề 1.2 Cung vị tổng luận)' if (v, k) == (2, '13') else ''))
C += [f'- Tập {v}: trang {n} gần như không có chữ OCR (ảnh/bảng/trang trống) — cần đối chiếu ảnh' for v, n in empty]
L += (C or ['- (không có)'])
ch = rep['stats']['charts']
L += ['', f'## D. Lá số / hình dựng tự động — {len(ch)} hình (không bắt buộc)', '',
      'Đã dựng thành bảng 4×4 từ OCR, kèm ⚠️; tên sao/hóa trong ô có thể sai. Cần chính xác hình nào thì gửi ảnh hình đó. '
      'Số hình đánh lại từ H.1 ở mỗi chương nên có thể trùng số giữa các chương.', '']
for v in (1, 2):
    s = [f'H.{h} (tr. {n})' for vv, n, h in ch if vv == v]
    if s: L.append(f'- **Tập {v}:** ' + ', '.join(s))
tb = rep['stats']['tables']
L += ['', f'Bảng không chú thích dựng tự động (⚠️): ' + ', '.join(f'tập {v} tr. {n}' for v, n in tb), '',
      f'## E. Nghi thiếu dòng chữ (khoảng trống dọc ≥ 3 dòng giữa hai dòng thân, không phải lá số) — {len(E)} trang', '',
      'OCR bỏ sót vùng chữ (thường là khung/ô màu/hình xen kẽ), đoạn văn quanh đó bị cụt. Ưu tiên thấp hơn A/B nhưng nội dung có thể mất.', ''] + grp(E)
open(os.path.join(HERE, '..', 'CAN-ANH.md'), 'w').write('\n'.join(L) + '\n')
print('A', len(A), 'B', len(B), 'C', len(C), 'D', len(ch), 'E', len(E), 'empty', empty)
