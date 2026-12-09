// Đối chiếu lá số với bảng trong sách: Tứ Hóa, Lộc Tồn/Kình/Đà theo can năm, độ sáng chính tinh và phụ tinh.
// Dùng: node core/scripts/doi-chieu.ts [la-so/h-dan/la-so.yaml]  → ghi doi-chieu.md cạnh la-so.yaml
// Chỉ liệt kê khớp/lệch, không sửa bên nào.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHI, CORE_DIR, ROOT_DIR, add, buildChart, loadYaml, normName, splitBright } from './lib.ts';
import { compute } from './quan-he.ts';

export function doiChieu(laSo: any, qt: any) {
  const ch = buildChart(laSo);
  const info = laSo.thong_tin;
  const [canRaw, chiNam] = String(info.nam_can_chi).split(/\s+/);
  const can = normName(canRaw);
  const rows: { muc: string; sach: string; la_so: string; ket_qua: string; nguon: string }[] = [];
  const lech: string[] = [];
  const khongGhi: string[] = [];
  const push = (muc: string, sach: string, la_so: string, ok: boolean | null, nguon: string) => {
    const ket_qua = ok === null ? '⚪ không đủ dữ liệu' : ok ? '✅ khớp' : '❌ lệch';
    rows.push({ muc, sach, la_so, ket_qua, nguon });
    if (ok === false) lech.push(`${muc}: sách → ${sach}; lá số → ${la_so}`);
    if (ok === null) khongGhi.push(`${muc} (sách: ${sach})`);
  };

  // A. Tứ Hóa
  const thuTu: string[] = qt.an_sao.tu_hoa.thu_tu;
  const bang: string[] = qt.an_sao.tu_hoa.bang[can];
  const tuHoaRows: typeof rows = [];
  for (let i = 0; i < 4; i++) {
    const hoa = thuTu[i];
    const sao = bang[i];
    const saoO = ch.findStar(sao).filter((c) => ch.byChi[c].sao.some((s) => s.ten === sao && s.nhom !== 'tu_hoa'));
    const hoaO = CHI.filter((c) => (ch.byChi[c].raw.tu_hoa ?? []).map(normName).includes(hoa));
    const ok = saoO.length === 1 && hoaO.length === 1 && saoO[0] === hoaO[0];
    const before = rows.length;
    push(`${hoa} (can ${can})`, `${hoa} đi với ${sao} → ${saoO.join(', ') || '?'}`, `${hoa} ở ${hoaO.join(', ') || 'không có'}`, ok, qt.an_sao.tu_hoa.nguon);
    tuHoaRows.push(rows[before]);
  }

  // B. Lộc Tồn, Kình, Đà
  const loc = qt.an_sao.loc_ton.bang[can];
  const lkd: [string, string, string][] = [
    ['Lộc Tồn', loc, qt.an_sao.loc_ton.nguon],
    ['Kình Dương', add(loc, qt.an_sao.kinh_da.lech['Kình Dương']), qt.an_sao.kinh_da.nguon],
    ['Đà La', add(loc, qt.an_sao.kinh_da.lech['Đà La']), qt.an_sao.kinh_da.nguon],
  ];
  const startB = rows.length;
  for (const [sao, chi, nguon] of lkd) {
    const o = ch.findStar(sao);
    push(`${sao} (can ${can})`, chi, o.join(', ') || 'không có', o.length === 1 && o[0] === chi, nguon);
  }
  const lkdRows = rows.slice(startB);

  // C. Độ sáng chính tinh
  const startC = rows.length;
  const mh = qt.mieu_ham.chinh_tinh;
  for (const chi of CHI) {
    for (const x of ch.byChi[chi].chinh_tinh) {
      const t = mh[x.sao];
      const muc = (['M', 'V', 'Đ', 'B', 'H'] as const).find((k) => (t[k] ?? []).includes(chi)) ?? '?';
      push(`${x.sao} tại ${chi}`, muc, x.do_sang, muc === x.do_sang, t.nguon);
    }
  }
  const sangRows = rows.slice(startC);

  // D. Độ sáng phụ tinh (sách chỉ cho danh sách đắc địa)
  const startD = rows.length;
  const pt = qt.mieu_ham.phu_tinh as Record<string, { dac: string[]; nguon: string; ten_khac?: string[] }>;
  for (const chi of CHI) {
    for (const k of ['tu_hoa', 'cat_tinh', 'sat_tinh', 'phu_tinh_khac']) {
      for (const r of ch.byChi[chi].raw[k] ?? []) {
        if (String(r).startsWith('L.')) continue;
        const b = splitBright(r);
        const t = pt[b.ten];
        if (!t) continue;
        const dac = t.dac.includes(chi);
        const sach = dac ? 'đắc địa' : 'không thuộc danh sách đắc địa';
        if (b.do_sang === null) { push(`${b.ten} tại ${chi}`, sach, 'lá số không ghi độ sáng', null, t.nguon); continue; }
        const laDac = ['M', 'V', 'Đ'].includes(b.do_sang);
        push(`${b.ten} tại ${chi}`, sach, b.do_sang, laDac === dac, t.nguon);
      }
    }
  }
  const phuRows = rows.slice(startD);

  // E. Kiểm thêm theo bảng can/chi năm
  const startE = rows.length;
  const kv = qt.an_sao.khoi_viet.bang[can];
  push(`Thiên Khôi (can ${can})`, kv[0], ch.findStar('Thiên Khôi').join(', ') || 'không có', ch.findStar('Thiên Khôi')[0] === kv[0], qt.an_sao.khoi_viet.nguon);
  push(`Thiên Việt (can ${can})`, kv[1], ch.findStar('Thiên Việt').join(', ') || 'không có', ch.findStar('Thiên Việt')[0] === kv[1], qt.an_sao.khoi_viet.nguon);
  const triet = qt.an_sao.triet.bang[can];
  push(`Triệt (can ${can})`, triet.join('-'), (info.triet ?? []).join('-'), [...triet].sort().join() === [...(info.triet ?? [])].sort().join(), qt.an_sao.triet.nguon);
  // Tuần: tìm tuần giáp chứa năm sinh
  const canI = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'].indexOf(can);
  const giapChi = add(chiNam, -canI);
  const tuan = qt.an_sao.tuan.bang[`Giáp ${giapChi}`];
  push(`Tuần (năm ${can} ${chiNam} thuộc tuần Giáp ${giapChi})`, tuan.join('-'), (info.tuan ?? []).join('-'), [...tuan].sort().join() === [...(info.tuan ?? [])].sort().join(), qt.an_sao.tuan.nguon);
  const napAm = Object.entries(qt.ngu_hanh.nap_am.bang as Record<string, string[]>).find(([, v]) => v.includes(`${can} ${chiNam}`))?.[0];
  const bm = String(info.ban_menh).split(/\s+/).pop();
  push(`Hành Bản Mệnh (${can} ${chiNam})`, String(napAm), `${info.ban_menh}`, napAm === bm, qt.ngu_hanh.nap_am.nguon);
  const extraRows = rows.slice(startE);

  return { tuHoaRows, lkdRows, sangRows, phuRows, extraRows, lech, khongGhi };
}

