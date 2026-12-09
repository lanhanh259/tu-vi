# Chuyển ảnh lá số → `la-so/<slug>/la-so.yaml`

## Mục lục
1. Kiểm tra ảnh
2. Tiền xử lý
3. Quy ước lá số tuvi.vn
4. Mẫu YAML (đúng định dạng script đọc)
5. Tự kiểm tra → `kiem-tra-chuyen-doi.md`

## 1. Kiểm tra ảnh trước khi đọc
Cạnh ngắn dưới khoảng 1000px, ảnh mờ hoặc nén, mất mép, chụp nghiêng → nói rõ vấn đề và xin ảnh khác.
Gợi ý cho người dùng: chụp màn hình gốc, gửi dạng file thay vì ảnh nén qua chat, bật hiển thị tên sao đầy đủ.

## 2. Tiền xử lý
Dùng Python + Pillow cắt ảnh theo lưới 4×4: 12 ô viền → `cells/<dia_chi>.png`, khối 2×2 ở giữa →
`cells/trung-tam.png`. Bỏ dải chú thích ở đáy, cắt rộng thêm khoảng 10px mỗi bên, phóng 2×.
Đọc từng ô riêng lẻ. Ảnh gốc chỉ dùng để xác định vị trí Tuần/Triệt.

## 3. Quy ước lá số tuvi.vn
- Địa chi của cung = chữ góc trên trái dạng "<Can>.<Chi>" (vd "K.Mùi"). KHÔNG dùng vòng địa chi in ở mép trong ô giữa.
- Dòng 2 góc trái ("+Thổ") = Âm/Dương + ngũ hành của cung. Số góc trên phải = tuổi bắt đầu đại vận.
- "+"/"-" trước tên chính tinh = Âm/Dương của sao → giữ trong `ten_goc`.
- Màu chữ = ngũ hành (xám Kim, xanh Mộc, đen Thủy, đỏ Hỏa, cam Thổ) → không chép màu.
- Độ sáng: M Miếu, V Vượng, Đ Đắc, B Bình hòa, H Hãm. Phụ tinh có độ sáng ghi dạng `"Đà La (Đ)"`.
- Ô đen Tuần/Triệt nằm trên ranh giới → thuộc CẢ HAI cung kề nhau.
- Tên cung có "<THÂN>" → `than: true` ở cung đó.
- Nhãn "Th.n" (góc trên phải), "ĐV.xxx" (đáy trái), "LN.xxx" (đáy phải), can cung, hành cung → `nhan_khac`, không diễn giải.
- Sao có tiền tố "L." (sao lưu, Tứ Hóa lưu) → để trong `phu_tinh_khac` NGUYÊN tiền tố "L.". Script tự tách ra, không tính là sao gốc.
- Vùng hay sai: chữ bị đè ở đáy ô, chữ bị ô Tuần/Triệt che, chữ xám nhạt (đọc lại riêng một lượt).

## 4. Mẫu YAML
Script `core/scripts/lib.ts` và `quan-he.ts` đọc đúng các khóa dưới đây. Đổi tên khóa là script hỏng.

```yaml
nguon_la_so: "tuvi.vn - Lá số #..."
ghi_chu_ky_hieu: >-
  (quy ước ký hiệu đã dùng khi chép)
thong_tin:
  ho_ten: ""
  gioi_tinh: "Nữ"                  # Nam | Nữ
  am_duong: "Dương Nữ"             # Dương Nam | Âm Nam | Dương Nữ | Âm Nữ — quyết định chiều đại hạn
  ngay_sinh_duong: "25/9/1998"
  ngay_sinh_am: "5/8/1998"         # d/m/yyyy — script lấy năm âm ở cuối để tính tuổi
  gio_sinh: "4 giờ 0 phút - Mậu Dần"
  nam_can_chi: "Mậu Dần"
  ban_menh: "Thành Đầu Thổ"        # chữ cuối phải là hành
  cuc: "Hỏa Lục Cục"               # chữ đầu phải là hành
  menh_chu: ""
  than_chu: ""
  than_cu: "Quan Lộc"
  tuan: ["Thân", "Dậu"]
  triet: ["Tý", "Sửu"]
  khac:
    can_chi_thang: ""
    can_chi_ngay: ""
    can_chi_gio: ""
    nam_xem: "Bính Ngọ (2026), 29 tuổi"   # đúng dạng "<Can> <Chi> (<năm>), <n> tuổi"
    quan_he_cuc_menh: ""
    can_luong: ""
    lai_nhan_cung: ""
cung:                                # đủ 12 cung
  - ten: "Mệnh"
    dia_chi: "Mùi"
    dai_van: 6                       # số
    # than: true                     # chỉ thêm ở cung có "<THÂN>"
    chinh_tinh:
      - { sao: "Thiên Tướng", ten_goc: "+THIÊN TƯỚNG", do_sang: "Đ" }
    tu_hoa: []                       # "Hóa Lộc", "Hóa Quyền", "Hóa Khoa", "Hóa Kỵ" (gốc)
    cat_tinh: ["Thiên Việt"]         # Tả Phù, Hữu Bật, Văn Xương, Văn Khúc, Thiên Khôi, Thiên Việt, Lộc Tồn, Thiên Mã
    sat_tinh: []                     # Kình Dương, Đà La, Hỏa Tinh, Linh Tinh, Địa Không, Địa Kiếp — kèm "(H)" nếu có
    phu_tinh_khac: []                # các sao còn lại + sao "L.xxx"
    trang_sinh: "Tử"
    nhan_khac: { can_cung: "K.Mùi", hanh_cung: "-Thổ", thang: "Th.1", dv: "ĐV.PHÚC", ln: "LN.TÀI" }
can_xac_nhan: []
canh_bao: []
```
KHÔNG ghi quan hệ cung (tam hợp, xung chiếu...) vào file này — `quan-he.ts` tính.
Dữ liệu nhìn thấy mà mẫu chưa có khóa → thêm khóa mới, ghi lý do vào `canh_bao`; không bỏ.

## 5. Tự kiểm tra → `kiem-tra-chuyen-doi.md` (bảng ✅ / ❌ / ?)
1. Đủ 12 cung, 12 địa chi, không trùng.
2. Đủ 12 tên cung, không trùng.
3. Đủ 14 chính tinh, không thiếu, không lặp.
4. Đủ 4 Hóa gốc (Lộc, Quyền, Khoa, Kỵ), mỗi Hóa một lần.
5. Có Lộc Tồn, Kình Dương, Đà La; Kình và Đà kẹp cung có Lộc Tồn.
6. Tuần và Triệt mỗi thứ chiếm 2 địa chi liền nhau.
7. Đại vận tăng đều 10 năm theo một chiều vòng.
8. Có đúng một cung Thân cư.
