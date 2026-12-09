---
name: tu-vi-lap-va-luan
description: Chỉ cần gửi ngày giờ sinh (nói rõ dương lịch hay âm lịch, kèm giới tính) là tự lập lá số trên tuvi.vn bằng Chrome, tick đủ tùy chọn, lấy dữ liệu từ HTML và đối chiếu với ảnh chụp, dựng la-so.yaml rồi chạy hết quy trình luận ra ket-qua/<slug>/luan-giai.md. Dùng khi người dùng gõ "/tu-vi-lap-va-luan", "lập và luận lá số", hoặc gửi ngày giờ sinh nhờ xem tử vi mà chưa có ảnh lá số. Đã có ảnh/file lá số thì dùng tu-vi-luan-la-so. Không dùng để chuyển sách PDF hay sửa script core.
---

# Lập lá số trên tuvi.vn → luận ra file

Đầu vào chỉ là ngày giờ sinh. Đầu ra là `ket-qua/<slug>/luan-giai.md`. Phần luận làm đúng theo skill `tu-vi-luan-la-so`
(mở SKILL.md và references của skill đó khi tới Bước 4); skill này chỉ thay Bước 1–2 của nó.

## Bước 1: Nhận thông tin (một lượt hỏi, chỉ hỏi cái còn thiếu)
Bắt buộc: **ngày/tháng/năm + giờ phút sinh**, **dương lịch hay âm lịch** (không đoán), **giới tính**.
Âm lịch: hỏi thêm có phải tháng nhuận không. Tên: không có thì đặt theo ghi chú người dùng, slug không dấu
(tên + năm sinh, vd `lan-1995`). **Không hỏi** mảng ưu tiên, năm xem, khoảng năm: mặc định luận đủ mọi mảng,
năm xem = năm hiện tại, vận hạn từ năm xem −3 đến +9. Người dùng nói khác thì theo.
Giờ sinh không chắc → nói rõ ở đầu bài luận; muốn phân định giờ thì theo memory `tu-vi-xac-dinh-gio-sinh`.
Đã có `la-so/<slug>/la-so.yaml` → hỏi dùng lại hay lập lại.

## Bước 2: Lập lá số bằng Chrome
Đọc skill `claude-in-chrome` trước, nạp tool một lượt. Mở tab MỚI, xong việc thì đóng.

1. Mở `https://tuvi.vn/lap-la-so-tu-vi`. Tắt banner cookie bằng nút "Từ chối". Banner làm trang dựng lại nên **ref cũ mất**; đọc lại trang sau khi tắt.
2. Điền form. Cách chắc nhất là chạy JS theo thuộc tính `name` (đã kiểm ngày 9/12/2026), rồi bấm nút "Lập lá số":
   `name` (họ tên), `dayOfDOB`, `monthOfDOB`, `yearOfDOB`, `calendar` (radio `#lichDuongRes` = dương, `#lichAmRes` = âm),
   `hourOfDOB` (0–23), `minOfDOB`, `gender` (radio `#male2Res` = Nam, `#female2Res` = Nữ), `viewYear`, `viewMonth`.
   Đặt giá trị bằng setter gốc của `HTMLInputElement/HTMLSelectElement` rồi bắn `input` và `change`, vì form là framework.
   Chạy JS bấm nút xong trang chuyển hướng nên **không `await` chờ lâu trong cùng lệnh**; gọi lệnh khác sau.
   Ô tên có thể bị tự điền sẵn hoặc cắt chữ, đọc lại giá trị trước khi gửi.
   Chọn âm lịch mà có tháng nhuận: chụp màn hình form, tìm ô chọn nhuận, nếu không thấy thì hỏi người dùng.
3. Kiểm tra ngay trang kết quả (ô giữa "Lá Số Tử Vi"): ngày dương + ngày âm + giờ + can chi **khớp điều người dùng gửi**.
   Người dùng gửi dương → ngày âm trên trang phải đúng; gửi âm → ngày dương trang tính ra thì ghi vào bài luận. Lệch → dừng, báo.
   Có thể hiện quảng cáo toàn màn hình (URL thêm `#google_vignette`) che lá số: bấm chữ "Đóng" ở góc phải trên cùng, không bấm vào quảng cáo.
