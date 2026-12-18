# Chợ Đồng Hới

Danh bạ hàng hoá các cửa hàng ở Đồng Hới. Người mua gõ tên món đồ, biết ngay tiệm nào có, giá bao nhiêu, gọi, nhắn Zalo hoặc mở bản đồ một chạm.

- **Trang chợ** (`index.html`): tìm kiếm, danh mục, cửa hàng, đăng ký tiệm.
- **Trang quản lý tiệm** (`quanly.html#mã-bí-mật`): chủ tiệm thêm hàng, sửa giá, chụp ảnh, đổi ảnh đại diện và ảnh mặt tiền. Mỗi tiệm có một link riêng, không cần mật khẩu.
- **Trang quản trị** (`admin.html`): mày đăng nhập để duyệt tiệm mới, thêm tiệm hộ, lấy lại link quản lý cho tiệm, ẩn hoặc xoá tiệm.

Chạy hoàn toàn miễn phí: **Supabase** (dữ liệu và ảnh) và **GitHub Pages** (trang web).

---

## Bước 1. Cài cơ sở dữ liệu (Supabase)

1. Vào supabase.com, đăng nhập, mở project `chodonghoi`.
2. Menu trái: **SQL Editor** → **New query**.
3. Mở file `supabase/setup.sql`, copy toàn bộ, dán vào.
4. Bấm **Run**. Sau đó mở query mới, chạy: `insert into admins(email) values ('email-cua-may@gmail.com');` (đổi đúng email).
5. Bấm **Run**. Thấy chữ *Success* là xong.

## Bước 2. Tạo tài khoản quản trị cho mày

1. Menu trái: **Authentication** → **Users** → **Add user** → **Create new user**.
2. Nhập **đúng email ở bước 1** và một mật khẩu, tick **Auto Confirm User**, bấm tạo.
3. Vào **Authentication** → **Sign In / Providers**, **tắt** mục *Allow new users to sign up*, để người lạ không tự tạo tài khoản được.

## Bước 3. Điền khoá vào `config.js`

Mở **Project Settings** → **API** (hoặc **API Keys**), copy:

- **Project URL** → dán vào `url`
- Khoá **anon** hoặc **publishable** → dán vào `key`

Không bao giờ dán khoá **service_role / secret** vào đây.

## Bước 4. Đưa lên mạng (GitHub Pages)

1. Tạo repository mới tên `chodonghoi` trên GitHub (Public).
2. Tải toàn bộ file trong thư mục này lên (Add file → Upload files).
3. Vào **Settings** → **Pages** → Source: *Deploy from a branch*, Branch: `main`, thư mục `/ (root)` → **Save**.
4. Đợi 1–2 phút, trang chạy ở `https://<tên-github>.github.io/chodonghoi/`.

## Dùng hằng ngày

- **Đi gặp tiệm:** vào `admin.html` → *Thêm tiệm hộ chủ tiệm* → bấm *Sao chép link quản lý* → gửi qua Zalo cho chủ tiệm. Chủ tiệm mở link là thêm hàng được ngay.
- **Tiệm tự đăng ký** ở trang chợ: tiệm hiện ở `admin.html` với nhãn *Chờ duyệt*, mày bấm **Duyệt** thì tiệm mới hiện trên chợ.
- **Tiệm mất link:** vào `admin.html`, tìm tiệm, bấm *Sao chép link quản lý* gửi lại.

## Lưu ý gói miễn phí của Supabase

- 500 MB dữ liệu, 1 GB ảnh (ảnh được nén còn khoảng 150–300 KB, tức chứa được vài nghìn ảnh).
- Project bị **tạm dừng nếu cả tuần không ai vào**. Có khách vào hằng ngày thì không sao. Nếu bị dừng, vào supabase.com bấm *Restore* là chạy lại.
- Khi chợ đông, nâng lên gói Pro (25 USD/tháng) để hết giới hạn và không bao giờ bị dừng.

## Ghi chú kỹ thuật

- Ai có link quản lý đều sửa được hàng của tiệm đó, nên link phải giữ kín. Muốn đổi link của một tiệm, chạy trong SQL Editor:
  `update shop_secrets set token = encode(gen_random_bytes(18),'hex') where shop_id = '<id tiệm>';`
- Biểu tượng 3D: Fluent Emoji của Microsoft, giấy phép MIT.
- Ảnh banner do người lập trang tự chụp.

## Địa chỉ chính

Trang chạy trên Cloudflare: **https://chodonghoi.donghoi.workers.dev**
Mỗi lần code trên GitHub (nhánh `main`) thay đổi, Cloudflare tự đưa bản mới lên sau 1–2 phút.

## Cập nhật

- **Cập nhật 1 – Khu vực:** chạy file `supabase/update-1-khu-vuc.sql` trong SQL Editor. Từ đó tiệm đăng ký phải chọn phường/xã thuộc Đồng Hới; chọn nơi khác bị từ chối ngay.

- **Cập nhật 2 – Ghim vị trí:** chạy `supabase/update-2-vi-tri.sql` (sau Cập nhật 1). Chủ tiệm bấm “Ghim vị trí tiệm bằng GPS” khi đứng tại tiệm; vị trí cách trung tâm Đồng Hới quá 20 km bị từ chối. Trang quản trị hiện tiệm nào đã ghim, cách trung tâm bao xa, kèm nút “Xem bản đồ” để kiểm tra trước khi duyệt.

## Công cụ quảng bá

- `poster.html` – tờ QR chung của chợ (in khổ A5, dán ở chợ, quán cà phê, bảng tin tổ dân phố).
- `poster.html?tiem=<id>` – tờ QR riêng của từng tiệm, dán ở quầy. Mở từ trang quản trị, trang quản lý tiệm, hoặc nút “In mã QR” trong trang tiệm.
- Link tiệm `/?tiem=<id>` mở thẳng trang của tiệm, chủ tiệm gửi lên Zalo/Facebook.
