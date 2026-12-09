// Tính quan hệ cung, tam phương tứ chính, Tuần/Triệt, ngũ hành, cách cục nghi vấn và vận hạn.
// Đầu vào: <la-so.yaml> + core/quy-tac.yaml. Đầu ra: quan-he.yaml cạnh la-so.yaml.
// Dùng: node core/scripts/quan-he.ts [la-so/h-dan/la-so.yaml]
// Chỉ đặt dữ kiện cạnh nhau, không nhận định tốt/xấu.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import {
  CHI, CORE_DIR, ROOT_DIR, add, buildChart, idx, loadYaml, luuDaiHanChi, nguHanh, normName, parseNamXem, relations, thuanNghich, tieuHanChi,
  type Chart,
} from './lib.ts';

// Độ sáng 3 mức (quy-tac.yaml > meta.do_sang_3_muc): M/V/Đ sáng, B trung bình, H mờ ám.

export function compute(laSo: any, qt: any) {
  const ch = buildChart(laSo);
  const R = relations(qt);
  const NH = nguHanh(qt);
  const canhBao: string[] = [];

  const info = laSo.thong_tin;
  const banMenhHanh = String(info.ban_menh).trim().split(/\s+/).pop()!;
  const namCan = normName(String(info.nam_can_chi).split(/\s+/)[0]);
  const namChi = String(info.nam_can_chi).split(/\s+/)[1];
  const tn = thuanNghich(info.am_duong);
  const cungHanh = qt.ngu_hanh.cung.bang as Record<string, [string, string]>;
  const chinhHanh = qt.ngu_hanh.sao.chinh_tinh as Record<string, { hanh: string; am_duong: string }>;
  const menhChi = ch.chiByTen('Mệnh');
  const thanChi = ch.thanChi;
  if (!thanChi) canhBao.push('Lá số không đánh dấu cung an Thân.');

  // ── Tuần / Triệt ──
  const tuan: string[] = (info.tuan ?? []).map(String);
  const triet: string[] = (info.triet ?? []).map(String);
  const nguonTT = qt.tuan_triet.vi_tri.nguon;
  const ttAt = (chi: string) => [...(tuan.includes(chi) ? ['Tuần'] : []), ...(triet.includes(chi) ? ['Triệt'] : [])];
  // Triệt đậm theo âm dương của Can năm sinh (bổ trợ)
  const canAD = qt.ngu_hanh.can.bang[namCan]?.[0];
  const trietDam = triet.find((c) => cungHanh[c][0] === canAD) ?? null;

  // ── phân loại sao ──
  const lucSat: string[] = qt.phan_loai_sao.luc_sat.sao;
  const lucBai: string[] = qt.phan_loai_sao.luc_bai.sao;
  const nhomChinh = qt.phan_loai_sao.nhom_chinh_tinh.nhom as Record<string, string[]>;
  const nhomCua = (sao: string) => Object.entries(nhomChinh).find(([, v]) => v.includes(sao))?.[0] ?? null;

  const isLoc = (chi: string) => ch.has(chi, 'Lộc Tồn') || ch.has(chi, 'Hóa Lộc');
  const ds = qt.meta.do_sang_3_muc;
  // looseB = true: coi sao mức B như đạt điều kiện 'sáng'/'mờ ám' — chỉ dùng để phát hiện trường hợp phải xét tay
  let looseB = false;
  const sang = (chi: string, s: string) => ch.has(chi, s) && (ds.sang.includes(ch.bright(chi, s) ?? '') || (looseB && ds.trung_binh.includes(ch.bright(chi, s) ?? '')));
  const moAm = (chi: string, s: string) => ch.has(chi, s) && (ds.mo_am.includes(ch.bright(chi, s) ?? '') || (looseB && ds.trung_binh.includes(ch.bright(chi, s) ?? '')));
  const chieu = (chi: string) => [...R.tamHop(chi), R.xung[chi]];
  const hoi = (chi: string) => [chi, ...chieu(chi)];
  const giapCung = (chi: string) => [add(chi, -1), add(chi, 1)];
  const anyIn = (cungs: string[], s: string) => cungs.find((c) => ch.has(c, s)) ?? null;
  const giapPair = (chi: string, a: (c: string) => boolean, b: (c: string) => boolean) => {
    const [l, r] = giapCung(chi);
    return (a(l) && b(r)) || (b(l) && a(r));
  };
  const has = (s: string) => (c: string) => ch.has(c, s);
  const fmt = (c: string) => `${c} (${ch.byChi[c].ten})`;
  const satCount = (cungs: string[]) =>
    cungs.flatMap((c) => ch.byChi[c].sao.filter((s) => lucSat.includes(s.ten)).map((s) => `${s.ten}${s.do_sang ? ` (${s.do_sang})` : ''} @${c}`));

  // ── cách cục ──
  type Hit = { ly_do: string; gia_dinh?: string } | null;
  const SANG_NOTE = "'sáng sủa' = M/V/Đ (meta.do_sang_3_muc)";
  const checkers: Record<string, (c: string) => Hit> = {
    '19.1.1': (c) => (sang(c, 'Thiên Tướng') && anyIn(giapCung(c), 'Thiên Lương')
      ? { ly_do: `Thiên Tướng (${ch.bright(c, 'Thiên Tướng')}) tọa thủ ${c}; Thiên Lương ở cung giáp ${anyIn(giapCung(c), 'Thiên Lương')}. Sách chỉ ghi điều kiện 'Lương giáp cung', không nêu sao 'Tài'.`, gia_dinh: SANG_NOTE } : null),
    '19.1.2': (c) => (anyIn(R.tamHop(c), 'Thiên Phủ') && anyIn(R.tamHop(c), 'Thiên Tướng')
      ? { ly_do: `Cung Thân ${c}: Thiên Phủ ở ${anyIn(R.tamHop(c), 'Thiên Phủ')}, Thiên Tướng ở ${anyIn(R.tamHop(c), 'Thiên Tướng')} — cả hai ở cung tam hợp.` } : null),
    '19.1.3': (c) => (c === 'Ngọ' && ch.has(c, 'Thái Dương') ? { ly_do: 'Thái Dương tọa thủ tại Ngọ.' } : null),
    '19.1.4': (c) => {
      const base = (c === 'Sửu' && ch.has(c, 'Tham Lang') && ch.has(c, 'Vũ Khúc')) || (c === 'Mùi' && ch.has(c, 'Thiên Phủ'));
      return base && giapPair(c, has('Thái Dương'), has('Thái Âm')) ? { ly_do: `Tại ${c}, Nhật Nguyệt giáp ${giapCung(c).join('/')}.` } : null;
    },
    '19.1.5': (c) => ((c === 'Sửu' || c === 'Mùi') && ch.has(R.xung[c], 'Thái Dương') && ch.has(R.xung[c], 'Thái Âm')
      ? { ly_do: `Nhật Nguyệt đồng cung tại ${R.xung[c]} xung chiếu ${c}.` } : null),
    '19.1.6': (c) => (ch.has(c, 'Vũ Khúc') && giapCung(c).some(isLoc)
      ? { ly_do: `Vũ Khúc tọa thủ ${c}; Lộc ở cung giáp ${giapCung(c).filter(isLoc).join(',')}.`, gia_dinh: 'Điều kiện in trong sách tự mâu thuẫn; đọc là Vũ tọa thủ + Lộc giáp.' } : null),
    '19.2.1': (c) => (sang(c, 'Tử Vi') && giapPair(c, has('Tả Phù'), has('Hữu Bật')) && giapPair(c, has('Thiếu Dương'), has('Thiếu Âm'))
      ? { ly_do: `Tử Vi tọa thủ ${c}, Tả Hữu và Thiếu Dương Thiếu Âm giáp.`, gia_dinh: SANG_NOTE } : null),
    '19.2.2': (c) => {
      if (sang(c, 'Tử Vi') && anyIn(chieu(c), 'Thiên Phủ')) return { ly_do: `Tử Vi (${ch.bright(c, 'Tử Vi')}) tọa thủ, Thiên Phủ chiếu từ ${anyIn(chieu(c), 'Thiên Phủ')}.`, gia_dinh: SANG_NOTE };
      if (sang(c, 'Thiên Phủ') && anyIn(chieu(c), 'Tử Vi')) return { ly_do: `Thiên Phủ (${ch.bright(c, 'Thiên Phủ')}) tọa thủ, Tử Vi chiếu từ ${anyIn(chieu(c), 'Tử Vi')}.`, gia_dinh: SANG_NOTE };
      return null;
    },
    '19.2.3': (c) => (sang(c, 'Tử Vi') && anyIn(R.tamHop(c), 'Tả Phù') && anyIn(R.tamHop(c), 'Hữu Bật')
      ? { ly_do: `Tử Vi tọa thủ ${c}, Tả Phù và Hữu Bật ở cung tam hợp.`, gia_dinh: SANG_NOTE } : null),
    '19.2.4': (c) => {
      if (!checkers['19.2.3'](c)) return null;
      const need = ['Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt', 'Long Trì', 'Phượng Các'];
      return need.every((s) => anyIn(hoi(c), s)) ? { ly_do: `Như 19.2.3 và đủ ${need.join(', ')} trong tam phương tứ chính.`, gia_dinh: SANG_NOTE } : null;
    },
    '19.2.5': (c) => {
      if (sang(c, 'Thiên Phủ') && anyIn(chieu(c), 'Thiên Tướng')) return { ly_do: `Thiên Phủ (${ch.bright(c, 'Thiên Phủ')}) tọa thủ, Thiên Tướng chiếu từ ${anyIn(chieu(c), 'Thiên Tướng')}.`, gia_dinh: SANG_NOTE };
      if (sang(c, 'Thiên Tướng') && anyIn(chieu(c), 'Thiên Phủ')) {
        const p = anyIn(chieu(c), 'Thiên Phủ')!;
        return { ly_do: `Thiên Tướng (${ch.bright(c, 'Thiên Tướng')}) tọa thủ ${c}, Thiên Phủ (${ch.bright(p, 'Thiên Phủ')}) chiếu từ ${p} (${R.viTri(c, p)}). Điều kiện 'sáng sủa' sách đặt cho sao tọa thủ; sao chiếu không bị đòi hỏi.`, gia_dinh: SANG_NOTE };
      }
      return null;
    },
    '19.2.6': (c) => (c === 'Mão' && ch.has(c, 'Vũ Khúc') ? { ly_do: 'Vũ Khúc tọa thủ Mão.' } : null),
    '19.2.7': (c) => ((c === 'Mão' || c === 'Dậu') && ch.has(c, 'Cự Môn') && ch.has(c, 'Thiên Cơ') ? { ly_do: `Cự Cơ đồng cung tại ${c}.` } : null),
    '19.2.8': (c) => ((c === 'Dần' || c === 'Thân') && ch.has(c, 'Thất Sát') && ch.has(R.xung[c], 'Tử Vi') && ch.has(R.xung[c], 'Thiên Phủ')
      ? { ly_do: `Thất Sát tại ${c}, Tử Phủ đồng cung tại ${R.xung[c]} xung chiếu.` } : null),
    '19.2.9': (c) => (qt.ngu_hanh.nhom_chi.tu_mo.includes(c) && ch.has(c, 'Tham Lang') && ch.has(c, 'Hỏa Tinh') ? { ly_do: `Tham Hỏa đồng cung tại ${c} (Tứ Mộ).` } : null),
    '19.2.10': (c) => (c === 'Mão' && ch.has(c, 'Thái Dương') ? { ly_do: 'Thái Dương tọa thủ Mão.' } : null),
    '19.2.11': (c) => (c === 'Hợi' && ch.has(c, 'Thái Âm') ? { ly_do: 'Thái Âm tọa thủ Hợi.' } : null),
    '19.2.13': (c) => (c === 'Tý' && ch.has(c, 'Thái Âm') ? { ly_do: 'Thái Âm tọa thủ Tý.' } : null),
    '19.2.14': (c) => ((c === 'Sửu' && ch.has('Tý', 'Thái Dương') && ch.has('Hợi', 'Thái Âm')) || (c === 'Mùi' && ch.has('Sửu', 'Thái Dương') && ch.has('Sửu', 'Thái Âm'))
      ? { ly_do: `Vị trí Nhật Nguyệt khớp chữ in cho cung ${c}.` } : null),
    '19.2.15': (c) => ((c === 'Sửu' && ch.has('Tý', 'Thái Dương') && ch.has('Hợi', 'Thái Âm')) || (c === 'Mùi' && ch.has('Mão', 'Thái Dương') && ch.has('Hợi', 'Thái Âm'))
      ? { ly_do: `Vị trí Nhật Nguyệt khớp chữ in cho cung ${c}.` } : null),
    '19.2.16': (c) => checkers['19.1.4'](c),
    '19.2.17': (c) => (sang(c, 'Thiên Tướng') && giapPair(c, isLoc, has('Thiên Mã')) ? { ly_do: `Thiên Tướng tọa thủ ${c}, Lộc và Mã giáp.`, gia_dinh: SANG_NOTE } : null),
    '19.2.18': (c) => (ch.has(c, 'Thiên Tướng') && giapPair(c, has('Kình Dương'), has('Liêm Trinh')) ? { ly_do: `Thiên Tướng tọa thủ ${c}, Kình Dương và Liêm Trinh giáp.` } : null),
    '19.2.19': (c) => (c === 'Ngọ' && ch.has(c, 'Kình Dương') && anyIn(R.tamHop(c), 'Thiên Hình') && anyIn(R.tamHop(c), 'Thiên Mã') ? { ly_do: 'Kình tại Ngọ, Hình và Mã ở cung tam hợp.' } : null),
    '19.2.20': (c) => (qt.ngu_hanh.nhom_chi.tu_mo.includes(c) && ch.has(c, 'Kình Dương') ? { ly_do: `Kình Dương tọa thủ ${c} (Tứ Mộ).` } : null),
    '19.2.21': (c) => {
      if (ch.has(c, 'Thiên Khôi') && anyIn(chieu(c), 'Thiên Việt')) return { ly_do: `Thiên Khôi tọa thủ ${c}, Thiên Việt chiếu từ ${anyIn(chieu(c), 'Thiên Việt')} (${R.viTri(c, anyIn(chieu(c), 'Thiên Việt')!)}).` };
      if (ch.has(c, 'Thiên Việt') && anyIn(chieu(c), 'Thiên Khôi')) return { ly_do: `Thiên Việt tọa thủ ${c}, Thiên Khôi chiếu từ ${anyIn(chieu(c), 'Thiên Khôi')} (${R.viTri(c, anyIn(chieu(c), 'Thiên Khôi')!)}).` };
      return null;
    },
    '19.2.22': (c) => {
      if (ch.has(c, 'Văn Xương') && anyIn(chieu(c), 'Văn Khúc')) return { ly_do: `Văn Xương tọa thủ ${c}, Văn Khúc chiếu từ ${anyIn(chieu(c), 'Văn Khúc')}.` };
      if (ch.has(c, 'Văn Khúc') && anyIn(chieu(c), 'Văn Xương')) return { ly_do: `Văn Khúc tọa thủ ${c}, Văn Xương chiếu từ ${anyIn(chieu(c), 'Văn Xương')}.` };
      return null;
    },
    '19.2.23': (c) => (['Hóa Khoa', 'Hóa Quyền', 'Hóa Lộc'].every((s) => anyIn(hoi(c), s))
      ? { ly_do: `Khoa @${anyIn(hoi(c), 'Hóa Khoa')}, Quyền @${anyIn(hoi(c), 'Hóa Quyền')}, Lộc @${anyIn(hoi(c), 'Hóa Lộc')} trong tam phương tứ chính.` } : null),
    '19.2.24': (c) => (ch.has(c, 'Hóa Quyền') && ch.has(c, 'Hóa Lộc') && ch.has(c, 'Tràng Sinh') ? { ly_do: `Quyền, Lộc, Tràng Sinh đồng cung ${c}.` } : null),
    '19.2.25': (c) => {
      const n = R.nhiHop[c];
      if (ch.has(c, 'Hóa Khoa') && isLoc(n)) return { ly_do: `Hóa Khoa tọa thủ ${c}, Lộc ở cung nhị hợp ${n}.` };
      if (isLoc(c) && ch.has(n, 'Hóa Khoa')) return { ly_do: `Lộc tọa thủ ${c}, Hóa Khoa ở cung nhị hợp ${n}.` };
      return null;
    },
    '19.2.26': (c) => {
      const n = R.nhiHop[c];
      if ((ch.has(c, 'Hóa Lộc') && ch.has(n, 'Lộc Tồn')) || (ch.has(c, 'Lộc Tồn') && ch.has(n, 'Hóa Lộc'))) return { ly_do: `Hóa Lộc / Lộc Tồn ở ${c} và cung nhị hợp ${n}.` };
      return null;
    },
    '19.2.27': (c) => (isLoc(c) && giapPair(c, has('Vũ Khúc'), has('Thiên Tướng')) ? { ly_do: `Lộc tọa thủ ${c}, Vũ Khúc và Thiên Tướng giáp.` } : null),
    '19.3.1': (c) => ((c === 'Dần' || c === 'Thân') && ch.has(c, 'Liêm Trinh') && ttAt(c).length ? { ly_do: `Liêm Trinh tại ${c} có ${ttAt(c).join(', ')}.` } : null),
    '19.3.2': (c) => ((c === 'Dần' || c === 'Thân') && ch.has(c, 'Phá Quân')
      ? { ly_do: `Phá Quân tại ${c}. Sát tinh trong tam phương tứ chính: ${satCount(hoi(c)).join('; ') || 'không có'}.`, gia_dinh: "'nhiều Sát tinh' không định lượng — cần xét tay." } : null),
    '19.3.3': (c) => ((moAm(c, 'Vũ Khúc') || moAm(c, 'Liêm Trinh'))
      ? { ly_do: `${moAm(c, 'Vũ Khúc') ? 'Vũ Khúc' : 'Liêm Trinh'} hãm tại ${c}. Sát tinh trong tam phương tứ chính: ${satCount(hoi(c)).join('; ') || 'không có'}.`, gia_dinh: "'mờ ám' = H; 'nhiều Sát tinh' không định lượng — cần xét tay." } : null),
    '19.3.4': (c) => {
      const pos: string[] = [];
      for (const s of ['Thái Dương', 'Thái Âm']) {
        for (const x of [c, ...chieu(c), ...giapCung(c)]) if (moAm(x, s)) pos.push(`${s} (H) @${x} (${x === c ? 'thủ' : giapCung(c).includes(x) ? 'giáp' : 'chiếu'})`);
      }
      return pos.length ? { ly_do: pos.join('; '), gia_dinh: "'mờ ám' = H (meta.do_sang_3_muc)" } : null;
    },
    '19.3.6': (c) => (isLoc(c) && (ch.has(c, 'Địa Không') || ch.has(c, 'Địa Kiếp')) ? { ly_do: `Lộc tại ${c} cùng ${['Địa Không', 'Địa Kiếp'].filter((s) => ch.has(c, s)).join(', ')}.` } : null),
    '19.3.8': (c) => (ch.has(c, 'Thiên Mã') && ttAt(c).length ? { ly_do: `Thiên Mã tại ${c} có ${ttAt(c).join(', ')}.` } : null),
    'MT.1': (c) => (ch.byChi[c].chinh_tinh.length === 0 ? { ly_do: 'Cung Mệnh không có chính tinh.' } : null),
    'MT.2': (c) => (thanChi === c ? { ly_do: 'Mệnh và Thân cùng cung.' } : null),
    'MT.3': (c) => {
      if (!thanChi) return null;
      if (tuan.includes(c) && triet.includes(thanChi)) return { ly_do: `Mệnh ${c} có Tuần, Thân ${thanChi} có Triệt.` };
      if (triet.includes(c) && tuan.includes(thanChi)) return { ly_do: `Mệnh ${c} có Triệt, Thân ${thanChi} có Tuần.` };
      return null;
    },
    'MT.4': (c) => {
      if (!thanChi) return null;
      if (ch.has(c, 'Địa Không') && ch.has(thanChi, 'Địa Kiếp')) return { ly_do: 'Địa Không thủ Mệnh, Địa Kiếp thủ Thân.' };
      if (ch.has(c, 'Địa Kiếp') && ch.has(thanChi, 'Địa Không')) return { ly_do: 'Địa Kiếp thủ Mệnh, Địa Không thủ Thân.' };
      return null;
    },
    'MA.1': (c) => (ch.has(c, 'Thiên Mã') && (c === 'Dần' || c === 'Thân') && ch.has(c, 'Tử Vi') && ch.has(c, 'Thiên Phủ') ? { ly_do: `Mã, Tử, Phủ đồng cung ${c}.` } : null),
    'MA.2': (c) => (ch.has(c, 'Thiên Mã') && hoi(c).some((x) => sang(x, 'Thái Dương')) && hoi(c).some((x) => sang(x, 'Thái Âm')) ? { ly_do: 'Mã gặp Nhật, Nguyệt sáng trong tam phương tứ chính.', gia_dinh: SANG_NOTE } : null),
    'MA.3': (c) => (ch.has(c, 'Thiên Mã') && ch.has(c, 'Lộc Tồn') ? { ly_do: `Mã và Lộc Tồn đồng cung ${c}.` } : null),
    'MA.4': (c) => (ch.has(c, 'Thiên Mã') && ch.has(R.xung[c], 'Lộc Tồn') ? { ly_do: `Mã tại ${c}, Lộc Tồn tại ${R.xung[c]} xung chiếu.` } : null),
    'MA.5': (c) => (ch.has(c, 'Thiên Mã') && (ch.has(c, 'Hỏa Tinh') || ch.has(c, 'Linh Tinh')) ? { ly_do: `Mã cùng Hỏa/Linh tại ${c}.` } : null),
    'MA.6': (c) => (ch.has(c, 'Thiên Mã') && anyIn(hoi(c), 'Thiên Khốc') && anyIn(hoi(c), 'Điếu Khách') ? { ly_do: `Mã tại ${c}; Thiên Khốc @${anyIn(hoi(c), 'Thiên Khốc')}, Điếu Khách @${anyIn(hoi(c), 'Điếu Khách')}.` } : null),
    'MA.7': (c) => (ch.has(c, 'Thiên Mã') && ch.has(c, 'Thiên Hình') ? { ly_do: `Mã và Thiên Hình đồng cung ${c}.` } : null),
    'MA.8': (c) => (ch.has(c, 'Thiên Mã') && (ch.has(c, 'Đà La') || ch.has(R.xung[c], 'Đà La')) ? { ly_do: `Mã tại ${c}, Đà La ${ch.has(c, 'Đà La') ? 'đồng cung' : `xung chiếu từ ${R.xung[c]}`}.` } : null),
    'MA.9': (c) => (ch.has(c, 'Thiên Mã') && (ch.byChi[c].trang_sinh === 'Tuyệt' || c === 'Hợi') ? { ly_do: `Mã tại ${c}${ch.byChi[c].trang_sinh === 'Tuyệt' ? ' cùng Tuyệt' : ''}.` } : null),
    'MA.10': (c) => (ch.has(c, 'Thiên Mã') && ttAt(c).length ? { ly_do: `Thiên Mã tại ${c} có ${ttAt(c).join(', ')} án ngữ.` } : null),
    'HO.1': (c) => (ch.has(c, 'Bạch Hổ') && ch.has(c, 'Tấu Thư') ? { ly_do: `Bạch Hổ, Tấu Thư đồng cung ${c}.` } : null),
    'HO.2': (c) => (ch.has(c, 'Bạch Hổ') && ch.has(c, 'Phi Liêm') ? { ly_do: `Bạch Hổ, Phi Liêm đồng cung ${c}.` } : null),
    'HI.1': (c) => (c === 'Dần' && (c === menhChi || c === thanChi) && ch.has(c, 'Thiên Hình') ? { ly_do: 'Mệnh/Thân tại Dần có Thiên Hình.' } : null),
    'KY.1': (c) => (ch.has(c, 'Hóa Kỵ') && anyIn(hoi(c), 'Đà La') && anyIn(hoi(c), 'Thiên Riêu') ? { ly_do: `Hóa Kỵ tại ${c}; Đà La @${anyIn(hoi(c), 'Đà La')}, Thiên Riêu @${anyIn(hoi(c), 'Thiên Riêu')} trong tam phương tứ chính.` } : null),
    'KY.2': (c) => ((c === 'Tỵ' || c === 'Hợi') && ch.has(c, 'Hóa Kỵ') && ch.has(c, 'Liêm Trinh') && ch.has(c, 'Tham Lang') ? { ly_do: `Kỵ, Liêm, Tham đồng cung ${c}.` } : null),
    'KY.3': (c) => ((c === 'Sửu' || c === 'Mùi') && ch.has(c, 'Hóa Kỵ') && ch.has(c, 'Thái Dương') && ch.has(c, 'Thái Âm') ? { ly_do: `Kỵ, Nhật, Nguyệt đồng cung ${c}.` } : null),
    'TV.1': (c) => (ch.has(c, 'Tử Vi') && ch.has(c, 'Thất Sát') ? { ly_do: `Tử Vi, Thất Sát đồng cung ${c}.` } : null),
  };
  const cachList = qt.cach_cuc.danh_sach as any[];
  for (const k of cachList) {
    if (k.kiem_tra !== 'khong' && k.kiem_tra !== 'thu-cong' && !checkers[k.id]) throw new Error(`Thiếu bộ kiểm cho cách ${k.id}`);
  }
  const cungChucNang = (chi: string): string[] => [ch.byChi[chi].ten, ...(chi === thanChi ? ['Thân'] : [])];
  const cachTai = (chi: string) => {
    const out: any[] = [];
    const tay: any[] = [];
    for (const k of cachList) {
      const ap: string[] = k.cung_ap_dung ?? [];
      if (ap.length && !cungChucNang(chi).some((x) => ap.includes(x))) continue;
      if (k.kiem_tra === 'khong') continue;
      if (k.kiem_tra === 'thu-cong') {
        tay.push({ id: k.id, ten: k.ten, nguon: k.nguon, du_kien: `Sát tinh trong tam phương tứ chính: ${satCount(hoi(chi)).join('; ') || 'không có'}`, ghi_chu: k.ghi_chu });
        continue;
      }
      looseB = false;
      const hit = checkers[k.id](chi);
      if (!hit) {
        looseB = true;
        const hitB = checkers[k.id](chi);
        looseB = false;
        if (hitB) tay.push({ id: k.id, ten: k.ten, nguon: k.nguon, du_kien: hitB.ly_do, ly_do_xet_tay: "Chỉ thỏa điều kiện khi tính sao mức B (bình hòa); sách chỉ nói 'sáng sủa'/'mờ ám' → cần xét tay (meta.do_sang_3_muc)." });
        continue;
      }
      if (k.kiem_tra === 'ban-tu-dong') {
        tay.push({ id: k.id, ten: k.ten, nguon: k.nguon, du_kien: hit.ly_do, ly_do_xet_tay: k.ghi_chu ?? "'nhiều Sát tinh' không định lượng — cần xét tay." });
        continue;
      }
      if (hit) out.push({ ...(k.do_tin_cay ? { do_tin_cay: k.do_tin_cay, ly_do_tin_cay: k.ly_do, khong_dung_lam_can_cu_chinh: k.khong_dung_lam_can_cu_chinh === true } : {}), id: k.id, ten: k.ten, loai: k.loai, nguon: k.nguon, ly_do: hit.ly_do, ...(hit.gia_dinh ? { gia_dinh: hit.gia_dinh } : {}), ...(k.ghi_chu ? { ghi_chu_sach: k.ghi_chu } : {}) });
    }
    return { out, tay };
  };

  // ── giáp ──
  const capGiap = qt.quan_he_cung.giap.cap_sao as any[];
  const giapInfo = (chi: string) => {
    const [l, r] = giapCung(chi);
    const list = (c: string) => ch.byChi[c].sao.filter((s) => s.nhom !== 'trang_sinh').map((s) => s.ten);
    const cap: any[] = [];
    for (const g of capGiap) {
      const [a, b] = g.cap as string[];
      const fa = a === 'Lộc' ? isLoc : has(a);
      if (giapPair(chi, fa, has(b))) cap.push({ cap: `${a} – ${b}`, trai: `${l}: ${fa(l) ? a : b}`, phai: `${r}: ${fa(l) ? b : a}`, nguon: g.nguon, ...(g.nguon_loai ? { nguon_loai: g.nguon_loai } : {}) });
    }
    return {
      cung_ke: [{ dia_chi: l, ten: ch.byChi[l].ten, sao: list(l) }, { dia_chi: r, ten: ch.byChi[r].ten, sao: list(r) }],
      cap_sao_giap: cap,
      nguon: qt.quan_he_cung.giap.nguon,
      nguon_loai: qt.quan_he_cung.giap.nguon_loai,
    };
  };

  // ── tam phương tứ chính ──
  const tptc = (chi: string) => {
    const cungs = hoi(chi);
    const pick = (pred: (s: any) => boolean) => cungs.flatMap((c) => ch.byChi[c].sao.filter(pred).map((s) => ({ sao: s.ten, ...(s.do_sang ? { do_sang: s.do_sang } : {}), o: `${c} (${ch.byChi[c].ten})` })));
    return {
      cac_cung: cungs.map((c, i) => `${c} (${ch.byChi[c].ten})${i === 0 ? ' — bản cung' : R.xung[chi] === c ? ' — xung chiếu' : ' — tam hợp'}`),
      chinh_tinh: pick((s) => s.nhom === 'chinh_tinh'),
      cat_tinh: pick((s) => s.nhom === 'cat_tinh'),
      sat_tinh: pick((s) => s.nhom === 'sat_tinh'),
      tu_hoa: pick((s) => s.nhom === 'tu_hoa'),
      luc_bai: pick((s) => lucBai.includes(s.ten)),
      nguon: qt.quan_he_cung.tom_tat.nguon,
    };
  };

  // ── vận hạn ──
  const nx = parseNamXem(info.khac.nam_xem);
  const namSinhAm = Number(String(info.ngay_sinh_am).split('/').pop());
  const tuoi = nx.nam - namSinhAm + 1;
  if (nx.tuoi_ghi !== null && nx.tuoi_ghi !== tuoi) canhBao.push(`Tuổi ghi trên lá số (${nx.tuoi_ghi}) khác tuổi tính (${tuoi}).`);
  // kiểm đại hạn ghi trên lá số theo 10.1
  const cucSo = Number(({ 'Thủy': 2, 'Mộc': 3, 'Kim': 4, 'Thổ': 5, 'Hỏa': 6 } as any)[String(info.cuc).split(/\s+/)[0]]);
  for (let k = 0; k < 12; k++) {
    const c = add(menhChi, tn.chieu * k);
    const expect = cucSo + 10 * k;
    if (ch.byChi[c].dai_van !== expect) canhBao.push(`Đại hạn cung ${c} ghi ${ch.byChi[c].dai_van}, theo 10.1 phải là ${expect}.`);
  }
  const daiVanChi = CHI.find((c) => ch.byChi[c].dai_van <= tuoi && tuoi < ch.byChi[c].dai_van + 10)!;
  const a0 = ch.byChi[daiVanChi].dai_van;
  const X = R.xung[daiVanChi];
  // 10.2: năm đầu ở gốc, năm 2 ở xung chiếu, năm 3 lệch 1 cung (DN/ÂN: lùi; ÂN/DN: tiến), năm 4 về xung chiếu, sau đó đi theo chiều đại hạn
  const luuDaiHan = luuDaiHanChi(daiVanChi, a0, tuoi, tn.chieu, (c) => R.xung[c]);
  // 10.3 tiểu hạn
  const khoi = Object.entries(qt.van_han.tieu_han.khoi as Record<string, string>).find(([g]) => g.split('-').includes(namChi))![1];
  const tieuHan = tieuHanChi(khoi, namChi, nx.chi, tn.gioi);

  // sao lưu theo sách (p3-04)
  const luuTT = nx.chi;
  const luuTang = add(luuTT, 2);
  const luuHo = R.xung[luuTang];
  const luuKhoc = add('Ngọ', -idx(nx.chi));
  const luuHu = add('Ngọ', idx(nx.chi));
  const luuLoc = qt.an_sao.loc_ton.bang[nx.can];
  const luuKinh = add(luuLoc, 1);
  const luuDa = add(luuLoc, -1);
  const luuMa = Object.entries(qt.van_han.sao_luu.thien_ma.bang as Record<string, string>).find(([g]) => g.split('-').includes(nx.chi))![1];
  const saoLuuSach: Record<string, string> = {
    'Thái Tuế': luuTT, 'Tang Môn': luuTang, 'Bạch Hổ': luuHo, 'Thiên Khốc': luuKhoc, 'Thiên Hư': luuHu,
    'Lộc Tồn': luuLoc, 'Kình Dương': luuKinh, 'Đà La': luuDa, 'Thiên Mã': luuMa,
  };
  const saoLuuLaSo: Record<string, string[]> = {};
  for (const c of CHI) for (const s of ch.byChi[c].sao_luu) (saoLuuLaSo[s] ??= []).push(c);
  const doiChieuLuu = Object.entries(saoLuuSach).map(([s, c]) => {
    const tren = saoLuuLaSo[s] ?? [];
    const kq = tren.length === 0 ? 'lá số không ghi' : tren.includes(c) && tren.length === 1 ? 'khớp' : 'lệch';
    if (kq !== 'khớp') canhBao.push(`Lưu ${s}: sách → ${c}; lá số → ${tren.join(', ') || 'không ghi'} (${kq}).`);
    return { sao: `L.${s}`, theo_sach: c, tren_la_so: tren, ket_qua: kq };
  });
  const ngoaiSach = Object.entries(saoLuuLaSo).filter(([s]) => !(s in saoLuuSach)).map(([s, cs]) => ({ sao: `L.${s}`, tren_la_so: cs }));
  const luuTuHoa = ngoaiSach.filter((x) => x.sao.startsWith('L.Hóa'));
  // đối chiếu Lưu Tứ Hóa với bảng 8.23 theo can năm xem (chỉ để ghi nhận, sách không có quy tắc lưu)
  const tuHoaBang = qt.an_sao.tu_hoa.bang[nx.can] as string[];
  const luuTuHoaGhiChu = luuTuHoa.map((x) => {
    const i = (qt.an_sao.tu_hoa.thu_tu as string[]).indexOf(x.sao.slice(2));
    const sao = tuHoaBang[i];
    const at = ch.findStar(sao);
    return { ...x, bang_8_23_can_nam_xem: `${nx.can}: ${x.sao.slice(2)} → ${sao} (đang ở ${at.join(', ') || '?'})`, trung_vi_tri: at.length === 1 && x.tren_la_so.includes(at[0]) };
  });

  const moc = [
    { ten: 'gốc đại hạn', chi: daiVanChi },
    { ten: 'lưu đại hạn', chi: luuDaiHan },
    { ten: 'tiểu hạn', chi: tieuHan },
    { ten: 'Mệnh', chi: menhChi },
    ...(thanChi ? [{ ten: 'Thân', chi: thanChi }] : []),
  ];
  const viTriSo = (chi: string) => Object.fromEntries(moc.map((m) => [m.ten, R.viTri(chi, m.chi)]));
  const luuViTri = [
    ...Object.entries(saoLuuSach).map(([s, c]) => ({ sao: `L.${s}`, o: `${c} (${ch.byChi[c].ten})`, nguon_vi_tri: 'sách (p3-04)', so_voi: viTriSo(c) })),
    ...ngoaiSach.map((x) => ({ sao: x.sao, o: x.tren_la_so.map((c) => `${c} (${ch.byChi[c].ten})`).join(', '), nguon_vi_tri: 'lá số (sách không có cách an)', so_voi: viTriSo(x.tren_la_so[0]) })),
  ];

  // trùng sao gốc theo các cặp sách lưu ý
  const trungGoc: any[] = [];
  const trungPairs: [string, string][] = [['Tang Môn', 'Tang Môn'], ['Bạch Hổ', 'Bạch Hổ'], ['Thiên Khốc', 'Thiên Khốc'], ['Thiên Hư', 'Thiên Hư'], ['Kình Dương', 'Kình Dương'], ['Đà La', 'Đà La'], ['Kình Dương', 'Thất Sát'], ['Đà La', 'Thất Sát'], ['Thiên Mã', 'Thiên Mã'], ['Thiên Mã', 'Lộc Tồn'], ['Thiên Mã', 'L.Lộc Tồn'], ['Lộc Tồn', 'Lộc Tồn'], ['Lộc Tồn', 'Thiên Mã']];
  for (const [l, g] of trungPairs) {
    const c = saoLuuSach[l];
    const hit = g.startsWith('L.') ? saoLuuSach[g.slice(2)] === c : ch.has(c, g);
    if (hit) trungGoc.push({ cap: `L.${l} gặp ${g.startsWith('L.') ? g : g + ' (gốc)'} đồng cung`, o: `${c} (${ch.byChi[c].ten})`, nguon: qt.van_han.sao_luu.trung_sao_goc.nguon });
  }

  const banMenhCungHan = qt.van_han.ban_menh_cung_han.bang[banMenhHanh];
  const hxBang = qt.van_han.nam_han_nam_xung.bang[namChi] ?? { han: [], xung: [] };
  const napAm = qt.ngu_hanh.nap_am.bang as Record<string, string[]>;
  const napAmCua = (cc: string) => Object.entries(napAm).find(([, v]) => v.includes(cc))?.[0] ?? null;
  const napTuoi = napAmCua(`${namCan} ${namChi}`);
  const napNam = napAmCua(`${nx.can} ${nx.chi}`);
  if (napTuoi && napTuoi !== banMenhHanh) canhBao.push(`Bản Mệnh trên lá số (${banMenhHanh}) khác bảng nạp âm 2. TÌM BẢN MỆNH (${napTuoi}).`);
  const canHanh = (c: string) => qt.ngu_hanh.can.bang[c][1];

  const menhChinh = ch.byChi[menhChi].chinh_tinh.map((x) => x.sao);
  const hanCung = (chi: string, vai: string) => {
    const cung = ch.byChi[chi];
    const chinh = cung.chinh_tinh.length ? cung.chinh_tinh : ch.byChi[R.xung[chi]].chinh_tinh.map((x) => ({ ...x, muon: true }));
    return {
      vai,
      cung: `${chi} (${cung.ten})`,
      chinh_tinh: chinh.map((x: any) => `${x.sao} (${x.do_sang})${x.muon ? ' — mượn từ đối cung' : ''}`),
      sinh_khac: {
        cung_va_ban_menh: NH.rel(cungHanh[chi][1], banMenhHanh, 'cung hạn', 'Bản Mệnh'),
        cung_va_chinh_tinh: chinh.map((x: any) => `${x.sao}: ${NH.rel(cungHanh[chi][1], chinhHanh[x.sao].hanh, 'cung hạn', 'chính tinh')}`),
        chinh_tinh_va_ban_menh: chinh.map((x: any) => `${x.sao}: ${NH.rel(chinhHanh[x.sao].hanh, banMenhHanh, 'chính tinh', 'Bản Mệnh')}`),
        nguon: qt.van_han.quan_sat.nguon,
      },
      nhom_chinh_tinh: {
        menh: [...new Set(menhChinh.map(nhomCua))],
        han: [...new Set(chinh.map((x: any) => nhomCua(x.sao)))],
        nguon: qt.van_han.nhom_sao_han.nguon,
      },
      tuan_triet: ttAt(chi),
      sao_luu_trong_cung: Object.entries(saoLuuSach).filter(([, c]) => c === chi).map(([s]) => `L.${s}`)
        .concat(ngoaiSach.filter((x) => x.tren_la_so.includes(chi)).map((x) => x.sao)),
    };
  };

  const vanHan = {
    nam_xem: { can_chi: `${nx.can} ${nx.chi}`, nam: nx.nam, tuoi_am: tuoi, gioi_am_duong: info.am_duong, chieu_dai_han: tn.chieu === 1 ? 'thuận' : 'nghịch' },
    dai_han_hien_hanh: { ...hanCung(daiVanChi, 'gốc đại hạn 10 năm'), tu_tuoi: a0, den_tuoi: a0 + 9, nguon: qt.van_han.dai_han.nguon },
    luu_dai_han: { ...hanCung(luuDaiHan, 'lưu đại hạn 1 năm'), cach_tinh: `gốc ${daiVanChi} ${a0} tuổi → xung ${X} ${a0 + 1} → ${add(X, -tn.chieu)} ${a0 + 2} → ${X} ${a0 + 3} → ...; ${tuoi} tuổi ở ${luuDaiHan}`, nguon: qt.van_han.luu_dai_han.nguon },
    tieu_han: { ...hanCung(tieuHan, 'lưu niên tiểu hạn'), cach_tinh: `năm ${namChi} khởi tại ${khoi}, ${tn.gioi === 'Nam' ? 'nam đi thuận' : 'nữ đi nghịch'}, năm ${nx.chi} ở ${tieuHan}`, nguon: qt.van_han.tieu_han.nguon },
    sao_luu_doi_chieu: doiChieuLuu,
    sao_luu_vi_tri: luuViTri,
    sao_luu_trung_sao_goc: trungGoc,
    luu_tu_hoa: {
      co_quy_tac_trong_sach: false,
      nguon: qt.van_han.luu_tu_hoa.nguon,
      ghi_chu: qt.van_han.luu_tu_hoa.ghi_chu,
      tren_la_so: luuTuHoaGhiChu,
    },
    kiem_tra_bang: {
      ban_menh_cung_han: { ban_menh: banMenhHanh, cung_sach_neu: banMenhCungHan, tieu_han: tieuHan, trung: banMenhCungHan === tieuHan, nguon: qt.van_han.ban_menh_cung_han.nguon },
      nam_han_nam_xung: { tuoi_chi: namChi, nam_han: hxBang.han, nam_xung: hxBang.xung, nam_xem_chi: nx.chi, la_nam_han: hxBang.han.includes(nx.chi), la_nam_xung: hxBang.xung.includes(nx.chi), ...(hxBang.ghi_chu ? { ghi_chu_sach: hxBang.ghi_chu } : {}), nguon: qt.van_han.nam_han_nam_xung.nguon },
      nam_pha: { tuoi_chi: namChi, chi_pha: R.lucPha[namChi], nam_xem_chi: nx.chi, la_nam_pha: R.lucPha[namChi] === nx.chi, nguon: qt.quan_he_cung.luc_pha.nguon, nguon_loai: 'bo-tro' },
      can_nam_han: { can_tuoi: `${namCan} (${canHanh(namCan)})`, can_nam: `${nx.can} (${canHanh(nx.can)})`, quan_he_nhin_tu_tuoi: NH.huong(canHanh(namCan), canHanh(nx.can)), nguon: qt.van_han.can_nam_han.nguon, nguon_loai: 'bo-tro' },
      nap_am_nam_han: { tuoi: `${namCan} ${namChi} (${napTuoi})`, nam: `${nx.can} ${nx.chi} (${napNam})`, quan_he_nhin_tu_tuoi: napTuoi && napNam ? NH.huong(napTuoi, napNam) : null, nguon: qt.van_han.nap_am_nam_han.nguon, nguon_loai: 'bo-tro' },
    },
  };

  // ── từng cung ──
  const tamHopHanh = qt.ngu_hanh.hanh_tam_hop.bang as Record<string, string>;
  const hanhTH = (chi: string) => tamHopHanh[R.tamHopGroup(chi).join('-')] ?? tamHopHanh[Object.keys(tamHopHanh).find((k) => k.split('-').includes(chi))!];
  const hanTags = (chi: string) => [
    ...(chi === daiVanChi ? [`gốc đại hạn ${a0}–${a0 + 9}`] : []),
    ...(chi === luuDaiHan ? [`lưu đại hạn ${nx.nam}`] : []),
    ...(chi === tieuHan ? [`tiểu hạn ${nx.nam}`] : []),
  ];

  const cungOut = CHI.map((chi) => {
    const c = ch.byChi[chi];
    const xung = R.xung[chi];
    const vo = c.chinh_tinh.length === 0;
    const cachs = cachTai(chi);
    const [ad, hanh] = cungHanh[chi];
    return {
      cung: c.ten,
      dia_chi: chi,
      ...(chi === thanChi ? { than: true } : {}),
      dai_han: `${c.dai_van}–${c.dai_van + 9}`,
      chinh_tinh: c.chinh_tinh.map((x) => `${x.sao} (${x.do_sang})`),
      quan_he: {
        doi_cung: `${xung} (${ch.byChi[xung].ten})`,
        tam_hop: R.tamHop(chi).map((x) => `${x} (${ch.byChi[x].ten})`),
        nhi_hop: `${R.nhiHop[chi]} (${ch.byChi[R.nhiHop[chi]].ten})`,
        luc_hai: `${R.lucHai[chi]} (${ch.byChi[R.lucHai[chi]].ten})`,
        nguon: {
          doi_cung: qt.quan_he_cung.xung_chieu.nguon,
          tam_hop: qt.quan_he_cung.tam_hop.nguon,
          nhi_hop: qt.quan_he_cung.nhi_hop.nguon,
          luc_hai: 'mac-dinh',
        },
      },
      giap: giapInfo(chi),
      tam_phuong_tu_chinh: tptc(chi),
      tuan_triet: {
        an_ngu: ttAt(chi),
        ...(trietDam && triet.includes(chi) ? { triet_dam: trietDam === chi, ghi_chu_triet_dam: `can năm ${namCan} (${canAD}) → Triệt đậm ở cung ${canAD}: ${trietDam}`, nguon_triet_dam: 'bai/33-tuan-triet-co-loi-ich-gi-cho-menh-co-chinh-dieu.md > Tuần Triệt có lợi ích gì cho mệnh có chính diệu', nguon_loai: 'bo-tro' } : {}),
        trong_tam_phuong: hoi(chi).filter((x) => x !== chi && ttAt(x).length).map((x) => `${ttAt(x).join(', ')} @${x} (${ch.byChi[x].ten})`),
        ...(hoi(chi).some((x) => x !== chi && ttAt(x).length) ? { anh_huong_qua_cung_chieu: 'cần xét tay — sách không nói (quy-tac.yaml > tuan_triet.khong_co)' } : {}),
        nguon: nguonTT,
      },
      ngu_hanh: {
        cung: `${ad} ${hanh}`,
        ban_menh: banMenhHanh,
        cung_va_ban_menh: NH.rel(hanh, banMenhHanh, 'cung', 'Bản Mệnh'),
        chinh_tinh: c.chinh_tinh.map((x) => ({
          sao: x.sao,
          hanh: `${chinhHanh[x.sao].am_duong} ${chinhHanh[x.sao].hanh}`,
          voi_cung: NH.rel(hanh, chinhHanh[x.sao].hanh, 'cung', 'chính tinh'),
          voi_ban_menh: NH.rel(chinhHanh[x.sao].hanh, banMenhHanh, 'chính tinh', 'Bản Mệnh'),
        })),
        hanh_tam_hop: hanhTH(chi),
        nhi_hop_nhin_tu_cung: NH.huong(hanhTH(chi), hanhTH(R.nhiHop[chi])),
        xung_nhin_tu_cung: NH.huong(hanhTH(chi), hanhTH(xung)),
        nguon: { cung: qt.ngu_hanh.cung.nguon, sao: qt.ngu_hanh.sao.nguon, sinh_khac: qt.ngu_hanh.tuong_sinh.nguon, tam_hop_nhi_hop_xung: qt.ngu_hanh.hanh_tam_hop.nguon, nguon_loai_tam_hop_nhi_hop_xung: 'bo-tro' },
      },
      vo_chinh_dieu: vo
        ? { la: true, muon_tu_doi_cung: ch.byChi[xung].chinh_tinh.map((x) => `${x.sao} (${x.do_sang}) @${xung}`), nguon: 'chuong/p2-01-1-nhung-dieu-phai-chu-y-truoc-khi-luan-doan.md > 1.6. Chính tinh cung Mệnh' }
        : { la: false },
      sao_luu_trong_cung: Object.entries(saoLuuSach).filter(([, x]) => x === chi).map(([s]) => `L.${s}`)
        .concat(ngoaiSach.filter((x) => x.tren_la_so.includes(chi)).map((x) => x.sao)),
      van_han_tai_cung: hanTags(chi),
      cach_cuc_nghi_van: cachs.out,
      ...(cachs.tay.length ? { cach_cuc_can_xet_tay: cachs.tay } : {}),
    };
  });

  // ── tổng ──
  const menhCung = ch.byChi[menhChi];
  const tongQuat = {
    ban_menh: `${info.ban_menh} (${banMenhHanh})`,
    cuc: info.cuc,
    ban_menh_va_cuc: NH.rel(banMenhHanh, String(info.cuc).split(/\s+/)[0], 'Bản Mệnh', 'Cục'),
    nguon_ban_menh_va_cuc: qt.ngu_hanh.quy_tac.find((x: any) => x.id === 'ban-menh-cuc').nguon,
    nam_sinh_va_cung_menh: {
      nam: `${namCan} (${canAD})`, cung_menh: `${menhChi} (${cungHanh[menhChi][0]})`,
      cung_am_duong_voi_nam: canAD === cungHanh[menhChi][0] ? 'cùng âm dương' : 'khác âm dương',
      nguon: qt.ngu_hanh.quy_tac.find((x: any) => x.id === 'nam-sinh-cung-menh').nguon,
    },
    menh: `${menhChi} (${menhCung.chinh_tinh.map((x) => x.sao).join(', ') || 'vô chính diệu'})`,
    than: thanChi ? `${thanChi} (${ch.byChi[thanChi].ten}${ch.byChi[thanChi].chinh_tinh.length ? '' : ', vô chính diệu'})` : null,
    tuan: tuan.join('-'),
    triet: triet.join('-'),
  };

  return {
    _ghi_chu: [
      'File sinh tự động bởi core/scripts/quan-he.ts — không sửa tay.',
      'Chỉ có dữ kiện + nguồn. Không luận giải, không nhận định tốt/xấu.',
      "Cách cục là 'nghi vấn': khớp điều kiện vị trí theo cách chuẩn hóa trong quy-tac.yaml > cach_cuc; 'sáng sủa' = M/V/Đ là giả định.",
    ],
    tong_quat: tongQuat,
    cung: cungOut,
    van_han: vanHan,
    canh_bao: canhBao,
  };
}

function main() {
  const laSoPath = path.resolve(process.argv[2] ?? path.join(ROOT_DIR, 'la-so/h-dan/la-so.yaml'));
  const qtPath = path.join(CORE_DIR, 'quy-tac.yaml');
  const outPath = path.join(path.dirname(laSoPath), 'quan-he.yaml');
  const res = compute(loadYaml(laSoPath), loadYaml(qtPath));
  writeFileSync(outPath, `# Sinh bởi core/scripts/quan-he.ts từ ${path.relative(ROOT_DIR, laSoPath)} + core/quy-tac.yaml\n` + stringify(res, { lineWidth: 0 }));
  console.log(`Đã ghi ${path.relative(ROOT_DIR, outPath)}`);
  console.log(`Đại hạn: ${res.van_han.dai_han_hien_hanh.cung} | Lưu đại hạn: ${res.van_han.luu_dai_han.cung} | Tiểu hạn: ${res.van_han.tieu_han.cung}`);
  console.log(`Cảnh báo: ${res.canh_bao.length}`);
  for (const w of res.canh_bao) console.log(`  - ${w}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
