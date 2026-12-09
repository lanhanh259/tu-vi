---
name: tu-vi-luan-la-so
description: Luận lá số tử vi chi tiết theo sách trong data-book/ (Tân Biên là chuẩn) — nhận ảnh hoặc file lá số, chuyển sang YAML, hỏi lại chỗ mờ, tính quan hệ cung và vận hạn nhiều năm bằng script, rồi viết bài luận cho khách không rành tử vi, mọi nhận định có căn cứ và nguồn. Dùng khi người dùng gửi lá số, nhờ "luận lá số", "xem tử vi", "luận thêm/chi tiết hơn" một lá số đã có, hoặc hỏi vận hạn một năm. Không dùng để chuyển sách PDF sang MD hay sửa script core.
---

# Luận lá số tử vi theo sách

Mọi nhận định lấy từ sách trong `data-book/`, kèm CĂN CỨ và NGUỒN. Không dùng kiến thức tử vi ngoài sách.
"Chi tiết" nghĩa là **xét hết mọi yếu tố sách có nói** — không phải viết dài bằng suy diễn.

## Cấu trúc project
```
data-book/                        # CHỈ ĐỌC
  md-tu-vi-dau-so-tan-bien/chuong/   # SÁCH CHUẨN
  md-tu-vi-nghiem-ly-toan-thu/bai/   # SÁCH BỔ TRỢ
core/  quy-tac.yaml  chi-muc-sach.md  scripts/
la-so/<slug>/                     # dữ liệu trung gian, slug KHÔNG DẤU
  cells/ la-so.yaml kiem-tra-chuyen-doi.md quan-he.yaml doi-chieu.md goi-luan.md van-han-nhieu-nam.md
ket-qua/<slug>/luan-giai.md       # bài luận gửi khách
```

## Nguyên tắc chung
1. Không bịa. Chỗ đọc không rõ → ghi `"?"` và hỏi. Không tự an sao để bù chỗ thiếu.
2. Sách: chỉ đọc file trong `chuong/`, `bai/`; file `*-full.md` chỉ để grep. KHÔNG đọc PDF và `_tools/`.
   Hai sách mâu thuẫn → theo sách chuẩn; bổ trợ chỉ bổ sung, ghi "sách bổ trợ". Thí dụ trong sách trái với bảng → theo BẢNG.
3. Vị trí sao theo lá số; quy tắc theo sách. Lệch nhau → ghi cảnh báo, không sửa bên nào.
4. Mọi phép tính (quan hệ cung, đại hạn, tiểu hạn, sao lưu) chạy bằng script, không tính nhẩm.
5. KHÔNG ghi file vào `data-book/`.
6. Dừng ở các ĐIỂM CHỐT, chờ người dùng xác nhận.

## Lệnh script (chạy từ gốc project)
| Lệnh | Ra file |
|---|---|
| `node core/scripts/quan-he.ts la-so/<slug>/la-so.yaml` | `quan-he.yaml` (năm xem in trên lá số) |
| `node core/scripts/doi-chieu.ts la-so/<slug>/la-so.yaml` | `doi-chieu.md` |
| `node core/scripts/goi-luan.ts la-so/<slug>` | `goi-luan.md` (cần `quan-he.yaml`) |
| `node core/scripts/van-han-nhieu-nam.ts la-so/<slug> <từ> <đến>` | `van-han-nhieu-nam.md` |
| `node core/scripts/kiem-nguon.ts ket-qua/<slug>/luan-giai.md` | in lỗi nguồn ra màn hình |
| `cd core && npm test` | test script |

Thiếu đối số đường dẫn thì script mặc định chạy `la-so/h-dan` — luôn truyền đường dẫn.

## Bước 0: Kiểm tra môi trường
- Thiếu `data-book/` → dừng, báo người dùng.
- Thiếu `core/quy-tac.yaml` / `core/chi-muc-sach.md`, hoặc sách đã đổi → làm theo [references/dung-core.md](references/dung-core.md) trước.

## Bước 1: Nhận lá số và hỏi (gộp MỘT lượt hỏi)
- Hỏi: tên (tạo slug không dấu), mảng ưu tiên (sự nghiệp / tài chính / tình duyên / sức khỏe / gia đạo),
  năm xem nếu khác năm in trên lá số, khoảng năm muốn xem vận hạn (mặc định năm xem −3 → +9).
- Chỉ khi lá số chưa có: giới tính, giờ sinh và mức chắc chắn.
- Mảng tình duyên: hỏi thêm năm sinh người kia (nếu có) để so tuổi theo `p2-22` 22.2 — không bắt buộc.
- Đã có `la-so/<slug>/la-so.yaml` → hỏi dùng lại hay chuyển đổi lại. Đã có `luan-giai.md` → hỏi viết mới hay bổ sung phần nào.

## Bước 2: Chuyển ảnh → `la-so/<slug>/la-so.yaml`
Làm theo [references/chuyen-doi-anh.md](references/chuyen-doi-anh.md): kiểm tra ảnh, cắt ô, quy ước tuvi.vn,
**mẫu YAML đúng khóa script đọc**, tự kiểm tra 8 mục → `kiem-tra-chuyen-doi.md`.