4. **Tick đủ mọi ô "Tương tác lá số"** trước khi lấy dữ liệu: `#xemCungChieu`, `#click-tu-hoa-phai`,
   `#click-an-sao-luu-dai-van`, `#click-an-sao-luu-tu-duc` (hai ô đầu thường đã tick). Không tick thì các sao ĐV., LN. (tứ đức), phi hóa không hiện. Đừng bật "Ẩn thông tin sinh".
   Ô "Năm xem" ở cột phải đặt theo năm xem đã chọn.

## Bước 3: Lấy dữ liệu: ảnh chụp + HTML, đối chiếu cả hai
**Không tin riêng DOM.** DOM có thể sai: phần tử ẩn (`.d-none`) còn sót, Tuần/Triệt nằm trên đường viền giữa hai cung
(DOM chỉ cho lớp `triet-position-*`, không nói thuộc cung nào), chữ nhìn thấy khác chữ trong HTML. Ảnh cũng có thể sai: chữ đè, dính nhau.
Vì vậy lấy cả hai và đối chiếu.

1. **Ảnh (lưu về đĩa)**: cuộn tới lá số, chụp toàn bộ lá số, rồi zoom từng ô cung 1 lần khi cần.
   Lưu `la-so/<slug>/la-so.png` bằng `save_to_disk`. Nút "Lưu lá số" / "In lá số" của trang chưa được kiểm (có thể đòi đăng nhập); thử thấy phiền thì dùng ảnh chụp.
2. **HTML**: chạy nguyên nội dung [scripts/trich-la-so.js](scripts/trich-la-so.js) bằng `javascript_tool`. Nó tick ba ô còn thiếu, trả JSON gồm 12 `td.cung`
   (mỗi ô có `id` dạng `parent-menh`, danh sách chữ kèm lớp CSS, vị trí Tuần/Triệt), và khối giữa. Lưu JSON ra `la-so/<slug>/dom.json`.
   Chữ bị dính nhau trên ảnh thì mở dev tool/đọc HTML lấy đúng, không đoán.
   Đừng trả `location.href` trong kết quả JS: URL có ngày sinh nên công cụ chặn cả kết quả. Kết quả dài bị cắt ở ~3 cung/lần: gán vào `window.__r` rồi đọc theo từng nhóm cung.
   Kết quả bị cắt vì dài → lấy theo từng cung (`ref_id` của `read_page` hoặc lọc theo `td.id`).
3. **Đối chiếu từng cung**, lập bảng trong `kiem-tra-chuyen-doi.md`:
   - Có trong ảnh mà không có trong DOM, hoặc ngược lại → **không tự chọn**, ghi `?`, hỏi người dùng ở ĐIỂM CHỐT 1.
   - Khác nhau chỉ ở cách viết (dấu, hoa/thường, dấu cách) → lấy chữ của DOM.
   - Tuần/Triệt: vị trí cuối cùng lấy từ **ảnh** (ô đen nằm ở ranh giới nào), DOM chỉ xác nhận.
   - Độ sáng `(M)(V)(Đ)(B)(H)` lấy từ DOM; ảnh không rõ thì kệ.
   - Sau khi tick tứ hóa phái, mỗi cung có thể hiện thêm dòng "Hóa Lộc/Quyền/Khoa/Kỵ" (phi hóa theo can cung) nằm cạnh Hóa gốc; phân biệt bằng lớp CSS cha (`p`) trong JSON và vị trí trên ảnh, đừng gộp thành Tứ Hóa gốc.
   - Phi hóa lấy ở trường `phiHoa` của JSON (dạng "Hóa Lộc - Phúc Đức", "Tự Hóa Kỵ" = tự hóa). Tên cung đích là chữ nằm cạnh thẻ `<span>`, nên cách chỉ lấy lá DOM sẽ làm rơi; `loose` giữ chữ lẻ kiểu này.
   - Ảnh hay sai ở chữ đè nhau (vd ô Phụ Mẫu: "ĐV. H Quyền" chồng lên dòng phi hóa), ở đó tin DOM; ảnh chỉ để xác nhận có/không có sao và vị trí Tuần/Triệt.
   - Tên sao khác chuẩn sách (vd trang ghi "Đầu Quân", sách/YAML cũ ghi "Đẩu Quân") → chuẩn hóa theo `core/quy-tac.yaml`/sách và ghi vào `canh_bao`.
   - Sao có tiền tố `L.` (lưu năm), `ĐV.` (đại vận) chép đúng tiền tố, quy ước ở `tu-vi-luan-la-so/references/chuyen-doi-anh.md` mục 3.
