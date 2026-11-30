# family-finance-3d

Ứng dụng PWA quản lý chi tiêu gia đình dạng **Đảo 3D tương tác** (React + Three.js / React Three Fiber + Tailwind CSS + Vercel Serverless API + Neon Postgres).

## Tính năng chính
- **Bảo mật theo từng gia đình:** Mỗi gia đình có Mã riêng + PIN bí mật (`scrypt` + HMAC token), đồng bộ nhiều điện thoại qua **Vercel + Neon Postgres** (tự động tạo bảng lần đầu).
- **2 tầng thế giới 3D:** Chọn 5 nhân vật (Chồng, Vợ, Winie, Ngoại, Nội) → Bản đồ Đảo 3D với 6 khu vực (Nhà, Ô tô, Xe máy, Mua sắm, Giáo dục, Du lịch & Đi chơi) → Chạm vào từng khu bước vào 5 phòng 3D bên trong.
- **Tiện ích thực tế:** Lọc Tháng/Năm, Thu nhập mặc định ẩn `***`, quản lý Thẻ tín dụng không tính trùng, Báo cáo nhanh, Khoản cố định 1 chạm, Xuất file Excel (`.csv`).

## Deploy lên Vercel + Neon
1. Import repo này vào **Vercel** (Framework: `Vite`).
2. Vào tab **Storage → Create Database → Neon (Postgres Free)** và nối vào project.
3. Bấm **Redeploy** và cài ra màn hình chính điện thoại (PWA).