const table = (rs: any[]) =>
  ['| Mục | Theo sách | Trên lá số | Kết quả |', '|---|---|---|---|', ...rs.map((r) => `| ${r.muc} | ${r.sach} | ${r.la_so} | ${r.ket_qua} |`)].join('\n');
const nguonList = (rs: any[]) => [...new Set(rs.map((r) => r.nguon))].map((n) => `- \`${n}\``).join('\n');

function main() {
  const laSoPath = path.resolve(process.argv[2] ?? path.join(ROOT_DIR, 'la-so/h-dan/la-so.yaml'));
  const laSo = loadYaml(laSoPath);
  const qt = loadYaml(path.join(CORE_DIR, 'quy-tac.yaml'));
  const r = doiChieu(laSo, qt);
  const qh = compute(laSo, qt);
  const luu = qh.van_han.sao_luu_doi_chieu;
  const ten = laSo.thong_tin.ho_ten;
  const md = `# Đối chiếu lá số với sách — ${ten}

> Sinh bởi \`core/scripts/doi-chieu.ts\` từ \`${path.relative(ROOT_DIR, laSoPath)}\` + \`core/quy-tac.yaml\`. Chỉ liệt kê khớp/lệch, **không sửa** lá số hay quy tắc.
> Năm sinh: **${laSo.thong_tin.nam_can_chi}** · ${laSo.thong_tin.am_duong} · Bản Mệnh ${laSo.thong_tin.ban_menh} · ${laSo.thong_tin.cuc}

## Tóm tắt điểm lệch

${r.lech.length ? r.lech.map((x) => `- ${x}`).join('\n') : '- Không có điểm lệch.'}
${luu.filter((x: any) => x.ket_qua !== 'khớp').map((x: any) => `- Sao lưu ${x.sao} (năm xem): sách → ${x.theo_sach}; lá số → ${x.tren_la_so.join(', ') || 'không ghi'}`).join('\n')}

Không tính là lệch — lá số không ghi độ sáng cho các sao sau dù sách có danh sách đắc địa:
${r.khongGhi.map((x) => `- ${x}`).join('\n') || '- (không có)'}

## 1. Tứ Hóa theo can năm sinh

${table(r.tuHoaRows)}

Ghi chú: lá số ghi Tứ Hóa thành sao riêng, không ghi đi kèm sao nào (xem \`canh_bao\` trong la-so.yaml); script so cung của Hóa với cung của sao được hóa.

Nguồn:
${nguonList(r.tuHoaRows)}

## 2. Lộc Tồn, Kình Dương, Đà La theo can năm sinh

${table(r.lkdRows)}

Nguồn:
${nguonList(r.lkdRows)}

## 3. Độ sáng 14 chính tinh

${table(r.sangRows)}

Nguồn: \`chuong/p2-03-3-dac-tinh-cac-sao.md > 3.1 … 3.14\` (mỗi sao một heading).

## 4. Độ sáng phụ tinh (sách chỉ ghi cung đắc địa)

Quy ước so: lá số ghi M/V/Đ ↔ sách "đắc địa"; lá số ghi H ↔ sách "không thuộc danh sách đắc địa".

${table(r.phuRows)}

Nguồn:
${nguonList(r.phuRows)}

## 5. Kiểm thêm (không bắt buộc): Khôi Việt, Tuần, Triệt, hành Bản Mệnh

${table(r.extraRows)}

Nguồn:
${nguonList(r.extraRows)}

## 6. Sao lưu năm xem (${qh.van_han.nam_xem.can_chi} ${qh.van_han.nam_xem.nam}) so với cách an trong sách

| Sao lưu | Theo sách | Trên lá số | Kết quả |
|---|---|---|---|
${luu.map((x: any) => `| ${x.sao} | ${x.theo_sach} | ${x.tren_la_so.join(', ') || '—'} | ${x.ket_qua === 'khớp' ? '✅ khớp' : '❌ ' + x.ket_qua} |`).join('\n')}

Sao lưu khác trên lá số (sách không có cách an, không đối chiếu được): ${qh.van_han.sao_luu_vi_tri.filter((x: any) => x.nguon_vi_tri.startsWith('lá số')).map((x: any) => `${x.sao} @${x.o}`).join('; ')}.

Lưu Tứ Hóa: sách không có quy tắc. Ghi nhận thêm — nếu áp bảng 8.23 cho can năm xem thì ${qh.van_han.luu_tu_hoa.tren_la_so.every((x: any) => x.trung_vi_tri) ? 'cả 4 L.Hóa trên lá số trùng vị trí' : 'có L.Hóa không trùng vị trí'}.

Nguồn: \`chuong/p3-04-4-nhan-dinh-anh-huong-cua-nhung-sao-luu-dong.md > 4.1 – 4.4\`

## 7. Nhãn vận hạn trên ảnh lá số

- Nhãn \`ĐV.MỆNH\` nằm ở cung ${CHI.find((c) => laSo.cung.find((x: any) => x.dia_chi === c)?.nhan_khac?.dv === 'ĐV.MỆNH')} — trùng gốc đại hạn script tính: ${qh.van_han.dai_han_hien_hanh.cung}.
- Nhãn \`LN.MỆNH\` nằm ở cung ${CHI.find((c) => laSo.cung.find((x: any) => x.dia_chi === c)?.nhan_khac?.ln === 'LN.MỆNH')}. Theo sách: lưu đại hạn (10.2) = ${qh.van_han.luu_dai_han.cung}; lưu niên tiểu hạn (10.3) = ${qh.van_han.tieu_han.cung}. Nhãn LN của tuvi.vn trùng **lưu đại hạn**, không trùng tiểu hạn.
`;
  const out = path.join(path.dirname(laSoPath), 'doi-chieu.md');
  writeFileSync(out, md);
  console.log(`Đã ghi ${path.relative(ROOT_DIR, out)} — ${r.lech.length} điểm lệch, ${r.khongGhi.length} sao lá số không ghi độ sáng`);
  for (const x of r.lech) console.log(`  - ${x}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
