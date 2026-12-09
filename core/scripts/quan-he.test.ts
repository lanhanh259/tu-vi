// Test: so output của quan-he.ts với giá trị TÍNH TAY (ghi ở comment từng mục) và với thí dụ in trong sách.
// Chạy: node --test core/scripts/quan-he.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { CORE_DIR, ROOT_DIR, loadYaml, luuDaiHanChi, tieuHanChi, relations } from './lib.ts';
import { compute } from './quan-he.ts';

const qt = loadYaml(path.join(CORE_DIR, 'quy-tac.yaml'));
const laSo = loadYaml(path.join(ROOT_DIR, 'la-so/h-dan/la-so.yaml'));
const out = compute(laSo, qt);
const cung = (chi: string) => out.cung.find((c: any) => c.dia_chi === chi)!;
const R = relations(qt);
const names = (xs: any[]) => xs.map((x) => `${x.sao}@${x.o.split(' ')[0]}`).sort();

// ───────── Thí dụ in trong sách ─────────
test('sách 10.2: dương nam gốc Thìn 23 → 27 tuổi ở Hợi', () => {
  assert.deepEqual([23, 24, 25, 26, 27].map((t) => luuDaiHanChi('Thìn', 23, t, 1, (c) => R.xung[c])), ['Thìn', 'Tuất', 'Dậu', 'Tuất', 'Hợi']);
});
test('sách 10.2: âm nam gốc Dậu 34 → 38 tuổi ở Dần', () => {
  assert.deepEqual([34, 35, 36, 37, 38].map((t) => luuDaiHanChi('Dậu', 34, t, -1, (c) => R.xung[c])), ['Dậu', 'Mão', 'Thìn', 'Mão', 'Dần']);
});
test('sách 10.3: con trai năm Tý khởi Tuất thuận; con gái năm Ngọ khởi Thìn nghịch', () => {
  // bảng sơ đồ trong sách: con trai năm Tý → năm Dần ở cung Tý; con gái năm Ngọ → năm Thân ở cung Dần
  assert.equal(tieuHanChi('Tuất', 'Tý', 'Dần', 'Nam'), 'Tý');
  assert.equal(tieuHanChi('Thìn', 'Ngọ', 'Thân', 'Nữ'), 'Dần');
  assert.equal(tieuHanChi('Thìn', 'Ngọ', 'Hợi', 'Nữ'), 'Hợi');
});
test('sách 9.4: xem cung Sửu → xung Mùi, tam hợp Dậu & Tỵ, nhị hợp Tý', () => {
  // sách in "cung Tý (xung chiếu)" là lỗi in; bảng 9.2 cho Sửu ↔ Mùi
  assert.equal(R.xung['Sửu'], 'Mùi');
  assert.deepEqual(R.tamHop('Sửu').sort(), ['Dậu', 'Tỵ'].sort());
  assert.equal(R.nhiHop['Sửu'], 'Tý');
});

