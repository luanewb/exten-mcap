# TradingView Coin Info Helper (Chrome Extension)

Tiện ích mở rộng Chrome giúp bạn theo dõi nhanh **Market Cap** (Vốn hóa thị trường) và **Vol 24h** trên sàn **Binance** (bằng USDT) của đồng coin đang được xem trên biểu đồ TradingView.

## 🚀 Các tính năng chính
- **Tự động nhận diện đồng coin:** Tự động lấy ký hiệu coin (ví dụ: `KAITOUSDT`, `BTCUSDT`) ngay trên biểu đồ TradingView thông qua quan sát tiêu đề trang (`MutationObserver`).
- **Giao diện Glassmorphism hiện đại:** Thiết kế nổi (floating panel) sang trọng, đồng bộ tốt với cả Light và Dark Mode của TradingView.
- **Tùy chỉnh linh hoạt:**
  - Kéo thả (Drag & Drop) Widget đến vị trí bất kỳ trên màn hình.
  - Thu nhỏ (Minimize) thành biểu tượng tròn nhỏ gọn để không che khuất biểu đồ.
  - Tích hợp bảng cấu hình trực tiếp trên Widget hoặc thông qua Popup tiện ích.
- **Nguồn dữ liệu đa dạng:**
  - **Vol 24h:** Lấy thời gian thực từ sàn **Binance**.
  - **Market Cap:** Người dùng có thể tùy chọn lấy từ **CoinGecko** (Free Demo Key / Công khai), **DexScreener** (Keyless, rất nhanh cho memecoins), hoặc **CoinMarketCap** (Yêu cầu API Key miễn phí).
- **Tự động làm mới:** Cho phép cấu hình chu kỳ tự động tải lại dữ liệu (Tắt / 10s / 30s / 60s).

---

## 🛠️ Hướng dẫn cài đặt

Vì đây là tiện ích mở rộng tự phát triển, bạn cần cài đặt thông qua chế độ Nhà phát triển (Developer Mode) của Google Chrome:

1. **Tải mã nguồn:** Lưu thư mục chứa extension này (`check-MC-coin`) vào máy tính của bạn.
2. **Mở quản lý tiện ích:** Mở trình duyệt Chrome, truy cập vào đường dẫn `chrome://extensions/`.
3. **Bật Chế độ nhà phát triển:** Bật công tắc ở góc trên bên phải màn hình.
4. **Tải tiện ích đã giải nén:** Click vào nút **"Tải tiện ích đã giải nén" (Load unpacked)** ở góc trên bên trái.
5. **Chọn thư mục:** Chọn thư mục `check-MC-coin` của bạn.
6. **Hoàn tất:** Tiện ích **TradingView Coin Info Helper** đã được cài đặt và sẵn sàng hoạt động!

---

## ⚙️ Cấu hình API Key (Khuyên dùng)

Mặc dù tiện ích hoạt động được ở chế độ công khai không cần Key, tuy nhiên các API công cộng có thể bị giới hạn lượt gọi (Rate Limit) khiến dữ liệu hiển thị không ổn định. Chúng tôi khuyên bạn nên cấu hình API Key cá nhân miễn phí:

### 1. CoinGecko Demo Key (Miễn phí)
1. Đăng ký tài khoản tại [CoinGecko Developer Dashboard](https://www.coingecko.com/en/api).
2. Tạo một khóa **Demo API Key** miễn phí.
3. Mở cài đặt Widget (biểu tượng bánh răng ⚙️) và dán khóa vào mục `CoinGecko Demo API Key`.

### 2. CoinMarketCap API Key (Miễn phí)
1. Đăng ký tài khoản tại [CoinMarketCap Center](https://pro-api.coinmarketcap.com/).
2. Sao chép API Key miễn phí được cung cấp ở Dashboard.
3. Thay đổi nguồn Market Cap trong Widget thành `CoinMarketCap` và dán khóa vừa copy vào.

---

## 📄 Bản quyền & Phiên bản
- Phiên bản hiện tại: `1.0.0` (Chi tiết trong [version.txt](file:///d:/app/check-MC-coin/version.txt)).
- Tuân thủ quy định lưu lịch sử thay đổi phiên bản trên hệ thống git.
