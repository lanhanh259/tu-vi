// Gói luận: mỗi cung một mục = dữ kiện tóm tắt (la-so.yaml + quan-he.yaml) + danh sách đoạn sách liên quan (file > heading).
// Không chép nguyên văn, không nhận định.
// Dùng: node core/scripts/goi-luan.ts [la-so/h-dan]   (cần chạy quan-he.ts trước)
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHI, CORE_DIR, ROOT_DIR, buildChart, loadYaml } from './lib.ts';
import { CUNG_CHUONG, buildIndex, saoTrongHeading } from './chi-muc.ts';

function main() {
  const dir = path.resolve(process.argv[2] ?? path.join(ROOT_DIR, 'la-so/h-dan'));
  const qhPath = path.join(dir, 'quan-he.yaml');
  if (!existsSync(qhPath)) throw new Error('Chưa có quan-he.yaml — chạy core/scripts/quan-he.ts trước.');
  const laSo = loadYaml(path.join(dir, 'la-so.yaml'));
  const qh = loadYaml(qhPath);
  const qt = loadYaml(path.join(CORE_DIR, 'quy-tac.yaml'));
  const ch = buildChart(laSo);
  const { sao: saoIdx, cung: cungIdx, chuDe, headings } = buildIndex();
  const headingStars = new Map(headings.map((h) => [h.ref, saoTrongHeading(h.text)]));

  const saoCua = (chi: string) => ch.byChi[chi].sao.map((s) => s.ten);
  const hoiCua = (q: any) => [q.dia_chi, ...q.tam_phuong_tu_chinh.cac_cung.slice(1).map((x: string) => x.split(' ')[0])];

  const refsCung = (q: any) => {
    const chi = q.dia_chi;
    const toaThu = new Set(saoCua(chi));
    const muon = q.vo_chinh_dieu.la ? ch.byChi[ch.chiByTen(q.cung) && qh.cung.find((x: any) => x.dia_chi === chi).quan_he.doi_cung.split(' ')[0]].chinh_tinh.map((x) => x.sao) : [];
    const hoi = new Set(hoiCua(q).flatMap(saoCua));
    const chucNang = [q.cung, ...(q.than ? ['Thân'] : [])];
    const out: { nhom: string; refs: string[] }[] = [];
    // 1. chương cung (sách chuẩn): heading có sao tọa thủ và mọi sao nêu trong heading đều có trong tam phương tứ chính
    const prefixes = [...new Set(chucNang.flatMap((c) => CUNG_CHUONG[c] ?? []))];
    const chuong: string[] = [];
    for (const h of headings.filter((x) => prefixes.some((p) => x.file.includes(p)))) {
      if (h.level === 2) { chuong.push(`${h.ref} *(toàn chương)*`); continue; }
      const st = headingStars.get(h.ref) ?? [];
      if (/Vô Chính diệu/i.test(h.text) && q.vo_chinh_dieu.la) { chuong.push(h.ref); continue; }
      if (/Tuần, Triệt/.test(h.text) && q.tuan_triet.an_ngu.length) { chuong.push(h.ref); continue; }
      if (!st.length) continue;
      const coToaThu = st.some((s) => toaThu.has(s) || muon.includes(s));
      const duTrongHoi = st.every((s) => hoi.has(s) || toaThu.has(s) || (s === 'Lộc Tồn' && hoi.has('Hóa Lộc')) || (s === 'Hóa Lộc' && hoi.has('Lộc Tồn')));
      if (coToaThu && duTrongHoi) chuong.push(h.ref + (st.some((s) => muon.includes(s)) && !st.some((s) => toaThu.has(s)) ? ' *(chính tinh mượn từ đối cung)*' : ''));
    }
    if (q.cung === 'Mệnh' || q.than) chuong.push('chuong/p2-04-4-nhan-dinh-khai-quat-ve-cung-menh-va-cung-than.md > 4.1.3. Thứ ba', 'chuong/p2-01-1-nhung-dieu-phai-chu-y-truoc-khi-luan-doan.md > 1.6. Chính tinh cung Mệnh', 'chuong/p2-01-1-nhung-dieu-phai-chu-y-truoc-khi-luan-doan.md > 1.7. Cung Mệnh - Cung Thân');
    out.push({ nhom: `Chương cung ${chucNang.join(' / ')} (sách chuẩn)`, refs: [...new Set(chuong)] });
    // 2. đặc tính sao tọa thủ (p2-03)
    const dacTinh: string[] = [];
    for (const s of [...toaThu, ...muon]) for (const r of saoIdx.get(s) ?? []) if (r.includes('p2-03-')) dacTinh.push(r + (muon.includes(s) ? ' *(mượn)*' : ''));
    out.push({ nhom: 'Đặc tính sao tọa thủ (sách chuẩn)', refs: [...new Set(dacTinh)] });
    // 3. miếu hãm + quan hệ cung
    const qhRefs = [qt.quan_he_cung.tom_tat.nguon];
    if (q.giap.cap_sao_giap.length) qhRefs.push(qt.quan_he_cung.giap.nguon + ' *(bổ trợ)*');
    if (q.tuan_triet.an_ngu.length) qhRefs.push(qt.tuan_triet.vi_tri.nguon);
    out.push({ nhom: 'Hướng chiếu / giáp / Tuần Triệt', refs: qhRefs });
    // 4. cách cục nghi vấn
    if (q.cach_cuc_nghi_van.length) out.push({ nhom: 'Cách cục nghi vấn', refs: q.cach_cuc_nghi_van.map((k: any) => `${k.nguon}  — [${k.id}]${k.do_tin_cay ? ' ⚠️ độ tin cậy thấp' : ''}`) });
    // 5. vận hạn tại cung
    if (q.van_han_tai_cung.length) {
      const vr: string[] = [];
      for (const s of [...toaThu, ...muon]) for (const r of saoIdx.get(s) ?? []) if (r.includes('p3-03-')) vr.push(r);
      vr.push(qt.van_han.quan_sat.nguon, qt.van_han.nhom_sao_han.nguon);
      if ((q.sao_luu_trong_cung ?? []).length) vr.push(qt.van_han.sao_luu.nguon);
      out.push({ nhom: 'Sao nhập hạn / vận hạn', refs: [...new Set(vr)] });
    }
    // 6. bổ trợ
    const bt: string[] = [];
    for (const s of toaThu) for (const r of saoIdx.get(s) ?? []) if (r.startsWith('bai/')) bt.push(r);
    for (const c of chucNang) for (const r of cungIdx.get(c) ?? []) if (r.startsWith('bai/')) bt.push(r);
    if (bt.length) out.push({ nhom: 'Sách bổ trợ (chỉ dùng chỗ sách chuẩn không nói)', refs: [...new Set(bt)] });
    return out;
  };

  const L: string[] = [];
  const tq = qh.tong_quat;
  L.push(`# Gói luận — ${laSo.thong_tin.ho_ten}

> Sinh bởi \`core/scripts/goi-luan.ts\` từ \`la-so.yaml\` + \`quan-he.yaml\` + \`core/chi-muc-sach.md\`. **Không có luận giải, không nhận định tốt/xấu.**
> Mỗi cung: (a) dữ kiện tóm tắt, (b) đoạn sách cần đọc dạng \`file > heading\`. \`chuong/\` = sách chuẩn, \`bai/\` = sách bổ trợ.
> "Cách cục nghi vấn" = khớp điều kiện vị trí. Độ sáng 3 mức (\`core/quy-tac.yaml > meta.do_sang_3_muc\`): M/V/Đ sáng, B trung bình, H mờ ám; điều kiện "sáng sủa"/"mờ ám" gặp sao mức B → "cần xét tay".
> Cách có ⚠️ = độ tin cậy thấp, **không dùng làm căn cứ chính** khi luận.

## Tổng quát

- ${laSo.thong_tin.gioi_tinh}, ${laSo.thong_tin.am_duong}, năm ${laSo.thong_tin.nam_can_chi}; Bản Mệnh ${tq.ban_menh}; ${tq.cuc} → ${tq.ban_menh_va_cuc} — \`${tq.nguon_ban_menh_va_cuc}\`
- Năm sinh ${tq.nam_sinh_va_cung_menh.nam} – cung Mệnh ${tq.nam_sinh_va_cung_menh.cung_menh}: ${tq.nam_sinh_va_cung_menh.cung_am_duong_voi_nam} — \`${tq.nam_sinh_va_cung_menh.nguon}\`
- Mệnh ${tq.menh}; Thân ${tq.than}; Mệnh chủ ${laSo.thong_tin.menh_chu}, Thân chủ ${laSo.thong_tin.than_chu}
- Tuần ${tq.tuan}; Triệt ${tq.triet}
- Đọc trước khi luận: ${(chuDe.get('Trước khi luận đoán') ?? []).slice(0, 12).map((r) => `\`${r}\``).join(', ')}
`);

  // thứ tự: Mệnh trước, rồi theo vòng cung trên lá số
  const order = [...qh.cung].sort((a: any, b: any) => (a.cung === 'Mệnh' ? -1 : b.cung === 'Mệnh' ? 1 : 0));
  const menhIdx = CHI.indexOf(order[0].dia_chi);
  order.sort((a: any, b: any) => ((CHI.indexOf(a.dia_chi) - menhIdx + 12) % 12 === 0 ? -1 : 0) || ((menhIdx - CHI.indexOf(a.dia_chi) + 12) % 12) - ((menhIdx - CHI.indexOf(b.dia_chi) + 12) % 12));

  for (const q of order) {
    const c = ch.byChi[q.dia_chi];
    const raw = c.raw;
    const tp = q.tam_phuong_tu_chinh;
    const fm = (xs: any[]) => xs.map((x) => `${x.sao}${x.do_sang ? ` (${x.do_sang})` : ''} @${x.o.split(' ')[0]}`).join(', ') || '—';
    L.push(`## ${q.cung} — ${q.dia_chi}${q.than ? ' · cung an Thân' : ''}