// ───────── Cung Mệnh (Mùi) — tính tay ─────────
test('Mệnh Mùi: quan hệ cung', () => {
  const m = cung('Mùi');
  // Mùi ↔ Sửu (9.2); Hợi-Mão-Mùi (9.1); Ngọ-Mùi (9.3); Tý-Mùi (lục hại mặc định)
  assert.equal(m.cung, 'Mệnh');
  assert.equal(m.quan_he.doi_cung, 'Sửu (Thiên Di)');
  assert.deepEqual(m.quan_he.tam_hop.sort(), ['Hợi (Quan Lộc)', 'Mão (Tài Bạch)'].sort());
  assert.equal(m.quan_he.nhi_hop, 'Ngọ (Huynh Đệ)');
  assert.equal(m.quan_he.luc_hai, 'Tý (Nô Bộc)');
});
test('Mệnh Mùi: giáp Ngọ/Thân — Xương Khúc và Long Phượng', () => {
  const m = cung('Mùi');
  // Ngọ có Văn Khúc, Long Trì; Thân có Văn Xương, Phượng Các → 2 cặp. Kình (Ngọ) không có Đà ở Thân; Liêm ở Tỵ, không ở Thân.
  assert.deepEqual(m.giap.cung_ke.map((x: any) => x.dia_chi), ['Ngọ', 'Thân']);
  assert.deepEqual(m.giap.cap_sao_giap.map((x: any) => x.cap).sort(), ['Long Trì – Phượng Các', 'Văn Xương – Văn Khúc'].sort());
});
test('Mệnh Mùi: tam phương tứ chính', () => {
  const t = cung('Mùi').tam_phuong_tu_chinh;
  // Mùi: Thiên Tướng Đ, Thiên Việt | Hợi: Tả Phù, Hỏa Tinh H | Mão: Thiên Phủ B, Hữu Bật, Hóa Khoa | Sửu: Phá Quân V, Tử Vi Đ, Thiên Khôi, Địa Kiếp
  assert.deepEqual(names(t.chinh_tinh), ['Phá Quân@Sửu', 'Thiên Phủ@Mão', 'Thiên Tướng@Mùi', 'Tử Vi@Sửu']);
  assert.deepEqual(names(t.cat_tinh), ['Hữu Bật@Mão', 'Thiên Khôi@Sửu', 'Thiên Việt@Mùi', 'Tả Phù@Hợi']);
  assert.deepEqual(names(t.sat_tinh), ['Hỏa Tinh@Hợi', 'Địa Kiếp@Sửu']);
  assert.deepEqual(names(t.tu_hoa), ['Hóa Khoa@Mão']);
});
test('Mệnh Mùi: Tuần/Triệt, ngũ hành, vô chính diệu', () => {
  const m = cung('Mùi');
  // Tuần Thân-Dậu, Triệt Tý-Sửu → Mùi không bị án ngữ; Sửu (xung) có Triệt
  assert.deepEqual(m.tuan_triet.an_ngu, []);
  assert.deepEqual(m.tuan_triet.trong_tam_phuong, ['Triệt @Sửu (Thiên Di)']);
  // Mùi Âm Thổ, Bản Mệnh Thổ → cùng hành; Thiên Tướng Dương Thủy: Thổ khắc Thủy
  assert.equal(m.ngu_hanh.cung, 'Âm Thổ');
  assert.equal(m.ngu_hanh.cung_va_ban_menh, 'cùng hành (Thổ)');
  assert.equal(m.ngu_hanh.chinh_tinh[0].voi_cung, 'cung khắc chính tinh (Thổ khắc Thủy)');
  assert.equal(m.ngu_hanh.chinh_tinh[0].voi_ban_menh, 'Bản Mệnh khắc chính tinh (Thổ khắc Thủy)');
  assert.equal(m.vo_chinh_dieu.la, false);
});
test('Mệnh Mùi: cách cục nghi vấn', () => {
  // 19.2.5: Tướng (Đ) tọa thủ, Phủ ở Mão (tam hợp) chiếu
  // 19.2.21: Việt tọa thủ Mùi, Khôi ở Sửu (xung) chiếu
  // 19.1.1: Tướng (Đ) tọa thủ, Lương ở Thân (cung giáp) — đúng chữ sách
  // 19.2.17 không: Ngọ không có Lộc. 19.2.18 không: Liêm ở Tỵ, không ở cung giáp. 19.3.4 không: Nhật (Tuất), Nguyệt (Thìn) không thủ/chiếu/giáp Mùi.
  assert.deepEqual(cung('Mùi').cach_cuc_nghi_van.map((x: any) => x.id).sort(), ['19.1.1', '19.2.21', '19.2.5']);
});

