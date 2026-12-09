// Thư viện dùng chung: đọc lá số + quy tắc, chuẩn hóa tên sao, phép tính trên vòng 12 địa chi.
// Chạy bằng Node >= 22.6 (tự bỏ kiểu TypeScript). Không có logic luận giải.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const CORE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT_DIR = path.resolve(CORE_DIR, '..');

export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];

export const idx = (chi: string): number => {
  const i = CHI.indexOf(chi);
  if (i < 0) throw new Error(`Địa chi không hợp lệ: ${chi}`);
  return i;
};
export const add = (chi: string, n: number): string => CHI[(((idx(chi) + n) % 12) + 12) % 12];

// Tên sao trên lá số tuvi.vn có thể khác chữ với sách → quy về tên trong quy-tac.yaml.
const ALIAS: Record<string, string> = {
  'Thiên Diêu': 'Thiên Riêu',
  'Tả Phụ': 'Tả Phù',
  'Thiên Hỉ': 'Thiên Hỷ',
  'Lộc Tồn': 'Lộc Tồn',
  'Qúy': 'Quý',
};
export const normName = (s: string): string => {
  const t = s.trim().replace(/\s+/g, ' ').replace('Qúy', 'Quý');
  return ALIAS[t] ?? t;
};

/** "Đà La (Đ)" → { ten: "Đà La", do_sang: "Đ" } */
export const splitBright = (raw: string): { ten: string; do_sang: string | null } => {
  const m = raw.match(/^(.*?)\s*\(([MVĐBH])\)\s*$/u);
  return m ? { ten: normName(m[1]), do_sang: m[2] } : { ten: normName(raw), do_sang: null };
};

export function loadYaml(p: string): any {
  return parse(readFileSync(p, 'utf8'));
}

export type SaoTrongCung = { ten: string; do_sang: string | null; nhom: string };

export type Cung = {
  ten: string;
  dia_chi: string;
  dai_van: number;
  than: boolean;
  chinh_tinh: { sao: string; do_sang: string }[];
  sao: SaoTrongCung[]; // sao gốc (không có L.)
  sao_luu: string[]; // sao L. (bỏ tiền tố)
  trang_sinh: string;
  raw: any;
};

export function buildChart(laSo: any) {
  const byChi: Record<string, Cung> = {};
  for (const c of laSo.cung) {
    const sao: SaoTrongCung[] = [];
    const chinh = (c.chinh_tinh ?? []).map((x: any) => ({ sao: normName(x.sao), do_sang: x.do_sang }));
    for (const x of chinh) sao.push({ ten: x.sao, do_sang: x.do_sang, nhom: 'chinh_tinh' });
    for (const k of ['tu_hoa', 'cat_tinh', 'sat_tinh', 'phu_tinh_khac']) {
      for (const r of c[k] ?? []) {
        if (String(r).startsWith('L.')) continue;
        const b = splitBright(r);
        sao.push({ ten: b.ten, do_sang: b.do_sang, nhom: k });
      }
    }
    if (c.trang_sinh) sao.push({ ten: normName(c.trang_sinh), do_sang: null, nhom: 'trang_sinh' });
    const sao_luu = (c.phu_tinh_khac ?? [])
      .filter((r: string) => String(r).startsWith('L.'))
      .map((r: string) => normName(String(r).slice(2)));
    byChi[c.dia_chi] = {
      ten: c.ten,
      dia_chi: c.dia_chi,
      dai_van: c.dai_van,
      than: c.than === true,
      chinh_tinh: chinh,
      sao,
      sao_luu,
      trang_sinh: c.trang_sinh,
      raw: c,
    };
  }
  for (const chi of CHI) if (!byChi[chi]) throw new Error(`Lá số thiếu cung ${chi}`);
  const findStar = (ten: string): string[] => CHI.filter((chi) => byChi[chi].sao.some((s) => s.ten === ten));
  const has = (chi: string, ten: string): boolean => byChi[chi].sao.some((s) => s.ten === ten);
  const bright = (chi: string, ten: string): string | null => byChi[chi].sao.find((s) => s.ten === ten)?.do_sang ?? null;
  const chiByTen = (ten: string): string => {
    const c = CHI.find((chi) => byChi[chi].ten === ten);
    if (!c) throw new Error(`Không thấy cung ${ten}`);
    return c;
  };
  const thanChi = CHI.find((chi) => byChi[chi].than) ?? null;
  return { byChi, findStar, has, bright, chiByTen, thanChi };
}
export type Chart = ReturnType<typeof buildChart>;