**Dữ kiện**
- Chính tinh: ${q.chinh_tinh.join(', ') || '— (vô chính diệu)'}${q.vo_chinh_dieu.la ? ` → mượn đối cung: ${q.vo_chinh_dieu.muon_tu_doi_cung.join(', ')}` : ''}
- Tứ Hóa: ${(raw.tu_hoa ?? []).join(', ') || '—'} · Cát tinh: ${(raw.cat_tinh ?? []).join(', ') || '—'} · Sát tinh: ${(raw.sat_tinh ?? []).join(', ') || '—'}
- Phụ tinh khác: ${(raw.phu_tinh_khac ?? []).filter((x: string) => !x.startsWith('L.')).join(', ') || '—'} · Tràng Sinh: ${raw.trang_sinh}
- Đại hạn ${q.dai_han} · Can cung ${raw.nhan_khac?.can_cung ?? '?'}
- Quan hệ: đối cung ${q.quan_he.doi_cung}; tam hợp ${q.quan_he.tam_hop.join(', ')}; nhị hợp ${q.quan_he.nhi_hop}; lục hại ${q.quan_he.luc_hai} *(mặc định)*
- Giáp: ${q.giap.cung_ke.map((k: any) => `${k.dia_chi} (${k.ten})`).join(' & ')}${q.giap.cap_sao_giap.length ? ` → cặp giáp: ${q.giap.cap_sao_giap.map((g: any) => g.cap).join('; ')}` : ' → không có cặp sao giáp trong danh sách'}
- Tam phương tứ chính — chính tinh: ${fm(tp.chinh_tinh)}
- Tam phương tứ chính — cát: ${fm(tp.cat_tinh)} · sát: ${fm(tp.sat_tinh)} · Tứ Hóa: ${fm(tp.tu_hoa)}${tp.luc_bai.length ? ` · lục bại: ${fm(tp.luc_bai)}` : ''}
- Tuần/Triệt: ${q.tuan_triet.an_ngu.join(', ') || 'không án ngữ'}${q.tuan_triet.trong_tam_phuong.length ? `; trong tam phương: ${q.tuan_triet.trong_tam_phuong.join(', ')} (ảnh hưởng qua cung chiếu: cần xét tay)` : ''}${q.tuan_triet.ghi_chu_triet_dam ? `; ${q.tuan_triet.ghi_chu_triet_dam} *(bổ trợ)*` : ''}
- Ngũ hành: cung ${q.ngu_hanh.cung} — ${q.ngu_hanh.cung_va_ban_menh}${q.ngu_hanh.chinh_tinh.map((x: any) => `; ${x.sao} ${x.hanh}: ${x.voi_cung}, ${x.voi_ban_menh}`).join('')}
- Hành tam hợp ${q.ngu_hanh.hanh_tam_hop}; nhị hợp: ${q.ngu_hanh.nhi_hop_nhin_tu_cung}; xung: ${q.ngu_hanh.xung_nhin_tu_cung} *(bổ trợ)*
- Sao lưu ${qh.van_han.nam_xem.nam}: ${q.sao_luu_trong_cung.join(', ') || '—'}${q.van_han_tai_cung.length ? ` · **${q.van_han_tai_cung.join(', ')}**` : ''}
- Cách cục nghi vấn: ${q.cach_cuc_nghi_van.map((k: any) => `${k.id} ${k.ten}${k.do_tin_cay ? ` ⚠️ độ tin cậy ${k.do_tin_cay === "thap" ? "thấp" : k.do_tin_cay} — không dùng làm căn cứ chính (${k.ly_do_tin_cay})` : ''}`).join('; ') || '—'}
${(q.cach_cuc_can_xet_tay ?? []).map((k: any) => `- Cần xét tay — ${k.id} ${k.ten}: ${k.du_kien}${k.ly_do_xet_tay ? ` *(${k.ly_do_xet_tay})*` : ''}`).join('\n')}