### ĐIỂM CHỐT 1: Hỏi rõ lá số
Mỗi mục `?` hoặc ❌ → hỏi (trắc nghiệm nếu có công cụ, tối đa 4 câu một lượt): nêu vị trí cụ thể và phần chữ đọc được;
được nêu "giá trị quy tắc an sao gợi ý" nhưng ghi rõ là gợi ý; cho phép gửi ảnh cắt vùng đó hoặc gõ trực tiếp.
Chỉ ghi vào YAML những gì đã xác nhận. Sau điểm chốt này `la-so.yaml` là nguồn sự thật duy nhất; KHÔNG đọc lại ảnh.

## Bước 3: Tính toán
Chạy lần lượt: `quan-he.ts` → `doi-chieu.ts` → `goi-luan.ts` → `van-han-nhieu-nam.ts` (khoảng năm ở Bước 1).
- Lệch nghiêm trọng (Tứ Hóa gốc, Lộc/Kình/Đà, vị trí chính tinh, Tuần/Triệt, đại vận) → DỪNG, báo người dùng.
- Lệch nhỏ (độ sáng phụ tinh, sao lưu in trên lá số) → ghi lại, đi tiếp.

## Bước 4: Luận → `ket-qua/<slug>/luan-giai.md`
Bố cục, văn phong, khung từng mục: [references/khung-bai-luan.md](references/khung-bai-luan.md).
Đọc chương nào cho phần nào, danh sách soát mỗi cung, chuyên đề mảng ưu tiên: [references/nguon-chi-tiet.md](references/nguon-chi-tiet.md).

### Nguyên tắc luận
1. Nhận định nào cũng có CĂN CỨ (sao, vị trí, quan hệ) và NGUỒN (file > heading). Không có câu sách → không viết.
2. Mỗi cung: mở các đoạn trong `goi-luan.md` **và** các chương bổ sung ở `nguon-chi-tiet.md` mục 1
   (`p2-04` ngoại hình, `p2-16`, `p2-20`, `p2-22`, `p2-23`, `p3-03`, `p3-04`) — `goi-luan.md` không tự liệt kê các chương này.
3. Soát đủ 13 dòng ở `nguon-chi-tiet.md` mục 2 cho mỗi cung; sao nhỏ có heading riêng thì nêu, không bỏ.
4. Hai sách khác nhau → ý sách chuẩn trước, rồi "sách bổ trợ nói thêm: ...".
5. `thieu_quy_tac`, "cần xét tay", `do_tin_cay: thap` → nêu, ghi "chưa đủ căn cứ", không dùng làm kết luận.
6. Câu sách có điều kiện mà lá số không đạt → ghi rõ "không áp dụng, vì ..." (khách hay đọc thấy câu nặng trên mạng; nói rõ vì sao không dính).
7. Độ sáng: M/V/Đ sáng, B trung bình, H mờ ám. Câu sách chỉ nói "sáng/mờ" mà sao ở B → "cần xét tay".
8. Thứ tự xét: chính tinh + độ sáng → Tứ Hóa → tam phương tứ chính → giáp → Tuần/Triệt → cát/sát/sao nhỏ → cách cục.
   Yếu tố mâu thuẫn → nêu cả hai, cân nhắc theo `quy-tac.yaml`.
9. Cách đọc mở rộng sách không nói thẳng (vd tính cách, dáng vẻ người bạn đời từ sao Phu Thê) → đánh dấu 🔎 tham khảo.
10. Văn phong trung tính, nói xu hướng. Không phán chết, yểu, tàn tật, ngày giờ tai nạn (xem `nguon-chi-tiet.md` mục 4).
    Phần sức khỏe ghi rõ không thay chẩn đoán y khoa.

### Chia đợt
- Đợt 1: Cách đọc + Bảng thuật ngữ + mục 1–2 → DỪNG, gửi người dùng xem.
- Đợt 2: mục 3 (10 cung) → DỪNG.
- Đợt 3: mục 4–7 + Đọc nhanh 10 ý (viết sau cùng, đặt đầu bài) → chạy `kiem-nguon.ts`, sửa hết lỗi → DỪNG, báo hoàn thành.

### Tự soát trước mỗi lần dừng
- [ ] Phần nào cũng mở bằng **Nói đơn giản**; thuật ngữ đã giải nghĩa.
- [ ] Mỗi cung đủ 13 dòng soát (dòng không có gì thì bỏ qua, nhưng đã xét).
- [ ] Mỗi nhận định có nguồn; `kiem-nguon.ts` báo 0 lỗi.
- [ ] Mọi 🔎 và ⚠️ có mặt ở mục 7.
- [ ] Bảng vận hạn khớp `van-han-nhieu-nam.md` (năm, tuổi, ô, Thái Tuế).

## Không được
- Luận khi `la-so.yaml` chưa qua ĐIỂM CHỐT 1
- Dùng kiến thức tử vi ngoài `data-book/` mà không đánh dấu `mac-dinh`
- Sửa file trong `data-book/`, hoặc tự sửa lá số cho khớp sách
- Đọc lại ảnh sau khi `la-so.yaml` đã được xác nhận
- Tính đại hạn, tiểu hạn, sao lưu bằng tay
