// Dựng chỉ mục sách: sao / cung / cách cục / vận hạn → danh sách "file > heading".
// Sách chuẩn: quét heading của chuong/*.md, nhận tên sao đầy đủ và tên tắt (Tử, Phủ, Nhật, Nguyệt…).
// Sách bổ trợ: tiêu đề bài không tách được tự động → ánh xạ tay (BO_TRO bên dưới).
// Dùng: node core/scripts/chi-muc.ts   → ghi core/chi-muc-sach.md
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE_DIR, ROOT_DIR, loadYaml } from './lib.ts';

const CHUAN_DIR = path.join(ROOT_DIR, 'data-book/md-tu-vi-dau-so-tan-bien/chuong');
const BOTRO_DIR = path.join(ROOT_DIR, 'data-book/md-tu-vi-nghiem-ly-toan-thu/bai');

export const CHINH_TINH = ['Tử Vi', 'Liêm Trinh', 'Thiên Đồng', 'Vũ Khúc', 'Thái Dương', 'Thiên Cơ', 'Thiên Phủ', 'Thái Âm', 'Tham Lang', 'Cự Môn', 'Thiên Tướng', 'Thiên Lương', 'Thất Sát', 'Phá Quân'];
export const PHU_TINH = ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp', 'Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt', 'Tả Phù', 'Hữu Bật', 'Lộc Tồn', 'Hóa Lộc', 'Hóa Quyền', 'Hóa Khoa', 'Hóa Kỵ', 'Thiên Mã', 'Thiên Hình', 'Thiên Riêu', 'Thiên Khốc', 'Thiên Hư', 'Đại Hao', 'Tiểu Hao', 'Tang Môn', 'Bạch Hổ', 'Thái Tuế', 'Đào Hoa', 'Hồng Loan', 'Thiên Hỷ', 'Long Trì', 'Phượng Các', 'Tam Thai', 'Bát Tọa', 'Ân Quang', 'Thiên Quý', 'Cô Thần', 'Quả Tú', 'Thiên Không', 'Tấu Thư', 'Phục Binh', 'Tướng Quân', 'Quốc Ấn', 'Đường Phù', 'Thiên Quan', 'Thiên Phúc', 'Thiên Giải', 'Địa Giải', 'Giải Thần', 'Thiên Đức', 'Nguyệt Đức', 'Hoa Cái', 'Thiên Trù', 'Lưu Niên Văn Tinh', 'Đẩu Quân', 'Thiên Thương', 'Thiên Sứ', 'Kiếp Sát', 'Lưu Hà', 'Phá Toái', 'Thiên Tài', 'Thiên Thọ', 'Thiên La', 'Địa Võng', 'Thiếu Dương', 'Thiếu Âm', 'Quan Phù', 'Tử Phù', 'Trực Phù', 'Tuế Phá', 'Long Đức', 'Phúc Đức', 'Điếu Khách', 'Lực Sỹ', 'Thanh Long', 'Phi Liêm', 'Hỷ Thần', 'Bệnh Phù', 'Bác Sỹ', 'Thai Phụ', 'Phong Cáo', 'Thiên Y', 'Tràng Sinh', 'Mộc Dục', 'Quan Đới', 'Lâm Quan', 'Đế Vượng', 'Suy', 'Bệnh', 'Tử', 'Mộ', 'Tuyệt', 'Thai', 'Dưỡng'];
const ALL = [...CHINH_TINH, ...PHU_TINH];