// ───────── Cung Quan Lộc / Thân (Hợi) — tính tay ─────────
test('Quan Lộc Hợi (Thân): quan hệ, giáp, vô chính diệu', () => {
  const h = cung('Hợi');
  assert.equal(h.than, true);
  assert.equal(h.quan_he.doi_cung, 'Tỵ (Phu Thê)');
  assert.deepEqual(h.quan_he.tam_hop.sort(), ['Mão (Tài Bạch)', 'Mùi (Mệnh)'].sort());
  assert.equal(h.quan_he.nhi_hop, 'Dần (Tật Ách)');
  assert.equal(h.quan_he.luc_hai, 'Thân (Phụ Mẫu)');
  // Tuất: Thái Dương, Bạch Hổ, Hỷ Thần… ; Tý: Thiên Cơ, Hóa Kỵ, Tấu Thư… → không cặp nào
  assert.deepEqual(h.giap.cung_ke.map((x: any) => x.dia_chi), ['Tuất', 'Tý']);
  assert.deepEqual(h.giap.cap_sao_giap, []);
  // vô chính diệu → mượn Tham Lang (H), Liêm Trinh (H) ở Tỵ
  assert.equal(h.vo_chinh_dieu.la, true);
  assert.deepEqual(h.vo_chinh_dieu.muon_tu_doi_cung.sort(), ['Liêm Trinh (H) @Tỵ', 'Tham Lang (H) @Tỵ'].sort());
});
test('Quan Lộc Hợi: tam phương, ngũ hành, cách', () => {
  const h = cung('Hợi');
  const t = h.tam_phuong_tu_chinh;
  assert.deepEqual(names(t.chinh_tinh), ['Liêm Trinh@Tỵ', 'Tham Lang@Tỵ', 'Thiên Phủ@Mão', 'Thiên Tướng@Mùi']);
  assert.deepEqual(names(t.cat_tinh), ['Hữu Bật@Mão', 'Lộc Tồn@Tỵ', 'Thiên Việt@Mùi', 'Tả Phù@Hợi']);
  assert.deepEqual(names(t.sat_tinh), ['Hỏa Tinh@Hợi', 'Linh Tinh@Tỵ']);
  assert.deepEqual(names(t.tu_hoa), ['Hóa Khoa@Mão', 'Hóa Lộc@Tỵ']);
  assert.deepEqual(h.tuan_triet.an_ngu, []);
  assert.deepEqual(h.tuan_triet.trong_tam_phuong, []);
  // Hợi Âm Thủy; Bản Mệnh Thổ khắc Thủy
  assert.equal(h.ngu_hanh.cung_va_ban_menh, 'Bản Mệnh khắc cung (Thổ khắc Thủy)');
  // 19.1.2 Phủ Ấn Củng Thân: cung Thân Hợi, Phủ (Mão) + Tướng (Mùi) hợp chiếu
  assert.deepEqual(h.cach_cuc_nghi_van.map((x: any) => x.id), ['19.1.2']);
});

// ───────── Vận hạn 2026 — tính tay ─────────
test('Vận hạn Bính Ngọ 2026', () => {
  const v = out.van_han;
  // tuổi âm = 2026 − 1998 + 1 = 29; đại hạn Tỵ 26–35
  assert.equal(v.nam_xem.tuoi_am, 29);
  assert.equal(v.dai_han_hien_hanh.cung, 'Tỵ (Phu Thê)');
  // dương nữ: Tỵ 26 → Hợi 27 → Tý 28 → Hợi 29
  assert.equal(v.luu_dai_han.cung, 'Hợi (Quan Lộc)');
  // năm Dần khởi Thìn, nữ nghịch: Dần@Thìn, Mão@Mão, Thìn@Dần, Tỵ@Sửu, Ngọ@Tý
  assert.equal(v.tieu_han.cung, 'Tý (Nô Bộc)');
  // Lưu TT Ngọ; Tang +2 = Thân; Hổ xung Thân = Dần; Khốc Ngọ−6 = Tý; Hư Ngọ+6 = Tý; Lộc Tồn Bính = Tỵ; Kình Ngọ; Đà Thìn; Mã (Dần Ngọ Tuất) = Thân
  const m = Object.fromEntries(v.sao_luu_doi_chieu.map((x: any) => [x.sao, x.theo_sach]));
  assert.deepEqual(m, { 'L.Thái Tuế': 'Ngọ', 'L.Tang Môn': 'Thân', 'L.Bạch Hổ': 'Dần', 'L.Thiên Khốc': 'Tý', 'L.Thiên Hư': 'Tý', 'L.Lộc Tồn': 'Tỵ', 'L.Kình Dương': 'Ngọ', 'L.Đà La': 'Thìn', 'L.Thiên Mã': 'Thân' });
  // trùng sao gốc: Kình Ngọ, Đà Thìn, Mã Thân, Lộc Tồn Tỵ
  assert.deepEqual(v.sao_luu_trung_sao_goc.map((x: any) => x.o.split(' ')[0]).sort(), ['Ngọ', 'Thân', 'Thìn', 'Tỵ'].sort());
});

