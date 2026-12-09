# Dựng lại core (khi chưa có hoặc sách thay đổi)

1. `core/quy-tac.yaml`: bảng miếu/vượng/đắc/bình/hãm 14 chính tinh; Tứ Hóa theo 10 can;
   Lộc Tồn/Kình/Đà theo can; ngũ hành các sao; các loại quan hệ cung và mức ảnh hưởng; Tuần/Triệt;
   cách cục + điều kiện; quy tắc vận hạn. Mỗi mục có `nguon`. Cuối file có `thieu_quy_tac: []`.
   Khóa đang được script đọc: `ngu_hanh`, `mieu_ham`, `an_sao`, `phan_loai_sao`, `quan_he_cung`, `tuan_triet`,
   `cach_cuc`, `van_han`, `mau_thuan_da_biet`, `thieu_quy_tac` — giữ nguyên tên.
2. `core/chi-muc-sach.md`: chạy `node core/scripts/chi-muc.ts` (sao / cung / cách cục / vận hạn → `file > heading`).
3. Bảng mặc định, chỉ dùng khi sách không quy định khác, ghi `nguon: mac-dinh`:
   - Tam hợp: Thân-Tý-Thìn, Dần-Ngọ-Tuất, Tị-Dậu-Sửu, Hợi-Mão-Mùi
   - Xung: Tý-Ngọ, Sửu-Mùi, Dần-Thân, Mão-Dậu, Thìn-Tuất, Tị-Hợi
   - Nhị hợp: Tý-Sửu, Dần-Hợi, Mão-Tuất, Thìn-Dậu, Tị-Thân, Ngọ-Mùi
   - Lục hại: Tý-Mùi, Sửu-Ngọ, Dần-Tị, Mão-Thìn, Thân-Hợi, Dậu-Tuất
   - Ngũ hành cung: Dần Mão Mộc; Tị Ngọ Hỏa; Thân Dậu Kim; Hợi Tý Thủy; Thìn Tuất Sửu Mùi Thổ
4. Chạy `cd core && npm test`, rồi `node core/scripts/kiem-nguon.ts la-so/<slug>/goi-luan.md` để soát mọi `nguon`.
5. Báo cáo `thieu_quy_tac` và chỗ sách in sai → DỪNG, chờ người dùng xác nhận.
