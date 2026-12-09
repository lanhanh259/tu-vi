// Soát nguồn trong bài luận: mỗi `chuong/<file> > <heading>`, `bai/<file> > <heading>` hoặc `tuhoa/<file> > <heading>` (sách Tứ Hóa phái) phải trỏ tới file + heading có thật.
// Nhận cả dạng rút gọn: `chuong/p2-03 > 3.11, 3.18` (tiền tố file, danh sách số mục).
// Bỏ qua mục dạng khoảng/đại diện ("4.1–4.4", "3.2.x") và chú thích trong ngoặc.
// Dùng: node core/scripts/kiem-nguon.ts <đường dẫn luan-giai.md>
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT_DIR } from './lib.ts';

const SACH: Record<string, string> = {
  chuong: path.join(ROOT_DIR, 'data-book/md-tu-vi-dau-so-tan-bien/chuong'),
  bai: path.join(ROOT_DIR, 'data-book/md-tu-vi-nghiem-ly-toan-thu/bai'),
  tuhoa: path.join(ROOT_DIR, 'data-book/md-trung-chau-tu-hoa-phai/chuong'),
};

const headingsCache = new Map<string, string[]>();
const headingsOf = (file: string) => {
  if (!headingsCache.has(file)) {
    headingsCache.set(file, readFileSync(file, 'utf8').split('\n').filter((l) => /^#{1,6}\s/.test(l)).map((l) => l.replace(/^#+\s*/, '').trim()));
  }
  return headingsCache.get(file)!;
};
const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

function main() {
  const p = process.argv[2];
  if (!p) throw new Error('Dùng: node core/scripts/kiem-nguon.ts <luan-giai.md>');
  const text = readFileSync(path.resolve(p), 'utf8');
  const loi: string[] = [];
  const canhBao: string[] = [];
  let soMuc = 0;
  const re = /`(chuong|bai|tuhoa)\/([^`>]+?)(?:\s*>\s*([^`]+))?`/g;
  for (const m of text.matchAll(re)) {
    const [raw, kho, tenFile, phan] = m;
    const dir = SACH[kho];
    const ten = tenFile.trim().replace(/\.md$/, '');
    const files = readdirSync(dir).filter((f) => f.endsWith('.md') && (f === `${ten}.md` || f.startsWith(`${ten}-`) || f.startsWith(ten)));
    if (files.length === 0) { loi.push(`${raw} → không có file ${kho}/${ten}*`); continue; }
    if (files.length > 1 && !files.some((f) => f === `${ten}.md`)) { loi.push(`${raw} → tiền tố mơ hồ (${files.length} file)`); continue; }
    const file = path.join(dir, files.find((f) => f === `${ten}.md`) ?? files[0]);
    if (!phan) { soMuc++; continue; }
    const hs = headingsOf(file).map(norm);
    // heading đầy đủ (có thể chứa dấu phẩy, ngoặc) → khớp nguyên cụm
    const full = norm(phan.replace(/\s+[—–-]\s+\[.*$/, ''));
    // heading trong sách có thể bị ngắt dòng khi chuyển PDF → chấp nhận heading là tiền tố của cụm
    if (hs.some((h) => h.startsWith(full) || (h.length >= 20 && full.startsWith(h)))) { soMuc++; continue; }
    const dong = readFileSync(file, 'utf8').split('\n').map(norm);
    if (dong.some((l) => l.startsWith(full))) { soMuc++; canhBao.push(`${raw} → có trong sách nhưng là dòng thường, không phải heading (lỗi chuyển đổi)`); continue; }
    for (let item of phan.split(/,(?![^(]*\))/)) {
      item = item.replace(/\([^)]*\)/g, '').trim();
      if (!item || /[–—]|\.x\b|^\d+\.\d+(\.\d+)*\s*-\s*\d/.test(item)) continue;
      soMuc++;
      const n = norm(item);
      const so = n.match(/^\d+(\.\d+)*/)?.[0];
      // có số mục → khớp theo số mục (heading "4.2.11. Thiên Tướng" ↔ "4.2.11"); không có → khớp chữ
      const ok = so
        ? hs.some((h) => h === so || h.startsWith(so + '.') || h.startsWith(so + ' '))
        : hs.some((h) => h.startsWith(n) || h.includes(n));
      if (!ok) loi.push(`${raw} → không thấy heading "${item}" trong ${kho}/${path.basename(file)}`);
    }
  }
  console.log(`Đã soát ${soMuc} mục nguồn. Lỗi: ${loi.length}`);
  for (const l of loi) console.log(`  - ${l}`);
  if (canhBao.length) console.log(`Lưu ý (không phải lỗi): ${canhBao.length}`);
  for (const l of [...new Set(canhBao)]) console.log(`  · ${l}`);
  if (loi.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