/** Quan hệ cung theo quy-tac.yaml */
export function relations(qt: any) {
  const qh = qt.quan_he_cung;
  const pairMap = (pairs: string[][]) => {
    const m: Record<string, string> = {};
    for (const [a, b] of pairs) { m[a] = b; m[b] = a; }
    return m;
  };
  const xung = pairMap(qh.xung_chieu.cap);
  const nhiHop = pairMap(qh.nhi_hop.cap);
  const lucHai = pairMap(qh.luc_hai.cap);
  const lucPha = pairMap(qh.luc_pha.cap);
  const tamHopGroup = (chi: string): string[] => {
    const g = qh.tam_hop.nhom.find((n: string[]) => n.includes(chi));
    if (!g) throw new Error(`Không có nhóm tam hợp cho ${chi}`);
    return g;
  };
  const tamHop = (chi: string) => tamHopGroup(chi).filter((c) => c !== chi);
  /** quan hệ vị trí giữa hai cung */
  const viTri = (a: string, b: string): string => {
    if (a === b) return 'trùng';
    if (xung[a] === b) return 'xung chiếu';
    if (tamHop(a).includes(b)) return 'tam hợp';
    if (nhiHop[a] === b) return 'nhị hợp';
    if (lucHai[a] === b) return 'lục hại (mac-dinh)';
    const d = (idx(a) - idx(b) + 12) % 12;
    if (d === 1 || d === 11) return 'kề cung (vị trí giáp)';
    return 'không có quan hệ trong bảng';
  };
  return { xung, nhiHop, lucHai, lucPha, tamHop, tamHopGroup, viTri };
}

/** Quan hệ ngũ hành A với B, mô tả theo vai: "<vaiA> sinh <vaiB>" ... */
export function nguHanh(qt: any) {
  const sinh = qt.ngu_hanh.tuong_sinh.cap as Record<string, string>;
  const khac = qt.ngu_hanh.tuong_khac.cap as Record<string, string>;
  const rel = (a: string, b: string, vaiA: string, vaiB: string): string => {
    if (a === b) return `cùng hành (${a})`;
    if (sinh[a] === b) return `${vaiA} sinh ${vaiB} (${a} sinh ${b})`;
    if (sinh[b] === a) return `${vaiB} sinh ${vaiA} (${b} sinh ${a})`;
    if (khac[a] === b) return `${vaiA} khắc ${vaiB} (${a} khắc ${b})`;
    if (khac[b] === a) return `${vaiB} khắc ${vaiA} (${b} khắc ${a})`;
    throw new Error(`Hành không hợp lệ: ${a}, ${b}`);
  };
  /** kiểu quan hệ nhìn từ A: sinh xuất / sinh nhập / khắc xuất / khắc nhập / bình hòa */
  const huong = (a: string, b: string): string => {
    if (a === b) return 'bình hòa';
    if (sinh[a] === b) return 'sinh xuất';
    if (sinh[b] === a) return 'sinh nhập';
    if (khac[a] === b) return 'khắc xuất';
    if (khac[b] === a) return 'khắc nhập';
    throw new Error(`Hành không hợp lệ: ${a}, ${b}`);
  };
  return { rel, huong };
}

/** "Bính Ngọ (2026), 29 tuổi" → {can, chi, nam, tuoi} */
export function parseNamXem(s: string) {
  const m = String(s).match(/^(\S+)\s+(\S+)\s*\((\d{4})\)(?:,\s*(\d+)\s*tuổi)?/u);
  if (!m) throw new Error(`Không đọc được nam_xem: ${s}`);
  return { can: normName(m[1]), chi: m[2], nam: Number(m[3]), tuoi_ghi: m[4] ? Number(m[4]) : null };
}

export const thuanNghich = (amDuong: string): { gioi: 'Nam' | 'Nữ'; duong: boolean; chieu: 1 | -1 } => {
  const duong = /Dương/u.test(amDuong);
  const gioi = /Nữ/u.test(amDuong) ? 'Nữ' : 'Nam';
  // dương nam, âm nữ: thuận; âm nam, dương nữ: nghịch (chuong/p1-10 > 10.1)
  const chieu = (duong && gioi === 'Nam') || (!duong && gioi === 'Nữ') ? 1 : -1;
  return { gioi, duong, chieu };
};

/** Lưu đại hạn (chuong/p1-10 > 10.2). goc: cung gốc đại hạn, a0: tuổi bắt đầu, chieu: 1 = DN/ÂN, -1 = ÂN/DN */
export function luuDaiHanChi(goc: string, a0: number, tuoi: number, chieu: 1 | -1, xungCua: (c: string) => string): string {
  const k = tuoi - a0;
  if (k < 0 || k > 9) throw new Error(`Tuổi ${tuoi} không thuộc đại hạn bắt đầu ${a0}`);
  const X = xungCua(goc);
  if (k === 0) return goc;
  if (k === 1) return X;
  if (k === 2) return add(X, -chieu);
  return add(X, chieu * (k - 3));
}

/** Lưu niên tiểu hạn (chuong/p1-10 > 10.3): khoi = cung khởi theo tam hợp chi năm sinh; nam thuận, nữ nghịch */
export function tieuHanChi(khoi: string, chiNamSinh: string, chiNamXem: string, gioi: 'Nam' | 'Nữ'): string {
  const d = (idx(chiNamXem) - idx(chiNamSinh) + 12) % 12;
  return add(khoi, (gioi === 'Nam' ? 1 : -1) * d);
}
