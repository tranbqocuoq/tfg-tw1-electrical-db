# CÔNG TY CỔ PHẦN THÁI VIỆT (THAI VIET CORPORATION)
## PHIẾU LÝ LỊCH NGĂN LỘ & THIẾT BỊ ĐIỆN (FEEDER & EQUIPMENT SPEC SHEET)

| Thông tin tài liệu | Chi tiết |
|---|---|
| **Mã biểu mẫu** | `BM-TV-EQ-03` |
| **Phiên bản** | `Rev.01` |
| **Bản vẽ tham chiếu** | `AVT68794` (MDB1, MDB2, MDB3 As-Built) & SCADA Digital Twin `PRO 130 / PRO 136` |
| **Tạo bản in tự động** | Mở `index.html` → tab **📋 Biểu mẫu chuẩn (In PDF)** → chọn bất kỳ 1 trong **533 ngăn lộ thật** |

---

### I. Thông tin định danh

| Tham số | Giá trị mẫu (`BS1034`) |
|---|---|
| **Mã ngăn lộ (Feeder)** | `BS1034` |
| **Tủ điện cấp nguồn** | `MDB3 PANEL` (`3P 4W 400/230VAC — 50Hz`) |
| **Mã thiết bị dây chuyền (Tag)** | `T1-BMX-FDR-012` |
| **Mô tả phụ tải** | Screw Feeder Dia. 400 mm (`5.5 kW`) |
| **Tờ bản vẽ As-Built** | `AVT68794 — Sheets A-06, A-19, A-20, A-21` |

### II. Cấu tạo mặt ngoài cánh tủ (OUTSIDE — Front View)
- **Nhãn tên thiết bị (Nameplate / Tagname):** Tấm Acrylic / PVC nền đen chữ trắng khắc mã `BS1034` kèm số thứ tự ngăn lộ.
- **Cụm đèn báo trạng thái (230VAC — Schneider XA2):**
  - `RUN` (Đang chạy): `XA2EVM3LC` — Xanh lá (`-H1+`)
  - `STOP` (Dừng): `XA2EVM4LC` — Đỏ (`-H2+`)
  - `OVERLOAD / FAULT` (Quá tải): `XA2EVM8LC` — Vàng (`-H3+`)
- **Điều khiển:** Qua PLC (không bố trí nút nhấn Start/Stop tại chỗ).

### III. Thiết bị đóng cắt & bảo vệ bên trong tủ (INSIDE — Inner View)
- **Đóng cắt động lực:** Motor-CB `Schneider GV2P16` (100kA, 9–14A, `-QF+`) & Contactor `Schneider LC1D18M7` (18A, cuộn hút 230VAC, `-KM+`).
- **Bảo vệ & điều khiển:** `MCB 1P/6A` (`-QCR+`) / cầu chì 6A; Rơ-le trung gian `Schneider RXM4` (230VAC) cho PLC Start/Stop (`-R+`) và báo quá tải (`-RO+`).
- **Đấu nối & cáp:** Cầu đấu động lực `-TB+` (U, V, W, G), cầu đấu điều khiển `-TX+`, cáp `IEC02 2.5 mm²`, tiếp địa `BUS G (25%)`.

### IV. Xác nhận hồ sơ

| Kỹ thuật viên lập phiếu | Tổ trưởng Bảo trì Điện | Quản lý Kỹ thuật Nhà máy |
| :---: | :---: | :---: |
| *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* |
| | | |
