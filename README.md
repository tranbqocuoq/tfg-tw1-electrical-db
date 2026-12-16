<p align="center">
  <img src="assets/thai_viet_logo.png" alt="Thai Viet Corporation Logo" width="180" />
</p>

<h1 align="center">THAI VIET CORPORATION — TFG VIETNAM ELECTRICAL DATABASE</h1>

<p align="center">
  <strong>Hệ thống Cơ sở Dữ liệu Kỹ thuật Điện, Biểu mẫu Chuẩn ISO &amp; Nền tảng Đồng bộ 2 Chiều (GitHub • Google Sheets • 3D SCADA Digital Twin • Android App)</strong>
</p>

---

## 1. Tổng quan kiến trúc hệ thống

Hệ thống hợp nhất toàn bộ dữ liệu kỹ thuật điện nhà máy thức ăn chăn nuôi **Thai Viet Feedmill (TW1 & TW2)** trên 4 lớp đồng bộ khép kín:

```text
┌────────────────────────────┐      JSON / SQLite / Releases      ┌─────────────────────────────┐
│  GitHub Engineering DB     │ ─────────────────────────────────► │  Android App (Offline-First)│
│  tranbqocuoq/tfg-tw1-...   │                                    │  "Thai Viet Equipment"      │
│  • 533 Feeders (MDB1–MDB3) │                                    │  • 100% Full-Screen SCADA   │
│  • 1,623 Devices (3D/Reg)  │                                    │  • Tự động báo OTA / APK    │
│  • 76 Spare SKUs           │                                    └──────────────┬──────────────┘
│  • Web Portal + Biểu mẫu   │                                                   │
└─────────────┬──────────────┘                                                   │ 2-Way Auto-Sync
              │ npm run db:sync-sheets                                           ▼
              └─────────────────────────►  Google Sheets (Apps Script /exec)  ◄──┘
                                           • Tab Downtime (BM-TV-DT-01)
                                           • Tab Spare_Stock (BM-TV-SP-02)
```

---

## 2. Danh mục 7 bảng dữ liệu chuẩn hóa (`schema/schema.sql`)

| STT | Bảng dữ liệu | Số lượng hiện tại | Tệp JSON (Web/App) | Tệp CSV (Excel) | Mô tả kỹ thuật |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 1 | `panels` | **3** | [panels.json](data/json/panels.json) | [panels.csv](data/csv/panels.csv) | Tủ điện phân phối chính `MDB1`, `MDB2`, `MDB3` (Bản vẽ `AVT68794`) |
| 2 | `feeders` | **533** | [feeders.json](data/json/feeders.json) | [feeders.csv](data/csv/feeders.csv) | Toàn bộ ngăn lộ động lực (`PRO62_FEEDER_DB`: kW, CB, Contactor, OVL, Cáp) |
| 3 | `devices` | **1,623** | [devices.json](data/json/devices.json) | [devices.csv](data/csv/devices.csv) | Danh mục thiết bị toàn nhà máy (`P2_DEV` + `P2_REG`: cao độ, Outside/Inside) |
| 4 | `spare_parts` | **76** | [spare_parts.json](data/json/spare_parts.json) | [spare_parts.csv](data/csv/spare_parts.csv) | Danh mục phụ tùng dự phòng điện (`PRO48_SKUS`: Part No., Hãng, Tồn kho) |
| 5 | `downtime_logs` | **2+** | [downtime_logs.json](data/json/downtime_logs.json) | [downtime_logs.csv](data/csv/downtime_logs.csv) | Nhật ký sự cố & dừng máy điện (đồng bộ 2 chiều Google Sheets) |
| 6 | `cad_layouts` | **6** | [cad_layouts.json](data/json/cad_layouts.json) | [cad_layouts.csv](data/csv/cad_layouts.csv) | Danh mục bản vẽ As-Built, Flowchart, Layout, Network |
| 7 | `clash_audits` | **5** | [clash_audits.json](data/json/clash_audits.json) | [clash_audits.csv](data/csv/clash_audits.csv) | Lịch sử kiểm toán va chạm 3D theo từng phiên bản `PRO` |

- **File SQLite tổng hợp:** [db/tfg_tw1_electrical.sqlite](db/tfg_tw1_electrical.sqlite)
- **Cổng tra cứu Web & In Biểu mẫu A4/PDF:** [index.html](index.html)

---

## 3. Bộ Biểu mẫu Kỹ thuật Chuẩn ISO (`docs/forms/`)

Mọi biểu mẫu đều có **2 định dạng**: bản Markdown lưu Git trong `docs/forms/` và bản **tự điền dữ liệu thật + in khổ A4 / xuất PDF 1 chạm** ngay trong [index.html](index.html) (tab **📋 Biểu mẫu chuẩn**):

| Mã biểu mẫu | Tên biểu mẫu | Tệp chuẩn | Ứng dụng |
| :--- | :--- | :--- | :--- |
| **`BM-TV-DT-01`** | Phiếu Báo Cáo Sự Cố & Dừng Máy (Downtime Report) | [BM-TV-DT-01_Downtime_Report.md](docs/forms/BM-TV-DT-01_Downtime_Report.md) | Báo cáo sự cố ca trực, phân tích Root Cause & ký duyệt |
| **`BM-TV-SP-02`** | Phiếu Xuất / Nhập Kho Phụ Tùng Điện (Spare Parts Slip) | [BM-TV-SP-02_Spare_Parts_Slip.md](docs/forms/BM-TV-SP-02_Spare_Parts_Slip.md) | Xuất/nhập vật tư theo 76 SKU, kiểm soát định mức tồn tối thiểu |
| **`BM-TV-EQ-03`** | Phiếu Lý Lịch Ngăn Lộ & Thiết Bị Điện (Spec Sheet) | [BM-TV-EQ-03_Equipment_Spec_Sheet.md](docs/forms/BM-TV-EQ-03_Equipment_Spec_Sheet.md) | In lý lịch **OUTSIDE / INSIDE** cho từng ngăn lộ trong 533 feeders |

---

## 4. Đồng bộ Google Sheets & App Android (**Thai Viet Equipment**)

- **Script Google Apps Script chuẩn hợp nhất (PRO 130/136 + CLI + Tự định dạng bảng chuyên nghiệp):** [google_sheets/Code.gs](google_sheets/Code.gs)
- **Tệp phát hành cập nhật tự động (OTA HTML & APK):** [app-update/version.json](app-update/version.json)
- **Tải ứng dụng Android (`Thai Viet Equipment`):** Xem mục [GitHub Releases](https://github.com/tranbqocuoq/tfg-tw1-electrical-db/releases)

---

## 5. Bộ lệnh vận hành nhanh (Node.js ≥ 22.5)

```powershell
# Xem thống kê số lượng bản ghi từng bảng trong SQLite
npm run db:stats

# Nạp toàn bộ dữ liệu thật từ bản HTML PRO mới (vd: PRO 136)
npm run db:import-pro -- "C:\Users\LENOVO\Downloads\TFG_TW1_TW2_PRO136.html"

# Đồng bộ 2 chiều SQLite <-> Google Sheets
npm run db:sync-sheets -- "<WEB_APP_URL_/exec>" "<SECRET_KEY>"

# Phát hành bản cập nhật OTA HTML mới xuống toàn bộ điện thoại đang cài App
powershell -ExecutionPolicy Bypass -File scripts/publish_update.ps1 -Tag "pro136" -HtmlVersion 136 -HtmlPath "C:\Users\LENOVO\Downloads\TFG_TW1_TW2_PRO136.html" -Notes "PRO 136: TW1 + TW2 0/186 va cham"
```