test('Không có cảnh báo ngoài L.Đà La thiếu trên lá số', () => {
  assert.deepEqual(out.canh_bao, ['Lưu Đà La: sách → Thìn; lá số → không ghi (lá số không ghi).']);
});

// ───────── Quy ước người dùng xác nhận 2026-11-25 ─────────
test('19.1.1 Tài Ấm Giáp Ấn: giữ nhưng độ tin cậy thấp, không làm căn cứ chính', () => {
  const k = cung('Mùi').cach_cuc_nghi_van.find((x: any) => x.id === '19.1.1');
  assert.equal(k.do_tin_cay, 'thap');
  assert.equal(k.ly_do_tin_cay, 'điều kiện sách ghi chưa đủ');
  assert.equal(k.khong_dung_lam_can_cu_chinh, true);
});
test('Độ sáng 3 mức: sao tọa thủ mức B → cách chuyển sang "cần xét tay"', () => {
  // giả lập: đổi Thiên Tướng tại Mùi từ Đ thành B
  const clone = structuredClone(laSo);
  clone.cung.find((c: any) => c.dia_chi === 'Mùi').chinh_tinh[0].do_sang = 'B';
  const m = compute(clone, qt).cung.find((c: any) => c.dia_chi === 'Mùi')!;
  const ids = m.cach_cuc_nghi_van.map((x: any) => x.id);
  assert.ok(!ids.includes('19.2.5') && !ids.includes('19.1.1'));
  const tay = (m.cach_cuc_can_xet_tay ?? []).filter((x: any) => /mức B/.test(x.ly_do_xet_tay ?? '')).map((x: any) => x.id).sort();
  assert.deepEqual(tay, ['19.1.1', '19.2.5']);
  // 19.2.21 không phụ thuộc độ sáng → vẫn là nghi vấn
  assert.ok(ids.includes('19.2.21'));
});
test('Sao mức H không bị coi là sáng: đổi Thiên Tướng thành H → 19.2.5 không nghi vấn, không xét tay', () => {
  const clone = structuredClone(laSo);
  clone.cung.find((c: any) => c.dia_chi === 'Mùi').chinh_tinh[0].do_sang = 'H';
  const m = compute(clone, qt).cung.find((c: any) => c.dia_chi === 'Mùi')!;
  assert.ok(!m.cach_cuc_nghi_van.some((x: any) => x.id === '19.2.5'));
  assert.ok(!(m.cach_cuc_can_xet_tay ?? []).some((x: any) => x.id === '19.2.5'));
});
test('Lưu Tứ Hóa ghi nguồn lá số; Tuần/Triệt ở cung chiếu → cần xét tay', () => {
  assert.equal(out.van_han.luu_tu_hoa.nguon, 'la-so (sách không có)');
  assert.match(cung('Mùi').tuan_triet.anh_huong_qua_cung_chieu, /cần xét tay/);
  assert.equal(cung('Hợi').tuan_triet.anh_huong_qua_cung_chieu, undefined);
});
test('Thứ tự ảnh hưởng chính/chiếu/giáp: chưa chốt, có nguyên văn', () => {
  const r = qt.quan_he_cung.muc_anh_huong.find((x: any) => x.id === 'chinh-chieu-giap');
  assert.match(r.trang_thai, /CHƯA CHỐT/);
  assert.ok(r.nguyen_van.some((x: string) => x.includes('chính không bằng chiếu, chiếu không bằng giáp')));
});