4. Dựng `la-so/<slug>/la-so.yaml` đúng mẫu mục 4 của `chuyen-doi-anh.md` (đúng khóa script đọc), `nguon_la_so` ghi "tuvi.vn (HTML + ảnh)". Rồi tự kiểm 8 mục (mục 5 cùng file).
5. Sau khi chạy `doi-chieu.ts` ở Bước 4, lệch với quy tắc an sao là **kiểm tra độc lập thứ ba**: lệch nặng tức là có chỗ chép sai, quay lại đối chiếu.

### ĐIỂM CHỐT 1 (chỉ dừng khi cần)
Chỉ hỏi người dùng khi ảnh và HTML mâu thuẫn, hoặc 8 mục có ❌/?. Mọi thứ khớp thì đi tiếp, **không dừng chờ xác nhận**.
Sau bước này `la-so.yaml` là nguồn sự thật duy nhất, không đọc lại ảnh.

### Kết quả kiểm chứng (lá số h-dan, 25/9/1998 3 giờ 30 Nữ dương lịch)
Lập lại trên tuvi.vn rồi so với `la-so/h-dan/la-so.yaml` đã xác nhận tay: khối giữa và cả 12 cung khớp từng sao, độ sáng, nhãn ĐV./L., 4 dòng phi hóa và "Tự Hóa"; cung Thân cư ở Quan Lộc (`<Thân>`); Tuần nằm trên ranh giới Thân–Dậu đúng như ảnh.
Chỉ lệch chữ "Đầu Quân/Đẩu Quân". Chưa so: Tứ Hóa gốc từng cung (cần tách khỏi phi hóa bằng lớp CSS cha) và vị trí Triệt Tý–Sửu trên ảnh. Phải so hai mục này khi lập lá số mới.

## Bước 4: Tính toán và luận, một mạch tới file cuối
Chạy theo `tu-vi-luan-la-so` Bước 3: `quan-he.ts` → `doi-chieu.ts` → `goi-luan.ts` → `van-han-nhieu-nam.ts` (từ năm xem −3 đến +9). Luôn truyền đường dẫn.
Rồi viết `ket-qua/<slug>/luan-giai.md` theo Bước 4 của skill đó (khung, nguồn, văn phong khách đời thường), nhưng
**không dừng sau từng đợt**: làm hết 3 đợt rồi mới báo. Chia nhóm cung cho subagent song song, việc cơ học dài giao Sonnet
(theo memory `tu-vi-giao-subagent-re`). Cuối cùng chạy `kiem-nguon.ts`, sửa tới 0 lỗi.
Chỉ dừng giữa chừng khi lệch nghiêm trọng (Tứ Hóa gốc, Lộc/Kình/Đà, vị trí chính tinh, Tuần/Triệt, đại vận).

## Bước 5: Báo kết quả
Đường dẫn file luận, ảnh lá số, tóm tắt 3–5 dòng, kèm: mục `?` còn lại, chỗ ảnh–HTML từng lệch và cách xử lý, giờ sinh có chắc không.

## Không được
- Dùng riêng DOM hoặc riêng ảnh mà bỏ bước đối chiếu
- Quên tick ba ô tùy chọn trước khi lấy dữ liệu
- Đoán dương/âm lịch khi người dùng không nói
- Tự sửa lá số cho khớp sách
- Để lại tab Chrome đã mở khi xong
- Ghi gì vào `data-book/`