// tên tắt → tên đầy đủ (chỉ áp cho token đứng đầu, sau dấu phẩy/ngoặc)
const ABBR: Record<string, string[]> = {
  'Tử': ['Tử Vi'], 'Liêm': ['Liêm Trinh'], 'Đồng': ['Thiên Đồng'], 'Vũ': ['Vũ Khúc'], 'Nhật': ['Thái Dương'], 'Cơ': ['Thiên Cơ'],
  'Phủ': ['Thiên Phủ'], 'Nguyệt': ['Thái Âm'], 'Tham': ['Tham Lang'], 'Cự': ['Cự Môn'], 'Tướng': ['Thiên Tướng'], 'Lương': ['Thiên Lương'],
  'Sát': ['Thất Sát'], 'Phá': ['Phá Quân'], 'Kình': ['Kình Dương'], 'Đà': ['Đà La'], 'Hỏa': ['Hỏa Tinh'], 'Linh': ['Linh Tinh'],
  'Không': ['Địa Không'], 'Kiếp': ['Địa Kiếp'], 'Xương': ['Văn Xương'], 'Khúc': ['Văn Khúc'], 'Khôi': ['Thiên Khôi'], 'Việt': ['Thiên Việt'],
  'Tả': ['Tả Phù'], 'Hữu': ['Hữu Bật'], 'Lộc': ['Lộc Tồn', 'Hóa Lộc'], 'Khoa': ['Hóa Khoa'], 'Quyền': ['Hóa Quyền'], 'Kỵ': ['Hóa Kỵ'],
  'Mã': ['Thiên Mã'], 'Hình': ['Thiên Hình'], 'Riêu': ['Thiên Riêu'], 'Khốc': ['Thiên Khốc'], 'Hư': ['Thiên Hư'], 'Tang': ['Tang Môn'],
  'Hổ': ['Bạch Hổ'], 'Hao': ['Đại Hao', 'Tiểu Hao'], 'Song Hao': ['Đại Hao', 'Tiểu Hao'], 'Đào': ['Đào Hoa'], 'Hồng': ['Hồng Loan'],
  'Hỷ': ['Thiên Hỷ'], 'Long': ['Long Trì'], 'Phượng': ['Phượng Các'], 'Thai': ['Tam Thai'], 'Tọa': ['Bát Tọa'], 'Quang': ['Ân Quang'],
  'Quý': ['Thiên Quý'], 'Tuế': ['Thái Tuế'], 'Cô': ['Cô Thần'], 'Quả': ['Quả Tú'], 'Tấu': ['Tấu Thư'], 'Binh': ['Phục Binh'],
  'Phi': ['Phi Liêm'], 'Lực': ['Lực Sỹ'], 'Sinh': ['Tràng Sinh'],
};
// token bắt đầu bằng các cụm này KHÔNG được hiểu theo tên tắt
const BLOCK = ['Hỷ Thần', 'Tuế Phá', 'Tử Tức', 'Tử Phù', 'Sát tinh', 'Phá Toái', 'Hỏa lục', 'Kiếp Sát', 'Long Đức', 'Phúc Đức', 'Quan Phù', 'Không vong', 'Lộc Tồn', 'Hóa Lộc', 'Thai Phụ', 'Tướng Quân', 'Sinh Bất', 'Hình Tù', 'Lộc phùng', 'Lộc Xung', 'Lộc Mã Bội', 'Tham Hỏa', 'Tài', 'Cự Cơ', 'Phủ Ấn', 'Phủ Tướng Triều', 'Tử Phủ Triều', 'Nhật Nguyệt', 'Nhật Xuất', 'Nguyệt Lãng', 'Nguyệt Sinh', 'Mã Đầu', 'Mã Lạc', 'Kình Dương Nhập', 'Khoa Quyền Lộc Củng', 'Khoa Minh', 'Quân', 'Tọa Q'];

const norm = (s: string) => s.replace(/Qúy/g, 'Quý').replace(/qúy/g, 'quý').replace(/Lồc/g, 'Lộc').replace(/Tả Phụ/g, 'Tả Phù').replace(/Thiên Hỉ/g, 'Thiên Hỷ').replace(/Thiên Diêu/g, 'Thiên Riêu').replace(/Đa La/g, 'Đà La').replace(/Нỏa/g, 'Hỏa');

