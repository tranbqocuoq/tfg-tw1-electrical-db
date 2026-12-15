# TFG Vietnam TW1 — TVC Electrical Project Database

Cơ sở dữ liệu kỹ thuật chuẩn hóa (**SQLite + JSON + CSV**) cho dự án **3D SCADA Digital Twin — TFG Vietnam Feedmill TW1 (TVC Electrical)**, kèm giao diện tra cứu trực tuyến trên **GitHub Pages** và bộ công cụ nạp dữ liệu từ bản `PRO 130+` hoặc file CSV.

## Cấu trúc thư mục

```text
tfg-tw1-electrical-db/
├── index.html                        # Giao diện web tra cứu Database cho GitHub Pages
├── schema/schema.sql                 # Lược đồ quan hệ 7 bảng (chuẩn SQLite / dễ chuyển PostgreSQL)
├── db/tfg_tw1_electrical.sqlite      # File SQLite Database chính
├── data/
│   ├── json/*.json                   # Dữ liệu JSON tự động đồng bộ từ SQLite (cho web / SCADA)
│   └── csv/*.csv                     # Dữ liệu CSV (UTF-8 BOM, mở thẳng bằng Excel)
├── seeds/seed_sample_data.mjs        # Dữ liệu mẫu chuẩn theo thực tế TFG TW1 (MDB1–MDB3, BS1034...)
└── scripts/
    ├── build_db.mjs                  # Khởi tạo/tạo lại SQLite + xuất JSON & CSV
    ├── export_db.mjs                 # Xuất SQLite -> data/json & data/csv
    ├── import_pro_html.mjs           # Nạp tự động dữ liệu từ file HTML PRO 130+ hoặc thư mục JSON
    ├── import_csv.mjs                # Nạp lại bảng CSV đã chỉnh sửa trên Excel vào SQLite
    └── stats.mjs                     # Xem nhanh số dòng của từng bảng
```

## 7 Bảng dữ liệu chính (`schema/schema.sql`)

| Bảng | Mô tả |
|---|---|
| `panels` | Danh mục tủ điện chính (`MDB1`, `MDB2`, `MDB3`, bản vẽ `AVT68794`, điện áp, vị trí) |
| `feeders` | Danh mục ngăn lộ / động cơ (`PRO62_FEEDER_DB`: mã feeder, công suất kW, MCCB/Motor-CB, Contactor, Relay, đèn báo XA2, cáp) |
| `devices` | Thiết bị 3D trong nhà máy (`P2_REG` / `P2_DEV`: tagname, tọa độ X/Y/Z, cao độ, thông số Outside & Inside) |
| `spare_parts` | Kho phụ tùng điện (SKU, tồn kho, định mức tối thiểu, vị trí kho, ngăn lộ tương thích) |
| `downtime_logs` | Nhật ký sự cố & bảo trì (Downtime — đồng bộ được với Google Sheets) |
| `cad_layouts` | Danh mục bản vẽ CAD / PDF nguồn (MDB1–3, Flowchart, Network, Layout) |
| `clash_audits` | Nhật ký kiểm toán va chạm 3D theo từng phiên bản (`PRO 129`, `PRO 130`, ...) |

## Lệnh sử dụng (Node.js ≥ 22.5, không cần cài thêm package ngoài)

```powershell
# 1. Tạo lại SQLite từ schema + dữ liệu mẫu và xuất JSON/CSV
npm run db:build

# 2. Xem thống kê số lượng bản ghi
npm run db:stats

# 3. Nạp toàn bộ dữ liệu thật từ file HTML PRO 130 (hoặc thư mục data/ giải nén từ ZIP)
npm run db:import-pro -- "path\to\scada_digital_twin_3d_tfg_vietnam_tw1_PRO130_GSHEETS_AUTOSYNC.html"

# 4. Chỉnh sửa bằng Excel trên data/csv/*.csv rồi nạp ngược vào SQLite + cập nhật JSON
npm run db:import-csv -- feeders data/csv/feeders.csv

# 5. Xuất lại toàn bộ JSON & CSV sau khi chỉnh SQLite
npm run db:export
```
