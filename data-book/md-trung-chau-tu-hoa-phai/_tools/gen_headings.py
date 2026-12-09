"""Dò ứng viên tiêu đề từ OCR (quét số mục n.m / n.m.k, CHƯƠNG n) và in danh sách + chỗ bất thường để soát tay.
Kết quả cuối cùng nằm ở headings.py (đã soát tay). Dùng: python3 gen_headings.py <tập>"""
import re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build
from build import load, merge_rows, find_dups, VOLS, BODY_LO, BODY_HI, fix_line

PAT = re.compile(r'^([\dSAIL]{1,2})\s?[.,]\s?(\d{1,2}|[Il])(?:\s?[.,]\s?(\d{1,2}|[Il])(?=[.,]|\s))?\s?[.,]?\s*(.*)$')
def num(s): return int(re.sub(r'\D', '', s.upper().replace('S', '5').replace('A', '4').replace('Q', '0').replace('I', '1').replace('L', '1').replace('l', '1')) or 0)
UP = lambda t: sum(c.isupper() for c in t) / max(1, sum(c.isalpha() for c in t))

def run(v):
    V = VOLS[v]; dups = find_dups(v)
    xs = {1: (0.26, 0.245, 0.30), 2: (0.33, 0.32, 0.38)}[v]  # biên x: mục 2 cấp < xs[0]; mục 3 cấp trong [xs[1], xs[2]]
    out = []
    for n in range(V['first'], V['last'] + 1):
        if n in V['skip'] or n in dups: continue
        lines = merge_rows([r for r in load(v, n) if BODY_LO < r[1] < BODY_HI])
        for i, L in enumerate(lines):
            t = L['text'].strip()
            m = re.match(r'^CH[UƯ]ƠNG\s*([\dSAIl]{1,2})', t.upper())
            if m and L['x'] > 0.35 and len(t) < 14:
                tt = []
                for L2 in lines[i + 1:i + 4]:
                    if UP(L2['text']) > 0.8 and len(L2['text']) < 60 and L2['x'] > 0.2: tt.append(L2['text'])
                    else: break
                out.append((n, 0, num(m.group(1)), None, None, ' '.join(tt), t)); continue
            m = PAT.match(t)
            if not m or len(t) > 115 or len(m.group(4)) < 3: continue
            a, b, k, rest = m.groups()
            if k is None and L['x'] < xs[0] and UP(rest) > 0.6:
                out.append((n, 1, num(a), num(b), None, rest, t))
            elif k is not None and xs[1] <= L['x'] <= xs[2] and rest[:1].isupper():
                out.append((n, 2, num(a), num(b), num(k), rest, t))
    return out

if __name__ == '__main__':
    v = int(sys.argv[1])
    ch = sec = 0; k = 0
    for n, lv, a, b, kk, rest, raw in run(v):
        if lv == 0: ch = a; sec = 0; k = 0; print(f'p{n} CHƯƠNG {a}: {rest}'); continue
        if lv == 1:
            flag = '' if (b == sec + 1) else '  <<<< sec?'
            sec = b; k = 0
            print(f'p{n}  {ch}.{b}. {rest}  [{raw[:14]}]{flag}')
        else:
            flag = '' if (kk == k + 1 and b == sec) else '  <<<< sub?'
            k = kk
            print(f'p{n}    {ch}.{sec}.{kk}. {fix_line(rest)}  [{raw[:16]}] (ocr {a}.{b}.{kk}){flag}')