export function saoTrongHeading(text: string): string[] {
  // heading riêng của vòng Tràng Sinh ("Tử (Thủy)", "Mộ (Thổ)"…) — xử lý ở buildIndex
  if (/^(Tràng Sinh|Mộc Dục|Quan Đới|Lâm Quan|Đế Vượng|Suy|Bệnh|Tử|Mộ|Tuyệt|Thai|Dưỡng) \(/u.test(norm(text))) return [];
  // bỏ ngoặc mô tả hành / loại sao: "(Hỏa)", "(Nam Đẩu tinh, Dương Thổ…)", "(Sát tinh)", ngoặc bị cắt cuối dòng "(Nam"
  const t = norm(text)
    .replace(/\([^()]*(Kim|Mộc|Thủy|Hỏa|Thổ|Đẩu|tinh)[^()]*\)/gu, ' ')
    .replace(/\([^()]*$/u, ' ');
  const found = new Set<string>();
  for (const s of ALL) {
    if (s.length <= 4 && !s.includes(' ')) continue; // vòng Tràng Sinh 1 chữ (Tử, Mộ…) chỉ nhận qua heading riêng
    if (new RegExp(`(^|[^\\p{L}])${s}([^\\p{L}]|$)`, 'u').test(t)) found.add(s);
  }
  const toks = t.split(/[,;()\/]|\s[-–]\s|\sgặp\s|\svà\s|\shay\s/u).map((x) => x.trim()).filter(Boolean);
  // bộ "Binh, Hình, Tướng, Ấn": Tướng = Tướng Quân, Ấn = Quốc Ấn (khi có Binh trong cùng heading)
  const coBinh = toks.some((x) => x === 'Binh' || x.startsWith('Binh '));
  for (const tok of toks) {
    if (BLOCK.some((b) => tok.startsWith(b))) continue;
    if (coBinh && (tok === 'Tướng' || tok.startsWith('Tướng '))) { found.add('Tướng Quân'); continue; }
    if (coBinh && (tok === 'Ấn' || tok.startsWith('Ấn '))) { found.add('Quốc Ấn'); continue; }
    for (const [ab, full] of Object.entries(ABBR)) {
      if (tok === ab || tok.startsWith(ab + ' ')) {
        // "Tử Vi", "Thiên ..." đã được bắt ở trên; tránh "Tử Vi" bị đếm thành Tử + Vi
        if (full.some((f) => tok.startsWith(f))) continue;
        full.forEach((f) => found.add(f));
      }
    }
  }
  return [...found];
}

type Heading = { file: string; level: number; num: string; text: string; ref: string };
export function headingsChuan(): Heading[] {
  const out: Heading[] = [];
  for (const f of readdirSync(CHUAN_DIR).filter((x) => x.endsWith('.md')).sort()) {
    const lines = readFileSync(path.join(CHUAN_DIR, f), 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(#{1,6})\s+(.*)$/);
      if (!m) continue;
      let full = m[2].trim();
      // heading bị ngắt dòng trong bản chuyển đổi: dòng kế tiếp không trống, không phải heading, ngắn
      if (/[,(\-]$/.test(full) && i + 2 < lines.length && lines[i + 1] === '' && lines[i + 2] && !lines[i + 2].startsWith('#') && lines[i + 2].length < 60) full += ' ' + lines[i + 2].trim();
      const nm = full.match(/^([\d.]+)\s*(.*)$/);
      out.push({ file: `chuong/${f}`, level: m[1].length, num: nm ? nm[1] : '', text: nm ? nm[2] : full, ref: `chuong/${f} > ${full}` });
    }
  }
  return out;
}

// Sách bổ trợ — ánh xạ tay theo tiêu đề bài (xem danh sách bài trong data-book/md-tu-vi-nghiem-ly-toan-thu/README.md)
const BO_TRO: Record<string, { sao?: string[]; cung?: string[]; chu_de?: string[] }> = {
  '01': { chu_de: ['Bản Mệnh / nạp âm'] }, '02': { chu_de: ['Bản Mệnh / nạp âm'] }, '03': { chu_de: ['Bản Mệnh / nạp âm'] },
  '05': { sao: ['Lộc Tồn', 'Hóa Lộc'] },
  '06': { sao: ['Long Trì', 'Phượng Các', 'Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc'] },
  '07': { sao: ['Hóa Khoa', 'Hóa Quyền', 'Hóa Lộc'] },
  '08': { sao: ['Cô Thần', 'Quả Tú', 'Thái Tuế'] },
  '10': { sao: ['Quốc Ấn', 'Đường Phù'] }, '11': { sao: ['Đẩu Quân'] }, '12': { sao: ['Thiên La', 'Địa Võng'] },
  '13': { sao: ['Lưu Niên Văn Tinh'], chu_de: ['Vận hạn'] }, '14': { sao: ['Thiên Trù'] },
  '15': { sao: ['Thiên Hình', 'Thiên Riêu', 'Địa Không', 'Địa Kiếp'] },
  '16': { sao: ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp'] },
  '17': { sao: ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp'] },
  '18': { sao: ['Văn Xương', 'Văn Khúc'] }, '19': { sao: ['Liêm Trinh', 'Tham Lang', 'Thất Sát'] },
  '20': { sao: ['Bạch Hổ', 'Đường Phù'] }, '21': { sao: ['Thiên Khốc', 'Thiên Hư', 'Đại Hao', 'Tiểu Hao', 'Tang Môn', 'Bạch Hổ'] },
  '22': { sao: CHINH_TINH }, '23': { sao: ['Thiên Tài', 'Thiên Thọ'] }, '24': { sao: ['Thiên Thương', 'Thiên Sứ'] },
  '26': { sao: ['Thiên Khôi', 'Thiên Việt'] }, '28': { cung: ['Mệnh', 'Thân'] }, '29': { cung: ['Phúc Đức', 'Mệnh', 'Thân'] },
  '31': { sao: ['Thái Dương', 'Thái Âm'] }, '32': { sao: CHINH_TINH }, '33': { cung: ['Mệnh'], chu_de: ['Tuần / Triệt'] },
  '34': { chu_de: ['Quan hệ cung'] }, '36': { sao: ['Tràng Sinh'] }, '37': { chu_de: ['Quan hệ cung', 'Giáp'] },
  '39': { sao: ['Thái Tuế'], chu_de: ['Vận hạn'] }, '40': { chu_de: ['Quan hệ cung'] }, '41': { cung: ['Huynh Đệ', 'Nô Bộc'] },
  '42': { cung: ['Phụ Mẫu', 'Tật Ách'] }, '43': { cung: ['Nô Bộc', 'Phu Thê'] }, '44': { chu_de: ['Vận hạn'] }, '45': { chu_de: ['Vận hạn'] },
  '57': { chu_de: ['Vận hạn'] }, '58': { chu_de: ['Quan hệ cung'] }, '60': { chu_de: ['Cục'] }, '61': { chu_de: ['Cục'] },
  '63': { sao: ['Tử Vi', 'Phá Quân'] }, '64': { sao: ['Thất Sát', 'Tử Vi', 'Phá Quân'] }, '65': { chu_de: ['Quan hệ cung'] },
  '66': { cung: ['Thiên Di'] }, '67': { sao: ['Thiên Lương', 'Thái Âm', 'Thiên Đồng', 'Thiên Cơ', 'Cự Môn', 'Thái Dương'] },
  '68': { sao: ['Hóa Lộc', 'Hóa Quyền', 'Hóa Khoa', 'Hóa Kỵ'] }, '69': { sao: ['Hóa Lộc', 'Hóa Quyền', 'Hóa Khoa'] },
  '70': { sao: ['Thiên Khôi', 'Thiên Việt'] }, '71': { sao: ['Thái Tuế'], chu_de: ['Vận hạn'] }, '72': { sao: ['Thiên Hỷ', 'Hồng Loan'] },
  '74': { chu_de: ['Tuổi Ất, Mậu, Tân, Nhâm'] }, '75': { sao: ['Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc'] }, '78': { sao: ['Liêm Trinh', 'Tham Lang'] },
};

export const CUNG_CHUONG: Record<string, string[]> = {
  'Mệnh': ['p2-04-', 'p2-17-'], 'Thân': ['p2-04-', 'p2-17-'], 'Phụ Mẫu': ['p2-05-'], 'Phúc Đức': ['p2-06-'], 'Điền Trạch': ['p2-07-'],
  'Quan Lộc': ['p2-08-'], 'Nô Bộc': ['p2-09-'], 'Thiên Di': ['p2-10-'], 'Tật Ách': ['p2-11-'], 'Tài Bạch': ['p2-12-'],
  'Tử Tức': ['p2-13-', 'p2-18-'], 'Phu Thê': ['p2-14-'], 'Huynh Đệ': ['p2-15-'],
};

export function buildIndex() {
  const hs = headingsChuan();
  const sao = new Map<string, string[]>();
  const push = (m: Map<string, string[]>, k: string, v: string) => { const a = m.get(k) ?? []; if (!a.includes(v)) a.push(v); m.set(k, a); };
  for (const h of hs) {
    if (h.level < 3) continue;
    for (const s of saoTrongHeading(h.text)) push(sao, s, h.ref);
  }
  // vòng Tràng Sinh: heading riêng trong p2-03
  for (const h of hs) if (h.file.includes('p2-03-') && /^(Tràng Sinh|Mộc Dục|Quan Đới|Lâm Quan|Đế Vượng|Suy|Bệnh|Tử|Mộ|Tuyệt|Thai|Dưỡng) \(/.test(h.text)) push(sao, h.text.split(' (')[0], h.ref);

  const botroFiles = readdirSync(BOTRO_DIR).filter((x) => x.endsWith('.md')).sort();
  const botroRef = (n: string) => {
    const f = botroFiles.find((x) => x.startsWith(n + '-'))!;
    const title = readFileSync(path.join(BOTRO_DIR, f), 'utf8').split('\n')[0].replace(/^#+\s*/, '').trim();
    return `bai/${f} > ${title} *(bổ trợ)*`;
  };
  const cung = new Map<string, string[]>();
  const chuDe = new Map<string, string[]>();
  for (const [k, files] of Object.entries(CUNG_CHUONG)) for (const p of files) for (const h of hs.filter((x) => x.file.includes(p) && x.level === 2)) push(cung, k, h.ref);
  for (const [n, v] of Object.entries(BO_TRO)) {
    const ref = botroRef(n);
    v.sao?.forEach((s) => push(sao, s, ref));
    v.cung?.forEach((c) => push(cung, c, ref));
    v.chu_de?.forEach((c) => push(chuDe, c, ref));
  }
  // chủ đề từ sách chuẩn
  const chuanTopic = (k: string, pred: (h: Heading) => boolean) => hs.filter(pred).forEach((h) => push(chuDe, k, h.ref));
  chuanTopic('Vận hạn', (h) => (h.file.includes('p1-10-') || h.file.startsWith('chuong/p3-')) && h.level <= 3);
  chuanTopic('Vận hạn', (h) => h.file.includes('p2-22-') && h.level === 3);
  chuanTopic('Quan hệ cung', (h) => h.file.includes('p1-09-') && h.level === 3);
  chuanTopic('Quan hệ cung', (h) => h.file.includes('p1-11-') && /Tam hợp|Nhị hợp|Xung/.test(h.text));
  chuanTopic('Tuần / Triệt', (h) => /Tuần|Triệt|Nhị Không/.test(h.text));
  chuanTopic('Vô chính diệu', (h) => /Vô Chính diệu/i.test(h.text));
  chuanTopic('Ngũ hành', (h) => h.file.includes('p1-11-') && h.level <= 4);
  chuanTopic('Ngũ hành', (h) => h.file.includes('p2-01-') && /1\.[2456]/.test(h.num));
  chuanTopic('Bản Mệnh / nạp âm', (h) => h.file.includes('p1-02-') || h.file.includes('p2-22-'));
  chuanTopic('Cách cục (phân cục)', (h) => h.file.includes('p2-19-') && h.level === 3);
  chuanTopic('Hạng người (tổ hợp sao)', (h) => h.file.includes('p2-20-') && h.level === 3);
  chuanTopic('Hình tượng sao', (h) => h.file.includes('p2-23-') && h.level === 3);
  chuanTopic('Trước khi luận đoán', (h) => h.file.includes('p2-01-') && h.level === 3);
  return { sao, cung, chuDe, headings: hs };
}

function main() {
  const qt = loadYaml(path.join(CORE_DIR, 'quy-tac.yaml'));
  const { sao, cung, chuDe } = buildIndex();
  const list = (xs: string[] = []) => xs.map((x) => `- \`${x.replace(' *(bổ trợ)*', '')}\`${x.includes('*(bổ trợ)*') ? ' — *bổ trợ*' : ''}`).join('\n');
  const parts: string[] = [];
  parts.push(`# Chỉ mục sách Tử Vi

> Sinh bởi \`core/scripts/chi-muc.ts\` — không sửa tay. Chạy lại khi sách đổi.
> \`chuong/…\` = sách **chuẩn** *Tử Vi Đẩu Số Tân Biên* (data-book/md-tu-vi-dau-so-tan-bien/chuong/).
> \`bai/…\` = sách **bổ trợ** *Tử Vi Nghiệm Lý Toàn Thư* (data-book/md-tu-vi-nghiem-ly-toan-thu/bai/) — chỉ dùng khi sách chuẩn không nói tới.
> Sách chuẩn: ánh xạ tự động theo heading (nhận cả tên tắt: Tử, Phủ, Nhật, Nguyệt, Kình, Đà…). Sách bổ trợ: ánh xạ tay theo tiêu đề bài.
> Mỗi dòng: \`file > heading\`. Mở đúng file, tìm heading.

## Mục lục
- [1. Chính tinh](#1-chính-tinh)
- [2. Phụ tinh](#2-phụ-tinh)
- [3. Cung](#3-cung)
- [4. Cách cục](#4-cách-cục)
- [5. Vận hạn](#5-vận-hạn)
- [6. Chủ đề khác](#6-chủ-đề-khác)
`);
  parts.push('## 1. Chính tinh\n');
  for (const s of CHINH_TINH) parts.push(`### ${s}\n\n${list(sao.get(s))}\n`);
  parts.push('## 2. Phụ tinh\n');
  for (const s of PHU_TINH) if (sao.get(s)?.length) parts.push(`### ${s}\n\n${list(sao.get(s))}\n`);
  const empty = PHU_TINH.filter((s) => !sao.get(s)?.length);
  if (empty.length) parts.push(`*Không thấy heading nào cho:* ${empty.join(', ')}.\n`);
  parts.push('## 3. Cung\n\nMỗi chương cung (sách chuẩn) có các mục con theo từng sao tọa thủ — xem mục sao ở trên để lấy heading cụ thể.\n');
  for (const [k] of Object.entries(CUNG_CHUONG)) parts.push(`### ${k}\n\n${list(cung.get(k))}\n`);
  parts.push('## 4. Cách cục\n\nCách có điều kiện đã mã hóa trong `core/quy-tac.yaml > cach_cuc` (script kiểm tự động):\n');
  parts.push('| ID | Tên | Loại | Cung áp dụng | Nguồn |\n|---|---|---|---|---|');
  for (const k of qt.cach_cuc.danh_sach) parts.push(`| ${k.id} | ${k.ten} | ${k.loai} | ${(k.cung_ap_dung ?? []).join(', ') || 'mọi cung có sao'} | \`${k.nguon}\` |`);
  parts.push(`\nPhụ luận: \`${qt.cach_cuc.phu_luan[0].nguon}\`\n\nNgoài ra, các tổ hợp sao có điều kiện nhưng không đặt tên cách nằm trong mục \`4.2.x\` của \`chuong/p2-04-…\` và các mục con của từng chương cung — tra theo tên sao ở mục 1, 2.\n`);
  parts.push('## 5. Vận hạn\n');
  parts.push(list(chuDe.get('Vận hạn')) + '\n');
  parts.push('Sao nhập hạn: xem các heading `chuong/p3-03-… > 3.2.x` dưới từng sao ở mục 1, 2.\n');
  parts.push('## 6. Chủ đề khác\n');
  for (const [k, v] of chuDe) if (k !== 'Vận hạn') parts.push(`### ${k}\n\n${list(v)}\n`);
  const out = path.join(CORE_DIR, 'chi-muc-sach.md');
  writeFileSync(out, parts.join('\n'));
  console.log(`Đã ghi ${path.relative(ROOT_DIR, out)} — ${sao.size} sao, ${cung.size} cung, ${chuDe.size} chủ đề`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
