# CÔNG TY CỔ PHẦN THÁI VIỆT (THAI VIET CORPORATION)
## NHẬT KÝ SỰ CỐ & BÀN GIAO CA KỸ THUẬT (TVC ENGINEERING SHIFT INCIDENT LOG)

| Thông tin biểu mẫu | Chi tiết |
|---|---|
| **Mã biểu mẫu** | `BM-TV-DT-01` (chuẩn theo `TVC_Engineering_Shift_Incident_Log.xlsx`) |
| **Phiên bản** | `Rev.02` (17 cột song ngữ Anh–Việt) |
| **Đơn vị áp dụng** | Phòng Kỹ Thuật Điện — Nhà máy Thức ăn Chăn nuôi TW1 & TW2 |
| **Nguồn đồng bộ** | App **Thai Viet Equipment** ↔ Google Sheets (`Downtime`) ↔ `data/csv/downtime_logs.csv` |

---

### Bảng tiêu chuẩn 17 cột (khớp 100% `TVC_Engineering_Shift_Incident_Log.xlsx`)

| STT | Tiêu đề cột (EN / VI) | Mã trường DB | Quy cách ghi nhận |
| :-: | :--- | :--- | :--- |
| 1 | **Report date** / *Ngày báo cáo* | `report_date` | `dd/MM/yyyy` (chỉ ngày/tháng/năm, vd: `16/12/2026`, không kèm `GMT+0700`) |
| 2 | **Shift** / *Ca* | `shift` | `Shift 1 (06:00-14:00)` / `Shift 2` / `Shift 3` |
| 3 | **Reported by** / *Người báo cáo* | `reported_by` | Họ tên kỹ thuật viên / Tổ Điện |
| 4 | **Record type** / *Loại ghi nhận* | `record_type` | `Breakdown`, `Overload`, `Sensor/PLC`, `Planned PM`, `Handover` |
| 5 | **Equipment name / ID** / *Thiết bị / mã thiết bị* | `equipment_id` | Mã thiết bị & Feeder (vd: `T1-BMX-FDR-012 (BS1034)`) |
| 6 | **Affected line** / *Dây chuyền bị ảnh hưởng* | `affected_line` | Khu vực / Dây chuyền / Tủ MDB (vd: `Batching Line — MDB3`) |
| 7 | **Incident description and impact** / *Mô tả sự cố và ảnh hưởng* | `incident_description` | Hiện tượng, cảnh báo SCADA và mức độ ảnh hưởng sản xuất |
| 8 | **Time detected** / *Thời điểm phát hiện* | `time_detected` | `HH:MM` |
| 9 | **Line stopped?** / *Dừng dây chuyền?* | `line_stopped` | `Yes` / `No` |
| 10 | **Downtime start** / *Bắt đầu dừng* | `downtime_start` | `HH:MM` |
| 11 | **Estimated restart** / *Dự kiến chạy lại* | `estimated_restart` | `HH:MM` |
| 12 | **Actual restart** / *Thực tế chạy lại* | `actual_restart` | `HH:MM` |
| 13 | **Status** / *Trạng thái* | `status` | `Open` / `In Progress` / `Closed` / `Monitoring` |
| 14 | **Downtime (min)** / *Thời gian dừng (phút)* | `downtime_min` | Số phút dừng máy thực tế |
| 15 | **Action taken** / *Xử lý đã thực hiện* | `action_taken` | Các bước khắc phục, thông số đo kiểm (dòng, cách điện…) |
| 16 | **Handover actions** / *Việc cần bàn giao* | `handover_actions` | Nội dung cần ca sau theo dõi / xử lý tiếp |
| 17 | **Follow-up owner** / *Người xử lý tiếp* | `follow_up_owner` | Tên kỹ sư / tổ trưởng phụ trách ca tiếp theo |

---

### Xác nhận bàn giao ca

| Người báo cáo (Reported by) | Tổ trưởng Điện xác nhận | Người nhận bàn giao (Follow-up owner) |
| :---: | :---: | :---: |
| *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* |
| | | |
