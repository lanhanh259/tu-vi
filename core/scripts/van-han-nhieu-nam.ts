// Bảng vận hạn nhiều năm: chạy compute() của quan-he.ts cho từng năm, chỉ lấy phần vận hạn.
// Sao lưu "L." in trên lá số chỉ đúng cho năm in → bỏ đi; vị trí sao lưu lấy theo sách (p3-04).
// Không nhận định, chỉ dữ kiện + nguồn.
// Dùng: node core/scripts/van-han-nhieu-nam.ts la-so/<slug> <từ năm> <đến năm>
//       → ghi la-so/<slug>/van-han-nhieu-nam.md
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAN, CHI, CORE_DIR, ROOT_DIR, loadYaml } from './lib.ts';
import { compute } from './quan-he.ts';

const canChi = (nam: number) => `${CAN[(((nam - 4) % 10) + 10) % 10]} ${CHI[(((nam - 4) % 12) + 12) % 12]}`;

function main() {
  const [dirArg, tuArg, denArg] = process.argv.slice(2);
  if (!dirArg || !tuArg || !denArg) throw new Error('Dùng: node core/scripts/van-han-nhieu-nam.ts la-so/<slug> <từ năm> <đến năm>');
  const dir = path.resolve(dirArg);
  const tu = Number(tuArg);
  const den = Number(denArg);
  const goc = loadYaml(path.join(dir, 'la-so.yaml'));
  const qt = loadYaml(path.join(CORE_DIR, 'quy-tac.yaml'));

  const rows: string[] = [];
  const chiTiet: string[] = [];
  const boQua: string[] = [];
  for (let nam = tu; nam <= den; nam++) {
    const laSo = structuredClone(goc);
    for (const c of laSo.cung) c.phu_tinh_khac = (c.phu_tinh_khac ?? []).filter((s: string) => !String(s).startsWith('L.'));
    laSo.thong_tin.khac = { ...(laSo.thong_tin.khac ?? {}), nam_xem: `${canChi(nam)} (${nam})` };
    let v: any;
    try {
      v = compute(laSo, qt).van_han;
    } catch (e) {
      boQua.push(`- ${nam}: ${(e as Error).message}`);
      continue;
    }
    const kt = v.kiem_tra_bang;
    const co: string[] = [];
    if (kt.nam_han_nam_xung.la_nam_han) co.push('năm hạn');
    if (kt.nam_han_nam_xung.la_nam_xung) co.push('năm xung');
    if (kt.nam_pha.la_nam_pha) co.push('năm phá *(bổ trợ)*');
    if (kt.ban_menh_cung_han.trung) co.push(`Bản Mệnh ${kt.ban_menh_cung_han.ban_menh} gặp tiểu hạn ${kt.ban_menh_cung_han.tieu_han}`);
    const thaiTue = v.sao_luu_vi_tri.find((x: any) => x.sao === 'L.Thái Tuế')?.o ?? '?';
    const trung = v.sao_luu_trung_sao_goc.map((x: any) => `${x.cap} @ ${x.o}`);
    const tt = (h: any) => (h.tuan_triet?.length ? ` [${h.tuan_triet.map((x: any) => (typeof x === 'string' ? x : x.loai ?? JSON.stringify(x))).join(', ')}]` : '');
    rows.push(`| ${nam} ${v.nam_xem.can_chi} | ${v.nam_xem.tuoi_am} | ${v.dai_han_hien_hanh.cung} | ${v.luu_dai_han.cung} | ${v.tieu_han.cung}: ${v.tieu_han.chinh_tinh.join(', ') || '—'}${tt(v.tieu_han)} | ${thaiTue} | ${co.join('; ') || '—'} | ${trung.join('<br>') || '—'} |`);
    chiTiet.push(`### ${nam} ${v.nam_xem.can_chi} — ${v.nam_xem.tuoi_am} tuổi
- Sao lưu theo sách: ${v.sao_luu_vi_tri.filter((x: any) => x.nguon_vi_tri.startsWith('sách')).map((x: any) => `${x.sao} → ${x.o}`).join('; ')}
- Sinh khắc tiểu hạn: ${v.tieu_han.sinh_khac.cung_va_ban_menh}; ${v.tieu_han.sinh_khac.chinh_tinh_va_ban_menh.join('; ') || '—'}
- Nhóm chính tinh: Mệnh ${v.tieu_han.nhom_chinh_tinh.menh.join('/')} · tiểu hạn ${v.tieu_han.nhom_chinh_tinh.han.join('/') || '—'}
- Can năm hạn *(bổ trợ)*: ${kt.can_nam_han.quan_he_nhin_tu_tuoi} · Nạp âm năm hạn *(bổ trợ)*: ${kt.nap_am_nam_han.quan_he_nhin_tu_tuoi ?? '?'}`);
  }

  const out = `# Vận hạn ${tu}–${den} — sinh bởi core/scripts/van-han-nhieu-nam.ts
> Dữ kiện, không nhận định. Sao lưu tính theo sách (p3-04); sao "L." in trên lá số bị bỏ vì chỉ đúng cho năm in.
> Tứ Hóa lưu: sách không có quy tắc → không tính.

| Năm | Tuổi | Đại hạn | Lưu đại hạn | Tiểu hạn: chính tinh | Lưu Thái Tuế | Năm hạn/xung/phá, Bản Mệnh–cung hạn | Sao lưu trùng sao gốc |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}

**Nguồn:** ${qt.van_han.dai_han.nguon} · ${qt.van_han.luu_dai_han.nguon} · ${qt.van_han.tieu_han.nguon} · ${qt.van_han.sao_luu.nguon} · ${qt.van_han.nam_han_nam_xung.nguon} · ${qt.van_han.ban_menh_cung_han.nguon}

## Chi tiết từng năm
${chiTiet.join('\n\n')}
${boQua.length ? `\n## Năm bỏ qua\n${boQua.join('\n')}\n` : ''}`;
  const outPath = path.join(dir, 'van-han-nhieu-nam.md');
  writeFileSync(outPath, out);
  console.log(`Đã ghi ${path.relative(ROOT_DIR, outPath)} (${rows.length} năm${boQua.length ? `, bỏ qua ${boQua.length}` : ''})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