**Đoạn sách liên quan**
`);
    for (const g of refsCung(q)) {
      if (!g.refs.length) continue;
      L.push(`*${g.nhom}*\n${g.refs.map((r) => `- \`${r.replace(' *(bổ trợ)*', '').replace(' *(toàn chương)*', '').replace(' *(mượn)*', '').replace(' *(chính tinh mượn từ đối cung)*', '')}\`${r.includes('*(toàn chương)*') ? ' — toàn chương' : ''}${r.includes('mượn') ? ' — sao mượn' : ''}${r.includes('*(bổ trợ)*') ? ' — bổ trợ' : ''}`).join('\n')}\n`);
    }
  }

  // vận hạn
  const v = qh.van_han;
  const hanLine = (h: any) => `- **${h.vai}**: ${h.cung} · chính tinh ${h.chinh_tinh.join(', ') || '—'} · Tuần/Triệt: ${h.tuan_triet.join(', ') || '—'} · sao lưu: ${h.sao_luu_trong_cung.join(', ') || '—'}
  - sinh khắc: cung–Bản Mệnh: ${h.sinh_khac.cung_va_ban_menh}; cung–chính tinh: ${h.sinh_khac.cung_va_chinh_tinh.join('; ') || '—'}; chính tinh–Bản Mệnh: ${h.sinh_khac.chinh_tinh_va_ban_menh.join('; ') || '—'}
  - nhóm chính tinh: Mệnh ${h.nhom_chinh_tinh.menh.join(', ')} / hạn ${h.nhom_chinh_tinh.han.join(', ')}${h.cach_tinh ? `\n  - cách tính: ${h.cach_tinh}` : ''}`;
  L.push(`## Vận hạn ${v.nam_xem.can_chi} ${v.nam_xem.nam} (${v.nam_xem.tuoi_am} tuổi âm)

**Dữ kiện**
${hanLine(v.dai_han_hien_hanh)}
${hanLine(v.luu_dai_han)}
${hanLine(v.tieu_han)}
- Sao lưu (theo sách): ${v.sao_luu_doi_chieu.map((x: any) => `${x.sao} @${x.theo_sach}${x.ket_qua !== 'khớp' ? ` (${x.ket_qua})` : ''}`).join(', ')}
- Sao lưu trùng sao gốc (sách lưu ý riêng): ${v.sao_luu_trung_sao_goc.map((x: any) => `${x.cap} @${x.o}`).join('; ') || '—'}
- Lưu Tứ Hóa (nguồn: la-so — sách không có): ${v.luu_tu_hoa.tren_la_so.map((x: any) => `${x.sao} @${x.tren_la_so.join(',')}`).join(', ')}
- Vị trí sao lưu so với các mốc:
${v.sao_luu_vi_tri.map((x: any) => `  - ${x.sao} @${x.o}: ${Object.entries(x.so_voi).map(([k, val]) => `${k} → ${val}`).join('; ')}`).join('\n')}
- Bảng sách: Bản Mệnh ${v.kiem_tra_bang.ban_menh_cung_han.ban_menh} – cung sách nêu ${v.kiem_tra_bang.ban_menh_cung_han.cung_sach_neu}, tiểu hạn ${v.kiem_tra_bang.ban_menh_cung_han.tieu_han} (${v.kiem_tra_bang.ban_menh_cung_han.trung ? 'trùng' : 'không trùng'}); tuổi ${v.kiem_tra_bang.nam_han_nam_xung.tuoi_chi}: năm hạn ${v.kiem_tra_bang.nam_han_nam_xung.nam_han.join(', ')}, năm xung ${v.kiem_tra_bang.nam_han_nam_xung.nam_xung.join(', ')} → năm ${v.kiem_tra_bang.nam_han_nam_xung.nam_xem_chi}: ${v.kiem_tra_bang.nam_han_nam_xung.la_nam_han ? 'là năm hạn' : 'không phải năm hạn'}, ${v.kiem_tra_bang.nam_han_nam_xung.la_nam_xung ? 'là năm xung' : 'không phải năm xung'}
- Bổ trợ: can ${v.kiem_tra_bang.can_nam_han.can_tuoi} / ${v.kiem_tra_bang.can_nam_han.can_nam} → ${v.kiem_tra_bang.can_nam_han.quan_he_nhin_tu_tuoi}; nạp âm ${v.kiem_tra_bang.nap_am_nam_han.tuoi} / ${v.kiem_tra_bang.nap_am_nam_han.nam} → ${v.kiem_tra_bang.nap_am_nam_han.quan_he_nhin_tu_tuoi}; năm phá: ${v.kiem_tra_bang.nam_pha.la_nam_pha ? 'có' : 'không'}

**Đoạn sách liên quan**
${(chuDe.get('Vận hạn') ?? []).map((r) => `- \`${r.replace(' *(bổ trợ)*', '')}\`${r.includes('bổ trợ') ? ' — bổ trợ' : ''}`).join('\n')}

## Cảnh báo (từ quan-he.yaml và doi-chieu.md)

${qh.canh_bao.map((x: string) => `- ${x}`).join('\n') || '- (không có)'}
- Xem thêm \`doi-chieu.md\` (1 điểm lệch độ sáng: Thiên Hư tại Thân).
`);

  const out = path.join(dir, 'goi-luan.md');
  writeFileSync(out, L.join('\n'));
  console.log(`Đã ghi ${path.relative(ROOT_DIR, out)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
