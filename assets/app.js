(function(){
  "use strict";
  /* ================= CONFIG ================= */
  // Tài khoản ngân hàng nhận tiền nạp — dùng để tạo mã VietQR thật (quét được bằng app ngân hàng).
  var BANK = { code:"MB", name:"MBBank", account:"05817666778899", holder:"BUI NGUYEN XUAN NHAT" };

  /* ===== LINK HỖ TRỢ / TÀI KHOẢN ADMIN =====
     Link mà chữ "Hỗ trợ" (màu xanh) ở trang thanh toán trỏ tới — khách đã chuyển khoản
     xong bấm vào đây để nhắn admin. ĐỔI LINK NÀY thành acc admin của bạn khi có
     (vd "https://t.me/ten_admin"). Mặc định trỏ về admin @koka113. */
  var ADMIN_SUPPORT_URL = "https://t.me/koka113"; /* contact-admin-fix-v1 */

  /* ===== BACKEND VPS — TÀI KHOẢN WEB + NẠP THẺ CÀO (Flask) =====
     Để trống "" = chưa cấu hình: form nạp thẻ qua máy chủ + đăng nhập TK/MK
     sẽ báo "chưa cấu hình backend", còn đăng nhập Telegram + các luồng demo
     vẫn chạy bình thường.
     KHI ĐÃ ĐIỀN: nhớ thêm domain này vào connect-src của CSP trong
     index.html (meta Content-Security-Policy — tìm dòng có ghi chú
     "DOI-DOMAIN-BACKEND") — nếu không trình duyệt sẽ chặn fetch tới backend.
     TUYỆT ĐỐI KHÔNG điền PARTNER_ID / PARTNER_KEY / JWT_SECRET vào file này
     — chúng chỉ nằm trong file .env trên VPS. Frontend không bao giờ gọi
     thẳng cổng gạch thẻ (TheSieuRe): mọi thẻ cào đi qua backend, backend
     mới ký sign = md5(partnerKey + code + serial) và gọi cổng thẻ.
     API số dư / nạp tiền qua Cloudflare Worker là API_BASE riêng
     (đừng nhầm với API_BASE_URL này). */
  var API_BASE_URL = "https://api-shoplq.duckdns.org";
  window.ANHDEV_BACKEND_URL = API_BASE_URL;
  /* server-time-vn-v1: gio host doi VN, khong lay dong ho may khach. */
  function serverNow(){ return window.AnhDevTime ? AnhDevTime.now() : Date.now(); }
  function serverParse(v){ return window.AnhDevTime ? AnhDevTime.parse(v) : new Date(v).getTime(); }
  function serverFmt(v){ return window.AnhDevTime ? AnhDevTime.format(v) : new Date(v).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"}); } /* music-player.js (file rieng) doc URL backend qua day — khong hardcode lai */
  function backendReady(){ return !!API_BASE_URL && API_BASE_URL.indexOf("REPLACE-WITH") === -1; }

  /* ===== BẢNG CHIẾT KHẤU NẠP THẺ (CHỈ ĐỂ HIỂN THỊ) =====
     % chiết khấu theo từng nhà mạng — hiển thị trong form "Nạp Thẻ" để khách
     xem trước số thực nhận dự kiến.
     SỐ TIỀN THỰC NHẬN THẬT DO BACKEND TÍNH theo CARD_DISCOUNT_RATES trong
     file .env trên VPS (backend là nguồn duy nhất đúng). Khi backend đổi
     bảng phí, sửa lại bảng này cho khớp. */
  var CARD_DISCOUNT_RATES = { VIETTEL: 20, VINAPHONE: 20, MOBIFONE: 20, ZING: 20, GARENA: 20, VTC: 20, GATE: 20 };
  var CARD_TELCOS = ["VIETTEL", "VINAPHONE", "MOBIFONE", "ZING", "GARENA", "VTC", "GATE"];

  /* ================= DATA (mẫu catalog theo accaov.store) ================= */
  var CATS = {
    "random-tele": { title:"Acc Random", sub:"Kho Telegram" },
    "detail":      { title:"Acc sẵn thông tin", sub:"Kho Telegram" },
    "white":       { title:"Acc trắng thông tin", sub:"Kho Telegram" },
    "random-lq":   { title:"Random Liên Quân", sub:"" },
    "products":    { title:"Sản phẩm số", sub:"Kho bot" }
  };
  var PRODUCTS = [
    // Acc Random — Kho Telegram
    {id:"r1", cat:"random-tele", kind:"pack", name:"100% Skin SSS [ 80+ Uy Tín ]", desc:"Tài Khoản Random Bảo Kê Log Lỗi & Uy Tín Thấp", price:12800, old:32000, stock:117},
    {id:"r2", cat:"random-tele", kind:"pack", name:"100% Skin SS / SS+ [ 80+ Uy Tín ]", desc:"Tài Khoản Random Bảo Kê Log Lỗi & Uy Tín Thấp", price:7200, old:18000, stock:7546},
    {id:"r3", cat:"random-tele", kind:"pack", name:"100% Skin SSS", desc:"Tài Khoản Random Không Bảo Kê", price:9600, old:24000, stock:0},
    {id:"r4", cat:"random-tele", kind:"pack", name:"100% Skin SS / SS+", desc:"Tài Khoản Random Không Bảo Kê", price:4800, old:12000, stock:683},
    {id:"r5", cat:"random-tele", kind:"pack", name:"100% Skin Anime", desc:"Tài Khoản Random Không Bảo Kê", price:4000, old:10000, stock:0},
    {id:"r6", cat:"random-tele", kind:"pack", name:"100% Skin Anime [ 80+ Uy Tín ]", desc:"Tài Khoản Random Bảo Kê Log Lỗi & Uy Tín Thấp", price:6400, old:16000, stock:0},
    // Acc sẵn thông tin
    {id:"d1", cat:"detail", kind:"acc", name:"Acc #01608", desc:"Acc thông tin xấu", price:3000, stock:1, img:"assets/cover-1.webp"},
    {id:"d2", cat:"detail", kind:"acc", name:"Acc #01602", desc:"Acc thông tin xấu", price:2000, stock:1, img:"assets/cover-2.webp"},
    {id:"d3", cat:"detail", kind:"acc", name:"Acc #01600", desc:"Acc thông tin xấu", price:5000, stock:1, img:"assets/cover-3.webp"},
    {id:"d4", cat:"detail", kind:"acc", name:"Acc #01596", desc:"Acc thông tin xấu", price:2500, stock:1, img:"assets/banner-hero.webp"},
    {id:"d5", cat:"detail", kind:"acc", name:"Acc #01593", desc:"Acc thông tin xấu", price:3000, stock:1, img:"assets/cover-2.webp"},
    {id:"d6", cat:"white", kind:"acc", name:"Acc #01590", desc:"Acc trắng thông tin", price:10000, stock:1, img:"assets/cover-1.webp"},
    {id:"d7", cat:"detail", kind:"acc", name:"Acc #01587", desc:"Acc thông tin xấu", price:5000, stock:1, img:"assets/cover-3.webp"},
    {id:"d8", cat:"detail", kind:"acc", name:"Acc #01584", desc:"Acc thông tin xấu", price:10000, stock:1, img:"assets/banner-hero.webp"},
    {id:"d9", cat:"detail", kind:"acc", name:"Acc #01583", desc:"Acc thông tin xấu", price:4000, stock:1, img:"assets/cover-1.webp"},
    {id:"d10", cat:"detail", kind:"acc", name:"Acc #01579", desc:"Acc thông tin xấu", price:5000, stock:1, img:"assets/cover-2.webp"},
    {id:"d11", cat:"detail", kind:"acc", name:"Acc #01577", desc:"Acc thông tin xấu", price:3000, stock:1, img:"assets/cover-3.webp"},
    {id:"d12", cat:"detail", kind:"acc", name:"Acc #01575", desc:"Acc thông tin xấu", price:3000, stock:1, img:"assets/banner-hero.webp"},
    // Random Tài Khoản Liên Quân
    {id:"q1", cat:"random-lq", kind:"pack", name:"Random Tài Khoản Ngẫu Nhiên", desc:"Tài khoản hoàn toàn ngẫu nhiên & không bảo kê", price:1, stock:0, img:"assets/cover-3.webp"},
    {id:"q2", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Đúng Thông Tin", desc:"Tài khoản hoàn toàn ngẫu nhiên & không bảo kê", price:10, stock:0, img:"assets/cover-2.webp"},
    {id:"q3", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Log", desc:"Tài khoản 100% đăng nhập được & không bảo kê", price:50, stock:0, img:"assets/cover-1.webp"},
    {id:"q4", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Có Skin Anime", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:1500, stock:0, img:"assets/cover-3.webp"},
    {id:"q5", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Có Skin SS", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:3500, stock:158, img:"assets/cover-2.webp"},
    {id:"q6", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Rank Tinh Anh", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:4500, stock:0, img:"assets/cover-1.webp"},
    {id:"q7", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Rank Cao Thủ – Đại Cao Thủ", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:8000, stock:0, img:"assets/banner-hero.webp"},
    {id:"q8", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Có Skin SSS / SSS+", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:24500, stock:54, img:"assets/cover-2.webp"},
    {id:"q9", cat:"random-lq", kind:"pack", name:"Random Tài Khoản 100% Có Skin Thứ Nguyên Vệ Thần", desc:"Tài khoản 100% đăng nhập được & bảo kê lỗi hoàn 100%", price:29000, stock:0, img:"assets/cover-1.webp"}
  ];
  var DEMO_PRODUCTS = PRODUCTS.slice(); // catalog mẫu — chỉ hiển thị khi API kho thật không kết nối được

  /* ================= API CLOUDFLARE (Worker + D1) =================
     Worker xác thực Telegram initData phía server rồi trả ĐÚNG số dư của
     chính người dùng. Thay URL dưới đây bằng URL Worker sau khi deploy;
     còn placeholder thì web dùng số dư demo cục bộ và ghi rõ "chưa đồng bộ". */
  var API_BASE = "https://anhdev-balance.nhatdz2k011.workers.dev";
  var API_TIMEOUT_MS = 8000;
  // Kho live tu backend Flask (XVPS):
  // rieng request lay kho cho toi 60s — backendFetch (8s) khong du.
  // Trong luc doi, kho cache / stock.json tinh van hien nhu cu.
  var STOCK_LIVE_TIMEOUT_MS = 60000;
  var BOT_LINK = "https://t.me/devbn_bot";
  var SYNC = { mode:"syncing", updatedAt:null };
  var STOCK_SERVER = { active:false, page:0, total:0, totalPages:0, summary:null, loading:false, seed:Math.floor(Math.random()*1000003), seq:0, etags:{}, pages:{}, preloadSeq:0 }; /* shop-pagination-stamp-check-v1 */ // stock-clean-module2 // mode: "syncing" | "live" | "saved" | "demo"
  /* Bao tri shop: backend GET /api/maintenance quyet dinh; on=true thi
     hien banner + khoa moi nut Mua (cardHtml render disabled, handler
     mua chan them 1 lop). Fetch loi thi giu off (fail-open UI — backend
     van chan mua bang 503). */
  var MAINTENANCE = { on:false, message:"" };
  // Số dư thật lấy từ bot; synced=false nghĩa là đang dùng số dư demo cục bộ.
  var BALANCE = { synced:false, web:false, updatedAt:null };

  /* ================= STATE (in-session) ================= */
  var state = {
    user: null,            // {name, username, telegram_id, photo_url, auth_date, via} — chỉ user Telegram thật
    balance: 0,
    coins: 0,              // xu trong bot (số dư thật do bot giữ)
    discount: 0,           // % giảm giá của tài khoản web (từ /api/auth/me)
    webToken: null,        // JWT tài khoản web (từ /api/auth/login|register)
    authRestoring: false,  // đang xác thực token đã lưu qua /api/auth/me
    userRole: null,
    buyPerms: null,        // phan quyen mua acc tu /api/auth/me (null = mac dinh)        // "user" | "admin" | null — role từ /api/auth/me (JWT); null = chưa biết/chưa đăng nhập web
    adminSearchActive: false, // true khi đang hiển thị kết quả soi skin Acc Random (module admin quản lý #productArea; renderProducts() tạm nghỉ)
    tgInitData: "",        // Telegram.WebApp.initData (Mini App) để Worker xác thực
    tgLoginData: "",       // query string Telegram Login Widget đã ký (web thường)
    depositTimer: null,    // bộ đếm poll trạng thái lệnh nạp
    depositCountdownTimer: null, // đồng hồ đếm ngược QR (1s/lần)
    orders: [],            // {code, productName, price, time, user, pass}
    invoices: [],          // {code, amount, method, time}
    filter: { categoryId:null, cat:"all", q:"", sort:"shuffle", onlyStock:false, price:"all", page:1 },
    pendingTopup: null,    // (giữ tương thích)
    currentPay: null,      // hoá đơn ngân hàng đang mở ở trang thanh toán
    checkin: null,         // số tiền đã điểm danh trong phiên (null = chưa điểm danh)
    checkinDone: false,   // true khi server báo đã điểm danh hôm nay (409)
    lang: "vi",
    currency: "VND",
    topupTab: "qr"
  };

  /* ================= HELPERS ================= */
  function $(s, r){ return (r||document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
  function fmtVND(n){ return Number(n).toLocaleString("vi-VN") + "đ"; }
  var USD_RATE = 25400; // 1 USD ≈ 25.400đ — chỉ dùng để HIỂN THỊ giá khi chọn tiền tệ USD; giao dịch thật vẫn là VND
  function fmt(n){
    if (state.currency === "USD"){
      return "$" + (Number(n) / USD_RATE).toLocaleString("en-US", { minimumFractionDigits:2, maximumFractionDigits:2 });
    }
    return fmtVND(n);
  }
  /* Chuỗi động theo ngôn ngữ (nút bấm / trạng thái do JS sinh ra) */
  var DYN = {
    login:{ vi:"Đăng Nhập", en:"Log In" },
    logout:{ vi:"Đăng xuất", en:"Log Out" },
    guest:{ vi:"Bạn chưa đăng nhập", en:"You are not logged in" },
    buyNow:{ vi:"Mua ngay", en:"Buy now" },
    soldOut:{ vi:"Hết hàng", en:"Out of stock" },
    submitLogin:{ vi:"Đăng nhập", en:"Log In" },
    submitRegister:{ vi:"Tạo tài khoản", en:"Create account" },
    soon:{ vi:"Sắp có", en:"Coming soon" },
    payConfirm:{ vi:"Xác nhận đã chuyển", en:"I've transferred" },
    payWaiting:{ vi:"Đang chờ thanh toán", en:"Waiting for payment" },
    payDone:{ vi:"Đã chuyển khoản", en:"Transferred" },
    payCancelled:{ vi:"Đã huỷ hoá đơn", en:"Invoice cancelled" },
    payViewInv:{ vi:"Xem hoá đơn", en:"View invoices" },
    payLocalNoCredit:{ vi:"Hoá đơn này chưa đồng bộ với hệ thống nên không cộng số dư tại trình duyệt — đăng nhập lại hoặc kiểm tra mạng rồi tạo lại hoá đơn, số dư thật sẽ cập nhật sau khi giao dịch được xác nhận.", en:"This invoice is not synced with the system, so no balance is added in the browser — log in again or check your connection and create a new invoice; your real balance updates once the payment is confirmed." },
    ciBtn:{ vi:"Điểm danh ngay", en:"Check in now" },
    ciDoneA:{ vi:"Hôm nay bạn đã điểm danh: +", en:"You checked in today: +" },
    ciDoneB:{ vi:" đã cộng vào ví.", en:" added to your wallet." },
    lbYou:{ vi:"Bạn", en:"You" },
    lbOrders:{ vi:"đơn", en:"orders" },
    payInvoiceBtn:{ vi:"Thanh toán hoá đơn", en:"Pay this invoice" },
    pgPrev:{ vi:"Trang trước", en:"Previous" },
    pgNext:{ vi:"Trang sau", en:"Next" },
    pgShowing:{ vi:"Hiển thị", en:"Showing" },
    pgPage:{ vi:"Trang", en:"Page" },
    sugPopular:{ vi:"Từ khoá phổ biến", en:"Popular keywords" },
    buyProd:{ vi:"Sản phẩm", en:"Product" },
    buyPrice:{ vi:"Giá", en:"Price" },
    buyBal:{ vi:"Số dư ví hiện tại", en:"Current wallet balance" },
    buyAfter:{ vi:"Sau khi mua còn", en:"Balance after purchase" },
    shortA:{ vi:"Ví chưa đủ tiền: giá ", en:"Not enough in wallet: price " },
    shortB:{ vi:" · số dư ", en:" · balance " },
    shortC:{ vi:" · còn thiếu ", en:" · short " },
    shortD:{ vi:". Nạp thêm qua VietQR là mua được ngay.", en:". Top up via VietQR and you can buy right away." },
    botNote:{ vi:"Acc thật được giao và trừ ví ngay trong bot Telegram @devbn_bot. Bấm nút bên dưới rồi chọn đúng sản phẩm này trong bot.", en:"Real accounts are delivered and paid for inside the Telegram bot @devbn_bot. Tap the button below and pick this exact product in the bot." },
    whiteOnlyAdmin:{ vi:"Chỉ admin mới mua được acc trắng thông tin.", en:"Only admins can buy white-info accounts." },
    buyNotAllowed:{ vi:"Tài khoản của bạn chưa được cấp quyền mua loại acc này. Liên hệ admin để được mở quyền.", en:"Your account is not permitted to buy this account type. Contact admin." },
    credUser:{ vi:"Tài khoản", en:"Username" },
    credPass:{ vi:"Mật khẩu", en:"Password" },
    credNote:{ vi:"Thông tin này cũng nằm trong “Đơn hàng của tôi” và đồng bộ sang bot Telegram — mua ở đâu cũng xem lại được.", en:"This also appears under “My orders” and syncs to the Telegram bot — buy anywhere, view it here." },
    ordLoginB:{ vi:"Đăng nhập ngay", en:"Log in now" },
    ordLoginS:{ vi:"Đăng nhập để xem đơn hàng của bạn.", en:"Log in to view your orders." },
    ordEmptyT:{ vi:"Chưa có đơn hàng nào", en:"No orders yet" },
    ordEmptyS:{ vi:"Acc bạn mua ở web, Mini App hay bot Telegram sẽ hiện ở đây.", en:"Accounts you buy on the web, Mini App or Telegram bot will appear here." },
    ordRecv:{ vi:"Nhận acc", en:"Delivery" },
    ordRecvBot:{ vi:"Mở bot @devbn_bot → Đơn hàng của tôi để xem tài khoản + mật khẩu.", en:"Open the bot @devbn_bot → My orders to view the username + password." },
    ordRecvOnce:{ vi:"Tài khoản + mật khẩu đã hiển thị 1 lần ngay sau khi mua — hãy lưu lại khi mua để xem lại tại đây.", en:"Username + password were shown once right after purchase — save them when you buy to view them here." },
    ordReveal:{ vi:"Xem lại tài khoản", en:"View account again" },
    ordRevealLoading:{ vi:"Đang lấy…", en:"Loading…" },
    ordRevealFail:{ vi:"Không xem lại được tài khoản, thử lại sau.", en:"Could not retrieve the account, please try again." },
    invEmptyT:{ vi:"Chưa có hoá đơn nạp nào", en:"No top-up invoices yet" },
    invEmptyS:{ vi:"Nạp tiền qua VietQR hoặc thẻ cào, hoá đơn và trạng thái xử lý sẽ lưu tại đây.", en:"Top up via VietQR or prepaid cards — invoices and their status will be saved here." },
    accLoginB:{ vi:"Đăng nhập ngay", en:"Log in now" },
    accLoginS:{ vi:"Đăng nhập để xem thông tin tài khoản, số dư và lịch sử của bạn.", en:"Log in to view your account info, balance and history." },
    accName:{ vi:"Tên hiển thị", en:"Display name" },
    accUser:{ vi:"Tên đăng nhập", en:"Username" },
    accVia:{ vi:"Đăng nhập qua", en:"Signed in via" },
    accBal:{ vi:"Số dư ví", en:"Wallet balance" },
    accOrders:{ vi:"Tổng đơn đã mua", en:"Total orders" },
    accTopup:{ vi:"Nạp tiền", en:"Top up" },
    accNote:{ vi:"Liên kết Telegram: mở bot @devbn_bot, mọi acc mua trên bot cũng hiện trong ví và lịch sử này.", en:"Telegram link: open the bot @devbn_bot — accounts bought in the bot also appear in this wallet and history." },
    accSynced:{ vi:"✓ đồng bộ bot", en:"✓ synced with bot" },
    accUnsync:{ vi:"chưa đồng bộ", en:"not synced" },
    ordUnit:{ vi:" đơn", en:" orders" },
    viaWeb:{ vi:"Tài khoản web", en:"Web account" },
    sending:{ vi:"Đang gửi…", en:"Sending…" },
    eyeShow:{ vi:"Hiện mật khẩu", en:"Show password" },
    eyeHide:{ vi:"Ẩn mật khẩu", en:"Hide password" },
    authErrUser:{ vi:"Tên đăng nhập 4–24 ký tự, chỉ gồm chữ không dấu, số và dấu _.", en:"Username must be 4–24 characters: letters (no accents), numbers and _ only." },
    authErrPass:{ vi:"Mật khẩu tối thiểu 6 ký tự.", en:"Password must be at least 6 characters." },
    authErrPassEmpty:{ vi:"Mật khẩu không được để trống.", en:"Password must not be empty." },
    authPassPhLogin:{ vi:"Mật khẩu", en:"Password" },
    authPassPhReg:{ vi:"Mật khẩu (từ 6 ký tự)", en:"Password (6+ characters)" },
    /* Uiverse Phase 1: chu loader + nhan nut tim kiem (doi theo VN/EN) */
    loadingStock:{ vi:"Đang đồng bộ kho thật…", en:"Syncing the real warehouse…" },
    filterOnlyStock:{ vi:"Chỉ xem còn hàng", en:"In stock only" },
    clearSearch:{ vi:"Xoá tìm kiếm", en:"Clear search" },
    /* Admin — soi skin Acc Random (chỉ role=admin; xem mục ADMIN trong app.js) */
    adminToggle:{ vi:"Soi skin Acc Random", en:"Inspect Random skins" },
    adminSearchPh:{ vi:"Tìm skin Acc Random: nakroth ki, florentino, sss...", en:"Search Random skins: nakroth ki, florentino, sss..." },
    adminNoBackend:{ vi:"Chưa cấu hình Backend API — tính năng soi skin Acc Random chưa dùng được.", en:"Backend API is not configured — the admin Random-skin search is unavailable." },
    adminNoPerm:{ vi:"Không có quyền Admin.", en:"No admin permission." },
    adminLoadFail:{ vi:"Không nạp được module quản trị, thử tải lại trang.", en:"Could not load the admin module, please reload the page." },
    adminBack:{ vi:"← Quay lại tìm kiếm thường", en:"← Back to normal search" },
    adminLoading:{ vi:"Đang soi kho Random…", en:"Searching the Random warehouse…" },
    adminEmpty:{ vi:"Không tìm thấy Acc Random nào chứa từ khoá này.", en:"No Random account matches this keyword." },
    adminFound:{ vi:"Tìm thấy {n} acc Random", en:"Found {n} Random accounts" },
    adminMore:{ vi:"Tải thêm", en:"Load more" },
    adminTier:{ vi:"Bậc skin", en:"Skin tiers" },
    authErrMatch:{ vi:"Mật khẩu nhập lại không khớp.", en:"Passwords do not match." },
    authErrGeneric:{ vi:"Sai tên đăng nhập hoặc mật khẩu.", en:"Wrong username or password." },
    authNoBackend:{ vi:"Chưa cấu hình backend — đăng nhập bằng tài khoản web chưa dùng được. Đăng nhập bằng Telegram bên dưới nhé.", en:"Backend is not configured yet — web-account login is unavailable. Log in with Telegram below." },
    netErr:{ vi:"Không kết nối được máy chủ. Kiểm tra lại mạng hoặc thử lại sau.", en:"Cannot reach the server. Check your connection and try again." },
    authWelcome:{ vi:"Chào ", en:"Welcome " },
    balWebSynced:{ vi:"✓ Số dư thật từ máy chủ", en:"✓ Real balance from server" },
    accSyncedWeb:{ vi:"✓ số dư thật (máy chủ)", en:"✓ real balance (server)" },
    accNoteWeb:{ vi:"Tài khoản web có ví riêng trên máy chủ. Muốn nhận acc qua Telegram, mở bot @devbn_bot và liên kết tài khoản.", en:"Web accounts have their own wallet on the server. To receive accounts via Telegram, open the bot @devbn_bot and link your account." },
    cardNoBackend:{ vi:"Chưa cấu hình backend: nạp thẻ đang chạy ở chế độ demo — thẻ không được gạch thật, số dư chỉ là demo.", en:"Backend not configured: card top-up is running in demo mode — cards are not really charged, the balance is only a demo." },
    cardNeedBoth:{ vi:"Nhập đủ số seri và mã thẻ.", en:"Enter both the serial and the card code." },
    cardBadFormat:{ vi:"Seri (10–16 số) và mã thẻ (10–15 số) chỉ gồm chữ số — kiểm tra lại.", en:"Serial (10–16 digits) and card code (10–15 digits) must be digits only — please check." },
    cardDemoSent:{ vi:"Đã gửi thẻ (demo) — trạng thái: Chờ xử lý.", en:"Card sent (demo) — status: Pending." },
    cardDemoOk:{ vi:"Nạp thẻ demo thành công! Cộng ", en:"Demo card top-up succeeded! Added " },
    cardDemoNote:{ vi:"Demo — chưa qua máy chủ", en:"Demo — not via server" },
    cardSentOk:{ vi:"Đã gửi thẻ lên máy chủ — trạng thái: Chờ xử lý. Tiền sẽ cộng sau khi cổng thẻ xác nhận.", en:"Card sent to the server — status: Pending. The balance will be credited once the card gateway confirms." },
    cardSendFail:{ vi:"Gửi thẻ thất bại", en:"Failed to send the card" },
    discRate:{ vi:"chiết khấu {r}% · thực nhận {v} / 100.000đ", en:"fee {r}% · you get {v} per 100,000đ" },
    cardExpectedA:{ vi:"Thực nhận dự kiến: ", en:"Estimated credit: " },
    cardExpectedB:{ vi:" (chiết khấu {r}%) — số tiền thật do máy chủ tính.", en:" (fee {r}%) — the server computes the final amount." },
    ciOkA:{ vi:"Điểm danh thành công! Cộng ", en:"Check-in successful! Added " },
    ciOkB:{ vi:" vào ví · Số dư mới: ", en:" to your wallet · New balance: " },
    ciAlready:{ vi:"Bạn đã điểm danh hôm nay rồi. Quay lại ngày mai nhé.", en:"You already checked in today. Come back tomorrow." },
    ciErrGeneric:{ vi:"Điểm danh thất bại. Thử lại sau.", en:"Check-in failed. Please try again." },
    /* Mua acc truc tiep tren web (tra tk|mk ngay) */
    buyWebProcessing:{ vi:"Đang xử lý mua hàng…", en:"Processing your purchase…" },
    buyWebSoldOut:{ vi:"Acc này vừa được người khác mua mất rồi.", en:"This account was just sold to someone else." },
    buyWebFail:{ vi:"Mua trên web hiện không dùng được — chuyển sang mua trong bot nhé.", en:"Web purchase is unavailable right now — please buy in the bot instead." },
    buyOneTime:{ vi:"Lưu lại ngay — tài khoản và mật khẩu chỉ hiện một lần duy nhất ở đây.", en:"Save these now — the username and password are only shown once here." }
  };
  function L(k){ var d = DYN[k]; return d ? (d[state.lang] || d.vi) : k; }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function prefersReduced(){ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  /* Cuộn về đầu NGAY LẬP TỨC (không smooth): html{scroll-behavior:smooth} làm
     cả window.scrollTo() thường cũng trượt mượt — tắt tạm rồi trả lại. */
  function instantScrollTop(){
    if (window.__lenis){ window.__lenis.scrollTo(0, { immediate:true }); return; }
    var de = document.documentElement, prev = de.style.scrollBehavior;
    de.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    de.style.scrollBehavior = prev;
  }
  /* Toast Sonner-style: container phai tren, toi da 3 item, tu dong dong sau 2.6s.
     type: "success" | "info" | "warning" | "error". Mac dinh "success" de giu
     tuong thich voi cac loi goi cu toast(msg). */
  var TOAST_ICONS = { success:"✓", info:"ℹ", warning:"⚠", error:"✕" };
  var lastToastKey = "", lastToastAt = 0;
  var TOAST_LAST = {}; // orders-buy-clean-module3
  function toast(msg, type){
    var _tk = (type || "success") + "|" + msg;
    if (TOAST_LAST[_tk] && Date.now() - TOAST_LAST[_tk] < 4000) return;
    TOAST_LAST[_tk] = Date.now();
    var c = $("#toastContainer"); if(!c) return;
    var t = (type && TOAST_ICONS[type]) ? type : "success";
    var toastKey = t + "|" + msg;
    if (toastKey === lastToastKey && Date.now() - lastToastAt < 4000) return;
    lastToastKey = toastKey; lastToastAt = Date.now();
    var item = document.createElement("div");
    item.className = "toast-item toast-" + t;
    var ic = document.createElement("span");
    ic.className = "toast-ic"; ic.textContent = TOAST_ICONS[t]; ic.setAttribute("aria-hidden", "true");
    var tx = document.createElement("span");
    tx.className = "toast-tx"; tx.textContent = msg;
    var bar = document.createElement("span");
    bar.className = "toast-bar"; bar.setAttribute("aria-hidden", "true");
    item.appendChild(ic); item.appendChild(tx); item.appendChild(bar);
    c.appendChild(item);
    while(c.children.length > 3) c.removeChild(c.firstChild);
    requestAnimationFrame(function(){ item.classList.add("show"); });
    setTimeout(function(){
      item.classList.add("hide");
      setTimeout(function(){ if(item.parentNode) item.parentNode.removeChild(item); }, 340);
    }, 2600);
  }
  function nowStr(){ /* server-time-vn-v1 */
    var d = new Date(serverNow());
    return d.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Ho_Chi_Minh"}) + " · " + d.toLocaleDateString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"});
  }
  function randCode(prefix){
    return prefix + Math.random().toString(36).slice(2,8).toUpperCase();
  }
  var BUY_IDEM = {};
  function buyIdemKey(sig){
    if (!BUY_IDEM[sig]){
      BUY_IDEM[sig] = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : ("idem-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 14));
    }
    return BUY_IDEM[sig];
  }
  function clearBuyIdem(sig){ delete BUY_IDEM[sig]; }
  function buyDefinitive(err){ return err && [400,401,402,403,404,409].indexOf(err.status) !== -1; }

  /* ================= THEME (mac dinh theo he thong; luu lua chon tay vao localStorage) ================= */
  var THEME_KEY = "anhdev_theme";
  function readSavedTheme(){
    try { var t = localStorage.getItem(THEME_KEY); return (t === "light" || t === "dark") ? t : null; } catch (e) { return null; }
  }
  function systemTheme(){
    return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  }
  function applyThemeButtons(){
    var dark = document.documentElement.getAttribute("data-theme") !== "light";
    $("#themeDark").classList.toggle("on", dark);
    $("#themeLight").classList.toggle("on", !dark);
  }
  function setTheme(t){
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* trinh duyet chan localStorage */ }
    applyThemeButtons();
  }
  (function initTheme(){
    var saved = readSavedTheme();
    document.documentElement.setAttribute("data-theme", saved || systemTheme());
    applyThemeButtons();
    /* He thong doi sang/toi thi doi theo, CHI khi chua co lua chon tay da luu
       (da bam chon tay thi lua chon do thang he thong, khong bi de). */
    if (!saved && window.matchMedia){
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onSys = function(){
        if (!readSavedTheme()){
          document.documentElement.setAttribute("data-theme", systemTheme());
          applyThemeButtons();
        }
      };
      if (mq.addEventListener) mq.addEventListener("change", onSys);
      else if (mq.addListener) mq.addListener(onSys);
    }
  })();
  $("#themeLight").addEventListener("click", function(){ setTheme("light"); });
  $("#themeDark").addEventListener("click", function(){ setTheme("dark"); });

  /* ================= NAV / VIEWS ================= */
  /* ============ NAV: 1 NGUỒN SỰ THẬT DUY NHẤT CHO MỤC ĐANG ACTIVE ============
     Trước đây showView() tự toggle .active trên [data-nav] — nhưng nút "Kho acc"
     ở bottom-nav cũng có data-nav="home" nên "Trang Chủ" và "Kho acc" sáng cùng
     lúc; còn link danh mục (data-catlink) không có data-nav nên "Trang Chủ" cứ
     sáng mãi dù đang xem Random. Giờ chỉ setActiveNav() được phép đổi .active. */
  function setActiveNav(key){
    $$("#sidebar .nav-item, .bottom-nav button").forEach(function(b){ b.classList.remove("active"); });
    var sb = $("#sidebar"), bn = $(".bottom-nav");
    var mark = function(sel, root){ var el = root ? $(sel, root) : $(sel); if (el) el.classList.add("active"); };
    if (key === "home"){
      mark('.nav-item[data-nav="home"]:not([data-scroll])', sb);
      mark('button[data-nav="home"]:not([data-scroll])', bn);
    } else if (key === "home:products"){
      mark('.nav-item[data-nav="home"]:not([data-scroll])', sb);
      mark('button[data-nav="home"][data-scroll="shops"]', bn);
    } else if (key === "orders" || key === "leaderboard" || key === "invoices"){
      mark('.nav-item[data-nav="' + key + '"]', sb);
      mark('button[data-nav="' + key + '"]', bn);
    } else if (key === "account"){
      mark('button[data-nav="account"]', bn);
    } else if (key === "topup:qr" || key === "topup:card"){
      var tab = key.split(":")[1];
      mark('.nav-item[data-nav="topup"][data-tab="' + tab + '"]', sb);
      mark('button[data-nav="topup"]', bn);
    } else if (key && key.indexOf("cat:") === 0){
      var cat = key.slice(4);
      mark('.nav-item[data-catlink="' + cat + '"]', sb);
      mark('button[data-nav="home"][data-scroll="shops"]', bn);
      /* Giữ submenu "Mua Tài Khoản" mở khi đang xem 1 danh mục con. */
      var sub = $("#buySubmenu"), tog = $("#buyMenuToggle");
      if (sub) sub.classList.add("open");
      if (tog){ tog.classList.add("open"); tog.setAttribute("aria-expanded", "true"); }
    }
    /* "payment" và các key lạ: không mục nào sáng — đúng vì đó không phải tab nav. */
  }
  function navKeyForView(name){
    if (name === "topup") return "topup:" + (state.topupTab || "qr");
    return name; /* home | orders | leaderboard | invoices | account | payment */
  }
  function navKeyForClick(btn){
    var name = btn.getAttribute("data-nav");
    var tb = btn.getAttribute("data-tab");
    if (name === "topup") return "topup:" + (tb || state.topupTab || "qr");
    if (btn.getAttribute("data-scroll")) return "home:products";
    return name;
  }
  /* ============ CHUYỂN VIEW NGUYÊN TỬ (KHÔNG FLASH VỀ TRANG CHỦ) ============
     NGUYÊN NHÂN GỐC CỦA BUG: showView() cũ luôn window.scrollTo({top:0,
     behavior:"smooth"}) — rồi handler [data-catlink]/[data-scroll] lại
     setTimeout(60ms) scrollIntoView(#products). Hai lần cuộn mượt nối nhau:
     trang trượt lên đầu (thấy hero Trang Chủ) rồi mới trượt xuống kho.
     Sửa: đổi view trong 1 lần DOM duy nhất; view khác thì về đầu NGAY LẬP TỨC
     (không animation); ở Trang Chủ mà có đích cuộn thì cuộn THẲNG tới đích,
     không qua đầu trang, không setTimeout. Modal không đụng tới scroll. */
  function showView(name, opts){
    opts = opts || {};
    $$(".view").forEach(function(v){ v.classList.remove("active"); });
    var el = $("#view-" + name); if (el) el.classList.add("active");
    if (opts.navKey !== false) setActiveNav(opts.navKey || navKeyForView(name));
    closeSidebar();
    if (opts.targetId){
      var t = document.getElementById(opts.targetId);
      if (t) t.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
    } else {
      instantScrollTop();
    }
    // Quay lại shop / ví → lấy lại số dư thật từ bot.
    if ((name === "home" || name === "topup" || name === "account") && state.user) refreshWebBalance();
    if (name === "orders"){ abortLiveStock(); renderOrders(); refreshBackendOrders(); }
    if (name === "invoices"){ renderInvoices(); refreshBackendInvoices(); }
    if (name === "account") renderAccount();
    if (name === "leaderboard") renderLeaderboard();
  }
  document.addEventListener("click", function(e){
    var navBtn = e.target.closest("[data-nav]");
    if (navBtn){
      var name = navBtn.getAttribute("data-nav");
      var tb = navBtn.getAttribute("data-tab");
      showView(name, { targetId: navBtn.getAttribute("data-scroll") || null, navKey: navKeyForClick(navBtn) });
      if (tb) setTopupTab(tb);
      return;
    }
    var scBtn = e.target.closest("[data-scroll]");
    if (scBtn){
      showView("home", { targetId: scBtn.getAttribute("data-scroll"), navKey: "home:products" });
    }
  });
  function closeSidebar(){ $("#sidebar").classList.remove("open"); $("#scrim").classList.remove("show"); }
  $("#burger").addEventListener("click", function(){ $("#sidebar").classList.add("open"); $("#scrim").classList.add("show"); });
  $("#scrim").addEventListener("click", closeSidebar);

  /* ================= USER / BALANCE UI ================= */
  function refreshUserUI(){
    $$("[data-balance]").forEach(function(el){
      el.textContent = fmt(state.balance);
      el.title = BALANCE.synced
        ? "Số dư thật từ bot Telegram" + (BALANCE.updatedAt ? " · cập nhật " + BALANCE.updatedAt : "")
        : "Số dư demo trên trình duyệt — CHƯA đồng bộ với bot";
    });
    var coinsLine = (BALANCE.synced && state.coins > 0)
      ? " · " + Number(state.coins).toLocaleString("vi-VN") + " xu" : "";
    var note;
    if (BALANCE.synced){
      note = BALANCE.web ? L("balWebSynced")
        : ("✓ Đồng bộ bot" + coinsLine + (BALANCE.updatedAt ? " · " + BALANCE.updatedAt : ""));
    } else {
      note = state.user ? "Chưa đồng bộ với bot — số dư demo trên trình duyệt"
        : "Chưa đăng nhập — đăng nhập để đồng bộ ví";
    }
    $$("[data-balance-note]").forEach(function(el){
      el.className = "sync-note" + (BALANCE.synced ? "" : " warn");
      el.textContent = note;
    });
    var nameEl = $("#userName"), av = $("#userAvatar"), loginBtn = $("#topLoginBtn");
    if (state.user){
      nameEl.textContent = state.user.name;
      if (state.user.photo_url && /^https:\/\//.test(state.user.photo_url)){
        av.innerHTML = '<img src="' + esc(state.user.photo_url) + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block" />';
      } else {
        av.textContent = state.user.name.trim().charAt(0).toUpperCase() || "A";
      }
      loginBtn.textContent = L("logout");
    } else {
      nameEl.textContent = L("guest");
      av.textContent = "?";
      loginBtn.textContent = L("login");
    }
    // Badge "Giảm x%" ở thẻ số dư: lấy từ discount_percent của tài khoản web.
    var db = $("#discountBadge");
    if (db) db.textContent = state.lang === "en" ? (state.discount + "% off") : ("Giảm " + state.discount + "%");
    // Hook cho animations.js: số dư thay đổi -> ticker + tia sáng viền.
    document.dispatchEvent(new CustomEvent("anhdev:balance", { detail:{ value: state.balance, synced: BALANCE.synced } }));
    refreshMoneyLabels();
  }
  /* Nhãn tiền tệ động: mọi chuỗi "đ" cứng trong HTML đều được vẽ lại bằng fmt()
     mỗi khi đổi tiền tệ / ngôn ngữ — badge điểm danh, label/hint nạp tiền,
     các nút chọn mệnh giá. */
  function refreshMoneyLabels(){
    var b = $("#checkinBadge");
    if (b) b.textContent = fmt(1) + "–" + fmt(500);
    var sub = $("#ciSub");
    if (sub) sub.textContent = state.lang === "en"
      ? "Check in once a day to receive a random " + fmt(1) + "–" + fmt(500) + " straight into your wallet."
      : "Mỗi ngày điểm danh 1 lần, nhận ngẫu nhiên " + fmt(1) + "–" + fmt(500) + " cộng thẳng vào ví.";
    var unit = state.currency === "USD" ? "$" : "đ";
    var amtL = $("[data-i18n=\"amtLabel\"]");
    if (amtL) amtL.textContent = (state.lang === "en" ? "Top-up amount (" : "Số tiền nạp (") + unit + ")";
    var amtH = $("[data-i18n=\"amtHint\"]");
    if (amtH) amtH.textContent = state.lang === "en"
      ? "Minimum " + fmt(1000) + ". After creating the invoice, transfer the exact amount with the invoice code as the note — the system will credit your wallet after confirmation."
      : "Tối thiểu " + fmt(1000) + ". Tạo hoá đơn xong, chuyển khoản đúng số tiền và ghi đúng nội dung là mã hoá đơn — hệ thống sẽ cộng tiền vào ví của bạn sau khi xác nhận.";
    $$("#amountGrid .amount-btn").forEach(function(x){
      var v = parseInt(x.getAttribute("data-amt"), 10);
      if (!isNaN(v)) x.textContent = fmt(v);
    });
    $$("#cardAmount option").forEach(function(o){
      var v = parseInt(o.value, 10);
      if (!isNaN(v)) o.textContent = fmt(v);
    });
    if (typeof renderCardDiscount === "function") renderCardDiscount();
    if (typeof updateCardExpected === "function") updateCardExpected();
  }
  /* Đăng nhập Telegram THẬT — phiên chỉ sống trong tab hiện tại: ghi vào
     sessionStorage (+ biến RAM state.user / state.tgLoginData), KHÔNG ghi
     localStorage (localStorage tồn tại qua nhiều phiên, XSS đọc được là
     kẻ xấu dùng lại được login_data đã ký). Đọc lần đầu vẫn chấp nhận bản
     localStorage cũ (do bản trước / trang login ghi) để migrate một lần
     sang sessionStorage rồi xoá bản cũ — người dùng cũ không bị văng. */
  var USER_KEY = "anhdev_user";
  function readSessionOrMigrate(key){
    var ss = null, ls = null, v = null;
    try { ss = window.sessionStorage; } catch (e) { ss = null; }
    try { ls = window.localStorage; } catch (e) { ls = null; }
    try { v = ss && ss.getItem(key); } catch (e) { v = null; }
    if (v) return v;
    try { v = ls && ls.getItem(key); } catch (e) { v = null; }
    if (v){
      try { if (ss) ss.setItem(key, v); } catch (e) { /* sessionStorage bị chặn */ }
      try { if (ls) ls.removeItem(key); } catch (e) { /* localStorage bị chặn */ }
    }
    return v || null;
  }
  function writeSessionOnly(key, value){
    try {
      var ss = window.sessionStorage;
      if (value) ss.setItem(key, value);
      else ss.removeItem(key);
    } catch (e) { /* sessionStorage bị chặn: phiên chỉ còn trong RAM */ }
    try { window.localStorage.removeItem(key); } catch (e) { /* localStorage bị chặn */ }
  }
  function saveUser(u){
    writeSessionOnly(USER_KEY, u ? JSON.stringify(u) : null);
  }
  function loadSavedUser(){
    var raw = readSessionOrMigrate(USER_KEY);
    if (!raw) return null;
    try {
      var u = JSON.parse(raw);
      if (!u || typeof u !== "object" || !u.telegram_id) return null;
      return u;
    } catch (e) {
      writeSessionOnly(USER_KEY, null);
      return null;
    }
  }
  function setUser(u){
    stopDepositPoll();
    state.authRestoring = false;
    state.user = u;
    if (u && u.login_data) state.tgLoginData = u.login_data;
    if (!u){
      state.tgInitData = ""; state.tgLoginData = "";
      state.balance = 0; state.coins = 0; state.discount = 0;
      state.checkin = null; state.checkinDone = false;
      BALANCE.synced = false; BALANCE.web = false; BALANCE.updatedAt = null;
      state.userRole = null; state.buyPerms = null;
      state.orders = []; // đăng xuất: xoá đơn khỏi bộ nhớ
      teardownAdminModule(); // đăng xuất: xoá sạch dữ liệu + DOM admin khỏi RAM
      clearWebToken(true); // đăng xuất tài khoản web ở backend (nếu đang có phiên web)
      saveUser(null);
    } else if (u.web){
      state.discount = (typeof u.discount_percent === "number") ? u.discount_percent : state.discount;
      if (u.buy_permissions) state.buyPerms = u.buy_permissions;
      /* Đổi tài khoản sang acc thường khi module admin đang nạp: gỡ admin ngay. */
      if (u.role && u.role !== "admin") teardownAdminModule();
      saveUser(null); // phiên web thắng: xoá phiên Telegram đã lưu để lần mở sau không nhảy lại
      loadWebOrders(); refreshBackendOrders(); // đơn web: khôi phục metadata từ localStorage + đồng bộ từ backend (tk|mk chỉ nằm trong RAM)
    } else {
      state.discount = 0; // tài khoản Telegram: mức giảm giá lấy từ bot, không dùng discount web
      clearWebToken(false); // phiên Telegram thắng: xoá token web đã lưu (không gọi logout backend)
      saveUser(u);
    }
    refreshUserUI(); renderAccount(); renderOrders();
    /* Ve lai luoi ngay khi doi phien: nut Mua cua acc trang (khoa chi-admin)
       va cac trang thai theo role phai doi theo user vua dang nhap, khong
       doi toi khi tai lai trang. renderProducts() tu ngat khi module admin
       dang chiem #productArea (adminSearchActive). */
    renderProducts();
    loadInvoices();
    syncBankLine();
    if (u) resumePendingDeposit();
  }

  /* ================= PRODUCTS ================= */
  /* Xáo trộn thứ tự hiển thị (Fisher-Yates) — acc random + sẵn thông tin +
     trắng không còn xếp theo mã/giá cố định, lúc nào cũng có acc khác lên
     đầu trang. Thứ tự đã xáo được giữ nguyên trong phiên (phân trang ổn
     định); chỉ xáo lại khi kho tải lại hoặc khi chọn kiểu sắp xếp "shuffle". */
  function shuffleArray(arr){
    for (var i = arr.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  /* Khoang gia cua thanh loc gia (price filter): [min, max) — "Duoi 50k" la
     < 50.000, "50k – 200k" la [50.000, 200.000), ... "Tren 500k" la >= 500.000. */
  var PRICE_RANGES = {
    under50:  { min:0,      max:50000 },
    "50to200":  { min:50000,  max:200000 },
    "200to500": { min:200000, max:500000 },
    over500:  { min:500000, max:Infinity }
  };
  function visibleProducts(){
    var f = state.filter;
    var list = PRODUCTS.filter(function(p){
      if (isSoldCode(p.code)) return false; // acc da ban tren web — an khoi luoi
      if (f.categoryId != null && p.category_id !== f.categoryId) return false;
      if (f.cat !== "all" && p.cat !== f.cat) return false;
      if (f.onlyStock && p.stock <= 0) return false;
      if (f.price && f.price !== "all"){
        var pr = PRICE_RANGES[f.price];
        if (pr && (p.price < pr.min || p.price >= pr.max)) return false;
      }
      if (f.q){
        // Lọc trên _searchKey đã chuẩn hoá sẵn lúc index (chỉ còn indexOf, <15ms cho 12k acc).
        // Random chỉ có từ chung chung trong _searchKey nên gõ tên skin không bao giờ
        // moi được acc random ra — chống cherry-pick.
        var hay = p._searchKey || normText(p.name + " " + p.desc);
        var words = expandQueryTokens(f.q);
        for (var i = 0; i < words.length; i++){
          if (hay.indexOf(words[i]) === -1) return false;
        }
      }
      return true;
    });
    /* sort "shuffle"/"default": giữ nguyên thứ tự gốc của PRODUCTS — thứ tự
       này đã được xáo trộn lúc kho tải về (xem useLiveStock/useDemoStock),
       nên lưới mặc định là xáo trộn, không xếp theo mã hay giá. */
    if (f.sort === "price-asc") list.sort(function(a,b){ return a.price - b.price; });
    if (f.sort === "price-desc") list.sort(function(a,b){ return b.price - a.price; });
    if (f.sort === "stock-desc") list.sort(function(a,b){ return b.stock - a.stock; });
    return list;
  }
  function stockHtml(p){
    return '<span class="stock">Còn bán <b class="' + (p.stock>0?"":"zero") + '">' + p.stock.toLocaleString("vi-VN") + '</b></span>';
  }
  function priceHtml(p){
    var old = "";
    if (p.old){
      var off = Math.round((1 - p.price/p.old) * 100);
      old = '<span class="old">' + fmt(p.old) + '</span><span class="off">-' + off + '%</span>';
    }
    return '<div class="price-box">' + old + '<span class="price">' + fmt(p.price) + '</span><span class="per">Ví website</span></div>';
  }
  /* ===== KHOA FRONTEND ACC TRANG (chi admin mua duoc) =====
     Acc trang = cat "white" (ca acc that tu stock.json lan catalog mau).
     Chi tai khoan web co role === "admin" moi mua duoc; user thuong /
     Telegram / khach deu bi khoa o nut Mua + o modal (xem openBuyModal).
     Backend cung chan rieng — day chi la lop khoa hien thi, khong thay
     the backend. */
  function isWhiteProduct(p){ return !!p && p.cat === "white"; }
  function isWhiteLockedForUser(p){
    return isWhiteProduct(p) && !!state.user && state.user.role !== "admin"
      && !(state.buyPerms && state.buyPerms.white_allowed);
  }
  /* Phan quyen mua [2026-12-06]: khoa hien thi, backend chan that. */
  function productKind(p){
    if (p.stock_kind) return p.stock_kind;
    if (p.cat === "white") return "white";
    if (p.cat === "detail") return "info";
    if (p.cat === "random-tele" || p.cat === "random-lq") return "random";
    return null;
  }
  function permLockedProduct(p){
    if (!state.user || !state.user.web || !state.buyPerms) return false;
    var k = productKind(p); if (!k) return false;
    if ((state.buyPerms.kinds || []).indexOf(k) === -1) return true;
    if (state.buyPerms.categories
        && state.buyPerms.categories.indexOf(p.category || "") === -1) return true;
    return false;
  }
  function permLockedCombo(c){
    if (!state.user || !state.user.web || !state.buyPerms) return false;
    var bp = state.buyPerms;
    if (bp.combos === false) return true;
    if (Array.isArray(bp.combos) && bp.combos.indexOf(c.id) === -1) return true;
    if ((bp.kinds || []).indexOf(c.kind) === -1) return true;
    if (bp.categories && c.category
        && bp.categories.indexOf(c.category) === -1) return true;
    return false;
  }
  function applyBuyPerms(u){
    state.buyPerms = (u && u.buy_permissions) || null;
    renderProducts(); renderCombos();
  }

  /* product-card-game-label-v1 */
  function cleanGameLabel(v){
    v=String(v||"").replace(/\s+/g," ").trim();
    return v.length>=2&&v.length<=60?v:"";
  }
  function gameFromCategory(v){
    v=cleanGameLabel(v); if(!v)return "";
    v=v.replace(/^(acc|tài khoản|tai khoan|random|sản phẩm|san pham)\b[\s:|-]*/i,"")
       .replace(/\b(random|vip|sẵn thông tin|san thong tin|trắng thông tin|trang thong tin)\b/gi," ")
       .replace(/\s+/g," ").trim();
    return cleanGameLabel(v);
  }
  function gameFromShop(v){
    v=cleanGameLabel(v); if(!v)return "";
    v=v.replace(/^shop\s+/i,"").replace(/^acc\s+/i,"").trim();
    return cleanGameLabel(v);
  }
  function productGame(p){
    var explicit=cleanGameLabel(p.game_name); if(explicit)return explicit;
    var byCat=gameFromCategory(p.category_name||p.category);
    var byShop=gameFromShop(p.shop_name);
    if(byCat==="Liên Quân"&&byShop&&byShop!=="Liên Quân")return byShop;
    return byCat||byShop||(p.shop_name||p.owner_user_id?"Sản phẩm":"Liên Quân");
  }
  function productDesc(p,game){
    var d=String(p.desc||"");
    if(p.cat==="random-tele"||p.cat==="random-lq"||p.stock_kind==="random")
      return "Acc Random "+game+" — nhận 1 acc ngẫu nhiên, không xem trước thông tin";
    if(d==="Acc Liên Quân")return "Acc "+game;
    return d;
  }
  function productKindLabel(p){
    if(isWhiteProduct(p))return "Acc trắng";
    if(p.cat==="random-tele"||p.cat==="random-lq")return "Acc Random";
    if(p.cat==="products")return "Sản phẩm số";
    if(p.cat==="detail")return "Acc sẵn thông tin";
    return "";
  }
  function segmentBadge(p){
    var label=productKindLabel(p); if(!label)return "";
    var cls=isWhiteProduct(p)?"badge-white":(p.cat==="products"?"badge-product":(p.cat==="detail"?"badge-detail":"badge-random"));
    return '<span class="badge '+cls+'">'+esc(label)+'</span>';
  }
  function cardHtml(p){
    var head = "";
    var game = productGame(p);
    if (p.img && !(p.shop_name || p.game_name)){
      head = '<div class="card-cover"><img src="' + esc(p.img) + '" alt="Ảnh bìa ' + esc(p.name) + '" loading="lazy" decoding="async" /></div>';
    } else {
      head = '<div class="card-head"><div class="game">' + esc(p.shop_name ? ("Gian hàng · " + game) : ("AnhDev Store · " + game)) + '</div><div class="ttl">' + esc(game.toUpperCase()) + '</div></div>';
    }
    /* Acc trang + da dang nhap ma khong phai admin: nut Mua bi disable
       (khong co data-buy nen khong mo modal mua) + ghi chu ly do ngay
       duoi nut. Khach chua dang nhap giu nut thuong (bam se hien modal
       dang nhap); admin thay nut Mua binh thuong. */
    var whiteLocked = isWhiteLockedForUser(p) || permLockedProduct(p);
    var btn = p.stock > 0
      ? (MAINTENANCE.on
        ? '<button class="buy-btn out maintenance-disabled" disabled data-buy="' + esc(p.id) + '">' + L("buyNow") + '</button>'
        : whiteLocked
        ? '<button class="buy-btn out" disabled>' + L("buyNow") + '</button>'
        : '<button class="buy-btn uiv-shine-btn" data-buy="' + esc(p.id) + '">' + L("buyNow") + '</button>')
      : '<button class="buy-btn out" disabled>' + L("soldOut") + '</button>';
    var whiteNote = whiteLocked
      ? '<div class="white-lock-note" style="margin-top:8px;font-size:12px;line-height:1.5;color:var(--muted)">' + esc(L(isWhiteProduct(p) && !permLockedProduct(p) ? "whiteOnlyAdmin" : "buyNotAllowed")) + '</div>'
      : "";
    /* Acc cua gian hang (seller): them badge ten shop de khach biet acc
       nay do shop nao ban — mua van qua flow mua thuong nhu acc chinh. */
    /* shop-pagination-stamp-check-v1: tem gian hang luon hien, khong phu thuoc shop_name
       co trong response hay khong (thieu thi la gian chinh AnhDev Store). */
    var shopBadge = '<span class="badge badge-shop shop-stamp" data-shop-stamp="1">Gian hàng: ' +
      esc(p.shop_name || "AnhDev Store") + '</span>';
    return '<article class="card" data-cat="' + esc(p.cat) + '">' + head +
      '<div class="card-body">' + segmentBadge(p) + shopBadge + '<div class="name">' + esc(p.name) + '</div><div class="desc">' + esc(productDesc(p, game)) + '</div>' +
      '<div class="card-meta">' + stockHtml(p) + priceHtml(p) + '</div>' + btn + whiteNote + '</div></article>';
  }
  var CATS_EN = {
    "random-tele": { title:"Acc Random", sub:"Telegram Warehouse" },
    "detail":      { title:"Ready-info Accounts", sub:"Telegram Warehouse" },
    "white":       { title:"White Accounts", sub:"Telegram Warehouse" },
    "random-lq":   { title:"Random Liên Quân Accounts", sub:"" },
    "products":    { title:"Digital Products", sub:"Bot Warehouse" }
  };
  function catInfo(key){
    return state.lang === "en" && CATS_EN[key] ? CATS_EN[key] : CATS[key];
  }
  /* store-page-size-12-v1: 12 acc/trang moi viewport. */
  function stockPageSize(){ return 12; } /* procurveux: owner-fixed 12/page, go-to-page added */
  function pageSize(){ return stockPageSize(); }
  function pagerHtml(total, totalPages, start){
    if (totalPages <= 1) return "";
    var p = state.filter.page;
    var end = Math.min(start + pageSize(), total);
    var nums = "";
    var from = Math.max(1, p - 2), to = Math.min(totalPages, p + 2);
    if (from > 1) nums += '<button class="pg-num" data-page="1">1</button><span class="pg-dots">…</span>';
    for (var i = from; i <= to; i++){
      nums += '<button class="pg-num' + (i === p ? ' on' : '') + '" data-page="' + i + '">' + i + '</button>';
    }
    if (to < totalPages) nums += '<span class="pg-dots">…</span><button class="pg-num" data-page="' + totalPages + '">' + totalPages + '</button>';
    return '<div class="pager"><button class="pg-btn" data-page="' + (p - 1) + '"' + (p <= 1 ? ' disabled' : '') + '>&larr; ' + L("pgPrev") + '</button>'
      + '<span class="pg-info">' + L("pgShowing") + ' ' + (start + 1) + '–' + end + ' / ' + total + ' · ' + L("pgPage") + ' ' + p + '/' + totalPages + '</span>'
      + '<div class="pg-nums">' + nums + '</div>'
      + '<button class="pg-btn" data-page="' + (p + 1) + '"' + (p >= totalPages ? ' disabled' : '') + '>' + L("pgNext") + ' &rarr;</button></div>';
  }
  /* Chèn HTML đã build vào #productArea qua DocumentFragment — 1 lần append,
     tránh nhiều lần reflow khi render. (Chuỗi HTML vẫn build bằng cardHtml/esc
     như cũ nên không đổi hành vi XSS-safe.) */
  function setAreaHtml(area, html){
    var tmp = document.createElement("div");
    tmp.innerHTML = html;
    var frag = document.createDocumentFragment();
    while (tmp.firstChild) frag.appendChild(tmp.firstChild);
    area.textContent = "";
    area.appendChild(frag);
  }
  /* shop-pagination-stamp-check-v1: phan trang that (truoc/sau + so trang), khong "Xem them". */
  function shopPagerHtml(page, totalPages, attr){
    if (!totalPages || totalPages <= 1) return "";
    var nums = "", from = Math.max(1, page - 2), to = Math.min(totalPages, page + 2);
    if (from > 1) nums += '<button class="pg-num" ' + attr + '="1">1</button><span class="pg-dots">…</span>';
    for (var i = from; i <= to; i++)
      nums += '<button class="pg-num' + (i === page ? ' on' : '') + '" ' + attr + '="' + i + '">' + i + '</button>';
    if (to < totalPages) nums += '<span class="pg-dots">…</span><button class="pg-num" ' + attr + '="' + totalPages + '">' + totalPages + '</button>';
    return '<div class="pager shop-pager"><button class="pg-btn" ' + attr + '="' + (page - 1) + '"' +
      (page <= 1 ? ' disabled' : '') + '>&larr; Trang trước</button>' +
      '<span class="pg-info">Trang ' + page + '/' + totalPages + '</span>' +
      '<div class="pg-nums">' + nums + '</div>' +
      '<button class="pg-btn" ' + attr + '="' + (page + 1) + '"' +
      (page >= totalPages ? ' disabled' : '') + '>Trang sau &rarr;</button></div>';
  }
  function renderProducts(){
    applyCategoryDiscounts(); /* frontend-features-v1 */
    /* Đang hiển thị kết quả soi skin Acc Random: module admin tự quản lý
       #productArea, render thường tạm nghỉ để không ghi đè kết quả admin. */
    if (state.adminSearchActive) return;
    var list = visibleProducts();
    var area = $("#productArea");
    $("#prodCount").textContent = list.length + " / " + (STOCK_SERVER.active ? STOCK_SERVER.total : PRODUCTS.length) + (state.lang === "en" ? " products" : " sản phẩm");
    if (!list.length){
      /* Có từ khoá tìm kiếm mà không ra acc nào -> báo "không tìm thấy" (đừng báo
         "kho hết hàng" gây hiểu nhầm là kho trống, trong khi kho vẫn có 12k acc). */
      if ((SYNC.mode === "live" || SYNC.mode === "saved") && !state.filter.q){
        area.innerHTML = '<div class="empty-box"><b>Kho thật hiện đang hết hàng</b>Chưa có acc hay sản phẩm nào đang bán. Quay lại sau hoặc mua qua bot Telegram @devbn_bot.</div>';
      } else {
      area.innerHTML = '<div class="empty-box"><b>Không tìm thấy sản phẩm</b>Thử đổi từ khoá hoặc bỏ lọc “Còn hàng”.</div>';
      }
      return;
    }
    if (STOCK_SERVER.active){
      var more = shopPagerHtml(STOCK_SERVER.page, STOCK_SERVER.totalPages, "data-stock-page"); /* shop-pagination-stamp-check-v1 */
      setAreaHtml(area, '<div class="grid">' + list.map(cardHtml).join("") + '</div>' + more);
      return;
    }
    // Kho nhỏ (catalog mẫu) thì giữ kiểu nhóm theo danh mục như cũ.
    // Kho lớn thì phân trang phẳng — chỉ render 12 thẻ/trang, không render hết 12.126 acc cùng lúc.
    if (list.length <= pageSize()){
      if (state.filter.cat !== "all" || state.filter.q){
        setAreaHtml(area, '<div class="grid">' + list.map(cardHtml).join("") + '</div>');
        return;
      }
      var html = "";
      Object.keys(CATS).forEach(function(key){
        var items = list.filter(function(p){ return p.cat === key; });
        if (!items.length) return;
        var ci = catInfo(key);
        html += '<div class="cat-title">' + esc(ci.title) + (ci.sub ? ' <small>' + esc(ci.sub) + '</small>' : '') + '</div>';
        html += '<div class="grid">' + items.map(cardHtml).join("") + '</div>';
      });
      setAreaHtml(area, html);
      return;
    }
    var totalPages = Math.max(1, Math.ceil(list.length / pageSize()));
    if (state.filter.page > totalPages) state.filter.page = totalPages;
    if (state.filter.page < 1) state.filter.page = 1;
    var start = (state.filter.page - 1) * pageSize();
    var pageItems = list.slice(start, start + pageSize());
    setAreaHtml(area, '<div class="grid">' + pageItems.map(cardHtml).join("") + '</div>' + pagerHtml(list.length, totalPages, start));
  }
  /* Skeleton khi dang tai kho: luoi 8 the mo phong the acc that (class
     .card-skeleton san co trong animations.css) + .uiv-liquid-loader o giua.
     Hien khi bat dau tai (syncStock / init), renderProducts() thay bang luoi
     that ngay khi co du lieu — khong de vung kho trong. */
  function showStockSkeleton(){
    var area = $("#productArea");
    if (!area) return;
    var one = '<div class="card-skeleton"><div class="sk-cover"></div><div class="sk-line"></div><div class="sk-line short"></div><div class="sk-line short"></div></div>';
    var cards = "";
    for (var i = 0; i < 8; i++) cards += one;
    area.innerHTML = '<div style="display:flex;justify-content:center;padding:6px 0 2px">' + uivLoaderHtml("loadingStock") + '</div>' +
      '<div class="grid" style="margin-top:12px">' + cards + '</div>';
  }
  /* Thanh 1 dong tren dau khu vuc "San pham trong kho" (ngay tren toolbar):
     tong so acc dang co + gia khoi diem, so lieu live tu PRODUCTS.
     Thay cho .stats-card cu (da bo) — khong con #statStock/#statModels/
     #statFrom/#distRows. */
  function renderStockBar(){
    var bar = $("#stockBar");
    if (!bar) return;
    var totalStock = STOCK_SERVER.active && STOCK_SERVER.summary ? STOCK_SERVER.summary.total : PRODUCTS.reduce(function(s,p){ return s + p.stock; }, 0);
    var min = STOCK_SERVER.active && STOCK_SERVER.summary && STOCK_SERVER.summary.min_price != null ? STOCK_SERVER.summary.min_price : (PRODUCTS.length ? Math.min.apply(null, PRODUCTS.map(function(p){ return p.price; })) : 0);
    bar.textContent = totalStock.toLocaleString("vi-VN") +
      (state.lang === "en" ? " accounts · From " : " tài khoản · Giá từ ") + fmt(min);
  }
  /* ================= TÌM KIẾM THÔNG MINH (autocomplete + index 1 lần) =================
     Index build 1 lần sau mỗi lần PRODUCTS thay đổi (kho thật / catalog mẫu).
     CHỐNG LỘ ACC RANDOM: index chỉ đọc các field CÔNG KHAI của PRODUCTS
     (đã qua apiProduct() — acc random chỉ còn tên "Acc LQxxxx" + mô tả chung),
     KHÔNG BAO GIỜ đọc field gốc của stock.json (rank/skin/desc gốc của acc
     random). Gõ tên skin không thể moi acc random ra khỏi kho. */
  /* ==SEARCH-CORE-BEGIN== */
  function normText(s){
    /* Bỏ dấu tiếng Việt + chữ thường. Độ dài chuỗi giữ nguyên với tiếng Việt
       (mỗi ký tự có dấu tách thành base + dấu kết hợp, loại dấu còn đúng 1 ký
       tự) nên vị trí highlight map 1:1 về chuỗi gốc. */
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
  }
  /* Alias tốc ký Liên Quân — THÊM ALIAS MỚI TẠI ĐÂY (key: từ người dùng gõ,
     value: từ chuẩn). Key/value đều được normText() trước khi so khớp. */
  var SEARCH_ALIASES = {
    nak:"nakroth", flo:"florentino", mu:"murad", lili:"liliana", vio:"violet",
    tel:"tel'annas", raz:"raz", tul:"tulen", lau:"lauriel", tri:"triệu vân",
    ngo:"ngộ không", ngokhong:"ngộ không", but:"butterfly", ryo:"ryoma",
    yan:"yan", val:"valhein"
  };
  var SEARCH_INDEX = { phrases:{}, popular:[], built:false, updatedAt:null };
  function expandToken(tok){
    var a = SEARCH_ALIASES[tok];
    return a ? normText(a) : tok;
  }
  /* Tách query thành token đã mở alias (alias nhiều từ như "triệu vân" tách tiếp). */
  function expandQueryTokens(q){
    var out = [];
    normText(q).split(/\s+/).forEach(function(t){
      if (!t) return;
      expandToken(t).split(/\s+/).forEach(function(w){ if (w) out.push(w); });
    });
    return out;
  }
  var TIER_LABEL = { "sss":"SSS", "ss+":"SS+", "ss":"SS", "s+":"S+", "ssm":"SSM", "anime":"Anime" };
  var TIER_RES = [
    ["sss", /(^|[^a-z0-9])sss([^a-z0-9]|$)/],
    ["ss+", /(^|[^a-z0-9])ss\+([^a-z0-9]|$)/],
    ["ss", /(^|[^a-z0-9])ss(?!\+)([^a-z0-9]|$)/],
    ["s+", /(^|[^a-z0-9])s\+([^a-z0-9]|$)/],
    ["ssm", /(^|[^a-z0-9])ssm([^a-z0-9]|$)/],
    ["anime", /(^|[^a-z0-9])anime([^a-z0-9]|$)/]
  ];
  var STOP_WORDS = { acc:1, random:1, skin:1, "tài":1, "khoản":1, "khoan":1 };
  /* Tách mô tả CÔNG KHAI của 1 sản phẩm thành các cụm có thể gợi ý:
     tên skin đầy đủ ("Nakroth Thứ Nguyên Vệ Thần"), tên tướng (từ đầu của
     tên skin), bậc skin (SSS/SS/...) có thật trong acc, rank ("Cao Thủ"). */
  function extractPhrases(p){
    var found = {};
    var text = (p.name || "") + " · " + (p.desc || "");
    var norm = normText(text);
    /* Bậc skin: chỉ tính khi acc có >=1 skin bậc đó ("sss:2" trong mô tả). */
    var m, re = /\b(sss|ss\+|ss|s\+|ssm|anime)\s*:\s*(\d+)/g;
    while ((m = re.exec(norm))){
      if (parseInt(m[2], 10) > 0) found[TIER_LABEL[m[1]] || m[1]] = true;
    }
    /* Bậc skin trong tên gói mẫu ("100% Skin SSS") — CHỈ áp cho gói demo
       (kind "pack"): acc thật lấy bậc từ chuỗi ":số" ở trên. Nhãn
       "[100% Skin SS / SS+]" trong mô tả acc thật là tên NHÓM chung, không có
       nghĩa acc có đủ cả 2 bậc (vd có acc ss+:0 nhưng vẫn mang nhãn đó) nên
       không được quét nhãn này — nếu không số acc SS+ sẽ bị đội lên. */
    if (p.kind === "pack"){
      var normNoStats = norm.replace(/\([^)]*(?:sss|ss\+|ss|s\+|ssm|anime)\s*:\s*\d[^)]*\)/g, "");
      TIER_RES.forEach(function(pair){
        if (pair[1].test(normNoStats)) found[TIER_LABEL[pair[0]]] = true;
      });
    }
    /* Rank: "Rank Cao Thủ" -> "Cao Thủ". */
    var rm = /(?:^|·)\s*rank\s+([^·—]+)/i.exec(p.desc || "");
    if (rm){
      var rank = rm[1].trim().replace(/\s+/g, " ");
      if (rank) found[rank] = true;
    }
    /* Tên skin: mỗi đoạn sau "·" rồi tách "," — bỏ các đoạn đếm (Rank/Lv/N tướng/N skin)
       và đoạn thống kê [Skin thường...] (sss:0...). Mỗi tên skin -> cụm đầy đủ +
       từ đầu tiên (= tên tướng). */
    /* Tên sản phẩm (gói demo): cả tên là 1 cụm ("Random Tài Khoản 100% Có Skin
       Thứ Nguyên Vệ Thần", dài tới 60 ký tự). Acc thật có tên là mã LQxxxxx —
       đã loại ở dưới. Tên không tách từ đầu (= tên tướng) vì từ đầu của tên
       gói luôn là từ chung ("Random", "100%"). */
    var namePh = (p.name || "").trim().replace(/\s+/g, " ").replace(/\s*\[[^\]]*\]\s*$/, "").trim();
    if (namePh && namePh.length >= 2 && namePh.length <= 60 && !/^acc\s+[a-z]{0,3}\d+$/i.test(namePh)) found[namePh] = true;
    (p.desc || "").split("·").forEach(function(seg){
      if (/^\s*(rank|lv\b|\d+\s*tướng|\d+\s*skin)/i.test(seg)) return;
      if (/\[skin thường/i.test(seg)) return;
      /* Cắt câu sau dấu "—" TRƯỚC khi tách "," — nếu không, đuôi câu của mô tả
         chung ("..., không xem trước thông tin") sẽ thành cụm gợi ý rác. */
      seg.split("—")[0].split(",").forEach(function(part){
        var ph = part.trim().replace(/\s+/g, " ");
        ph = ph.replace(/^[\(\[][^\)\]]*[\)\]]\s*/, "").replace(/\s*\[[^\]]*\]\s*$/, "").trim();
        if (!ph || ph.length < 2 || ph.length > 40 || /^\d+$/.test(ph)) return;
        if (/^acc\s+[a-z]{0,3}\d+$/i.test(ph)) return; /* mã acc (LQxxxxx) không làm gợi ý */
        if (ph.indexOf(" ") === -1 && STOP_WORDS[normText(ph)]) return;
        found[ph] = true;
        var first = ph.split(" ")[0];
        if (first && first.length >= 2 && !/^\d/.test(first) && !STOP_WORDS[normText(first)]) found[first] = true;
      });
    });
    return Object.keys(found);
  }
  /* Chỉ chuẩn hoá _searchKey (không build lại cụm) — dùng khi kho về lại đúng
     bản đã index rồi (cache + mạng trùng updated_at). */
  function keyProducts(list){
    list.forEach(function(p){ p._searchKey = normText((p.name || "") + " " + (p.desc || "")); });
  }
  function buildSearchIndex(){
    keyProducts(PRODUCTS);
    var phrases = {};
    PRODUCTS.forEach(function(p){
      extractPhrases(p).forEach(function(ph){
        var key = normText(ph);
        if (!key) return;
        if (!phrases[key]) phrases[key] = { label: ph, count: 0, norm: key };
        phrases[key].count++;
      });
    });
    /* Cụm tên danh mục ("Acc sẵn thông tin", "Random Liên Quân", ...) */
    Object.keys(CATS).forEach(function(cat){
      var n = 0;
      PRODUCTS.forEach(function(p){ if (p.cat === cat) n++; });
      if (!n) return;
      var label = CATS[cat].title, key = normText(label);
      if (!phrases[key]) phrases[key] = { label: label, count: 0, norm: key };
      phrases[key].count = Math.max(phrases[key].count, n);
    });
    var all = Object.keys(phrases).map(function(k){ return phrases[k]; });
    /* Từ khoá phổ biến: top tướng/skin/bậc theo số acc, bỏ cụm danh mục chung. */
    var generic = { "acc random":1, "acc san thong tin":1, "random tai khoan lien quan":1, "san pham so":1 };
    var popular = all.filter(function(e){ return !generic[e.norm]; })
      .sort(function(a, b){ return b.count - a.count || (a.label < b.label ? -1 : 1); })
      .slice(0, 6);
    SEARCH_INDEX = { phrases: phrases, popular: popular, built: true, updatedAt: SYNC.updatedAt || null };
  }
  /* Gợi ý 6–8 cụm: (1) prefix nguyên cụm -> (2) mọi token là tiền tố của 1 từ
     trong cụm -> (3) mọi token là chuỗi con; trong cùng hạng thì số acc nhiều
     lên trước. Chỉ cụm có >=1 acc (mọi cụm trong index đều có >=1). */
  function searchSuggestions(q){
    var nq = normText(q).trim();
    if (!nq) return { type: "popular", items: SEARCH_INDEX.popular };
    var tokens = expandQueryTokens(q);
    var cands = [];
    Object.keys(SEARCH_INDEX.phrases).forEach(function(key){
      var e = SEARCH_INDEX.phrases[key];
      var words = e.norm.split(/\s+/);
      var ok = tokens.every(function(t){
        return words.some(function(w){ return w.indexOf(t) !== -1; });
      });
      if (!ok) return;
      var rank;
      if (e.norm.indexOf(nq) === 0) rank = 0;
      else if (tokens.every(function(t){ return words.some(function(w){ return w.indexOf(t) === 0; }); })) rank = 1;
      else rank = 2;
      cands.push({ e: e, rank: rank });
    });
    cands.sort(function(a, b){
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (b.e.count !== a.e.count) return b.e.count - a.e.count;
      return a.e.label < b.e.label ? -1 : 1;
    });
    return { type: "suggest", items: cands.slice(0, 8).map(function(c){ return c.e; }) };
  }
  /* Vị trí các đoạn khớp trong chuỗi đã chuẩn hoá (để bold trên chuỗi gốc). */
  function highlightRanges(normLabel, rawTokens){
    var ranges = [];
    rawTokens.forEach(function(t){
      if (!t) return;
      var idx = 0;
      for (;;){
        var i = normLabel.indexOf(t, idx);
        if (i === -1) break;
        ranges.push([i, i + t.length]);
        idx = i + t.length;
      }
    });
    ranges.sort(function(a, b){ return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function(r){
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else merged.push([r[0], r[1]]);
    });
    return merged;
  }
  /* ==SEARCH-CORE-END== */
  /* Bold đoạn khớp bằng DOM node (createTextNode + <strong>), KHÔNG innerHTML. */
  function labelWithHighlight(label, ranges){
    var frag = document.createDocumentFragment();
    if (!ranges.length || label.length !== normText(label).length){
      frag.appendChild(document.createTextNode(label));
      return frag;
    }
    var pos = 0;
    ranges.forEach(function(r){
      if (r[0] > pos) frag.appendChild(document.createTextNode(label.slice(pos, r[0])));
      var st = document.createElement("strong");
      st.textContent = label.slice(r[0], r[1]);
      frag.appendChild(st);
      pos = r[1];
    });
    if (pos < label.length) frag.appendChild(document.createTextNode(label.slice(pos)));
    return frag;
  }
  var sugBox = null, sugInput = null, sugActive = -1, sugItems = [], sugTimer = null, sugOpen = false;
  function sugIconSvg(){
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("cx", "11"); c.setAttribute("cy", "11"); c.setAttribute("r", "7");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", "m20 20-3.8-3.8");
    svg.appendChild(c); svg.appendChild(p);
    return svg;
  }
  function closeSuggest(){
    if (!sugBox) return;
    sugOpen = false; sugActive = -1; sugItems = [];
    sugBox.classList.remove("open");
    sugBox.hidden = true;
    if (sugInput) sugInput.setAttribute("aria-expanded", "false");
  }
  function openSuggest(){
    if (!sugBox) return;
    sugOpen = true;
    sugBox.hidden = false;
    requestAnimationFrame(function(){ if (sugBox) sugBox.classList.add("open"); });
    if (sugInput) sugInput.setAttribute("aria-expanded", "true");
  }
  function renderSuggest(res, rawQuery){
    if (!sugBox) return;
    sugBox.textContent = "";
    sugItems = res.items || [];
    sugActive = -1;
    if (!sugItems.length){ closeSuggest(); return; }
    if (res.type === "popular"){
      var head = document.createElement("div");
      head.className = "sug-head";
      head.textContent = L("sugPopular");
      sugBox.appendChild(head);
    }
    var rawTokens = normText(rawQuery).split(/\s+/).filter(Boolean);
    sugItems.forEach(function(it){
      var row = document.createElement("button");
      row.type = "button";
      row.className = "sug-row";
      row.setAttribute("role", "option");
      var ic = document.createElement("span");
      ic.className = "sug-ic";
      ic.appendChild(sugIconSvg());
      row.appendChild(ic);
      var lb = document.createElement("span");
      lb.className = "sug-label";
      if (res.type === "suggest") lb.appendChild(labelWithHighlight(it.label, highlightRanges(it.norm, rawTokens)));
      else lb.textContent = it.label;
      row.appendChild(lb);
      /* store-search-image-clean-v1: no suggestion count/thumbnail */
      row.addEventListener("mousedown", function(e){
        e.preventDefault(); /* chặn blur input trước khi chọn kịp chạy */
        applySuggestion(it.label);
      });
      sugBox.appendChild(row);
    });
    openSuggest();
  }
  function applySuggestion(label){
    if (!sugInput) return;
    sugInput.value = label;
    syncUivClearBtn();
    state.filter.q = label.trim();
    state.filter.page = 1;
    closeSuggest();
    refreshStockFromServer();
    if (window.matchMedia && window.matchMedia("(pointer:coarse)").matches) sugInput.blur();
  }
  function updateSuggest(){
    /* Chế độ soi skin admin: gợi ý thường (lấy từ dữ liệu công khai) phải
       ẩn — module admin tự xử lý query, không gợi ý skin random cho khách. */
    if (adminSearchMode){ closeSuggest(); return; }
    if (!SEARCH_INDEX.built || !sugInput) return;
    var q = sugInput.value;
    renderSuggest(searchSuggestions(q), q);
  }
  /* ================= UIVERSE — GLOW SEARCH: nut × + nut filter (Phase 1) ====
     Nut × tuy chinh (#uivSearchClear): hien khi o co chu, bam thi xoa + chay
     lai luong reset cua su kien "search" hien co. Nut filter (filter button):
     <button> that, bat/tat loc "Chi xem con hang" bang cach bam lai
     stock toggle (1 nguon su that) roi dong bo trang thai hien thi. */
  function syncUivClearBtn(){
    var b = $("#uivSearchClear");
    if (!b || !sugInput) return;
    b.hidden = !sugInput.value.trim();
  }
  function initSearch(){
    sugBox = $("#searchSuggest");
    sugInput = $("#searchInput");
    if (!sugBox || !sugInput) return;
    /* Nut × tuy chinh: xoa o tim kiem + reset luong loc nhu su kien "search". */
    var uivClearBtn = $("#uivSearchClear");
    if (uivClearBtn) uivClearBtn.addEventListener("click", function(){
      if (!sugInput) return;
      sugInput.value = "";
      syncUivClearBtn();
      sugInput.focus();
      sugInput.dispatchEvent(new Event("search"));
    });
    syncUivClearBtn();
    sugInput.addEventListener("input", function(){
      syncUivClearBtn();
      if (sugTimer) clearTimeout(sugTimer);
      sugTimer = setTimeout(function(){
        /* Chế độ soi skin admin đang BẬT: query đi qua module admin (API
           /api/admin/random-search kèm JWT), không chạy lọc thường. */
        if (adminSearchMode && adminQueryHandler){
          adminQueryHandler(sugInput.value.trim());
          return;
        }
        state.filter.q = sugInput.value.trim();
        state.filter.page = 1;
        refreshStockFromServer();
        updateSuggest();
      }, 350); /* debounce 350ms server search — gõ 60fps, không lọc 12k acc mỗi phím */
    });
    /* Nút × mặc định của input[type=search]: reset ngay, không chờ debounce. */
    sugInput.addEventListener("search", function(){
      syncUivClearBtn();
      if (sugTimer) clearTimeout(sugTimer);
      if (adminSearchMode && adminQueryHandler){
        adminQueryHandler("");
        return;
      }
      state.filter.q = "";
      state.filter.page = 1;
      refreshStockFromServer();
      updateSuggest();
    });
    sugInput.addEventListener("focus", function(){
      syncUivClearBtn();
      if (!sugInput.value.trim()) updateSuggest(); /* focus ô trống -> từ khoá phổ biến */
    });
    sugInput.addEventListener("keydown", function(e){
      if (!sugOpen){ if (e.key === "ArrowDown") updateSuggest(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp"){
        e.preventDefault();
        var rows = $$(".sug-row", sugBox);
        if (!rows.length) return;
        sugActive = e.key === "ArrowDown"
          ? (sugActive + 1) % rows.length
          : (sugActive - 1 + rows.length) % rows.length;
        rows.forEach(function(r, i){ r.classList.toggle("active", i === sugActive); });
      } else if (e.key === "Enter"){
        if (sugActive >= 0 && sugItems[sugActive]){
          e.preventDefault();
          applySuggestion(sugItems[sugActive].label);
        } else {
          closeSuggest(); /* Enter không chọn gợi ý -> lọc theo chữ đã gõ */
        }
      } else if (e.key === "Escape"){
        closeSuggest();
      }
    });
    document.addEventListener("click", function(e){
      if (sugOpen && sugBox && !sugBox.contains(e.target) && e.target !== sugInput){
        closeSuggest();
      }
    });
    document.addEventListener("focusin", function(e){
      if (sugOpen && sugBox && !sugBox.contains(e.target) && e.target !== sugInput){
        closeSuggest();
      }
    });
  }

  /* ================= ĐỒNG BỘ KHO THẬT (stock.json tĩnh) ================= */
  /* ==APIPRODUCT-BEGIN== */
  function apiProduct(a){
    var img = null;
    if (a.photos && a.photos.length && /^https?:\/\//.test(a.photos[0])) img = a.photos[0];
    if (a.kind === "random"){
      // Acc random: ẩn thông tin tới khi mua — chỉ hiện mô tả chung chung,
      // không lộ rank/level/tướng/skin hay mô tả gốc trong stock.json.
      return {
        id:"api-" + a.code, code:a.code, api:true,
        cat:"random-tele",
        kind:"acc", name:"Acc " + a.code, desc:"Acc Random — nhận 1 acc ngẫu nhiên, không xem trước thông tin",
        price: a.price, stock: 1, img: img, warranty_days: a.warranty_days, stock_kind: a.kind, category: a.category || "", category_id: (a.category_id != null ? a.category_id : null), category_name: a.category_name || "", game_name: a.game_name || "", shop_name: a.shop_name || "", owner_user_id: (a.owner_user_id != null ? a.owner_user_id : null), category_id: (a.category_id != null ? a.category_id : null)
      };
    }
    if (a.kind === "white"){
      // Acc trắng thông tin: tách riêng thành mục "white", KHÔNG gộp chung
      // với acc sẵn thông tin nữa. Chỉ hiện nhãn trắng + rank/level, không
      // kèm mô tả gốc (trong đó có ghi "acc ban" gây hiểu lầm cho khách).
      var wparts = ["Acc trắng thông tin"];
      if (a.rank) wparts.push("Rank " + a.rank);
      if (a.level) wparts.push("Lv " + a.level);
      return {
        id:"api-" + a.code, code:a.code, api:true,
        cat:"white",
        kind:"acc", name:"Acc " + a.code, desc:wparts.join(" · "),
        price: a.price, stock: 1, img: img, warranty_days: a.warranty_days, stock_kind: a.kind, category: a.category || "", category_id: (a.category_id != null ? a.category_id : null), category_name: a.category_name || "", game_name: a.game_name || "", shop_name: a.shop_name || "", owner_user_id: (a.owner_user_id != null ? a.owner_user_id : null), category_id: (a.category_id != null ? a.category_id : null)
      };
    }
    var parts = [];
    if (a.rank) parts.push("Rank " + a.rank);
    if (a.level) parts.push("Lv " + a.level);
    if (a.heroes) parts.push(a.heroes + " tướng");
    if (a.skins) parts.push(a.skins + " skin");
    if (a.rare_skins) parts.push(a.rare_skins);
    var desc = parts.join(" · ") || "Acc Liên Quân";
    if (a.description) desc += " — " + String(a.description).slice(0, 120);
    return {
      id:"api-" + a.code, code:a.code, api:true,
      cat: a.kind === "random" ? "random-tele" : "detail",
      kind:"acc", name:"Acc " + a.code, desc:desc,
      price: a.price, stock: 1, img: img, warranty_days: a.warranty_days, stock_kind: a.kind, category: a.category || "", category_id: (a.category_id != null ? a.category_id : null), category_name: a.category_name || "", game_name: a.game_name || "", shop_name: a.shop_name || "", owner_user_id: (a.owner_user_id != null ? a.owner_user_id : null), category_id: (a.category_id != null ? a.category_id : null)
    };
  }
  function apiProductForProduct(p){
    var parts = [];
    if (p.category) parts.push(p.category);
    if (p.product_type === "invite") parts.push("Mời vào nhóm/kênh");
    else if (p.product_type === "preorder") parts.push("Đặt trước");
    if (p.subscription_days) parts.push(p.subscription_days + " ngày dùng");
    if (p.delivery_hours) parts.push("Giao trong " + p.delivery_hours + " giờ");
    var desc = parts.join(" · ") || "Sản phẩm số";
    if (p.description) desc += " — " + String(p.description).slice(0, 120);
    if (p.note) desc += " (" + String(p.note).slice(0, 80) + ")";
    return {
      id:"prod-" + p.id, code:null, api:true,
      cat:"products", kind:"product", name:p.name, desc:desc,
      price: p.price, stock: p.stock, img: null, warranty_days: p.warranty_days, category_id: (p.category_id != null ? p.category_id : (window.__inferCategoryId ? window.__inferCategoryId(p) : null)) /* category-info-restore-v1 */, category_id: (p.category_id != null ? p.category_id : (window.__inferCategoryId ? window.__inferCategoryId(p) : null)) /* category-system-fix-v1 */
    };
  }
  /* ==APIPRODUCT-END== */
  /* ================= UIVERSE — LIQUID LOADER (Phase 1) =================
     Loader hien trong banner #syncStatus khi dang dong bo kho va trong modal
     mua khi dang cho backend. Chu loader lay qua L() + data-uiv-loading nen
     doi VN/EN theo he thong i18n hien co (syncUivLoaderText() goi trong
     applyLang). Mau chu dung var(--ink) theo theme (xem uiverse.css). */
  function uivLoaderHtml(key){
    return '<div class="uiv-liquid-loader" role="status"><div class="uiv-loading-text"><span data-uiv-loading="' + key + '">' + esc(L(key)) + '</span><span class="uiv-dot">.</span><span class="uiv-dot">.</span><span class="uiv-dot">.</span></div><div class="uiv-loader-track"><div class="uiv-liquid-fill"></div></div></div>';
  }
  function syncUivLoaderText(){
    $$("[data-uiv-loading]").forEach(function(el){ el.textContent = L(el.getAttribute("data-uiv-loading")); });
  }
  function setSyncStatus(mode, text){
    SYNC.mode = mode;
    var el = $("#syncStatus");
    if (el){
      el.className = "sync-status " + mode;
      /* Dang dong bo: hien liquid loader (chu theo ngon ngu hien tai) thay
         cho dong chu don. Cac mode khac giu chu nhu cu. */
      if (mode === "syncing") el.innerHTML = uivLoaderHtml("loadingStock");
      else el.textContent = text;
      /* Banner cảnh báo kho mẫu đã gỡ: kho thật đang live nên không hiện banner
         đỏ "catalog mẫu" nữa. Khi stock.json lại mới, banner kho thật tự hiện lại. */
      el.hidden = (mode === "demo");
    }
  }
  function useLiveStock(data, label){
    STOCK_SERVER.active = false;
    var sameData = !!(SYNC.updatedAt && data.updated_at && SYNC.updatedAt === data.updated_at);
    var accs = (data.accounts || []).map(apiProduct);
    var prods = (data.products || []).map(apiProductForProduct);
    // Kho ve lai tu stock.json tinh: loc het acc da ban tren web (biet
    // qua SOLD_CODES) de chung khong hien lai sau moi lan sync.
    PRODUCTS = accs.concat(prods).filter(function(p){ return !isSoldCode(p.code); });
    // Xáo trộn thứ tự hiển thị ngay khi kho về — acc random + sẵn thông tin
    // (+ trắng) không còn xếp theo mã cố định; thứ tự này giữ nguyên trong
    // phiên nên phân trang ổn định, chỉ xáo lại khi kho tải lại hoặc khi
    // người dùng chọn kiểu sắp xếp "shuffle".
    shuffleArray(PRODUCTS);
    state.filter.page = 1;
    SYNC.updatedAt = data.updated_at || null;
    /* Kho về lại đúng bản đã index (cache + mạng trùng nhau) thì chỉ chuẩn hoá
       _searchKey cho object mới, khỏi build lại cụm. */
    if (sameData && SEARCH_INDEX.built) keyProducts(PRODUCTS);
    else buildSearchIndex();
    var when = SYNC.updatedAt ? serverFmt(SYNC.updatedAt) : ""; /* server-time-vn-v1 */
    var totalAccounts = accs.length.toLocaleString("vi-VN");
    var syncedAt = when ? " (" + when + ")" : "";
    var savedAt = when ? " (bản lưu lúc " + when + ")" : "";
    if (label === "saved"){
      setSyncStatus("saved", "Đã đồng bộ kho trực tiếp" + savedAt + " · " + totalAccounts + " tài khoản sẵn có — Giao dịch tự động trên Web hoặc qua @devbn_bot.");
    } else if (label === "live"){
      // Kho live tu DB backend (GET /api/shop/stock): hien ro "Kho live"
      // + gio cap nhat de phan biet voi ban luu stock.json (label saved).
      setSyncStatus("live", "Kho live · cập nhật lúc " + when + " · " + totalAccounts + " tài khoản sẵn có — Giao dịch tự động trên Web hoặc qua @devbn_bot.");
    } else {
      setSyncStatus("live", "Đã đồng bộ kho trực tiếp" + syncedAt + " · " + totalAccounts + " tài khoản sẵn có — Giao dịch tự động trên Web hoặc qua @devbn_bot.");
    }
    renderProducts(); renderStockBar();
    var syncEl = document.getElementById("syncStatus");
    if (syncEl){
      var liveDot = document.createElement("span");
      liveDot.className = "live-dot";
      liveDot.setAttribute("aria-hidden", "true");
      syncEl.insertBefore(liveDot, syncEl.firstChild);
    }
  }
  function useDemoStock(){
    STOCK_SERVER.active = false;
    PRODUCTS = DEMO_PRODUCTS.slice();
    shuffleArray(PRODUCTS);
    buildSearchIndex();
    state.filter.page = 1;
    setSyncStatus("demo", "Không kết nối được kho thật — đang hiển thị catalog mẫu (không phải kho thật). Mua acc thật qua bot Telegram @devbn_bot.");
    renderProducts(); renderStockBar();
  }
  /* ===== CACHE stock.json BẰNG IndexedDB (stale-while-revalidate) =====
     stock.json ~15 MB — KHÔNG bỏ vào localStorage (chậm + giới hạn ~5 MB).
     Lần đầu: mạng → lưu IDB. Lần sau: hiện bản cache ngay lập tức, rồi fetch
     mạng nền để làm mới. Tuổi kho vẫn tính theo data.updated_at (quá 7 ngày
     thì coi như cũ → catalog mẫu), không tính theo giờ lưu cache. */
  var STOCK_DB = { db:null };
  function idbOpen(){
    return new Promise(function(res){
      if (STOCK_DB.db) return res(true);
      try {
        var rq = indexedDB.open("anhdev-store", 1);
        rq.onupgradeneeded = function(){ rq.result.createObjectStore("kv"); };
        rq.onsuccess = function(){ STOCK_DB.db = rq.result; res(true); };
        rq.onerror = function(){ res(false); };
        rq.onblocked = function(){ res(false); };
      } catch (e){ res(false); }
    });
  }
  function idbGet(key){
    return new Promise(function(res){
      if (!STOCK_DB.db) return res(null);
      try {
        var rq = STOCK_DB.db.transaction("kv", "readonly").objectStore("kv").get(key);
        rq.onsuccess = function(){ res(rq.result || null); };
        rq.onerror = function(){ res(null); };
      } catch (e){ res(null); }
    });
  }
  function idbPut(key, val){
    try {
      if (STOCK_DB.db) STOCK_DB.db.transaction("kv", "readwrite").objectStore("kv").put(val, key);
    } catch (e){ /* cache lỗi thì bỏ qua, kho vẫn chạy bằng mạng */ }
  }
  function stockAgeOk(data){
    if (!data || !data.updated_at) return false;
    var age = serverNow() - serverParse(data.updated_at); /* server-time-vn-v1 */
    return !isNaN(age) && age <= 7*24*60*60*1000;
  }
  /* ===== KHO LIVE TU BACKEND (GET /api/shop/stock) ======================
     Module2: server pagination 12/trang + load-more
     moi hanh vi ben client: shuffle khi tai, phan trang 12/trang, search
     gan dung tren search index, muc white tach rieng. Chi field hien thi
     (khong tk/mk) — backend da loc san acc da ban (status='available')
     nen khong can loc them bang sold-codes. Timeout rieng 60s vi Render
     cold start ~50s; backendFetch chi cho 8s nen khong dung duoc o day.
     Loi nao cung reject im lang de syncStock() fallback ve stock.json. */
  var liveStockCtrl = null;
  function abortLiveStock(){ if (liveStockCtrl){ try{liveStockCtrl.abort();}catch(e){} liveStockCtrl=null; } }
  function stockServerUrl(page){
    var f = state.filter;
    var kind = f.cat === "detail" ? "info" : f.cat === "white" ? "white" : f.cat === "random-tele" ? "random" : "";
    var sort = f.sort === "price-asc" ? "price_asc" : f.sort === "price-desc" ? "price_desc" : "shuffle";
    var qs = ["page=" + page, "per_page=" + stockPageSize(), "sort=" + sort, "seed=" + STOCK_SERVER.seed];
    if (f.categoryId != null) qs.push("category_id=" + f.categoryId);
    if (kind) qs.push("kind=" + kind);
    if (f.cat === "random-lq" || f.cat === "products") qs.push("category=__none__");
    if (f.q) qs.push("q=" + encodeURIComponent(f.q));
    var pr = PRICE_RANGES[f.price];
    if (pr){ qs.push("price_min=" + pr.min); if (isFinite(pr.max)) qs.push("price_max=" + pr.max); }
    return API_BASE_URL.replace(/\/$/, "") + "/api/shop/stock?" + qs.join("&");
  }
  function fetchLiveStock(page, opts){
    opts = opts || {}; /* shop-pagination-stamp-check-v1: cache trang + preload nen */
    if (!backendReady()) return Promise.reject(new Error("backend chua cau hinh"));
    var url = stockServerUrl(page || 1);
    if (!opts.fresh && STOCK_SERVER.pages[url]) return Promise.resolve(STOCK_SERVER.pages[url]);
    if (!opts.background) abortLiveStock();
    var ctrl = new AbortController(); if (!opts.background) liveStockCtrl = ctrl;
    var timer = setTimeout(function(){ ctrl.abort(); }, STOCK_LIVE_TIMEOUT_MS);
    var headers = {};
    if (STOCK_SERVER.etags[url]) headers["If-None-Match"] = STOCK_SERVER.etags[url];
    return fetch(url, { signal: ctrl.signal, headers: headers })
      .then(function(r){
        if (r.status === 304 && STOCK_SERVER.pages[url]) return STOCK_SERVER.pages[url];
        if (!r.ok) throw new Error("HTTP " + r.status);
        var et = r.headers.get("ETag"); if (et) STOCK_SERVER.etags[url] = et;
        return r.json().then(function(data){ STOCK_SERVER.pages[url] = data; return data; });
      })
      .then(function(data){
        clearTimeout(timer); if (liveStockCtrl===ctrl) liveStockCtrl=null;
        if (!data || !data.ok || !Array.isArray(data.accounts) || !data.updated_at) throw new Error("kho live khong hop le");
        return data;
      }, function(err){ clearTimeout(timer); throw err; });
  }
  function useServerStock(data, append){
    var accs = (data.accounts || []).map(apiProduct).filter(function(p){ return !isSoldCode(p.code); });
    PRODUCTS = accs; /* shop-pagination-stamp-check-v1: chi giu trang dang xem, khong cong don */
    STOCK_SERVER.active = true;
    STOCK_SERVER.page = data.page || 1;
    STOCK_SERVER.total = data.total || 0;
    STOCK_SERVER.totalPages = data.total_pages || 0;
    STOCK_SERVER.summary = data.summary || null;
    SYNC.updatedAt = data.updated_at || null;
    buildSearchIndex();
    var when = SYNC.updatedAt ? serverFmt(SYNC.updatedAt) : ""; /* server-time-vn-v1 */
    var totalAccounts = (STOCK_SERVER.summary ? STOCK_SERVER.summary.total : STOCK_SERVER.total).toLocaleString("vi-VN");
    setSyncStatus("live", "Kho live · cập nhật lúc " + when + " · " + totalAccounts + " tài khoản sẵn có — Giao dịch tự động trên Web hoặc qua @devbn_bot.");
    state.filter.page = STOCK_SERVER.page; /* shop-pagination-stamp-check-v1 */
    renderProducts(); renderStockBar();
    preloadStockPages(STOCK_SERVER.page);
  }
  /* shop-pagination-stamp-check-v1: tai truoc toi da 2 trang ke tiep (tong cua so 3 trang),
     tuan tu, nen; doi loc/trang thi dung chuoi cu. Qua trang moi lai
     tai tiep 2 trang sau trang do. */
  function preloadStockPages(page){
    var seq = ++STOCK_SERVER.preloadSeq;
    var sig = stockServerUrl(1).replace(/([?&])page=\d+/, "$1page=X");
    var queue = [page + 1, page + 2].filter(function(p){ return p <= STOCK_SERVER.totalPages; });
    var chain = Promise.resolve();
    queue.forEach(function(p){
      chain = chain.then(function(){
        if (seq !== STOCK_SERVER.preloadSeq) return;
        if (stockServerUrl(1).replace(/([?&])page=\d+/, "$1page=X") !== sig) return;
        return new Promise(function(res){ setTimeout(res, 250); }).then(function(){
          if (seq !== STOCK_SERVER.preloadSeq) return;
          return fetchLiveStock(p, { background: true }).catch(function(){});
        });
      });
    });
    return chain;
  }
  function goStockPage(page){
    if (!STOCK_SERVER.active || STOCK_SERVER.loading) return;
    page = Math.max(1, Math.min(page || 1, STOCK_SERVER.totalPages || 1));
    if (page === STOCK_SERVER.page) return;
    var seq = ++STOCK_SERVER.seq;
    STOCK_SERVER.loading = true; renderProducts();
    fetchLiveStock(page).then(function(data){
      if (seq !== STOCK_SERVER.seq) return;
      STOCK_SERVER.loading = false; useServerStock(data, false);
    }).catch(function(){
      if (seq !== STOCK_SERVER.seq) return;
      STOCK_SERVER.loading = false; renderProducts();
      toast("Không tải được trang acc, thử lại sau.", "error");
    });
  }
  function refreshStockFromServer(){
    if (!STOCK_SERVER.active){ renderProducts(); return; }
    var seq = ++STOCK_SERVER.seq;
    STOCK_SERVER.preloadSeq++; /* shop-pagination-stamp-check-v1 */
    STOCK_SERVER.loading = true; renderProducts();
    fetchLiveStock(1, { fresh: true }).then(function(data){
      if (seq !== STOCK_SERVER.seq) return;
      STOCK_SERVER.loading = false; useServerStock(data, false);
    }).catch(function(){
      if (seq !== STOCK_SERVER.seq) return;
      STOCK_SERVER.loading = false; renderProducts();
      toast("Không tải được kho, thử lại sau.", "error");
    });
  }
  function loadMoreStock(){ goStockPage(STOCK_SERVER.page + 1); } /* shop-pagination-stamp-check-v1 */
  function syncStock(){
    document.dispatchEvent(new CustomEvent("anhdev:stock-syncing"));
    var hadLiveStock = (SYNC.mode === "live" || SYNC.mode === "saved");
      if (!hadLiveStock) showStockSkeleton();
    var liveDone = false;
    var fromLive = function(){
      return fetchLiveStock(1, { fresh: true }).then(function(data){ /* shop-pagination-stamp-check-v1 */
        liveDone = true; useServerStock(data, false); return true;
      });
    };
    var fromNetwork = function(){
      return fetch("stock.json", { cache:"no-store" })
        .then(function(r){ if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function(data){
          if (!data || !data.ok || !Array.isArray(data.accounts) || !data.updated_at) throw new Error("stock.json không hợp lệ");
          if (!stockAgeOk(data)) throw new Error("stock.json quá cũ");
          if (liveDone) return true;
          idbPut("stock", { data:data, savedAt: Date.now() });
          useLiveStock(data, "saved");
          return true;
        });
    };
    idbOpen().then(function(){ return idbGet("stock"); }).then(function(cached){
      var shownFromCache = false;
      if (cached && cached.data && Array.isArray(cached.data.accounts) && stockAgeOk(cached.data)){
        useLiveStock(cached.data, "saved");
        shownFromCache = true;
      }
      return fromLive().catch(function(){ return fromNetwork(); }).catch(function(){
        if (!shownFromCache && !liveDone) useDemoStock();
      });
    });
  }
  /* ===== GỌI API CLOUDFLARE: số dư thật do bot giữ ===== */
  function apiReady(){ return !!API_BASE && API_BASE.indexOf("REPLACE-WITH") === -1; }
  function tgHeaders(){
    var h = { "Content-Type":"application/json" };
    if (state.tgInitData) h["X-Telegram-Init-Data"] = state.tgInitData;
    else if (state.tgLoginData) h["X-Telegram-Login-Data"] = state.tgLoginData;
    return h;
  }
  function apiFetch(path, options){
    options = options || {};
    if (!apiReady()) return Promise.reject(new Error("API Cloudflare chưa cấu hình"));
    if (!state.tgInitData && !state.tgLoginData) return Promise.reject(new Error("Chưa có xác thực Telegram"));
    var ctrl = new AbortController();
    var timer = setTimeout(function(){ ctrl.abort(); }, API_TIMEOUT_MS);
    var init = { method: options.method || "GET", headers: tgHeaders(), cache:"no-store", signal: ctrl.signal };
    if (options.body != null) init.body = JSON.stringify(options.body);
    return fetch(API_BASE.replace(/\/$/, "") + path, init)
      .then(function(r){
        return r.text().then(function(text){
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
          if (!r.ok) throw new Error((data && data.error) || ("HTTP " + r.status));
          return data;
        });
      })
      .then(function(data){ clearTimeout(timer); return data; },
            function(err){ clearTimeout(timer); throw err; });
  }
  /* ===== GỌI BACKEND VPS (tài khoản web + nạp thẻ) =====
     Backend trả JSON {ok, ...} hoặc {error}. Gửi kèm:
     - Authorization: Bearer <jwt> nếu đã đăng nhập web (token lấy từ
       /api/auth/login hoặc /api/auth/register; backend cũng set HttpOnly
       cookie — fetch dùng credentials:"include" để cookie đi kèm).
     - Content-Type: application/json. */
  var WEB_TOKEN_KEY = "anhdev_web_token";
  var WEB_REMEMBER_KEY = "anhdev_web_remember";
  function isNetworkError(err){
    /* Loi mang (VPS tat / mat mang / het timeout): fetch khong nhan duoc
       HTTP response nen err khong co .status — khac voi loi HTTP tu server
       (backendFetch gan .status + .data cho loi HTTP). Dung de hien Toast
       ro rang thay vi message ky thuat ("Failed to fetch"). */
    return !!err && typeof err.status !== "number";
  }
  /* Đơn hàng / lấy lại tk|mk / chi tiết combo trên host dùng chung có thể
     chậm hơn timeout API thường (8s) khi backend bận, khiến fetch bị abort
     và hiện toast đỏ "Không kết nối được máy chủ" dù server vẫn sống.
     Các GET này an toàn để thử lại: chờ tối đa 30s/lần, retry lỗi mạng,
     429 và 5xx. Không retry lỗi nghiệp vụ 4xx (401/403/404/check_pending)
     và tuyệt đối không retry POST để tránh mua/nạp/bỏ-qua-check hai lần. */
  var ORDERS_GET_TIMEOUT_MS = 20000;
  var ORDERS_GET_RETRIES = 1;
  function ordersGetOptions(){
    return { timeoutMs: ORDERS_GET_TIMEOUT_MS, retries: ORDERS_GET_RETRIES };
  }
  function credentialsGetOptions(){
    return { timeoutMs: 10000, retries: 0 };
  }
  var backendGetInFlight = {};
  function backendFetch(path, options){
    options = options || {};
    if (!backendReady()) return Promise.reject(new Error(L("authNoBackend")));
    var method = String(options.method || "GET").toUpperCase();
    var retries = method === "GET" ? Math.max(0, options.retries || 0) : 0;
    var timeoutMs = options.timeoutMs || API_TIMEOUT_MS;
    var retryDelayMs = options.retryDelayMs == null ? 1000 : options.retryDelayMs;
    function attempt(n){
      var ctrl = new AbortController();
      var timer = setTimeout(function(){ ctrl.abort(); }, timeoutMs);
      var headers = { "Cache-Control":"no-cache", "Pragma":"no-cache" };
      if (options.body != null) headers["Content-Type"] = "application/json";
      if (state.webToken) headers["Authorization"] = "Bearer " + state.webToken;
      var init = { method: method, headers: headers, credentials:"include", signal: ctrl.signal };
      if (options.body != null) init.body = JSON.stringify(options.body);
      return fetch(API_BASE_URL.replace(/\/$/, "") + path, init)
        .then(function(r){
          return r.text().then(function(text){
            var data = null;
            try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
            if (!r.ok){
              var e = new Error((data && (data.message || data.error)) || ("HTTP " + r.status));
              e.data = data; e.status = r.status;
              throw e;
            }
            return data;
          });
        })
        .then(function(data){ clearTimeout(timer); return data; },
              function(err){
                clearTimeout(timer);
                var retryable = isNetworkError(err) || err.status === 429 || err.status >= 500;
                if (retryable && n < retries){
                  return new Promise(function(resolve){
                    setTimeout(resolve, retryDelayMs * Math.pow(2, n));
                  }).then(function(){ return attempt(n + 1); });
                }
                throw err;
              });
    }
    var dedupeKey = (method === "GET" && /^\/api\/shop\/(orders|combo-orders)\//.test(path) || (method === "GET" && path === "/api/shop/orders"))
      ? path + "|" + (state.webToken || "") : null;
    if (dedupeKey && backendGetInFlight[dedupeKey]) return backendGetInFlight[dedupeKey];
    var promise = attempt(0);
    if (dedupeKey){
      backendGetInFlight[dedupeKey] = promise;
      promise.then(function(){ delete backendGetInFlight[dedupeKey]; },
                   function(){ delete backendGetInFlight[dedupeKey]; });
    }
    return promise;
  }
  /* ===== AN ACC DA BAN KHOI LUOI HIEN THI (sold-codes) =====
     Store doc kho tu stock.json TINH (GitHub Pages) nen khong biet acc
     nao da ban tren web — acc vua mua van hien lai sau khi tai lai trang.
     Backend co GET /api/shop/sold-codes (CONG KHAI, chi tra ma acc,
     khong co tk|mk) — lay danh sach do ve va LOC het khoi luoi.
     Neu backend khong tra loi duoc (Render ngu / mat mang / chua cau
     hinh) thi GIU NGUYEN luoi nhu cu — kho khong bao gio vo vi loi nay. */
  var SOLD_CODES = {}; // { "LQ12126": true, ... } — ma acc da ban tren web
  function isSoldCode(code){ return !!code && !!SOLD_CODES[code]; }
  function applySoldCodes(codes){
    /* Ghi nho danh sach ma da ban + loc het khoi PRODUCTS hien tai.
       Tra ve so acc vua bi loc. Goi lai sau moi lan sync kho (kho ve
       lai tu stock.json se mang ca acc da ban tro lai neu khong loc). */
    var set = {};
    (codes || []).forEach(function(c){ if (c) set[String(c)] = true; });
    SOLD_CODES = set;
    var before = PRODUCTS.length;
    PRODUCTS = PRODUCTS.filter(function(p){ return !isSoldCode(p.code); });
    return before - PRODUCTS.length;
  }
  function fetchSoldCodes(){
    /* Lay ma acc da ban tu backend roi an khoi luoi. Loi nao cung fallback
       im lang: giu nguyen luoi, khong toast, khong bao loi. */
    if (!backendReady()) return Promise.resolve(0);
    return backendFetch("/api/shop/sold-codes")
      .then(function(d){
        applySoldCodes((d && d.codes) || []);
        renderProducts(); renderStockBar();
        return 0;
      })
      .catch(function(){ return 0; });
  }
  /* ===== BAO TRI SHOP (maintenance) =====
     GET /api/maintenance (cong khai) -> {ok, maintenance, message}.
     Bat: hien banner + khoa moi nut Mua/Xac nhan mua dang co trong DOM
     va ve lai luoi (cardHtml render nut disabled khi MAINTENANCE.on).
     Tat/loi fetch: shop nhu cu (fail-open UI). */
  function maintenanceMsg(){
    return MAINTENANCE.message || "Shop tạm ngưng bảo trì, vui lòng quay lại sau ít phút.";
  }
  function applyMaintenance(d){
    var prev = MAINTENANCE.on;
    MAINTENANCE.on = !!(d && d.maintenance) && !/\.github\.io$/i.test(location.hostname); /* backup-maintenance-fix-v1 backup shop stays open */
    MAINTENANCE.message = (d && d.message) ? String(d.message) : "";
    var banner = $("#maintenanceBanner");
    if (banner){
      banner.hidden = !MAINTENANCE.on;
      var msg = $("#maintenanceMsg");
      if (msg) msg.textContent = MAINTENANCE.on ? maintenanceMsg() : "";
    }
    document.body.classList.toggle("maintenance-on", MAINTENANCE.on);
    $$("[data-buy], [data-buy-confirm]").forEach(function(b){
      b.disabled = MAINTENANCE.on;
      b.classList.toggle("maintenance-disabled", MAINTENANCE.on);
    });
    /* Chi ve lai luoi khi trang thai doi (lan check dau tra off thi
       khong dung vao skeleton/luoi dang tai). */
    if (prev !== MAINTENANCE.on){
      renderProducts();
      renderCombos();
      if (sellerCurrent) renderShopAccounts();
    }
  }
  function checkMaintenance(){
    if (!backendReady()) return Promise.resolve(false);
    return backendFetch("/api/maintenance")
      .then(function(d){ applyMaintenance(d || {}); return MAINTENANCE.on; })
      .catch(function(){ return false; }); /* fail-open: giu shop nhu cu */
  }
  /* ================= frontend-features-v1 =================
     Giam gia danh muc + banner thong bao tu GET /api/shop/features.
     Gia hien thi = gia goc - floor(gia goc * max(% danh muc, % user)/100),
     khop backend (seller-owned khong ap; voucher tinh sau). basePrice giu
     gia goc de ap lai idempotent sau moi lan kho/combo/user tai lai. */
  var FEATURES = { discounts: { random: 0, info: 0, white: 0 }, announcement: null };
  function featPct(v){ var n = Math.trunc(Number(v)); return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; }
  function featKindOf(p){
    if (!p || p.shop_name) return null; /* acc gian hang seller: khong ap */
    if (p.stock_kind === "random" || p.stock_kind === "info" || p.stock_kind === "white") return p.stock_kind;
    if (p.cat === "random-tele") return "random";
    if (p.cat === "detail") return "info";
    if (p.cat === "white") return "white";
    return null; /* demo random-lq/products: khong doi */
  }
  function featPercent(kind){
    if (!kind) return 0;
    return Math.max(featPct(FEATURES.discounts[kind]), featPct(state.discount));
  }
  function featApplyOne(o, kind){
    if (o.basePrice == null){ o.basePrice = Number(o.price) || 0; o.baseOld = o.old || o.original_price || null; }
    var pct = featPercent(kind);
    o.price = o.basePrice - Math.floor(o.basePrice * pct / 100);
    if (pct > 0 && o.basePrice > o.price){
      if ("original_price" in o || o.qty != null) o.original_price = o.basePrice;
      else o.old = o.basePrice;
    } else if (o.qty != null) o.original_price = o.baseOld;
    else o.old = o.baseOld || undefined;
  }
  function applyCategoryDiscounts(){
    if (typeof PRODUCTS === "undefined") return;
    PRODUCTS.forEach(function(p){ if (p && p.api) featApplyOne(p, featKindOf(p)); });
  }
  function applyCategoryDiscountsToCombos(){
    if (typeof COMBOS === "undefined") return;
    COMBOS.forEach(function(c){
      if (c) featApplyOne(c, c.owner_id == null ? c.kind : null);
    });
  }
  /* announcement-modal-v1: popup giua man hinh. Dong/backdrop/Escape =
     an trong phien (sessionStorage); nut snooze = an 2 gio
     (localStorage, khoa theo hash noi dung -> thong bao moi hien lai). */
  var annClosedHash = null; /* announcement-login-fix-v1: dong thuong
     chi an trong lan tai trang nay; dang nhap/reload hien lai. Snooze
     2 gio van dung localStorage nhu cu. */
  function annHash(s){
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function renderAnnouncement(){
    var modal = $("#announcementModal"); if (!modal) return;
    var a = FEATURES.announcement;
    function hide(){ modal.style.display = "none"; modal.hidden = true; }
    if (!a || (!a.title && !a.body)){ hide(); return; }
    var hash = annHash((a.title || "") + "|" + (a.body || "") + "|" + (a.url || ""));
    var zKey = "anhdev_ann_snooze:" + hash;
    try { sessionStorage.removeItem("anhdev_ann_closed:" + hash); } catch (e) {}
    if (annClosedHash === hash){ hide(); return; }
    try {
      var until = parseInt(localStorage.getItem(zKey) || "0", 10);
      if (until > serverNow()){ hide(); return; } /* server-time-vn-v1 */
    } catch (e) {}
    $("#announcementTitle").textContent = a.title || "Thông báo";
    $("#announcementBody").textContent = a.body || "";
    var link = $("#announcementLink");
    /* announcement-modal-cta-fix-v1: .ann-cta{display:block} de len
       [hidden], nen phai set style.display truc tiep. Chi hien CTA khi
       url that (http/https hoac path /...); trong, "#", "#..." thi an. */
    var annUrl = (typeof a.url === "string") ? a.url.trim() : "";
    if (annUrl && annUrl.charAt(0) !== "#" && /^(https?:\/\/|\/(?!\/))/.test(annUrl)){
      link.href = annUrl; link.hidden = false; link.style.display = "block";
    } else {
      link.removeAttribute("href"); link.hidden = true; link.style.display = "none";
    }
    function closeSession(){
      annClosedHash = hash;
      hide();
    }
    var close = $("#announcementClose");
    if (close) close.onclick = closeSession;
    var snooze = $("#announcementSnooze");
    if (snooze) snooze.onclick = function(){
      hide();
      annClosedHash = hash;
      try { localStorage.setItem(zKey, String(serverNow() + 2 * 60 * 60 * 1000)) /* server-time-vn-v1 */; } catch (e) {}
    };
    if (!modal.dataset.annBound){
      modal.dataset.annBound = "1";
      modal.addEventListener("click", function(ev){
        if (ev.target === modal && modal._annClose) modal._annClose();
      });
      document.addEventListener("keydown", function(ev){
        if (ev.key === "Escape" && !modal.hidden && modal._annClose) modal._annClose();
      });
    }
    modal._annClose = closeSession;
    modal.hidden = false;
    modal.style.display = "flex";
    if (close) { try { close.focus({ preventScroll: true }); } catch (e) {} }
  }
  function loadShopFeatures(){
    if (!backendReady()) return;
    backendFetch("/api/shop/features")
      .then(function(d){
        d = d || {};
        var c = d.category_discounts || d.discounts || {};
        FEATURES.discounts = { random: featPct(c.random), info: featPct(c.info), white: featPct(c.white) };
        FEATURES.announcement = d.announcement || null;
        renderAnnouncement();
        renderProducts(); renderCombos();
      })
      .catch(function(){}); /* fail-open: gia/banner nhu cu */
  }
  /* ================= GIAN HÀNG (SELLER) =================
     Muc "Gian hang" tren store: list shop active tu GET /api/seller/shops
     (public); bam vao shop -> xem acc cua shop do (GET
     /api/seller/shops/<slug>/accounts, chi code/rank/price/kind, khong
     tk/mk). Acc shop map qua apiProduct nhu acc thuong + gan shop_name de
     cardHtml hien badge ten shop; mua qua flow mua thuong (/api/shop/buy)
     nho SELLER_PRODUCTS (handler [data-buy] tim ca hai kho).
     Loi API nao cung fallback im lang: muc Gian hang hien "Chua co gian
     hang nao", kho chinh khong bi anh huong. */
  var SELLER_SHOPS = [];    // [{name, slug, username, count}]
  var SELLER_PRODUCTS = []; // acc cua shop dang mo (dang product api-...)
  var sellerCurrent = null; // slug shop dang mo (null = dang xem list shop)
  function normShops(d){
    var a = (d && (d.shops || d.data || d.items)) || [];
    if (!Array.isArray(a)) return [];
    return a.map(function(s){
      if (!s || typeof s !== "object") return null;
      /* Backend GET /api/seller/shops trả field `listing_count` (số acc
         đang bán) — đọc nó TRƯỚC; các field cũ chỉ là fallback. */
      var c = (typeof s.listing_count === "number") ? s.listing_count
        : (typeof s.accounts_count === "number") ? s.accounts_count
        : (typeof s.count === "number") ? s.count
        : (typeof s.total === "number") ? s.total : 0;
      return { name: s.shop_name || s.name || "", slug: s.shop_slug || s.slug || "",
        username: s.username || "", count: c, /* admin-as-shop-v1 */
        is_admin_shop: !!s.is_admin_shop,
        combo_count: (typeof s.combo_count === "number" ? s.combo_count : 0),
        product_count: (typeof s.product_count === "number" ? s.product_count : c) };
    }).filter(function(s){ return s && s.slug && s.name; });
  }
  function shopAccountProduct(a, shop){
    var p = apiProduct(a);
    p.shop_name = shop.name;
    p.category_name = a.category_name || p.category_name || "";
    p.game_name = a.game_name || p.game_name || "";
    p.shop_slug = shop.slug;
    return p;
  }
  /* seller-shop-sample-ui-v1 */
  function shopChipsHtml(s,total){
    var copyIcon = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
    var storeIcon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10v10h16V10"/><path d="M3 6l1.5-3h15L21 6c0 2-1.6 3.5-3.5 3.5S14 8 14 6c0 2-1.6 3.5-3.5 3.5S7 8 7 6c0 2-1.6 3.5-3.5 3.5S3 8 3 6z"/></svg>';
    return '<span class="seller-chip seller-chip-shop">' + storeIcon + '<span class="seller-chip-name">Shop: ' + esc(s.name) + '</span></span>' +
      '<span class="seller-chip seller-chip-code"><span>' + esc(s.slug) + '</span><button class="seller-copy-btn" type="button" data-copy="' + esc(s.slug) + '" aria-label="Sao chép mã shop" title="Sao chép mã shop">' + copyIcon + '</button></span>' +
      (typeof total === "number" ? '<span class="seller-chip">' + total + ' sản phẩm</span>' : '');
  }
  function renderShopHead(shop,total){
    if (!shop) return;
    var title = $("#shopDetailTitle");
    if (title) title.textContent = shop.name;
    var chips = $("#shopMetaChips");
    if (chips) chips.innerHTML = shopChipsHtml(shop,total);
  }

  /* admin-as-shop-v1 */
  var ADMIN_SHOP_SLUG = "anhdev-store";
  var ADMIN_SHOP = { page: 1, total: 0, hasMore: false, combos: [], q: "", busy: false, seq: 0, cat: undefined, cache: {}, cacheKey: "", combosKey: null, totalPages: 0, preloadSeq: 0 }; /* category-filter-empty-v1 + shop-pagination-stamp-check-v1 */
  var SELLER_PAGE = 1; /* shop-pagination-stamp-check-v1: trang gian seller (loc client) */
  function isAdminShop(s){ return !!s && (s.is_admin_shop || s.slug === ADMIN_SHOP_SLUG); }
  function ensureShopControls(){
    var det = $("#shopDetail"), grid = $("#shopDetailGrid");
    if (!det || !grid) return null;
    var box = $("#adminShopControls");
    if (!box){
      box = document.createElement("div");
      box.id = "adminShopControls"; box.className = "admin-shop-controls";
      var input = document.createElement("input");
      input.id = "adminShopSearch"; input.className = "admin-shop-search";
      input.type = "search"; input.placeholder = "Tìm acc / combo trong gian hàng…";
      input.setAttribute("aria-label", "Tìm trong gian hàng");
      var timer = null;
      input.addEventListener("input", function(){
        clearTimeout(timer);
        timer = setTimeout(function(){
          ADMIN_SHOP.q = input.value.trim();
          if (sellerCurrent === ADMIN_SHOP_SLUG) loadAdminShop(1, false);
          else { SELLER_PAGE = 1; renderShopAccounts(); } /* shop-pagination-stamp-check-v1 */
        }, 300);
      });
      box.appendChild(input);
      det.insertBefore(box, grid);
    }
    return box;
  }
  /* shop-pagination-stamp-check-v1: cache tung trang gian chinh + tai truoc 2 trang ke. */
  function adminShopKey(cat){ return String(cat == null ? "" : cat) + "|" + ADMIN_SHOP.q; }
  function fetchAdminShopPage(page, cat, shop){
    var qs = ["page=" + page, "per_page=12", "sort=shuffle", "seed=" + STOCK_SERVER.seed]; /* info-price-shuffle-v1 */
    if (cat != null) qs.push("category_id=" + encodeURIComponent(cat));
    if (ADMIN_SHOP.q) qs.push("q=" + encodeURIComponent(ADMIN_SHOP.q));
    return backendFetch("/api/seller/shops/" + ADMIN_SHOP_SLUG + "/accounts?" + qs.join("&"))
      .then(function(d){
        d = d || {};
        var list = (d.accounts || d.items || d.results || [])
          .filter(function(a){ return a && a.code && !isSoldCode(a.code); })
          .map(function(a){ return shopAccountProduct(a, shop); })/* info-price-shuffle-v1: server seeded shuffle, keep order */;
        var total = typeof d.total === "number" ? d.total : list.length;
        return { list: list, total: total, page: d.page || page,
                 hasMore: !!d.has_more, totalPages: Math.max(1, Math.ceil(total / 12)) };
      });
  }
  function preloadAdminShopPages(page, cat, shop, key){
    var seq = ++ADMIN_SHOP.preloadSeq;
    var queue = [].filter(function(p){ /* shop-load-sort-v1: no preload, current page only */
      return p <= ADMIN_SHOP.totalPages && !ADMIN_SHOP.cache[p];
    });
    var chain = Promise.resolve();
    queue.forEach(function(p){
      chain = chain.then(function(){
        if (seq !== ADMIN_SHOP.preloadSeq || ADMIN_SHOP.cacheKey !== key) return;
        return new Promise(function(res){ setTimeout(res, 250); }).then(function(){
          if (ADMIN_SHOP.cacheKey !== key || ADMIN_SHOP.cache[p]) return;
          return fetchAdminShopPage(p, cat, shop).then(function(hit){
            if (ADMIN_SHOP.cacheKey === key) ADMIN_SHOP.cache[p] = hit;
          }).catch(function(){});
        });
      });
    });
    return chain;
  }
  function loadAdminShop(page, append){
    var shop = SELLER_SHOPS.filter(function(s){ return s.slug === ADMIN_SHOP_SLUG; })[0];
    if (!shop) return;
    /* category-filter-empty-v1: never drop a category/search change
       because an earlier load is still in flight; sequence-guard the
       responses so only the latest one renders. */
    var _seq = ++ADMIN_SHOP.seq;
    ADMIN_SHOP.busy = true;
    if (ADMIN_SHOP.cat !== window.__sellerCategoryId &&
        sellerCurrent === ADMIN_SHOP_SLUG) renderShopAccounts();
    var cat = window.__sellerCategoryId;
    var qs = ["page=" + page, "per_page=12"];
    if (cat != null) qs.push("category_id=" + encodeURIComponent(cat));
    if (ADMIN_SHOP.q) qs.push("q=" + encodeURIComponent(ADMIN_SHOP.q));
    var comboQs = ["owner=admin"];
    if (cat != null) comboQs.push("category_id=" + encodeURIComponent(cat));
    if (ADMIN_SHOP.q) comboQs.push("q=" + encodeURIComponent(ADMIN_SHOP.q));
    /* shop-pagination-stamp-check-v1: doi danh muc/tim kiem thi xoa cache trang + combo;
       trang da tai truoc thi hien ngay, khong goi lai API. */
    page = Math.max(1, page || 1);
    var _key = adminShopKey(cat);
    if (ADMIN_SHOP.cacheKey !== _key){
      ADMIN_SHOP.cache = {}; ADMIN_SHOP.cacheKey = _key;
      ADMIN_SHOP.combos = []; ADMIN_SHOP.combosKey = null;
      ADMIN_SHOP.totalPages = 0; ADMIN_SHOP.preloadSeq++;
    }
    if (ADMIN_SHOP.totalPages && page > ADMIN_SHOP.totalPages) page = ADMIN_SHOP.totalPages;
    var _needCombos = ADMIN_SHOP.combosKey !== _key;
    if (ADMIN_SHOP.cache[page] && !_needCombos){
      var _hit = ADMIN_SHOP.cache[page];
      ADMIN_SHOP.busy = false; ADMIN_SHOP.cat = cat;
      SELLER_PRODUCTS = _hit.list; ADMIN_SHOP.page = page;
      ADMIN_SHOP.total = _hit.total; ADMIN_SHOP.hasMore = _hit.hasMore;
      ADMIN_SHOP.totalPages = _hit.totalPages;
      if (sellerCurrent === ADMIN_SHOP_SLUG){
        renderShopHead(shop, ADMIN_SHOP.total + ADMIN_SHOP.combos.length);
        renderShopAccounts();
      }
      preloadAdminShopPages(page, cat, shop, _key);
      return;
    }
    if (_needCombos){ /* shop-load-sort-v1: combos async, do not block acc */
  backendFetch("/api/combos?" + comboQs.join("&"))
  .then(function(d){
    if (ADMIN_SHOP.cacheKey !== _key) return;
    var combos = (d && (d.combos || d.items || d)) || [];
    ADMIN_SHOP.combos = (Array.isArray(combos) ? combos : [])
      .filter(function(c){ return c && c.id != null && c.owner_id == null; });
    ADMIN_SHOP.combos.forEach(function(c){
      var i = COMBOS.findIndex(function(x){ return x.id === c.id; });
      if (i >= 0) COMBOS[i] = c; else COMBOS.push(c);
    });
    ADMIN_SHOP.combosKey = _key;
    if (sellerCurrent === ADMIN_SHOP_SLUG && !ADMIN_SHOP.busy){
      renderShopHead(shop, ADMIN_SHOP.total + ADMIN_SHOP.combos.length);
      renderShopAccounts();
    }
  }).catch(function(){});
}
Promise.all([fetchAdminShopPage(page, cat, shop), Promise.resolve(null)]).then(function(res){
      if (_seq !== ADMIN_SHOP.seq) return; /* stale response */
      ADMIN_SHOP.busy = false;
      ADMIN_SHOP.cat = cat;
      if (sellerCurrent !== ADMIN_SHOP_SLUG) return;
      var _hit2 = res[0]; /* shop-pagination-stamp-check-v1: chi trang dang xem */
      ADMIN_SHOP.cache[page] = _hit2;
      SELLER_PRODUCTS = _hit2.list;
      ADMIN_SHOP.page = page;
      ADMIN_SHOP.total = _hit2.total;
      ADMIN_SHOP.hasMore = _hit2.hasMore;
      ADMIN_SHOP.totalPages = _hit2.totalPages;
      if (false){ /* shop-load-sort-v1: combos handled async above */
        var combos = (res[1] && (res[1].combos || res[1].items || res[1])) || [];
        ADMIN_SHOP.combos = (Array.isArray(combos) ? combos : [])
          .filter(function(c){ return c && c.id != null && c.owner_id == null; });
        ADMIN_SHOP.combos.forEach(function(c){
          var i = COMBOS.findIndex(function(x){ return x.id === c.id; });
          if (i >= 0) COMBOS[i] = c; else COMBOS.push(c);
        });
        if (res[1]) ADMIN_SHOP.combosKey = _key;
      }
      renderShopHead(shop, ADMIN_SHOP.total + ADMIN_SHOP.combos.length);
      renderShopAccounts();
      preloadAdminShopPages(page, cat, shop, _key); /* shop-pagination-stamp-check-v1 */
    }).catch(function(){
      if (_seq !== ADMIN_SHOP.seq) return; /* stale response */
      ADMIN_SHOP.busy = false;
      var grid = $("#shopDetailGrid");
      if (grid && sellerCurrent === ADMIN_SHOP_SLUG)
        grid.innerHTML = '<div class="empty-box"><b>Không tải được gian hàng AnhDev Store</b>Thử lại sau nhé.</div>';
    });
  }
  function renderShopList(){
    sellerCurrent = null; /* category-filter-empty-v1: close must not reload */
    try { document.dispatchEvent(new CustomEvent('anhdev:seller-shop-close')); } catch (e) {}
    var box = $("#shopList");
    if (!box) return;
    var det = $("#shopDetail");
    if (det) det.hidden = true;
    sellerCurrent = null;
    var c = $("#shopCount");
    if (c) c.textContent = SELLER_SHOPS.length ? SELLER_SHOPS.length + " gian hàng" : "";
    if (!SELLER_SHOPS.length){
      box.innerHTML = '<div class="empty-box"><b>Chưa có gian hàng nào</b>Chưa có shop nào được duyệt — quay lại sau nhé.</div>';
      return;
    }
    box.innerHTML = '<div class="seller-shop-list">' + SELLER_SHOPS.map(function(s){
      return '<article class="seller-shop-card"><div class="seller-shop-main"><div class="seller-shop-chips">' + shopChipsHtml(s, isAdminShop(s) ? s.product_count : s.count) + '</div><div class="seller-shop-meta">Chủ shop: ' + esc(s.username || "—") + ' · Đang bán ' + s.count + ' acc' +
        (isAdminShop(s) && s.combo_count ? ' · ' + s.combo_count + ' combo' : '') + '</div></div><button class="seller-view-btn" type="button" data-shop="' + esc(s.slug) + '">Xem gian hàng</button></article>';
    }).join("") + '</div>';
  }
  /* Ve lai luoi acc cua shop dang mo tu SELLER_PRODUCTS (da co san trong
     RAM) — dung sau khi mua xong de acc vua mua bien khoi luoi shop. */
  function renderShopAccounts(){
    ensureShopControls(); /* admin-as-shop-v1 */
    var grid = $("#shopDetailGrid");
    if (!grid || !sellerCurrent) return;
    var shop = SELLER_SHOPS.filter(function(s){ return s.slug === sellerCurrent; })[0];
    var count = $("#shopDetailCount");
    /* category-filter-empty-v1: admin-shop accounts are filtered by
       the server; do not re-filter them here. If the loaded list still
       belongs to the previous category, show loading instead of the
       empty box. Seller shops compare ids as strings. */
    if (sellerCurrent === ADMIN_SHOP_SLUG && ADMIN_SHOP.cat !== window.__sellerCategoryId) {
      grid.innerHTML = '<div class="empty-box"><b>Đang tải acc…</b></div>';
      return;
    }
    var _vis = (sellerCurrent === ADMIN_SHOP_SLUG || window.__sellerCategoryId == null)
      ? SELLER_PRODUCTS
      : SELLER_PRODUCTS.filter(function(p){ return String(p.category_id) === String(window.__sellerCategoryId); });
    if (sellerCurrent !== ADMIN_SHOP_SLUG && ADMIN_SHOP.q) {
      var _q = ADMIN_SHOP.q.toLowerCase();
      _vis = _vis.filter(function(p){ return String(p.code || '').toLowerCase().indexOf(_q) >= 0 || String(p.name || '').toLowerCase().indexOf(_q) >= 0 || String(p.game_name || '').toLowerCase().indexOf(_q) >= 0; });
    }
    if (count) count.textContent = (sellerCurrent === ADMIN_SHOP_SLUG
      ? (ADMIN_SHOP.total + ADMIN_SHOP.combos.length) + " sản phẩm"
      : _vis.length + " acc");
    if (!_vis.length && !(sellerCurrent === ADMIN_SHOP_SLUG && ADMIN_SHOP.page === 1 && ADMIN_SHOP.combos.length)){ /* shop-pagination-stamp-check-v1 */
      grid.innerHTML = '<div class="empty-box"><b>Shop này chưa có acc nào đang bán</b></div>';
      return;
    }
    if (shop) renderShopHead(shop, sellerCurrent === ADMIN_SHOP_SLUG ? ADMIN_SHOP.total + ADMIN_SHOP.combos.length : SELLER_PRODUCTS.length);
    /* shop-pagination-stamp-check-v1: combo chi trang 1; acc phan trang, khong Xem them.
       Gian seller loc client nen cat 12/trang tu danh sach da loc. */
    var _comboHtml = (sellerCurrent === ADMIN_SHOP_SLUG && ADMIN_SHOP.page === 1)
      ? ADMIN_SHOP.combos.map(comboCardHtml).join("") : "";
    var _pageItems = _vis, _pager = "";
    if (sellerCurrent === ADMIN_SHOP_SLUG){
      _pager = shopPagerHtml(ADMIN_SHOP.page, ADMIN_SHOP.totalPages, "data-admin-page");
    } else {
      var _tp = Math.max(1, Math.ceil(_vis.length / 12));
      if (SELLER_PAGE > _tp) SELLER_PAGE = _tp;
      if (SELLER_PAGE < 1) SELLER_PAGE = 1;
      _pageItems = _vis.slice((SELLER_PAGE - 1) * 12, SELLER_PAGE * 12);
      _pager = shopPagerHtml(SELLER_PAGE, _tp, "data-shop-page");
    }
    grid.innerHTML = '<div class="grid">' + _comboHtml + _pageItems.map(cardHtml).join("") + '</div>' + _pager;
  }
  function loadShops(){
    var box = $("#shopList");
    if (!box) return;
    if (!backendReady()){ SELLER_SHOPS = []; renderShopList(); return; }
    backendFetch("/api/seller/shops")
      .then(function(d){ SELLER_SHOPS = normShops(d); renderShopList(); })
      .catch(function(){ SELLER_SHOPS = []; renderShopList(); });
  }
  function openShop(slug){
    try { document.dispatchEvent(new CustomEvent('anhdev:seller-shop-open', { detail: { slug: slug } })); } catch (e) {}
    var shop = SELLER_SHOPS.filter(function(s){ return s.slug === slug; })[0];
    if (!shop) return;
    sellerCurrent = slug;
    var det = $("#shopDetail");
    if (det) det.hidden = false;
    renderShopHead(shop, isAdminShop(shop) ? shop.product_count : shop.count);
    ensureShopControls();
    if (isAdminShop(shop)) { /* admin-as-shop-v1 */
      ADMIN_SHOP.q = (state.filter && state.filter.q) || "";
      var _si = $("#adminShopSearch"); if (_si) _si.value = ADMIN_SHOP.q;
      SELLER_PRODUCTS = []; ADMIN_SHOP.combos = [];
      window.__sellerCategoryId = null; ADMIN_SHOP.cat = undefined; ADMIN_SHOP.seq++;
      loadAdminShop(1, false);
      var _t = document.getElementById("shops");
      if (_t && typeof _t.scrollIntoView === "function") _t.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
      return;
    }
    SELLER_PAGE = 1; /* shop-pagination-stamp-check-v1 */
    var grid = $("#shopDetailGrid");
    if (grid) grid.innerHTML = '<div class="empty-box"><b>Đang tải acc của shop…</b></div>';
    Promise.all([
      backendFetch("/api/seller/shops/" + encodeURIComponent(slug) + "/accounts"),
      backendFetch("/api/categories/assignments?seller_slug=" + encodeURIComponent(slug)).catch(function(){ return null; })
    ]).then(function(res){
        var d = res[0]; var assign = (res[1] && res[1].stock) || {};
        var list = (d && (d.accounts || d.items || d.results)) || [];
        if (!Array.isArray(list)) list = [];
        SELLER_PRODUCTS = list
          .filter(function(a){ return a && a.code && !isSoldCode(a.code); })
          .map(function(a){ if (a.category_id == null && assign[a.code] != null) a.category_id = assign[a.code]; return shopAccountProduct(a, shop); });
SELLER_PRODUCTS.sort(function(a,b){ /* shop-load-sort-v1: stable, no shuffle */ var ca=a.category_id==null?1e9:a.category_id, cb=b.category_id==null?1e9:b.category_id; if(ca!==cb) return ca-cb; return String(a.code||'').localeCompare(String(b.code||''), undefined, {numeric:true}); });
renderShopAccounts();
        var t = document.getElementById("shops");
        if (t && typeof t.scrollIntoView === "function") t.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
      })
      .catch(function(){
        SELLER_PRODUCTS = [];
        if (grid) grid.innerHTML = '<div class="empty-box"><b>Không tải được acc của shop này</b>Thử lại sau nhé.</div>';
      });
  }
  document.addEventListener("click", function(e){
    if (e.target.closest("[data-admin-more]")) { loadAdminShop(ADMIN_SHOP.page + 1, false); return; }
    var _ap = e.target.closest("[data-admin-page]");
    if (_ap && !_ap.disabled) { loadAdminShop(parseInt(_ap.getAttribute("data-admin-page"), 10) || 1, false); return; }
    var _sp = e.target.closest("[data-shop-page]");
    if (_sp && !_sp.disabled) { SELLER_PAGE = parseInt(_sp.getAttribute("data-shop-page"), 10) || 1; renderShopAccounts(); return; } /* shop-pagination-stamp-check-v1 */
    var sb = e.target.closest("[data-shop]");
    if (sb){ openShop(sb.getAttribute("data-shop")); return; }
    if (e.target.closest("#shopBack")){ renderShopList(); }
  });
  /* ================= COMBO + VOUCHER + REFERRAL =================
     GET /api/combos -> [{id,name,qty,price,original_price,kind,category,available}]
     POST /api/vouchers/validate {code,subtotal} -> {ok,discount,total}
     POST /api/combos/buy {combo_id,quantity,voucher_code,check_ban}
       -> {ok,total,discount,codes}
     GET /api/referral/me -> {code,link,total_referred,total_commission,commission_percent}
     Check ban TUY CHON: combo bat check_ban_enabled moi hien o tich (phi gia toan cuc/acc)
     + gia/combo; khach tich moi cong phi va gui check_ban:true.
     index.html khong nam trong ban frontend nay nen section Combo tu
     chen vao DOM (truoc #products); modal dung lai #buyModal san co.
     API loi / chua co combo thi an section, khong vo store. */
  var COMBOS = [];
  var comboBuy = null; // {combo, quantity, voucher, discount, total, busy}
  function comboKindLabel(k){
    return { random:"Acc Random", info:"Acc sẵn thông tin", detail:"Acc sẵn thông tin", white:"Acc trắng thông tin" }[k] || String(k || "");
  }
  function comboAvailable(c){
    if (typeof c.available === "number") return c.available;
    return c.available === false ? 0 : null; // null = khong biet ton, coi nhu con
  }
  function ensureComboSection(){
    var sec = $("#comboSection");
    if (sec) return sec;
    sec = document.createElement("section");
    sec.id = "comboSection";
    sec.hidden = true;
    sec.innerHTML = '<div class="cat-title">Combo acc <small>Có tùy chọn check ban</small></div>' +
      '<div class="grid" id="comboGrid"></div>';
    var anchor = document.getElementById("products")
      || document.getElementById("shopList")
      || document.getElementById("productArea");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor);
    else {
      var home = document.getElementById("view-home");
      (home || document.body).appendChild(sec);
    }
    return sec;
  }
  function comboCardHtml(c){
    var avail = comboAvailable(c);
    var soldOut = avail != null && avail <= 0;
    var old = "";
    if (c.original_price && c.original_price > c.price){
      var off = Math.round((1 - c.price / c.original_price) * 100);
      old = '<span class="old" style="text-decoration:line-through">' + fmt(c.original_price) + '</span>' +
        '<span class="off">-' + off + '%</span>';
    }
    var permLocked = permLockedCombo(c);
    var btn = soldOut
      ? '<button class="buy-btn out" disabled>' + L("soldOut") + '</button>'
      : permLocked
      ? '<button class="buy-btn out" disabled>' + L("buyNow") + '</button>'
      : (MAINTENANCE.on
        ? '<button class="buy-btn out maintenance-disabled" disabled data-combo-buy="' + esc(c.id) + '">' + L("buyNow") + '</button>'
        : '<button class="buy-btn uiv-shine-btn" data-combo-buy="' + esc(c.id) + '">' + L("buyNow") + '</button>');
    return '<article class="card"><div class="card-head"><div class="game">AnhDev Store · Combo</div>' +
      '<div class="ttl">' + esc(c.qty) + ' ACC</div></div><div class="card-body">' +
      '<span class="badge badge-random">Combo ' + esc(c.qty) + ' acc</span>' +
      '<span class="badge badge-shop shop-stamp" data-shop-stamp="1">Gian hàng: ' + esc(c.shop_name || "AnhDev Store") + '</span>' + /* shop-pagination-stamp-check-v1 */
      (c.is_new ? '<span class="badge" style="background:#ff5a1f;color:#fff;font-weight:800">NEW</span>' : "") +
      (comboKindLabel(c.kind) ? '<span class="badge badge-detail">' + esc(comboKindLabel(c.kind)) + '</span>' : "") +
      '<div class="name">' + esc(c.name) + '</div>' +
      '<div class="desc">' + esc(c.qty) + ' acc' + (comboKindLabel(c.kind) ? " " + esc(comboKindLabel(c.kind)) : "") +
      (c.category ? " · " + esc(c.category) : "") + (c.check_ban_enabled !== false && (c.check_ban_price_per_acc || 0) > 0 ? ' · check ban +' + fmt(c.check_ban_price || 0) + '/combo (tùy chọn)' : '') + '</div>' +
      '<div class="card-meta"><span class="stock">' +
      (avail != null ? 'Còn bán <b class="' + (avail > 0 ? "" : "zero") + '">' + avail.toLocaleString("vi-VN") + '</b> combo' : "Còn hàng") +
      '</span><div class="price-box">' + old + '<span class="price">' + fmt(c.price) + '</span>' +
      '<span class="per">/ combo</span></div></div>' + btn +
      (permLocked ? '<div class="white-lock-note" style="margin-top:8px;font-size:12px;line-height:1.5;color:var(--muted)">' + esc(L("buyNotAllowed")) + '</div>' : "") +
      '</div></article>';
  }
  function renderCombos(){
    applyCategoryDiscountsToCombos(); /* frontend-features-v1 */
    var sec = ensureComboSection();
    if (!COMBOS.length){ sec.hidden = true; return; }
    sec.hidden = false;
    $("#comboGrid").innerHTML = COMBOS.filter(function(c){ return state.filter.categoryId == null || c.category_id === state.filter.categoryId; }).map(comboCardHtml).join("");
  }
  function loadCombos(){
    if (!backendReady()) return;
    backendFetch("/api/combos")
      .then(function(d){
        var list = Array.isArray(d) ? d : ((d && (d.combos || d.items || d.data)) || []);
        COMBOS = (Array.isArray(list) ? list : []).filter(function(c){ return c && c.id != null; });
        renderCombos();
      })
      .catch(function(){ COMBOS = []; renderCombos(); }); // backend chua co combo: an section
  }
  function comboSubtotal(){
    return comboBuy ? comboBuy.combo.price * comboBuy.quantity : 0;
  }
  function comboCheckFee(){
    return (comboBuy && comboBuy.checkBan && comboBuy.combo.check_ban_enabled !== false && (comboBuy.combo.check_ban_price_per_acc || 0) > 0)
      ? (Number(comboBuy.combo.check_ban_price) || 0) * comboBuy.quantity : 0;
  }
  function renderComboModal(){
    var c = comboBuy.combo, sub = comboSubtotal();
    var discount = comboBuy.discount || 0;
    var checkFee = comboCheckFee();
    var total = Math.max(0, sub - discount) + checkFee;
    $("#buySub").textContent = c.name + " · Combo " + c.qty + " acc";
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>Sản phẩm</span><b>' + esc(c.name) + '</b></div>' +
      '<div class="sum-row"><span>Đơn giá</span><b>' + fmt(c.price) + ' / combo (' + esc(c.qty) + ' acc)</b></div>' +
      '<div class="sum-row"><span>Số lượng</span><span style="display:inline-flex;align-items:center;gap:8px">' +
        '<button type="button" class="btn btn-ghost" data-combo-dec aria-label="Giảm số lượng" style="min-width:40px;padding:6px 0">−</button>' +
        '<input id="comboQtyInput" type="number" min="1" step="1" value="' + comboBuy.quantity + '" aria-label="Số lượng combo" ' +
        'style="width:64px;text-align:center;padding:8px 4px;border-radius:8px;border:1px solid var(--muted);background:transparent;color:inherit;font:inherit" />' +
        '<button type="button" class="btn btn-ghost" data-combo-inc aria-label="Tăng số lượng" style="min-width:40px;padding:6px 0">+</button></span></div>' +
      '<div class="sum-row"><span>Mã giảm giá</span><span style="display:inline-flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">' +
        '<input id="comboVoucherInput" type="text" placeholder="Nhập mã voucher" autocomplete="off" value="' + esc(comboBuy.voucher || "") + '" ' +
        'style="width:150px;padding:8px 10px;border-radius:8px;border:1px solid var(--muted);background:transparent;color:inherit;font:inherit;text-transform:uppercase" />' +
        '<button type="button" class="btn btn-ghost" data-combo-apply>Áp dụng</button></span></div>' +
      (comboBuy.voucherMsg
        ? '<div style="font-size:13px;margin:2px 0 8px;color:' + (comboBuy.voucherOk ? "var(--ok)" : "var(--danger)") + '">' + esc(comboBuy.voucherMsg) + '</div>'
        : "") +
      (c.check_ban_enabled !== false && (c.check_ban_price_per_acc || 0) > 0
        ? '<div class="sum-row"><span><label style="cursor:pointer"><input type="checkbox" id="comboCheckBanInput"' +
          (comboBuy.checkBan ? " checked" : "") + '> Check ban từng acc</label></span><b>+' +
          fmt(c.check_ban_price || 0) + ' / combo</b></div>'
        : "") +
      '<div class="sum-row"><span>Thành tiền</span><b>' + fmt(sub) + '</b></div>' +
      (checkFee > 0
        ? '<div class="sum-row"><span>Phí check ban × ' + comboBuy.quantity + '</span><b>+' + fmt(checkFee) + '</b></div>'
        : "") +
      '<div class="sum-row"><span>Tiền giảm</span><b style="color:var(--danger)">' +
        (discount > 0 ? "-" + fmt(discount) : fmt(0)) + '</b></div>' +
      '<div class="sum-row total"><span>Tổng thanh toán</span><b>' + fmt(total) + '</b></div>' +
      '<div class="sum-row"><span>Số dư ví hiện tại</span><b>' + fmt(state.balance) + '</b></div>' +
      '<div style="background:var(--ok-soft);color:var(--ink);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;margin-top:10px">' +
      (c.check_ban_enabled !== false && (c.check_ban_price_per_acc || 0) > 0
        ? (comboBuy.checkBan
          ? 'Đã tích check ban: từng acc được kiểm tra để biết acc sạch hay ban/lỗi login. Combo không hoàn tiền vì ban/lỗi login.'
          : 'Chưa tích check ban: giao acc ngay, không kiểm tra ban và không hoàn tiền vì ban.')
        : 'Combo này không bán kèm check ban, giao acc ngay.') + '</div>' +
      (state.balance < total
        ? '<div class="shortfall">Ví chưa đủ tiền: tổng ' + fmt(total) + ' · số dư ' + fmt(state.balance) +
          ' · còn thiếu ' + fmt(total - state.balance) + '. Nạp thêm qua VietQR là mua được ngay.</div>'
        : "");
    $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-combo-cancel>Hủy</button>' +
      (state.balance < total
        ? '<button class="btn btn-wine" data-combo-topup>Nạp tiền ngay</button>'
        : '<button class="btn btn-wine uiv-shine-btn" data-combo-confirm' + (comboBuy.busy ? " disabled" : "") + '>' +
          (comboBuy.busy ? "Đang xử lý…" : "Xác nhận mua") + '</button>');
  }
  function openComboModal(c){
    if (MAINTENANCE.on){ toast(maintenanceMsg(), "warning"); return; }
    if (!requireLogin()) return;
    if (!state.user.web && !state.webToken){
      $("#buySub").textContent = c.name + " · Combo " + c.qty + " acc";
      $("#buyBody").innerHTML =
        '<div class="sum-row"><span>Sản phẩm</span><b>' + esc(c.name) + '</b></div>' +
        '<div class="sum-row"><span>Giá</span><b>' + fmt(c.price) + ' / combo</b></div>' +
        '<div class="shortfall">Mua combo cần tài khoản web (ví trên máy chủ). Đăng nhập tài khoản web rồi mua lại nhé.</div>' +
        '<div style="background:var(--ok-soft);color:var(--ink);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;margin-top:10px">' +
        (c.check_ban_enabled !== false && (c.check_ban_price_per_acc || 0) > 0
          ? 'Có tùy chọn check ban +' + fmt(c.check_ban_price || 0) + '/combo khi mua.'
          : 'Combo này không bán kèm check ban.') + '</div>';
      $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-combo-cancel>Đóng</button>' +
        '<button class="btn btn-wine" data-combo-login>Đăng nhập tài khoản web</button>';
      openModal("#buyModal");
      return;
    }
    comboBuy = { combo: c, quantity: 1, checkBan: false, voucher: "", discount: 0, total: null,
      voucherMsg: "", voucherOk: false, busy: false };
    renderComboModal();
    openModal("#buyModal");
  }
  function setComboQty(n){
    var avail = comboAvailable(comboBuy.combo);
    var max = (avail != null && avail > 0) ? avail : 99;
    /* Gioi han tong acc/lan mua combo: 5000 (khop backend). */
    max = Math.max(1, Math.min(max, Math.floor(5000 / Math.max(1, Number(comboBuy.combo.qty) || 1))));
    comboBuy.quantity = Math.max(1, Math.min(max, Math.trunc(Number(n)) || 1));
    /* Doi so luong thi thanh tien doi — voucher da ap phai tinh lai. */
    if (comboBuy.voucher && comboBuy.voucherOk) validateComboVoucher(true);
    else { comboBuy.discount = 0; comboBuy.total = null; renderComboModal(); }
  }
  function validateComboVoucher(silent){
    var input = $("#comboVoucherInput");
    var code = String((input && input.value) || comboBuy.voucher || "").trim().toUpperCase();
    comboBuy.voucher = code;
    if (!code){
      comboBuy.discount = 0; comboBuy.total = null; comboBuy.voucherOk = false;
      comboBuy.voucherMsg = silent ? "" : "Nhập mã giảm giá trước đã.";
      renderComboModal();
      return;
    }
    backendFetch("/api/vouchers/validate", { method: "POST",
      body: { code: code, subtotal: comboSubtotal() } })
      .then(function(d){
        if (d && d.ok){
          comboBuy.discount = Number(d.discount) || 0;
          comboBuy.total = (typeof d.total === "number") ? d.total
            : Math.max(0, comboSubtotal() - comboBuy.discount);
          comboBuy.voucherOk = true;
          comboBuy.voucherMsg = "Đã áp dụng mã " + code + ": giảm " + fmt(comboBuy.discount) + ".";
        } else {
          comboBuy.discount = 0; comboBuy.total = null; comboBuy.voucherOk = false;
          comboBuy.voucherMsg = (d && (d.message || d.error)) || "Mã giảm giá không dùng được.";
        }
        renderComboModal();
      })
      .catch(function(err){
        comboBuy.discount = 0; comboBuy.total = null; comboBuy.voucherOk = false;
        comboBuy.voucherMsg = isNetworkError(err) ? L("netErr")
          : ((err && err.message) || "Mã giảm giá không dùng được.");
        renderComboModal();
      });
  }
  /* [Anh 2026-12-07] Nut "Bo qua check" o don combo dang check:
     bam -> hien xac nhan ro rang, bam nut xac nhan (khong hoan tien
     check ban) moi goi backend mo khoa tk|mk ngay. */
  var comboCheckGroup = null;
  function skipCheckConfirmHtml(group){
    return '<div class="skip-check-confirm" style="margin-top:10px;padding:12px;border:1px solid var(--danger);border-radius:12px">' +
      '<p style="margin:0 0 10px;font-size:14px"><b>Bỏ qua kiểm tra ban?</b><br />' +
      'Bạn xác nhận <b>không được hoàn tiền check ban</b> (kể cả phí check và tiền acc) ' +
      'nếu acc bị ban hoặc lỗi đăng nhập. Tài khoản + mật khẩu sẽ mở ngay.</p>' +
      '<button type="button" class="btn btn-wine" data-skip-check-confirm="' + esc(group) + '">Xác nhận bỏ qua — không hoàn tiền</button> ' +
      '<button type="button" class="btn btn-ghost" data-skip-check-cancel>Hủy</button></div>';
  }
  function doSkipComboCheck(group, btn){
    if (!group) return;
    if (btn) btn.disabled = true;
    backendFetch("/api/shop/combo-orders/" + encodeURIComponent(group) + "/skip-check",
      { method: "POST", body: { confirm_no_refund: true } })
      .then(function(d){
        if (typeof stopComboCheckPoll === "function") stopComboCheckPoll();
        $$(".combo-check-state").forEach(function(el){
          if (el.textContent.indexOf("Đang kiểm tra") >= 0){
            el.textContent = "Đã bỏ qua check (không hoàn tiền)";
            el.style.color = "var(--muted)";
          }
        });
        var sum = $("#comboCheckSummary");
        if (sum) sum.textContent = "Đã bỏ qua kiểm tra ban — không hoàn tiền check ban. Bấm vào đơn combo trong \u201cĐơn hàng của tôi\u201d để xem tài khoản + mật khẩu.";
        var bar = $("#comboCheckBar"); if (bar) bar.style.width = "100%";
        $$("[data-skip-check],[data-skip-check-confirm]").forEach(function(b){
          var box = b.closest(".skip-check-confirm"); if (box) box.remove(); else b.remove();
        });
        state.orders.forEach(function(o){
          if (o.comboGroup === group && o.checkStatus === "pending") o.checkStatus = "skipped";
        });
        if (typeof comboDetailCache !== "undefined") delete comboDetailCache[group];
        if (typeof comboDetailTimers !== "undefined" && comboDetailTimers[group])
          clearTimeout(comboDetailTimers[group]);
        toast("Đã bỏ qua check ban. Không hoàn tiền check ban.");
        renderOrders();
        if (typeof comboDetailOpen !== "undefined" && comboDetailOpen[group])
          fetchComboDetail(group, 0);
      })
      .catch(function(err){
        if (btn) btn.disabled = false;
        toast(isNetworkError(err) ? L("netErr")
          : ((err && err.status === 404) ? "Không bỏ qua check được, thử lại sau." : ((err && err.data && err.data.message) || "Không bỏ qua check được, thử lại sau.")), "error");
      });
  }
  document.addEventListener("click", function(e){
    var sk = e.target.closest("[data-skip-check]");
    if (sk){
      if (sk.parentNode.querySelector(".skip-check-confirm")) return;
      sk.insertAdjacentHTML("afterend", skipCheckConfirmHtml(sk.getAttribute("data-skip-check")));
      return;
    }
    if (e.target.closest("[data-skip-check-cancel]")){
      var box = e.target.closest(".skip-check-confirm"); if (box) box.remove();
      return;
    }
    var cf = e.target.closest("[data-skip-check-confirm]");
    if (cf) doSkipComboCheck(cf.getAttribute("data-skip-check-confirm"), cf);
  });
  /* [Anh 2026-12-07] Nut "Khong check" acc le: loading + the don.
     Bam nut chi hien canh bao; bam xac nhan khong hoan tien moi goi
     backend ghi check_waived_at + mo tk|mk ngay. */
  function skipSingleCheck(code){
    return backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/skip-check",
      { method: "POST", body: { confirm_no_refund: true } })
      .then(function(d){
        state.orders.forEach(function(o){
          if (o.code === code && !o.comboGroup){
            o.checkStatus = "skipped"; o.checkWaived = true;
          }
        });
        return d;
      });
  }
  function singleSkipConfirmHtml(code){
    return '<div class="single-skip-confirm" style="margin-top:10px;padding:12px;border:1px solid var(--danger);border-radius:12px">' +
      '<p style="margin:0 0 10px;font-size:14px"><b>Bỏ qua kiểm tra ban?</b><br />' +
      'Bạn xác nhận <b>không được hoàn tiền check ban</b> nếu acc bị ban hoặc lỗi đăng nhập Garena. ' +
      'Tài khoản + mật khẩu sẽ mở ngay.</p>' +
      '<button type="button" class="btn btn-wine" data-single-skip-confirm="' + esc(code) + '">Xác nhận không check — không hoàn tiền</button> ' +
      '<button type="button" class="btn btn-ghost" data-single-skip-cancel>Hủy</button></div>';
  }
  document.addEventListener("click", function(e){
    var sk = e.target.closest("[data-single-skip]");
    if (sk){
      if (sk.parentNode.querySelector(".single-skip-confirm")) return;
      sk.insertAdjacentHTML("afterend", singleSkipConfirmHtml(sk.getAttribute("data-single-skip")));
      return;
    }
    if (e.target.closest("[data-single-skip-cancel]")){
      var box = e.target.closest(".single-skip-confirm"); if (box) box.remove();
      return;
    }
    var cf = e.target.closest("[data-single-skip-confirm]");
    if (!cf || cf.disabled) return;
    var code = cf.getAttribute("data-single-skip-confirm");
    cf.disabled = true;
    cf.textContent = "Đang bỏ qua check…";
    skipSingleCheck(code)
      .then(function(){
        toast("Đã bỏ qua check ban. Không hoàn tiền check ban.");
        return backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/credentials", credentialsGetOptions())
          .then(function(d){
            var acc = (d && d.account) || d;
            state.orders.forEach(function(o){
              if (o.code === code){ o.user = acc.username; o.pass = acc.password; }
            });
          })
          .catch(function(){ /* da mo khoa o backend; Xem lai se lay duoc */ });
      })
      .then(function(){ saveWebOrders(); renderOrders(); refreshBackendOrders(); })
      .catch(function(err){
        cf.disabled = false;
        cf.textContent = "Xác nhận không check — không hoàn tiền";
        toast(isNetworkError(err) ? L("netErr")
          : ((err && err.status === 404) ? "Không bỏ qua check được, thử lại sau." : ((err && err.data && err.data.message) || "Không bỏ qua check được, thử lại sau.")), "error");
        refreshBackendOrders();
      });
  });
  /* [2026-12-07] Loading check TUNG acc sau khi mua combo co check ban:
     moi acc 1 dong trang thai, poll /api/check/progress?code= 2s/lan
     (toi da 5 acc song song), hien lan thu n/n (con x lan), khong lo
     loi proxy/IP. Dung khi tat ca xong hoac modal da dong. */
  var comboCheckTimer = null;
  var comboCheckGen = 0;
  function stopComboCheckPoll(){
    comboCheckGen++;
    if (comboCheckTimer){ clearTimeout(comboCheckTimer); comboCheckTimer = null; }
  }
  function pollComboChecks(codes){
    stopComboCheckPoll();
    var gen = comboCheckGen;
    var startedAt = Date.now();
    var inflight = {};
    var errStreak = 0;
    var pending = {};
    var failures = {};
    codes.forEach(function(c){ pending[c] = true; });
    var doneCount = 0;
  
  /* [Anh 2026-12-09] Nhan loi check chi tiet. Backend tra error_label;
     map nay chi fallback khi API cu chi co error_code/status. */
  var CHECK_ERROR_LABELS = {
    LOGIN_REJECTED:"Sai tài khoản/mật khẩu", INVALID_CREDENTIALS:"Sai tài khoản/mật khẩu",
    WRONG_PASSWORD:"Sai mật khẩu", INVALID_PASSWORD:"Sai mật khẩu",
    ACCOUNT_NOT_FOUND:"Tài khoản không tồn tại", NO_ACCOUNT:"Tài khoản không tồn tại",
    ACCOUNT_DELETED:"Tài khoản đã bị xóa/không còn tồn tại",
    CAPTCHA_REQUIRED:"Garena yêu cầu xác minh CAPTCHA",
    AUTH_CHALLENGE_REQUIRED:"Garena yêu cầu xác minh bảo mật",
    SECURITY_VERIFICATION_BLOCKED:"Garena chặn xác minh bảo mật",
    ACCOUNT_SECURITY_RESTRICTION:"Tài khoản bị khóa bảo mật", ACCOUNT_LOCKED:"Tài khoản bị khóa bảo mật",
    AUTH_RATE_LIMITED:"Garena giới hạn đăng nhập, thử lại sau", RATE_LIMITED:"Garena giới hạn đăng nhập, thử lại sau",
    LOGIN_ORIGIN_BLOCKED:"Garena chặn IP/proxy đăng nhập", IP_BLOCKED:"Garena chặn IP/proxy đăng nhập",
    GARENA_BLOCKED:"Garena chặn IP/proxy đăng nhập", AUTH_SERVER_REJECTED:"Garena từ chối đăng nhập",
    AUTH_RESPONSE_INVALID:"Garena trả dữ liệu đăng nhập không hợp lệ",
    AUTH_RESPONSE_NOT_RECEIVED:"Garena không trả dữ liệu đăng nhập",
    AUTH_FLOW_INCOMPLETE:"Đăng nhập Garena chưa hoàn tất", AUTH_PAGE_ERROR:"Trang đăng nhập Garena bị lỗi",
    ACCOUNT_BANNED:"Tài khoản bị ban", BANNED:"Tài khoản bị ban",
    PROXY_ERROR:"Lỗi kết nối proxy", PROXY_CONNECT_FAILED:"Không kết nối được proxy",
    PROXY_TIMEOUT:"Proxy phản hồi quá lâu", PROXY_AUTH_FAILED:"Proxy sai thông tin đăng nhập",
    TIMEOUT:"Check quá thời gian", CHECK_TIMEOUT:"Check quá thời gian", STALE_PENDING:"Check bị treo quá lâu",
    JOB_NOT_FOUND:"Phiên check đã hết hạn", JOB_EXPIRED:"Phiên check đã hết hạn",
    CHECKER_UNREACHABLE:"Không kết nối được máy chủ check", CHECKER_UNAVAILABLE:"Máy chủ check không phản hồi",
    CHECKER_DISABLED:"Máy chủ check chưa được cấu hình", CHECKER_BUSY:"Máy chủ check đang bận",
    CHECKER_FORBIDDEN:"Máy chủ check từ chối yêu cầu", CHECKER_BAD_REQUEST:"Máy chủ check từ chối dữ liệu check",
    NETWORK_ERROR:"Lỗi kết nối tới Garena", CONNECTION_FAILED:"Lỗi kết nối tới Garena",
    BROWSER_OR_SELECTOR_FAILED:"Lỗi trình duyệt check", BROWSER_FAILED:"Lỗi trình duyệt check",
    NO_RESULT:"Garena không trả kết quả check", UNKNOWN:"Chưa xác định được trạng thái ban",
    CHECK_FAILED:"Chưa rõ nguyên nhân check", WORKER_ERROR:"Máy chủ check gặp lỗi xử lý", DECRYPT_FAILED:"Không giải mã được thông tin acc"
  };
  function checkErrorLabel(data, status) {
    data = data || {};
    if (data.error_label) return String(data.error_label);
    if (data.check_error_label) return String(data.check_error_label);
    var code = String(data.error_code || data.check_error_code || "").trim().toUpperCase();
    if (CHECK_ERROR_LABELS[code]) return CHECK_ERROR_LABELS[code];
    if (code) {
      if (code.indexOf("CAPTCHA") >= 0) return "Garena yêu cầu xác minh CAPTCHA";
      if (code.indexOf("VERIF") >= 0 || code.indexOf("CHALLENGE") >= 0) return "Garena yêu cầu xác minh bảo mật";
      if (code.indexOf("PASSWORD") >= 0 || code.indexOf("CREDENTIAL") >= 0) return "Sai tài khoản/mật khẩu";
      if (code.indexOf("DELETED") >= 0 || code.indexOf("NOT_FOUND") >= 0) return "Tài khoản không tồn tại";
      if (code.indexOf("BAN") >= 0) return "Tài khoản bị ban";
      if (code.indexOf("PROXY") >= 0) return "Lỗi kết nối proxy";
      if (code.indexOf("TIMEOUT") >= 0 || code.indexOf("TIMED_OUT") >= 0) return "Check quá thời gian";
      if (code.indexOf("RATE") >= 0) return "Garena giới hạn đăng nhập, thử lại sau";
      if (code.indexOf("BLOCK") >= 0) return "Garena chặn IP/proxy đăng nhập";
      if (code.indexOf("NETWORK") >= 0 || code.indexOf("CONNECT") >= 0) return "Lỗi kết nối tới Garena";
      if (code.indexOf("BROWSER") >= 0 || code.indexOf("SELECTOR") >= 0) return "Lỗi trình duyệt check";
      if (code.indexOf("AUTH") >= 0 || code.indexOf("LOGIN") >= 0) return "Garena từ chối đăng nhập";
      return "Lỗi chưa xác định (" + code + ")";
    }
    status = status || data.result || data.check_status || data.status;
    if (status === "banned") return "Tài khoản bị ban";
    if (status === "login_error") return "Không đăng nhập được Garena";
    if (status === "unknown") return "Chưa xác định được trạng thái ban";
    if (status === "error") return "Chưa rõ nguyên nhân check";
    return "";
  }

  function fmtElapsed(sec){ sec=Math.max(0,Math.floor(sec||0)); var m=Math.floor(sec/60),x=sec%60; return (m<10?"0":"")+m+":"+(x<10?"0":"")+x; }
    function elapsedText(){ return fmtElapsed((Date.now()-startedAt)/1000); }
    function setRow(code, text, color){
      var row = document.querySelector('[data-combo-check-row="' + code + '"] .combo-check-state');
      if (row){ row.textContent = text; if (color) row.style.color = color; }
    }
    function summary(){
      var el = $("#comboCheckSummary");
      var pct = codes.length ? Math.round(doneCount * 100 / codes.length) : 100;
      var bar = $("#comboCheckBar");
      if (bar) bar.style.width = pct + "%";
      if (doneCount >= codes.length)
        $$("#buyModal [data-skip-check]").forEach(function(b){ b.remove(); });
      if (el) el.textContent = doneCount >= codes.length
        ? "✓ Kiểm tra xong " + doneCount + "/" + codes.length + " acc · Tổng thời gian " + elapsedText() + ". Bấm vào đơn combo trong “Đơn hàng của tôi” để xem từng mã acc + tài khoản/mật khẩu + trạng thái."
        : "⏳ Đang kiểm tra ban: " + doneCount + "/" + codes.length + " acc xong (" + pct + "%) · Đã chạy " + elapsedText() + ". Combo không hoàn tiền vì ban/lỗi login.";
    }
    /* check-polling-clean-module4 */
    function applyProgress(code, pr){
      failures[code] = 0;
      if (pr && pr.http_status && pr.http_status >= 400 && !pr.status) throw new Error("progress " + pr.http_status);
      if (pr.status === "done"){
        delete pending[code]; doneCount++;
        var dur = pr.duration_seconds != null ? " · " + fmtElapsed(pr.duration_seconds) : "";
        if (pr.result === "clean") setRow(code, "✓ Sạch" + dur, "var(--ok)");
        else if (pr.result === "banned") setRow(code, "✕ " + checkErrorLabel(pr, pr.result) + " (không hoàn tiền)" + dur, "var(--danger)");
        else if (pr.result === "login_error") setRow(code, "✕ " + checkErrorLabel(pr, pr.result) + " (không hoàn tiền)" + dur, "var(--danger)");
        else setRow(code, "? " + checkErrorLabel(pr, pr.result) + " — xem trong Đơn hàng" + dur, "var(--muted)");
        summary();
      } else if (pr.status === "error"){
        delete pending[code]; doneCount++;
        setRow(code, checkErrorLabel(pr, "error") + " — thử lại trong Đơn hàng" + (pr.duration_seconds != null ? " · " + fmtElapsed(pr.duration_seconds) : ""), "var(--muted)");
        summary();
      } else {
        var att = (pr.attempt && pr.max_attempts)
          ? " (lần thử " + pr.attempt + "/" + pr.max_attempts + ", còn " + (pr.attempts_remaining != null ? pr.attempts_remaining : Math.max(0, pr.max_attempts - pr.attempt)) + " lần)" : "";
        setRow(code, "⏳ Đang kiểm tra…" + att + " · Đã chạy " + fmtElapsed(pr.elapsed_seconds != null ? pr.elapsed_seconds : (Date.now()-startedAt)/1000), "var(--muted)");
      }
    }
    function tick(){
      if (gen !== comboCheckGen) return;
      var modal = $("#buyModal");
      if (!$("#comboCheckList") || !modal || !modal.classList.contains("open")){
        stopComboCheckPoll(); return;
      }
      if (Date.now() - startedAt > 15 * 60 * 1000){
        stopComboCheckPoll();
        var el2 = $("#comboCheckSummary");
        if (el2) el2.textContent = "Kiểm tra quá lâu — xem trạng thái từng acc trong “Đơn hàng của tôi”.";
        return;
      }
      if (document.visibilityState !== "visible"){
        comboCheckTimer = setTimeout(tick, 5000); return;
      }
      var list = Object.keys(pending).slice(0, 50);
      if (!list.length){
        stopComboCheckPoll(); summary(); refreshBalanceFromMe(); return;
      }
      /* Module4: 1 request batch cho toi 50 acc thay vi moi acc 1 poll. */
      backendFetch("/api/check/progress/batch", { method: "POST", body: { codes: list } })
        .then(function(d){
          if (gen !== comboCheckGen) return;
          errStreak = 0;
          var results = (d && d.results) || {};
          list.forEach(function(code){
            var pr = results[code];
            try {
              if (!pr) throw new Error("missing progress");
              applyProgress(code, pr);
            } catch (e) {
              failures[code] = (failures[code] || 0) + 1;
              if (failures[code] >= 30 && pending[code]){
                delete pending[code]; doneCount++;
                setRow(code, "Không kết nối được máy chủ check — xem trong Đơn hàng", "var(--muted)");
                summary();
              }
            }
          });
        })
        .catch(function(){
          errStreak++;
          list.forEach(function(code){
            failures[code] = (failures[code] || 0) + 1;
            if (failures[code] >= 30 && pending[code]){
              delete pending[code]; doneCount++;
              setRow(code, "Không kết nối được máy chủ check — xem trong Đơn hàng", "var(--muted)");
              summary();
            }
          });
        })
        .then(function(){
          if (gen !== comboCheckGen) return;
          if (!Object.keys(pending).length){ stopComboCheckPoll(); summary(); refreshBalanceFromMe(); return; }
          var delay = errStreak ? Math.min(2500 * Math.pow(2, errStreak), 20000) : 2500;
          comboCheckTimer = setTimeout(tick, delay);
        });
    }
    tick();
  }
  function completeComboBuy(){
    if (!comboBuy || comboBuy.busy) return;
    if (MAINTENANCE.on){ toast(maintenanceMsg(), "warning"); return; }
    comboBuy.busy = true;
    renderComboModal();
    var c = comboBuy.combo;
    var idemSig = "combo:" + c.id + ":" + comboBuy.quantity + ":" + (comboBuy.voucherOk ? comboBuy.voucher : "") + ":" + (!!comboBuy.checkBan);
    backendFetch("/api/combos/buy", { method: "POST", body: {
      combo_id: c.id, quantity: comboBuy.quantity,
      voucher_code: comboBuy.voucherOk ? comboBuy.voucher : "",
      check_ban: !!comboBuy.checkBan && comboBuy.combo.check_ban_enabled !== false,
      idempotency_key: buyIdemKey(idemSig)
    } })
      .then(function(d){
        var codes = (d && d.codes) || [];
        var total = (d && typeof d.total === "number") ? d.total : comboSubtotal();
        var discount = (d && typeof d.discount === "number") ? d.discount : (comboBuy.discount || 0);
        /* Acc vua ban an khoi luoi ngay (chi ma acc, khong tk|mk o day). */
        var sold = codes.map(function(x){ return (x && typeof x === "object") ? x.code : x; })
          .filter(Boolean);
        sold.forEach(function(code){ SOLD_CODES[String(code)] = true; });
        if (sold.length){
          PRODUCTS = PRODUCTS.filter(function(p){ return !isSoldCode(p.code); });
          SELLER_PRODUCTS = SELLER_PRODUCTS.filter(function(p){ return !isSoldCode(p.code); });
          renderProducts(); renderStockBar();
          if (sellerCurrent) renderShopAccounts();
        }
        refreshBalanceFromMe();
        loadCombos();
        /* Don combo vao thang "Don hang cua toi" dang 1 nhom: bam mo
           xem tung acc (ma + tk|mk + trang thai). Tk|mk chi trong RAM. */
        ((d && d.orders) || []).slice().reverse().forEach(function(od){
          state.orders.unshift({
            code: od.code, demo: false, productName: c.name,
            price: (typeof od.price === "number") ? od.price : 0,
            time: nowStr(), status: "delivered",
            checkStatus: od.check_status || null, check_error_code: od.check_error_code || null, check_error_label: od.check_error_label || null, refunded: false,
            comboGroup: (d && d.combo_group) || null, comboName: c.name,
            ts: serverNow(), /* server-time-vn-v1 */
            user: (od.account && od.account.username) || undefined,
            pass: (od.account && od.account.password) || undefined
          });
        });
        saveWebOrders();
        clearBuyIdem(idemSig); renderOrders(); refreshBackendOrders();
        toast("Mua combo thành công! Đã trừ " + fmt(total) + " khỏi ví.");
        $("#buySub").textContent = "Mua combo thành công · " + c.name;
        $("#buyBody").innerHTML =
          '<div class="sum-row"><span>Sản phẩm</span><b>' + esc(c.name) + ' × ' + comboBuy.quantity + '</b></div>' +
          '<div class="sum-row"><span>Thành tiền</span><b>' + fmt(comboSubtotal()) + '</b></div>' +
          '<div class="sum-row"><span>Tiền giảm</span><b style="color:var(--danger)">' +
            (discount > 0 ? "-" + fmt(discount) : fmt(0)) + '</b></div>' +
          '<div class="sum-row total"><span>Tổng thanh toán</span><b>' + fmt(total) + '</b></div>' +
          (sold.length
            ? ((d && d.check_ban)
                ? '<div style="margin:12px 0"><p class="buy-once" id="comboCheckSummary" style="margin:0 0 8px">⏳ Đang kiểm tra ban: 0/' + sold.length + ' acc xong (0%). Combo không hoàn tiền vì ban/lỗi login.</p>' +
                  '<div style="height:10px;border-radius:99px;background:var(--line);overflow:hidden"><div id="comboCheckBar" style="height:100%;width:0%;border-radius:99px;background:var(--ok);transition:width .4s"></div></div></div>'
                : '<p class="buy-once">Đã giao ' + sold.length + ' acc. Không mua check ban: giao ngay, không kiểm tra ban.</p>') +
              '<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">Xem ' + sold.length + ' mã acc</summary>' +
              '<div class="cred" id="comboCheckList" style="max-height:320px;overflow:auto;margin-top:8px">' + sold.map(function(code){
                return '<div class="cred-row" data-combo-check-row="' + esc(code) + '"><span class="k">Mã acc</span><code>' + esc(code) + '</code>' +
                  ((d && d.check_ban)
                    ? '<span class="combo-check-state" style="font-size:13px;color:var(--muted)">⏳ Đang kiểm tra…</span>'
                    : '<span class="combo-check-state" style="font-size:13px;color:var(--ok)">Đã giao</span>') +
                  '<button class="copy-btn" data-copy="' + esc(code) + '">Sao chép</button></div>';
              }).join("") + '</div></details>' +
              '<p class="buy-once">Tài khoản + mật khẩu từng acc: vào “Đơn hàng của tôi”, bấm vào đơn combo để mở.</p>'
            : "");
        comboCheckGroup = (d && d.combo_group) || null;
        $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-combo-cancel>Đóng</button>' +
          ((d && d.check_ban && comboCheckGroup)
            ? '<button class="btn btn-ghost" data-skip-check="' + esc(comboCheckGroup) + '">Bỏ qua check</button>' : "") +
          '<button class="btn btn-wine" data-combo-orders>Xem đơn hàng</button>';
        comboBuy = null;
        if (d && d.check_ban && sold.length) pollComboChecks(sold);
      })
      .catch(function(err){
        if (buyDefinitive(err)) clearBuyIdem(idemSig);
        if (comboBuy) comboBuy.busy = false;
        if (err && err.status === 503 && err.data && err.data.error === "maintenance"){
          applyMaintenance({ maintenance: true, message: err.data.message || "" });
          toast(maintenanceMsg(), "warning");
          renderComboModal();
          return;
        }
        if (err && err.data && err.data.error === "insufficient_balance"){
          if (typeof err.data.balance === "number"){ state.balance = err.data.balance; refreshUserUI(); }
          toast("Ví chưa đủ tiền để mua combo này.", "error");
          renderComboModal();
          return;
        }
        toast(isNetworkError(err) ? L("netErr") : ((err && err.message) || "Mua combo thất bại, thử lại sau."), "error");
        loadCombos(); // ton kho co the vua doi (het combo)
        if (comboBuy) renderComboModal();
      });
  }
  document.addEventListener("click", function(e){
    var buy = e.target.closest("[data-combo-buy]");
    if (buy){
      if (buy.disabled) return;
      var id = buy.getAttribute("data-combo-buy");
      var c = COMBOS.filter(function(x){ return String(x.id) === String(id); })[0];
      if (c) openComboModal(c);
      return;
    }
    if (!comboBuy && !e.target.closest("[data-combo-cancel],[data-combo-orders],[data-combo-login]")) return;
    if (e.target.closest("[data-combo-cancel]")){ comboBuy = null; closeModal($("#buyModal")); return; }
    if (e.target.closest("[data-combo-orders]")){ comboBuy = null; closeModal($("#buyModal")); showView("orders"); return; }
    if (e.target.closest("[data-combo-login]")){ goLoginPage(); return; }
    if (!comboBuy) return;
    if (e.target.closest("[data-combo-inc]")){ setComboQty(comboBuy.quantity + 1); return; }
    if (e.target.closest("[data-combo-dec]")){ setComboQty(comboBuy.quantity - 1); return; }
    if (e.target.closest("[data-combo-apply]")){ validateComboVoucher(false); return; }
    if (e.target.closest("[data-combo-topup]")){ comboBuy = null; closeModal($("#buyModal")); showView("topup"); return; }
    if (e.target.closest("[data-combo-confirm]")){ completeComboBuy(); }
  });
  document.addEventListener("change", function(e){
    if (comboBuy && e.target && e.target.id === "comboQtyInput") setComboQty(e.target.value);
    if (comboBuy && e.target && e.target.id === "comboCheckBanInput"){
      comboBuy.checkBan = !!e.target.checked; renderComboModal();
    }
  });
  document.addEventListener("keydown", function(e){
    if (comboBuy && e.key === "Enter" && e.target && e.target.id === "comboVoucherInput"){
      e.preventDefault();
      validateComboVoucher(false);
    }
  });
  /* Referral o muc Tai khoan: ma + link copy duoc, so nguoi gioi thieu,
     tong hoa hong, % hoa hong. Loi/chua dang nhap web thi an box. */
  function loadReferral(){
    var box = $("#referralBox");
    if (!box) return;
    if (!state.user || !state.user.web || !backendReady()){ box.innerHTML = ""; return; }
    backendFetch("/api/referral/me")
      .then(function(d){
        var r = d || {};
        var st = r.stats || {};
        r.code = r.referral_code || r.code;
        r.link = r.code ? ("https://shoplq.duckdns.org/?ref=" + encodeURIComponent(r.code)) : r.link;
        r.total_referred = st.referred_count;
        r.total_commission = st.total_commission;
        if (!r.code && !r.link){ box.innerHTML = ""; return; }
        box.innerHTML =
          '<div class="sum-row"><span>Mã giới thiệu của bạn</span><span><b>' + esc(r.code || "—") + '</b> <button class="copy-btn" data-copy="' + esc(r.code || "") + '">Sao chép</button></span></div>' +
          (r.link
            ? '<div class="sum-row"><span>Link giới thiệu</span><span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end">' +
              '<code style="word-break:break-all">' + esc(r.link) + '</code>' +
              '<button class="copy-btn" data-copy="' + esc(r.link) + '">Sao chép</button></span></div>'
            : "") +
          '<div class="sum-row"><span>Đã giới thiệu</span><b>' +
            Number(r.total_referred || 0).toLocaleString("vi-VN") + ' người</b></div>' +
          '<div class="sum-row"><span>Tổng hoa hồng</span><b>' + fmt(r.total_commission || 0) + '</b></div>' +
          '<div class="sum-row"><span>Hoa hồng</span><b>' +
            esc(r.commission_percent != null ? r.commission_percent : "—") + '%</b></div>' +
          '<div class="sum-row"><span>Người đã nhập mã của tôi</span>' +
          '<button class="copy-btn" id="referralPeopleBtn" type="button">Xem danh sách</button></div>' +
          '<div id="referralPeopleList" hidden></div>';
        var refBtn = $("#referralPeopleBtn"), refList = $("#referralPeopleList");
        if (refBtn && refList) refBtn.addEventListener("click", function(){
          if (!refList.hidden){ refList.hidden = true; return; }
          var people = Array.isArray(r.referrals) ? r.referrals : [];
          refList.innerHTML = people.length
            ? people.map(function(p){
                return '<div class="sum-row"><span>' + esc(p.username || "—") +
                  '</span><b>' + esc((window.AnhDevTime && p.created_at ? AnhDevTime.vnDate(p.created_at) : String(p.created_at || "").slice(0, 10)) || "—") /* server-time-vn-v1 */ + '</b></div>';
              }).join("")
            : '<div class="sum-row"><span>Chưa có ai đăng ký bằng mã của bạn.</span></div>';
          refList.hidden = false;
        });
      })
      .catch(function(){ box.innerHTML = ""; });
  }
  function markSoldCode(code){
    /* Sau khi mua thanh cong (hoac 409: nguoi khac vua mua truoc): an acc
       nay khoi luoi ngay lap tuc, khong doi lan sync kho sau. */
    if (!code) return;
    SOLD_CODES[String(code)] = true;
    PRODUCTS = PRODUCTS.filter(function(p){ return p.code !== code; });
    renderProducts(); renderStockBar();
  }
  function tokenClaims(t){
    try { return JSON.parse(atob(String(t).split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))); }
    catch (e) { return {}; }
  }
  function saveWebToken(t){
    state.webToken = t || null;
    try {
      if (!t) { localStorage.removeItem(WEB_TOKEN_KEY); sessionStorage.removeItem(WEB_TOKEN_KEY); return; }
      var c = tokenClaims(t);
      var remembered = c.role !== "admin" && c.exp && c.iat && (c.exp - c.iat) > 90000;
      if (remembered) {
        localStorage.setItem(WEB_TOKEN_KEY, t); localStorage.setItem(WEB_REMEMBER_KEY, "1");
        sessionStorage.removeItem(WEB_TOKEN_KEY);
      } else {
        localStorage.removeItem(WEB_TOKEN_KEY); localStorage.setItem(WEB_REMEMBER_KEY, "0");
        sessionStorage.setItem(WEB_TOKEN_KEY, t);
      }
    } catch (e) {}
  }
  function loadWebToken(){
    try {
      var t = sessionStorage.getItem(WEB_TOKEN_KEY);
      if (t) return t;
      if (localStorage.getItem(WEB_REMEMBER_KEY) === "1") return localStorage.getItem(WEB_TOKEN_KEY);
    } catch (e) {}
    return null;
  }
  function clearWebToken(notifyBackend){
    var had = !!state.webToken;
    if (notifyBackend && had && backendReady()){
      backendFetch("/api/auth/logout", { method:"POST" }).catch(function(){});
    }
    saveWebToken(null);
  }
  function applyBalance(b){
    if (!b) return;
    if (typeof b.shop_balance === "number") state.balance = b.shop_balance;
    if (typeof b.coins === "number") state.coins = b.coins;
    BALANCE.synced = true; BALANCE.web = false;
    BALANCE.updatedAt = b.updated_at ? serverFmt(b.updated_at) : null; /* server-time-vn-v1 */
    refreshUserUI(); renderAccount();
  }
  function markBalanceUnsynced(){
    BALANCE.synced = false; BALANCE.web = false; BALANCE.updatedAt = null; refreshUserUI();
  }
  function refreshWebBalance(){
    if (state.user && state.user.web){
      // Tài khoản web: số dư thật lấy từ backend VPS (/api/auth/me).
      if (!backendReady()){ markBalanceUnsynced(); return Promise.resolve(false); }
      return backendFetch("/api/auth/me")
        .then(function(me){
          var u = me && me.user;
          if (!u || typeof u.balance !== "number"){ markBalanceUnsynced(); return false; }
          state.balance = u.balance;
          state.discount = (typeof u.discount_percent === "number") ? u.discount_percent : 0;
          if (u.buy_permissions) applyBuyPerms(u);
          BALANCE.synced = true; BALANCE.web = true; BALANCE.updatedAt = null;
          refreshUserUI();
          var av = $("#view-account");
          if (av && av.classList.contains("active")) renderAccount();
          return true;
        })
        .catch(function(){ markBalanceUnsynced(); return false; });
    }
    var tid = state.user && state.user.telegram_id;
    if (!tid){ markBalanceUnsynced(); return Promise.resolve(false); }
    // apiFetch tự từ chối khi thiếu URL Worker hoặc thiếu xác thực Telegram.
    return apiFetch("/api/balance?telegram_id=" + encodeURIComponent(tid))
      .then(function(b){
        if (!b || typeof b.shop_balance !== "number"){ markBalanceUnsynced(); return false; }
        applyBalance(b); return true;
      })
      .catch(function(){ markBalanceUnsynced(); return false; });
  }

  /* ===== HOÁ ĐƠN NẠP: lưu localStorage + poll trạng thái từ Worker ===== */
  function invoiceStorageKey(){
    var u = state.user;
    var who = (u && u.telegram_id) || (u && u.web && u.username ? "web_" + u.username : null) || "guest";
    return "anhdev_invoices_" + who;
  }
  function saveInvoices(){
    try { localStorage.setItem(invoiceStorageKey(), JSON.stringify(state.invoices.slice(0, 20))); } catch (e) { /* bị chặn */ }
  }
  function loadInvoices(){
    try {
      var raw = localStorage.getItem(invoiceStorageKey());
      var list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) state.invoices = list.filter(function(x){ return x && x.code; }).slice(0, 20);
    } catch (e) { /* bỏ qua */ }
    renderInvoices();
  }

  var DEPOSIT_TTL_MAX_SECONDS = 3600; // backend TTL toi da 60 phut; khong kep lech han that /* deposit-expired-status-v1 */
  function depositExpiresAt(d){
    if (!d) return null;
    var sec = (typeof d.expires_in_seconds === "number") ? d.expires_in_seconds : null;
    if (sec == null && d.expires_at) sec = Math.round(d.expires_at - serverNow() / 1000); /* server-time-vn-v1 */
    if (sec == null || !isFinite(sec)) return null;
    sec = Math.max(0, Math.min(DEPOSIT_TTL_MAX_SECONDS, sec));
    return serverNow() + sec * 1000; /* server-time-vn-v1 */
  }
  function fmtCountdown(remain){
    remain = Math.max(0, Math.min(DEPOSIT_TTL_MAX_SECONDS, Math.round(remain || 0)));
    return ("0" + Math.floor(remain / 60)).slice(-2) + ":" + ("0" + (remain % 60)).slice(-2);
  }
  function depositDue(iv){
    return !!(iv && iv.status === "pending" && iv.expiresAt && serverNow() >= iv.expiresAt); /* server-time-vn-v1 */
  }
  function markDepositExpired(iv){
    if (!iv || iv.status === "success") return false;
    iv.status = "expired";
    iv.detail = "Giao dịch thất bại — QR đã hết hạn. Tạo lệnh nạp mới nếu muốn chuyển khoản.";
    return true;
  }
  function sweepExpiredDeposits(){
    var changed = false;
    state.invoices.forEach(function(iv){ if (depositDue(iv)) changed = markDepositExpired(iv) || changed; });
    if (changed) saveInvoices();
    return changed;
  }
  function stopDepositPoll(){
    if (state.depositTimer){ clearTimeout(state.depositTimer); state.depositTimer = null; }
    if (state.depositCountdownTimer){ clearInterval(state.depositCountdownTimer); state.depositCountdownTimer = null; }
  }
  function startDepositCountdown(iv){
    if (state.depositCountdownTimer){ clearInterval(state.depositCountdownTimer); state.depositCountdownTimer = null; }
    if (!iv || iv.status !== "pending" || !iv.expiresAt) return;
    // updatePayStatus() tu tinh lai thoi gian con lai; phai goi moi giay,
    // neu khong dong ho dung yen o 15:00 (poll 6s khong ve lai trang thai).
    state.depositCountdownTimer = setInterval(function(){
      if (!iv || iv.status !== "pending"){ stopDepositPoll(); return; }
      if (depositDue(iv)){
        markDepositExpired(iv); saveInvoices(); renderInvoices(); updatePayStatus();
        checkDeposit(iv, false); /* kiem tra cuoi: tien that da doi soat thi backend tra credited */
        return;
      }
      if (state.currentPay === iv) updatePayStatus();
    }, 1000);
  }
  function startDepositPoll(iv){
    stopDepositPoll();
    if (!iv || !iv.remote || iv.status !== "pending") return;
    startDepositCountdown(iv);
    var tick = function(){
      state.depositTimer = null;
      if (!iv || iv.status !== "pending") return;
      if (document.visibilityState !== "visible"){
        state.depositTimer = setTimeout(tick, 10000); return;
      }
      checkDeposit(iv, false).then(function(){
        if (iv.status === "pending"){
          var _d = Math.max(2000, Math.min(15000, (iv._pollAfter || 4) * 1000));
          state.depositTimer = setTimeout(tick, _d);
        }
      }); /* gpmpay-clean-module6 */
    };
    state.depositTimer = setTimeout(tick, 2000);
  }
  function checkDeposit(iv, manual){
    if (!iv || !iv.remote) return Promise.resolve(false);
    if (iv._checking) return iv._checking;
    // Gửi cả mã lệnh nạp lẫn mã hoá đơn trong một request — Worker đọc tham số nào nó dùng.
    var q = "/api/deposit/status?deposit_id=" + encodeURIComponent(iv.depositId || iv.code) +
            "&code=" + encodeURIComponent(iv.code);
    iv._checking = backendFetch(q)
      .then(function(d){
        if (!d) return false;
        var _exp = depositExpiresAt(d); if (_exp) iv.expiresAt = _exp;
        if (typeof d.poll_after_seconds === "number" && d.poll_after_seconds > 0) iv._pollAfter = d.poll_after_seconds;
        var st = d.status || (d.approved ? "approved" : "");
        if (st === "approved" || st === "success" || st === "credited"){
          iv.status = "success";
          iv.credited = (typeof d.credited_amount === "number") ? d.credited_amount
            : (typeof d.amount === "number" ? d.amount : iv.amount);
          iv.detail = "Đã đối soát · hệ thống đã cộng " + fmt(iv.credited);
          if (typeof d.balance === "number") applyBalance(d.balance);
          else refreshWebBalance();
          saveInvoices(); renderInvoices(); updatePayStatus();
          toast("Nạp thành công! Đã cộng " + fmt(iv.credited) + " vào ví.");
          stopDepositPoll();
          return true;
        }
        if (st === "pending" && typeof d.expires_in_seconds === "number" && d.expires_in_seconds > 0 && iv.status === "expired"){
          iv.status = "pending"; iv.detail = "";
          saveInvoices(); renderInvoices(); updatePayStatus(); startDepositPoll(iv);
          return false;
        }
        if (st === "expired" || (st === "pending" && typeof d.expires_in_seconds === "number" && d.expires_in_seconds <= 0)){
          markDepositExpired(iv);
          saveInvoices(); renderInvoices(); updatePayStatus();
          stopDepositPoll();
          return false;
        }
        if (st === "rejected" || st === "cancelled" || st === "failed"){
          iv.status = "failed";
          iv.detail = "Lệnh nạp bị huỷ hoặc từ chối";
          saveInvoices(); renderInvoices(); updatePayStatus();
          stopDepositPoll();
          return false;
        }
        saveInvoices(); renderInvoices(); updatePayStatus();
        if (manual) toast("Chưa thấy giao dịch. Đợi 1–2 phút rồi thử lại.", "warning");
        return false;
      })
      .catch(function(){
        if (manual) toast("Không kiểm tra được trạng thái, thử lại sau.", "error");
        return false;
      })
      .then(function(r){ iv._checking = null; return r; });
    return iv._checking;
  }
  function resumePendingDeposit(){
    sweepExpiredDeposits(); renderInvoices();
    state.invoices.filter(function(iv){ return iv.remote && iv.status === "expired" && !iv._finalExpiryCheck; })
      .forEach(function(iv){ iv._finalExpiryCheck = true; checkDeposit(iv, false); });
    var pending = state.invoices.filter(function(iv){ return iv.remote && iv.status === "pending"; })[0];
    if (pending) startDepositPoll(pending);
  }

  $("#productArea").addEventListener("click", function(e){
    if (e.target.closest("[data-stock-more]")){ loadMoreStock(); return; }
    var spb = e.target.closest("[data-stock-page]");
    if (spb && !spb.disabled){ goStockPage(parseInt(spb.getAttribute("data-stock-page"), 10) || 1);
      var _pt = document.getElementById("products"); if (_pt) _pt.scrollIntoView({ behavior:"smooth" }); return; } /* shop-pagination-stamp-check-v1 */
    var b = e.target.closest("[data-page]"); if (!b || b.disabled) return;
    state.filter.page = parseInt(b.getAttribute("data-page"), 10) || 1;
    renderProducts();
    var t = document.getElementById("products"); if (t) t.scrollIntoView({ behavior:"smooth" });
  });

  /* ================= MODALS ================= */
  function openModal(id){ $(id).classList.add("open"); }
  function closeModal(el){ el.classList.remove("open"); }
  $$(".modal-wrap").forEach(function(w){
    w.addEventListener("click", function(e){ if (e.target === w) closeModal(w); });
    $$("[data-close]", w).forEach(function(b){ b.addEventListener("click", function(){ closeModal(w); }); });
  });
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape") $$(".modal-wrap.open").forEach(closeModal);
  });

  /* ================= AUTH — TÀI KHOẢN WEB (TK/MK qua backend VPS) =================
     Tab "Đăng nhập" / "Tạo tài khoản" gọi backend VPS (API_BASE_URL).
     Backend băm mật khẩu bằng bcrypt, cấp JWT + HttpOnly cookie (session);
     frontend chỉ giữ token trong sessionStorage + bộ nhớ để gửi kèm header
     Bearer. Chưa cấu hình API_BASE_URL thì form báo rõ, không tạo
     tài khoản ảo. Lỗi đăng nhập backend trả về luôn là thông báo chung
     ("Sai tên đăng nhập hoặc mật khẩu") để tránh dò tài khoản. */
  var authMode = "login";
  var authBusy = false;
  /* Ma gioi thieu: ?ref=CODE tu link moi -> tu dien + khoa o nhap,
     luu sessionStorage de qua trang login van giu. */
  var REF_FROM_LINK = "";
  try {
    REF_FROM_LINK = (new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
    if (REF_FROM_LINK) sessionStorage.setItem("anhdev_ref", REF_FROM_LINK);
  } catch (e) {}
  (function ensureRefField(){
    if (document.getElementById("refField")) return;
    var pf2 = document.getElementById("passField2");
    if (!pf2 || !pf2.parentNode) return;
    var div = document.createElement("div");
    div.className = "field"; div.id = "refField"; div.style.display = "none";
    div.innerHTML = '<label for="authRef">Mã giới thiệu (không bắt buộc)</label>' +
      '<input id="authRef" type="text" autocomplete="off" maxlength="32" placeholder="Nhập mã giới thiệu nếu có" />';
    pf2.parentNode.insertBefore(div, pf2.nextSibling);
    var inp = div.querySelector("#authRef");
    if (REF_FROM_LINK){ inp.value = REF_FROM_LINK; }
  })();
  /* Uiverse glitch submit (Phase 1): ::before/::after cua nut submit dung
     attr(data-text) lam chu glitch khi hover — dong bo attr nay theo tab
     (Dang nhap/Dang ky), trang thai dang gui va VN/EN. */
  function syncAuthSubmitGlitch(){
    var btn = $("#authSubmit"); if (!btn) return;
    btn.setAttribute("data-text", authBusy ? L("sending") : (authMode === "register" ? L("submitRegister") : L("submitLogin")));
  }
  function setAuthMode(mode){
    authMode = mode;
    $("#tabLogin").classList.toggle("on", mode === "login");
    $("#tabRegister").classList.toggle("on", mode === "register");
    $("#passField2").style.display = mode === "register" ? "block" : "none";
    var rf = $("#refField"); if (rf) rf.style.display = mode === "register" ? "block" : "none";
    $("#authSubmit").textContent = mode === "register" ? L("submitRegister") : L("submitLogin");
    $("#authErr").classList.remove("show");
    syncAuthPassPlaceholder();
    syncAuthSubmitGlitch();
  }
  $("#tabLogin").addEventListener("click", function(){ setAuthMode("login"); });
  $("#tabRegister").addEventListener("click", function(){ setAuthMode("register"); });
  function authError(msg){ var e = $("#authErr"); e.textContent = msg; e.classList.add("show"); }
  function normalizeUsername(v){ return String(v || "").trim().toLowerCase(); }
  function validateAuth(username, pass, pass2){
    if (!/^[a-z0-9_]{4,24}$/.test(username)) return L("authErrUser");
    /* Đăng nhập: chỉ cần mật khẩu không trống (KHÔNG giới hạn độ dài tối
       thiểu — acc admin có mật khẩu 1 ký tự vẫn đăng nhập được).
       Đăng ký (pass2 != null): vẫn giữ tối thiểu 6 ký tự. */
    if (!pass) return L("authErrPassEmpty");
    if (pass2 != null && pass.length < 6) return L("authErrPass");
    if (pass2 != null && pass !== pass2) return L("authErrMatch");
    return null;
  }
  /* Placeholder ô mật khẩu đổi theo tab: đăng nhập chỉ ghi "Mật khẩu",
     đăng ký nhắc "(từ 6 ký tự)". applyLang() cũng gọi lại hàm này sau khi
     vẽ lại placeholder theo ngôn ngữ. */
  function syncAuthPassPlaceholder(){
    var el = $("#authPass"); if (!el) return;
    el.placeholder = authMode === "register" ? L("authPassPhReg") : L("authPassPhLogin");
  }
  function setAuthBusy(b){
    authBusy = b;
    var btn = $("#authSubmit");
    btn.disabled = b;
    btn.textContent = b ? L("sending") : (authMode === "register" ? L("submitRegister") : L("submitLogin"));
    syncAuthSubmitGlitch();
  }
  /* Nút con mắt hiện/ẩn mật khẩu (cả 2 ô, dùng chung 1 listener trên form). */
  $("#authForm").addEventListener("click", function(e){
    var b = e.target.closest(".pw-eye"); if (!b) return;
    var inp = document.getElementById(b.getAttribute("data-eye"));
    if (!inp) return;
    var show = inp.type === "password";
    inp.type = show ? "text" : "password";
    b.classList.toggle("on", show);
    b.setAttribute("aria-label", show ? L("eyeHide") : L("eyeShow"));
    inp.focus();
  });
  /* Xoá lỗi inline ngay khi người dùng sửa lại ô nhập. */
  ["authUser", "authPass", "authPass2"].forEach(function(id){
    var el = document.getElementById(id);
    if (el) el.addEventListener("input", function(){ $("#authErr").classList.remove("show"); });
  });
  $("#authForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (authBusy) return;
    if (!backendReady()){ authError(L("authNoBackend")); toast(L("authNoBackend"), "error"); return; }
    var username = normalizeUsername($("#authUser").value);
    var pass = $("#authPass").value;
    var pass2 = authMode === "register" ? $("#authPass2").value : null;
    var err = validateAuth(username, pass, pass2);
    if (err){ authError(err); return; }
    setAuthBusy(true);
    var path = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    var body = { username: username, password: pass };
    if (authMode === "register"){ body.password_confirm = pass2; var _ref = (($("#authRef") || {}).value || REF_FROM_LINK || "").trim(); if (_ref) body.ref_code = _ref; }
    backendFetch(path, { method:"POST", body: body })
      .then(function(d){ return afterWebAuth(d, username); })
      .catch(function(err){
        setAuthBusy(false);
        // Loi mang (VPS tat / mat mang): hien Toast ro rang, khong de nut
        // ket o "Đang gửi…" va khong hien message ky thuat ("Failed to fetch").
        if (isNetworkError(err)){ toast(L("netErr"), "error"); authError(L("netErr")); return; }
        authError(err && err.message ? err.message : L("authErrGeneric"));
      });
  });
  function afterWebAuth(d, username){
    var token = d && (d.token || d.access_token || d.jwt);
    if (token) saveWebToken(token);
    // Lấy thông tin thật từ backend (/api/auth/me: {user:{username, balance,
    // discount_percent, telegram_id}}) rồi mới đăng nhập vào giao diện.
    return backendFetch("/api/auth/me")
      .then(function(me){
        setAuthBusy(false);
        var u = me && me.user;
        var name = (u && u.username) || username;
        state.balance = (u && typeof u.balance === "number") ? u.balance : 0;
        state.discount = (u && typeof u.discount_percent === "number") ? u.discount_percent : 0;
        BALANCE.synced = true; BALANCE.web = true; BALANCE.updatedAt = null;
        setUser({
          name: name,
          username: name,
          telegram_id: (u && u.telegram_id) || null,
          photo_url: null,
          via: L("viaWeb"),
          web: true,
          role: (u && u.role) || "user",
          discount_percent: state.discount,
          buy_permissions: (u && u.buy_permissions) || null
        });
        applyAdminRole((u && u.role) || "user");
        $("#authPass").value = ""; $("#authPass2").value = "";
        closeModal($("#authModal"));
        toast(L("authWelcome") + name + "!");
      })
      .catch(function(){
        // Đăng ký/đăng nhập đã xong nhưng /me lỗi: vẫn giữ phiên, số dư để 0
        // và thử đồng bộ lại ở lần refreshWebBalance sau. Role chưa biết ->
        // coi như "user" (không nạp module admin) cho tới khi /me thành công.
        setAuthBusy(false);
        setUser({ name: username, username: username, telegram_id: null, photo_url: null, via: L("viaWeb"), web: true, role: "user" });
        applyAdminRole("user");
        $("#authPass").value = ""; $("#authPass2").value = "";
        closeModal($("#authModal"));
        toast(L("authWelcome") + username + "!");
      });
  }
  function restoreWebSession(){
    if (!backendReady() || !state.webToken) return;
    state.authRestoring = true;
    renderOrders();
    backendFetch("/api/auth/me", { timeoutMs: 20000, retries: 1, retryDelayMs: 800 })
      .then(function(me){
        var u = me && me.user;
        if (!u || !u.username) throw new Error("bad /me");
        state.balance = (typeof u.balance === "number") ? u.balance : 0;
        state.discount = (typeof u.discount_percent === "number") ? u.discount_percent : 0;
        BALANCE.synced = true; BALANCE.web = true;
        setUser({
          name: u.username, username: u.username,
          telegram_id: u.telegram_id || null, photo_url: null,
          via: L("viaWeb"), web: true, role: u.role || "user", discount_percent: state.discount,
          buy_permissions: u.buy_permissions || null
        });
        applyAdminRole(u.role || "user");
      })
      .catch(function(err){
        /* Chi xoa token khi backend tra 401/403 (token het han/sai). Loi
           mang/timeout (vd Render cold start bi abort sau 8s) thi GIU token
           de lan mo sau thu khoi phuc lai, thay vi bat dang nhap lai. */
        if (err && (err.status === 401 || err.status === 403)) saveWebToken(null);
        state.authRestoring = false;
        state.userRole = null; teardownAdminModule();
        refreshUserUI(); renderOrders();
      });
  }
  /* ================= ADMIN — TÌM KIẾM SKIN ACC RANDOM (role=admin) =================
     Chỉ tài khoản web có role === "admin" (theo /api/auth/me, JWT ký kèm role)
     mới được nạp module assets/admin-random-search.js bằng dynamic import
     (lazy-load). Tài khoản thường / chưa đăng nhập / token cũ không có role:
     KHÔNG tải file module, KHÔNG gọi API /api/admin/*, KHÔNG thấy badge hay
     toggle admin. Dữ liệu skin thật chỉ đi qua API admin kèm JWT Bearer,
     KHÔNG lưu localStorage/IndexedDB — đăng xuất là cleanupAdminRandomSearch()
     xoá sạch khỏi RAM + gỡ DOM. Module không import file nào khác ngoài ctx.
     LƯU Ý: import() động chạy trong classic script ở trình duyệt hiện đại;
     window.__adminModuleLoader chỉ là seam cho test jsdom (không có trong
     code chạy thật — test gán loader giả trước khi eval app.js). */
  var adminModule = null;         // module admin đã import (null = chưa nạp)
  var adminModulePromise = null;  // promise đang nạp (tránh import 2 lần)
  var adminSearchMode = false;    // toggle "Soi skin Acc Random" đang BẬT
  var adminQueryHandler = null;   // hàm query do module đăng ký qua ctx
  function loadAdminModule(){
    if (adminModule) return Promise.resolve(adminModule);
    if (adminModulePromise) return adminModulePromise;
    var loader = (typeof window !== "undefined" && typeof window.__adminModuleLoader === "function")
      ? window.__adminModuleLoader()
      : import("./admin-random-search.js?v=20261212-rolebadge");
    adminModulePromise = Promise.resolve(loader).then(function(m){
      adminModule = m;
      return m;
    }).catch(function(err){
      adminModulePromise = null;
      throw err;
    });
    return adminModulePromise;
  }
  /* ctx đưa cho module admin: chỉ những gì module cần, không đưa state hay
     hàm nội bộ khác. Module không được tự đọc localStorage hay stock. */
  function adminCtx(){
    return {
      doc: document,
      apiBase: API_BASE_URL,
      backendReady: backendReady,
      getToken: function(){ return state.webToken; },
      fetchFn: fetch,
      toast: toast,
      L: L,
      esc: esc,
      fmt: fmt,
      normText: normText,
      searchInput: $("#searchInput"),
      searchWrap: $(".search-wrap"),
      productArea: $("#productArea"),
      prodCount: $("#prodCount"),
      userChip: $("#userChip"),
      renderProducts: renderProducts,
      closeSuggest: closeSuggest,
      setAdminSearchMode: function(on){ adminSearchMode = !!on; },
      registerAdminQueryHandler: function(fn){ adminQueryHandler = (typeof fn === "function") ? fn : null; },
      setAdminSearchActive: function(on){ state.adminSearchActive = !!on; },
      applyNormalQuery: function(q){ state.filter.q = q || ""; state.filter.page = 1; },
      resetSearch: function(){ state.filter.q = ""; state.filter.page = 1; }
    };
  }
  /* Áp role sau khi /api/auth/me xác nhận. Token cũ không có role -> "user". */
  function applyAdminRole(role){
    state.userRole = (role === "admin") ? "admin" : "user";
    if (state.userRole !== "admin"){ teardownAdminModule(); return; }
    if (!backendReady()){ toast(L("adminNoBackend"), "error"); return; }
    loadAdminModule().then(function(m){
      if (state.userRole !== "admin") return; // đã đăng xuất trong lúc chờ import
      if (m && typeof m.initAdminRandomSearch === "function") m.initAdminRandomSearch(adminCtx());
    }).catch(function(){ toast(L("adminLoadFail"), "error"); });
  }
  function teardownAdminModule(){
    adminSearchMode = false;
    adminQueryHandler = null;
    state.adminSearchActive = false;
    if (adminModule && typeof adminModule.cleanupAdminRandomSearch === "function"){
      try { adminModule.cleanupAdminRandomSearch(); } catch (e) { /* bỏ qua, không chặn logout */ }
    }
  }
  /* Đăng nhập Telegram THẬT (Telegram Login Widget, bot @devbn_bot).
     Telegram gọi hàm này sau khi người dùng bấm nút và xác nhận trong popup.
     LƯU Ý: trang tĩnh không có server nên KHÔNG xác thực được hash mà Telegram trả về.
     Việc này chấp nhận được ở đây vì shop chỉ dùng telegram_id để đối chiếu số dư/đơn
     với bot, không dùng nó để cấp quyền nhạy cảm. Khi nào có backend thì xác thực hash ở server. */
  window.onTelegramAuth = function(user){
    if (!user || !user.id) return;
    var name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username || "Khách Telegram";
    // Giữ nguyên toàn bộ payload Telegram đã ký để Worker tự xác thực hash.
    var authParts = [];
    Object.keys(user).forEach(function(k){
      var v = user[k];
      if (v === null || v === undefined || v === "") return;
      authParts.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    });
    var loginData = authParts.join("&");
    state.tgLoginData = loginData;
    setUser({
      name: name,
      username: user.username || ("tg" + user.id),
      telegram_id: user.id,
      photo_url: user.photo_url || null,
      auth_date: user.auth_date || null,
      via: "Telegram",
      login_data: loginData
    });
    refreshWebBalance();
    closeModal($("#authModal"));
    toast("Đăng nhập Telegram thành công, chào " + name + "!");
  };
  /* 2026-11-30: TAT CA dang nhap di qua trang login.html (dung 1 cho
     dang nhap: TK/MK + Telegram) thay vi mo modal #authModal ngay tren
     index.html. Modal #authModal + form cua no van nam trong file (code
     chet, khong con cho nao mo) de khoi vo test + de don sau; Mini App
     tu dang nhap (initData) khong doi — no tu dong, khong qua login.html.
     Sau khi dang nhap xong login.html tu chuyen ve index.html. */
  function goLoginPage(){
    location.href = "login.html?manual=1";
  }
  $("#topLoginBtn").addEventListener("click", function(){
    if (state.user){
      setUser(null); state.balance = 0; refreshUserUI();
      toast("Đã đăng xuất. Hẹn gặp lại!", "info");
    } else {
      goLoginPage();
    }
  });
  function requireLogin(){
    if (state.user) return true;
    goLoginPage();
    return false;
  }

  /* Doc token web TRUOC khi khoi phuc phien Telegram: setUser(user Telegram)
     xoa token web da luu (phien Telegram thang — xem setUser), nen doc sau
     thi khong con token de khoi phuc phien web nua. */
  var bootWebToken = loadWebToken();
  /* Telegram Mini App: tự nhận diện tài khoản Telegram */
  try {
    if (window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user){
      var tgUser = Telegram.WebApp.initDataUnsafe.user;
      Telegram.WebApp.ready(); Telegram.WebApp.expand();
      state.tgInitData = Telegram.WebApp.initData || ""; // chuỗi đã ký để Worker xác thực
      setUser({
        name: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") || tgUser.username || "Khách Telegram",
        username: tgUser.username || ("tg" + tgUser.id),
        telegram_id: tgUser.id,
        photo_url: tgUser.photo_url || null,
        via:"Telegram Mini App"
      });
      refreshWebBalance();
    }
  } catch (err) { /* mở trên web thường thì bỏ qua */ }

  /* Khôi phục phiên Telegram đã đăng nhập trước đó (web thường).
     Mini App ở trên đã tự đăng nhập thì không ghi đè. */
  if (!state.user){
    var savedUser = loadSavedUser();
    if (savedUser){
      setUser(savedUser);
      refreshWebBalance();
    }
  }
  /* Khôi phục phiên tài khoản web (đã đăng nhập bằng TK/MK trước đó).
     Token lưu ở sessionStorage; /api/auth/me xác thực lại và lấy số dư thật.
     CHAY BAT KE da co user Telegram hay chua: truoc day khoi nay bi chan
     boi `if (!state.user)` nen cu co phien Telegram (Mini App tu dang
     nhap / user Telegram da luu) la token web bi bo qua — user tuong minh
     da dang nhap web nhung state.user.web van false, canWebBuy() false
     nen moi acc that deu roi ve modal bot. /me thanh cong thi phien web
     thang (setUser web xoa phien Telegram da luu, nhu thiet ke cu);
     /me that bai thi giu nguyen phien Telegram dang co. */
  if (bootWebToken){ state.webToken = bootWebToken; restoreWebSession(); }

  /* ================= BUY FLOW ================= */
  var buyTarget = null;
  /* Don mua gan nhat (de nut "Kiem tra lai" trong modal mua mo lai check). */
  var lastBuyCheck = null;
  document.addEventListener("click", function(e){
    var btn = e.target.closest("[data-buy]");
    if (!btn) return;
    /* Bao tri: nut da disabled, day la lop chan thu hai (nut con sot
       trong DOM cu / bi bat lai bang devtools) — khong mo modal mua. */
    if (MAINTENANCE.on){ toast(maintenanceMsg(), "warning"); return; }
    /* Tim acc trong kho chinh truoc, roi trong acc gian hang (seller) —
       ca hai deu mua qua openBuyModal/completeWebBuy nhu nhau. */
    var buyId = btn.getAttribute("data-buy");
    var p = PRODUCTS.filter(function(x){ return x.id === buyId; })[0]
      || SELLER_PRODUCTS.filter(function(x){ return x.id === buyId; })[0];
    if (!p || p.stock <= 0) return;
    if (!requireLogin()) return;
    buyTarget = p;
    openBuyModal(p);
  });
  function openBotBuyModal(p){
    /* Fallback: khong mua truc tiep tren web duoc (chua dang nhap web /
       backend chua san sang / san pham demo) — dan sang bot mua. */
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(p.price) + '</b></div>' +
      '<div class="shortfall">' + L("botNote") + '</div>';
    $("#buyActions").innerHTML =
      '<button class="btn btn-ghost" data-buy-cancel>Đóng</button>' +
      '<a class="btn btn-wine" href="' + BOT_LINK + '" target="_blank" rel="noopener noreferrer">Mua trong bot @devbn_bot</a>';
    openModal("#buyModal");
  }
  function canWebBuy(p){
    /* Chi mua truc tiep tren web khi: acc that co ma (api + co code),
       user dang dang nhap bang tai khoan web (co vi tren backend) va
       backend san sang. KHONG phu thuoc kind: random/info/white deu mua
       web duoc (acc trang bi khoa rieng o isWhiteLockedForUser, chay
       truoc ham nay trong openBuyModal). San pham so (kind=product,
       khong co code) va catalog mau van qua bot/demo nhu cu. */
    return !!p && p.api && !!p.code
      && state.user && state.user.web && backendReady();
  }
  function openWhiteLockedModal(p){
    /* Acc trang + user khong phai admin: chan o modal, chi co nut Dong —
       KHONG goi API, KHONG mo modal bot (mo bot la lo hong vuot khoa). */
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(p.price) + '</b></div>' +
      '<div class="shortfall">' + L(permLockedProduct(p) ? "buyNotAllowed" : "whiteOnlyAdmin") + '</div>';
    $("#buyActions").innerHTML =
      '<button class="btn btn-ghost" data-buy-cancel>Đóng</button>';
    openModal("#buyModal");
  }
  function openBuyModal(p){
    $("#buySub").textContent = p.name + " · " + CATS[p.cat].title;
    if (isWhiteLockedForUser(p) || permLockedProduct(p)){ openWhiteLockedModal(p); return; }
    if (p.api){
      if (canWebBuy(p)){ openWebBuyModal(p); return; }
      openBotBuyModal(p); return;
    }
    var body = $("#buyBody"), actions = $("#buyActions");
    var rows =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(p.price) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyBal") + '</span><b>' + fmt(state.balance) + '</b></div>';
    if (state.balance >= p.price){
      body.innerHTML = rows + '<div class="sum-row total"><span>' + L("buyAfter") + '</span><b>' + fmt(state.balance - p.price) + '</b></div>';
      actions.innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Hủy</button><button class="btn btn-wine uiv-shine-btn" data-buy-confirm>Xác nhận mua</button>';
    } else {
      var short = p.price - state.balance;
      body.innerHTML = rows +
        '<div class="shortfall">' + L("shortA") + '<b>' + fmt(p.price) + '</b>' + L("shortB") + '<b>' + fmt(state.balance) + '</b>' + L("shortC") + '<b>' + fmt(short) + '</b>' + L("shortD") + '</div>';
      actions.innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Để sau</button><button class="btn btn-wine" data-buy-topup>Nạp tiền ngay</button>';
    }
    openModal("#buyModal");
  }
  /* single-buy-voucher-v1: voucher cho mua acc le (backend da ho tro
     voucher_code o /api/shop/buy tu truoc, frontend chua co o nhap).
     Preview qua /api/vouchers/validate voi subtotal = p.price (gia da
     gom giam danh muc/user, voucher tinh sau - khop backend). Chi gui
     voucher_code khi da validate valid; sua ma sau khi ap thi huy preview. */
  var singleBuyVoucher = null; // {forCode, code, discount, total, ok, msg, busy}
  function singleVoucherTotal(p){
    return (singleBuyVoucher && singleBuyVoucher.ok && typeof singleBuyVoucher.total === "number")
      ? singleBuyVoucher.total : p.price;
  }
  function renderWebBuyModal(p){
    var v = singleBuyVoucher || { code: "", discount: 0, ok: false, msg: "", busy: false };
    var total = singleVoucherTotal(p);
    var discount = v.ok ? (Number(v.discount) || 0) : 0;
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(p.price) + '</b></div>' +
      '<div class="sum-row"><span>Mã giảm giá</span><span style="display:inline-flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">' +
        '<input id="singleVoucherInput" type="text" placeholder="Nhập mã voucher" autocomplete="off" value="' + esc(v.code || "") + '" ' +
        'style="width:150px;padding:8px 10px;border-radius:8px;border:1px solid var(--muted);background:transparent;color:inherit;font:inherit;text-transform:uppercase" />' +
        '<button type="button" class="btn btn-ghost" data-single-voucher-apply' + (v.busy ? " disabled" : "") + '>' +
        (v.busy ? "Đang kiểm tra…" : "Áp dụng") + '</button></span></div>' +
      (v.msg
        ? '<div style="font-size:13px;margin:2px 0 8px;color:' + (v.ok ? "var(--ok)" : "var(--danger)") + '">' + esc(v.msg) + '</div>'
        : "") +
      (discount > 0
        ? '<div class="sum-row"><span>Tiền giảm voucher</span><b style="color:var(--danger)">-' + fmt(discount) + '</b></div>'
        : "") +
      '<div class="sum-row total"><span>Tổng thanh toán</span><b>' + fmt(total) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyBal") + '</span><b>' + fmt(state.balance) + '</b></div>' +
      (state.balance >= total
        ? '<div class="sum-row"><span>' + L("buyAfter") + '</span><b>' + fmt(state.balance - total) + '</b></div>'
        : '<div class="shortfall">' + L("shortA") + '<b>' + fmt(total) + '</b>' + L("shortB") + '<b>' + fmt(state.balance) +
          '</b>' + L("shortC") + '<b>' + fmt(total - state.balance) + '</b>' + L("shortD") + '</div>');
    $("#buyActions").innerHTML = state.balance >= total
      ? '<button class="btn btn-ghost" data-buy-cancel>Hủy</button><button class="btn btn-wine uiv-shine-btn" data-buy-confirm>Xác nhận mua</button>'
      : '<button class="btn btn-ghost" data-buy-cancel>Để sau</button><button class="btn btn-wine" data-buy-topup>Nạp tiền ngay</button>';
    var input = $("#singleVoucherInput");
    if (input){
      input.addEventListener("input", function(){
        /* Sua ma sau khi ap: preview cu khong con dung, phai ap lai. */
        if (singleBuyVoucher && singleBuyVoucher.ok &&
            input.value.trim().toUpperCase() !== singleBuyVoucher.code){
          singleBuyVoucher.ok = false; singleBuyVoucher.discount = 0;
          singleBuyVoucher.total = null;
          singleBuyVoucher.msg = "Mã đã thay đổi, bấm Áp dụng để kiểm tra lại.";
          renderWebBuyModal(p);
          var again = $("#singleVoucherInput");
          if (again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
        }
      });
      input.addEventListener("keydown", function(e){
        if (e.key === "Enter"){ e.preventDefault(); validateSingleVoucher(p); }
      });
    }
    var applyBtn = $("[data-single-voucher-apply]");
    if (applyBtn) applyBtn.addEventListener("click", function(){ validateSingleVoucher(p); });
  }
  function validateSingleVoucher(p){
    var input = $("#singleVoucherInput");
    var code = String((input && input.value) || "").trim().toUpperCase();
    if (!code){
      singleBuyVoucher = { forCode: p.code, code: "", discount: 0, total: null, ok: false,
        msg: "Nhập mã giảm giá trước đã.", busy: false };
      renderWebBuyModal(p);
      return;
    }
    singleBuyVoucher = { forCode: p.code, code: code, discount: 0, total: null, ok: false, msg: "", busy: true };
    renderWebBuyModal(p);
    var payload = { code: code, subtotal: p.price };
    var ownerId = Number(p.owner_id != null ? p.owner_id : p.seller_id);
    if (isFinite(ownerId) && ownerId > 0) payload.owner_id = ownerId;
    backendFetch("/api/vouchers/validate", { method: "POST", body: payload })
      .then(function(d){
        if (!singleBuyVoucher || singleBuyVoucher.forCode !== p.code) return;
        /* Backend tra ok:true ca khi valid:false - phai check valid. */
        if (d && d.ok && d.valid){
          singleBuyVoucher.discount = Number(d.discount) || 0;
          singleBuyVoucher.total = (typeof d.total === "number") ? d.total
            : Math.max(0, p.price - singleBuyVoucher.discount);
          singleBuyVoucher.ok = true;
          singleBuyVoucher.msg = "Đã áp dụng mã " + code + ": giảm " + fmt(singleBuyVoucher.discount) + ".";
        } else {
          singleBuyVoucher.discount = 0; singleBuyVoucher.total = null; singleBuyVoucher.ok = false;
          singleBuyVoucher.msg = (d && (d.message || d.error)) || "Mã giảm giá không dùng được.";
        }
        singleBuyVoucher.busy = false;
        renderWebBuyModal(p);
      })
      .catch(function(err){
        if (!singleBuyVoucher || singleBuyVoucher.forCode !== p.code) return;
        singleBuyVoucher.discount = 0; singleBuyVoucher.total = null; singleBuyVoucher.ok = false;
        singleBuyVoucher.busy = false;
        singleBuyVoucher.msg = isNetworkError(err) ? L("netErr")
          : ((err && err.data && err.data.message) || (err && err.message) || "Mã giảm giá không dùng được.");
        renderWebBuyModal(p);
      });
  }
  function openWebBuyModal(p){
    /* Mua truc tiep tren web: tru vi backend, tra tk|mk ngay trong modal.
       Nhan "Xác nhận mua" se goi completeWebBuy(p). */
    singleBuyVoucher = { forCode: p.code, code: "", discount: 0, total: null, ok: false, msg: "", busy: false };
    renderWebBuyModal(p);
    openModal("#buyModal");
  }
  /* ============ CHECK-BAN SAU KHI MUA (check-loading.js) ============
     Acc CO THONG TIN (cat detail) mua xong thi tu check ban:
     probe GET /api/check/progress?code= 1 lan — co check dang chay thi mo
     modal check (poll 1s/lan); khong co check (404/loi mang) thi hien ket
     qua mua nhu cu kem ghi chu, KHONG ket o man loading.
     Acc RANDOM mua xong KHONG tu check — chi co nut "Kiem tra ban" o don
     hang (mo check thu cong, chi xem, KHONG hoan tien).
     Ket qua ban o che do mua: backend DA hoan tien + xoa acc truoc khi tra
     done/banned — frontend chi hien thi, khong tu hoan tien. */
  function renderWebBuySuccess(p, order, acc, noteHtml, showRetry){
    /* check-progress-undefined-fix-v1: backend giu tk/mk khi check pending (account=null) -> khong in undefined */
    if (!acc || !acc.username || !acc.password){
      acc = { username: "Đang kiểm tra — xem trong Đơn hàng", password: "—" };
      if (!noteHtml) noteHtml = checkNoteWarn("Acc đang được kiểm tra ngầm — thông tin đăng nhập sẽ mở trong Đơn hàng khi kiểm tra xong.");
      showRetry = true;
    }
    $("#buySub").textContent = "Mua thành công · Mã đơn " + order.code;
    $("#buyBody").innerHTML =
      (noteHtml ? noteHtml : "") +
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(order.price) + '</b></div>' +
      '<div class="sum-row total"><span>' + L("buyAfter") + '</span><b>' + fmt(order.balance) + '</b></div>' +
      '<div class="cred"><div class="cred-row"><span class="k">' + L("credUser") + '</span><code>' + esc(acc.username) + '</code><button class="copy-btn" data-copy="' + esc(acc.username) + '">Sao chép</button></div>' +
      '<div class="cred-row"><span class="k">' + L("credPass") + '</span><code>' + esc(acc.password) + '</code><button class="copy-btn" data-copy="' + esc(acc.password) + '">Sao chép</button></div></div>' +
      '<p class="buy-once">' + L("buyOneTime") + '</p>';
    $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button>' +
      (showRetry ? '<button class="btn btn-wine" data-check-retry>Kiểm tra lại</button>' : "") +
      '<button class="btn btn-wine" data-buy-orders>Xem đơn hàng</button>';
  }
  function checkNoteOk(text){
    return '<div style="background:var(--ok-soft);color:var(--ok);border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px">✓ ' + esc(text) + '</div>';
  }
  function checkNoteWarn(text){
    return '<div style="background:var(--gold-soft);color:var(--ink);border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px">' + esc(text) + '</div>';
  }
  function renderWebBuyBanned(p, order){
    /* Khong hien tk|mk: acc da bi xoa khoi he thong, tien da hoan ve vi. */
    $("#buySub").textContent = "Acc đã bị ban · Mã đơn " + order.code;
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(order.price) + '</b></div>' +
      '<div style="background:var(--danger-soft);color:var(--danger);border-radius:10px;padding:12px;font-size:13px;line-height:1.55">Acc này đã bị Garena khóa nên hệ thống đã hoàn tiền ' + fmt(order.price) + ' về ví và xóa acc khỏi kho.</div>';
    $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button><button class="btn btn-wine" data-buy-orders>Xem đơn hàng</button>';
  }
  function markOrderRefunded(code){
    state.orders.forEach(function(o){ if (o && o.code === code){ o.refunded = true; delete o.user; delete o.pass; } });
    saveWebOrders();
  }
  function refreshBalanceFromMe(){
    backendFetch("/api/auth/me").then(function(d){
      if (d && d.user && typeof d.user.balance === "number"){ state.balance = d.user.balance; refreshUserUI(); }
    }).catch(function(){ /* giu so du cu — tien hoan se ve sau khi dong bo lai */ });
  }
  function renderWebBuySkipped(p, order){
    $("#buySub").textContent = "Đang kiểm tra ngầm · Mã đơn " + order.code;
    $("#buyBody").innerHTML =
      '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(order.price) + '</b></div>' +
      checkNoteWarn("Bạn đã bỏ qua màn hình kiểm tra — hệ thống vẫn check ngầm. Nếu acc bị ban hoặc lỗi đăng nhập Garena, tiền sẽ tự hoàn về ví kèm thông báo xin lỗi; nếu acc sạch, xem thông tin đăng nhập ở mục Đơn hàng.");
    $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button><button class="btn btn-wine" data-buy-orders>Xem đơn hàng</button>';
  }
  function fetchOrderCredentials(code){
    return backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/credentials", credentialsGetOptions())
      .then(function(d){ return { username: d.username, password: d.password }; });
  }
  function startBuyCheck(p, order, acc){
    if (!window.CheckLoading){ toast("Màn kiểm tra chưa tải được, thử tải lại trang.", "error"); return; }
    /* Modal mua dang hien loader "dang xu ly" trong luc probe (nhanh). */
    $("#buySub").textContent = "Mua thành công · Mã đơn " + order.code;
    $("#buyBody").innerHTML = uivLoaderHtml("buyWebProcessing");
    $("#buyActions").innerHTML = "";
    CheckLoading.probeCheck(order.code).then(function(r){
      if (r.available){
        var skippedAcc = null;
        CheckLoading.open({
          code: order.code, mode: "buy",
          onSkip: function(){ renderWebBuySkipped(p, order); },
          onSkipCheck: function(){
            return skipSingleCheck(order.code)
              .then(function(){ return fetchOrderCredentials(order.code); })
              .then(function(a){ skippedAcc = a; })
              .catch(function(err){
                /* Backend da ghi bo qua nhung lay tk|mk loi: van dong
                   loading, khach mo trong Don hang. Loi bo qua that
                   thi nem tiep de loading tiep tuc check. */
                var waived = state.orders.some(function(o){
                  return o.code === order.code && o.checkWaived;
                });
                if (!waived){
                  toast(isNetworkError(err) ? L("netErr")
                    : ((err && err.status === 404) ? "Không bỏ qua check được, thử lại sau." : ((err && err.data && err.data.message) || "Không bỏ qua check được, thử lại sau.")), "error");
                  throw err;
                }
              });
          },
          onSkipConfirmed: function(){
            toast("Đã bỏ qua check ban. Không hoàn tiền check ban.");
            if (skippedAcc && skippedAcc.username){
              order.user = skippedAcc.username; order.pass = skippedAcc.password;
              saveWebOrders();
              renderWebBuySuccess(p, order, skippedAcc,
                checkNoteWarn("Bạn đã bỏ qua kiểm tra ban và xác nhận không hoàn tiền check ban nếu acc bị ban hoặc lỗi đăng nhập Garena."), false);
            } else {
              renderOrders(); refreshBackendOrders();
              $("#buySub").textContent = "Đã bỏ qua kiểm tra ban · Mã đơn " + order.code;
              $("#buyBody").innerHTML = checkNoteWarn("Bạn đã xác nhận không hoàn tiền check ban. Vào Đơn hàng của tôi, bấm Xem lại tài khoản để mở acc.");
              $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button><button class="btn btn-wine" data-buy-orders>Xem đơn hàng</button>';
            }
          },
          onDone: function(verdict, data){
            order.check_error_code = data && data.error_code || null;
            order.check_error_label = data && data.error_label || null;
            if (verdict === "banned" || verdict === "login_error"){
              markOrderRefunded(order.code);
              renderWebBuyBanned(p, order);
              refreshBalanceFromMe();
              toast("Xin lỗi bạn — " + checkErrorLabel(data, verdict) + ", đã hoàn tiền " + fmt(order.price) + " về ví.", "error");
            } else {
              var note = verdict === "clean"
                ? checkNoteOk("Đã kiểm tra: acc không bị ban.")
                : checkNoteWarn(checkErrorLabel(data, verdict) + " — acc vẫn giữ nguyên, chưa hoàn tiền.");
              var show = function(a){ renderWebBuySuccess(p, order, a, note, verdict !== "clean"); };
              if (acc && acc.username) show(acc);
              else fetchOrderCredentials(order.code).then(show).catch(function(){ renderWebBuySkipped(p, order); });
            }
          }
        });
      } else {
        /* Checker tat / chua co check cho don nay / loi mang: bao ro roi
           hien ket qua mua nhu cu, kem nut Kiem tra lai. */
        if (acc && acc.username) renderWebBuySuccess(p, order, acc, checkNoteWarn("Không kết nối được máy chủ check — acc vẫn hiển thị bình thường."), true);
        else fetchOrderCredentials(order.code).then(function(a){ renderWebBuySuccess(p, order, a, checkNoteWarn("Không kết nối được máy chủ check — acc vẫn hiển thị bình thường."), true); }).catch(function(){ renderWebBuySkipped(p, order); });
      }
    });
  }
  /* shop-pagination-stamp-check-v1: check ban tay chi 1 lan moi don (luu tren trinh duyet);
     bam lai thi bao ro, khong goi checker nua. Lan bat dau loi (rate limit,
     checker tat, khong tim thay don) khong tinh la da check. */
  var MANUAL_CHECKED_KEY = "anhdev_manual_checked_orders_v1";
  var manualCheckBusy = {};
  function manualCheckedCodes(){
    try { var a = JSON.parse(localStorage.getItem(MANUAL_CHECKED_KEY) || "[]");
      return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function hasManualChecked(code){ return manualCheckedCodes().indexOf(String(code)) >= 0; }
  function markManualChecked(code){
    var a = manualCheckedCodes();
    if (a.indexOf(String(code)) < 0) a.push(String(code));
    try { localStorage.setItem(MANUAL_CHECKED_KEY, JSON.stringify(a.slice(-500))); } catch (e) {}
  }
  function openManualCheck(code){
    /* Nut "Kiem tra ban" o don random: POST /api/shop/orders/<code>/check-ban
       (JWT chu don) roi mo modal o che do manual — chi xem ket qua,
       KHONG hoan tien. */
    if (hasManualChecked(code)){
      toast("Đơn này đã kiểm tra ban rồi — mỗi đơn chỉ được kiểm tra 1 lần.", "warning");
      return;
    }
    if (manualCheckBusy[code]){ toast("Đơn này đang được kiểm tra, chờ kết quả nhé.", "warning"); return; }
    if (!window.CheckLoading){ toast("Không mở được màn kiểm tra, thử tải lại trang.", "error"); return; }
    manualCheckBusy[code] = true; /* shop-pagination-stamp-check-v1 */
    CheckLoading.startManualCheck(code, state.webToken).then(function(r){
      delete manualCheckBusy[code];
      if (!r.started){
        if (r.reason === "rate_limited") toast("Bạn bấm kiểm tra quá nhiều lần. Thử lại sau 1 giờ.", "error");
        else if (r.reason === "checker_disabled") toast("Chưa cấu hình service kiểm tra ban.", "error");
        else if (r.reason === "refunded") toast("Đơn này đã được hoàn tiền.", "error");
        else if (r.reason === "not_found") toast("Không tìm thấy đơn hàng này.", "error");
        else toast("Không bắt đầu được lần kiểm tra, thử lại sau.", "error");
        return;
      }
      markManualChecked(code); /* shop-pagination-stamp-check-v1: chi danh dau khi da bat dau that */
      renderOrders();
      CheckLoading.open({ code: code, mode: "manual" });
    }).catch(function(){
      delete manualCheckBusy[code];
      toast("Không bắt đầu được lần kiểm tra, thử lại sau.", "error");
    });
  }
  function completeWebBuy(p){
    /* Nut "Xác nhận mua" da bi disable o handler click (chong double-click).
       Trong luc cho backend: hien trang thai dang xu ly, khong cho bam lai. */
    $("#buyBody").innerHTML = uivLoaderHtml("buyWebProcessing");
    $("#buyActions").innerHTML = "";
    var voucherCode = (singleBuyVoucher && singleBuyVoucher.forCode === p.code && singleBuyVoucher.ok)
      ? singleBuyVoucher.code : "";
    var idemSig = "single:" + p.code + ":" + voucherCode;
    backendFetch("/api/shop/buy", { method:"POST", body:{ code: p.code, voucher_code: voucherCode, idempotency_key: buyIdemKey(idemSig) } })
      .then(function(d){
        var order = d.order || {}, acc = d.account || {};
        state.balance = order.balance;
        markSoldCode(p.code); // acc da ban — an khoi luoi ngay, khong cho mua lai
        /* Acc gian hang vua mua: go khoi danh sach shop + ve lai luoi shop
           dang mo (neu co) de acc do khong hien nut Mua nua. */
        SELLER_PRODUCTS = SELLER_PRODUCTS.filter(function(x){ return x.code !== p.code; });
        if (sellerCurrent) renderShopAccounts();
        var orderRec = {
          code: order.code, demo: false, productName: p.name,
          price: order.price, time: nowStr(), balance: order.balance,
          user: acc ? acc.username : null, pass: acc ? acc.password : null, kind: p.cat
        };
        state.orders.unshift(orderRec);
        clearBuyIdem(idemSig); renderOrders(); refreshBackendOrders();
        saveWebOrders(); // chỉ lưu metadata đơn xuống localStorage — tk|mk chỉ giữ trong RAM (state.orders) của phiên này
        refreshUserUI(); renderProducts(); renderStockBar();
        lastBuyCheck = { p: p, order: orderRec, acc: acc };
        toast("Mua thành công! Đã trừ " + fmt(order.price) + " khỏi ví.");
        /* Acc co thong tin: tu check ban roi moi hien ket qua. Acc random:
           hien ket qua nhu cu (nut "Kiem tra ban" nam o don hang). */
        if (window.CheckLoading && CheckLoading.shouldAutoCheck(p)){
          startBuyCheck(p, orderRec, acc);
        } else if (!window.CheckLoading){
          /* Trang đang chạy index.html cũ (cache) nên chưa tải được module
             kiểm tra — báo rõ để user tải lại trang thay vì im lặng. */
          renderWebBuySuccess(p, orderRec, acc, checkNoteWarn("Màn kiểm tra chưa tải được (trang đang dùng bản cũ) — bấm Ctrl+Shift+R tải lại trang rồi bấm \"Kiểm tra lại\"."), true);
        } else {
          renderWebBuySuccess(p, orderRec, acc, null, false);
        }
      })
      .catch(function(err){
        if (buyDefinitive(err)) clearBuyIdem(idemSig);
        if (err && err.status === 503 && err.data && err.data.error === "maintenance"){
          /* Backend bat bao tri giua chung: hien banner + khoa nut Mua
             ngay, bao ro ly do trong modal (khong fallback modal bot). */
          applyMaintenance({ maintenance:true, message: err.data.message || "" });
          toast(maintenanceMsg(), "warning");
          var mBody = $("#buyBody"), mActions = $("#buyActions");
          mBody.textContent = "";
          var mNote = document.createElement("div");
          mNote.className = "shortfall";
          mNote.textContent = maintenanceMsg();
          mBody.appendChild(mNote);
          mActions.textContent = "";
          var mClose = document.createElement("button");
          mClose.className = "btn btn-ghost";
          mClose.setAttribute("data-buy-cancel", "");
          mClose.textContent = "Đóng";
          mActions.appendChild(mClose);
          return;
        }
        if (err && err.status === 409){
          /* Acc vua bi nguoi khac mua: an khoi luoi ngay, giu modal mo. */
          markSoldCode(p.code);
          toast(L("buyWebSoldOut"), "error");
          $("#buyBody").innerHTML = '<div class="shortfall">' + L("buyWebSoldOut") + '</div>';
          $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button><a class="btn btn-wine" href="' + BOT_LINK + '" target="_blank" rel="noopener noreferrer">Mua trong bot @devbn_bot</a>';
          return;
        }
        if (err && err.data && err.data.error === "insufficient_balance"){
          var d = err.data;
          var bal = (typeof d.balance === "number") ? d.balance : state.balance;
          var short = (typeof d.shortfall === "number") ? d.shortfall : (p.price - bal);
          $("#buyBody").innerHTML =
            '<div class="sum-row"><span>' + L("buyProd") + '</span><b>' + esc(p.name) + '</b></div>' +
            '<div class="sum-row"><span>' + L("buyPrice") + '</span><b>' + fmt(p.price) + '</b></div>' +
            '<div class="sum-row"><span>' + L("buyBal") + '</span><b>' + fmt(bal) + '</b></div>' +
            '<div class="shortfall">' + L("shortA") + '<b>' + fmt(p.price) + '</b>' + L("shortB") + '<b>' + fmt(bal) + '</b>' + L("shortC") + '<b>' + fmt(short) + '</b>' + L("shortD") + '</div>';
          $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Để sau</button><button class="btn btn-wine" data-buy-topup>Nạp tiền ngay</button>';
          toast(L("shortA") + fmt(p.price) + L("shortB") + fmt(bal) + L("shortC") + fmt(short) + L("shortD"), "error");
          return;
        }
        if (!err || !err.status || err.status >= 500 || err.status === 429){
          toast("Chưa rõ kết quả mua — kiểm tra Đơn hàng trước khi mua lại để tránh trừ tiền hai lần.", "error");
          if (typeof refreshBackendOrders === "function") refreshBackendOrders();
          if (typeof refreshWebBalance === "function") refreshWebBalance();
          return;
        }
        toast(L("buyWebFail"), "error");
        openBotBuyModal(p);
      });
  }
  $("#buyModal").addEventListener("click", function(e){
    if (e.target.closest("[data-buy-cancel]")) closeModal($("#buyModal"));
    if (e.target.closest("[data-buy-topup]")){ closeModal($("#buyModal")); showView("topup"); }
    var cr = e.target.closest("[data-check-retry]");
    if (cr && lastBuyCheck){ startBuyCheck(lastBuyCheck.p, lastBuyCheck.order, lastBuyCheck.acc); return; }
    var cb = e.target.closest("[data-buy-confirm]");
    if (cb && buyTarget){
      if (MAINTENANCE.on){ toast(maintenanceMsg(), "warning"); return; }
      if (cb.disabled) return;
      /* Phong khi nut Mua trang con sot lai sau khi doi phien (vd luoi
         chua ve lai kip): chan o day luon, khong goi API mua. */
      if (isWhiteLockedForUser(buyTarget) || permLockedProduct(buyTarget)){
        toast(L(permLockedProduct(buyTarget) ? "buyNotAllowed" : "whiteOnlyAdmin"), "error");
        openWhiteLockedModal(buyTarget);
        return;
      }
      /* Da nhap ma nhung chua ap dung / ma sai: dung mua gia goc im lang. */
      var svInput = $("#singleVoucherInput");
      if (canWebBuy(buyTarget) && svInput && svInput.value.trim() &&
          !(singleBuyVoucher && singleBuyVoucher.forCode === buyTarget.code && singleBuyVoucher.ok &&
            singleBuyVoucher.code === svInput.value.trim().toUpperCase())){
        toast("Bấm Áp dụng để kiểm tra mã giảm giá trước khi mua.", "warning");
        return;
      }
      cb.disabled = true;
      if (canWebBuy(buyTarget)) completeWebBuy(buyTarget);
      else completePurchase(buyTarget);
    }
  });
  function completePurchase(p){
    state.balance -= p.price;
    p.stock -= 1;
    var order = {
      code: randCode("AD"),
      demo: true, // mua thử bằng số dư demo trên trình duyệt — KHÔNG phải giao dịch thật qua bot
      productName: p.name,
      price: p.price,
      time: nowStr(),
      user: "acc" + Math.random().toString(36).slice(2,10),
      pass: Math.random().toString(36).slice(2,8) + Math.floor(Math.random()*90+10)
    };
    state.orders.unshift(order);
    refreshUserUI(); renderProducts(); renderStockBar();
    $("#buySub").textContent = "Mua thành công · Mã đơn " + order.code;
    $("#buyBody").innerHTML =
      '<div class="cred"><div class="cred-row"><span class="k">' + L("credUser") + '</span><code>' + esc(order.user) + '</code><button class="copy-btn" data-copy="' + esc(order.user) + '">Copy</button></div>' +
      '<div class="cred-row"><span class="k">' + L("credPass") + '</span><code>' + esc(order.pass) + '</code><button class="copy-btn" data-copy="' + esc(order.pass) + '">Copy</button></div></div>' +
      '<p style="font-size:13px;color:var(--muted);margin:12px 0 0">' + L("credNote") + '</p>';
    $("#buyActions").innerHTML = '<button class="btn btn-ghost" data-buy-cancel>Đóng</button><button class="btn btn-wine" data-buy-orders>Xem đơn hàng</button>';
    toast("Mua thành công! Đã trừ " + fmt(p.price) + " khỏi ví.");
  }
  $("#buyModal").addEventListener("click", function(e){
    if (e.target.closest("[data-buy-orders]")){ closeModal($("#buyModal")); showView("orders"); }
  });
  document.addEventListener("click", function(e){
    var c = e.target.closest("[data-copy]");
    if (!c) return;
    var text = c.getAttribute("data-copy");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function(){ toast("Đã copy: " + text); });
    else toast(text);
  });

  /* ================= ORDERS / INVOICES / ACCOUNT ================= */
  /* Eye-toggle Lịch sử mua hàng (Part 3): tk/mk mặc định che bằng ••••••••,
     bấm mắt thì hiện tk/mk của đơn đó, bấm lại thì ẩn. Giá trị thật chỉ đọc
     từ nút Copy (data-copy) đã có sẵn của đơn đó — không lưu thêm, không log. */
  var EYE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><line x1="4" y1="4" x2="20" y2="20"/></svg>';
  var CRED_MASK = "••••••••";

  /* ===== DON COMBO: 1 the gom nhieu acc, bam mo chi tiet tung acc =====
     Khong can nut "Xem lai tai khoan" rieng cho tung acc combo: bam
     "Xem chi tiet combo" -> GET /api/shop/combo-orders/<group>/accounts
     tra ma + trang thai + tk|mk (acc dang check/da hoan tien thi khoa).
     Acc con pending thi tu tai lai moi 5s khi dang mo. Tk|mk chi giu
     trong RAM (comboDetailCache), khong ghi localStorage. */
  var comboDetailOpen = {};   // group -> true khi dang mo
  var comboDetailCache = {};  // group -> accounts[] (RAM only)
  var comboDetailTimers = {}; // group -> interval id
  function comboAccStatus(a){
    if (a.status === "refunded") return { t: "Đơn cũ đã hoàn tiền", c: "var(--danger)" };
    if (a.check_status === "pending") return { t: "⏳ Đang kiểm tra ban…", c: "var(--muted)" };
    if (a.check_status === "skipped") return { t: "Đã bỏ qua kiểm tra ban (không hoàn tiền)", c: "var(--muted)" };
    if (a.check_status === "clean") return { t: "✓ Đã kiểm tra: sạch", c: "var(--ok)" };
    if (a.check_status === "banned" || a.check_status === "login_error")
      return { t: "✕ " + checkErrorLabel(a, a.check_status), c: "var(--danger)" };
    if (a.check_status === "error" || a.check_status === "unknown")
      return { t: checkErrorLabel(a, a.check_status), c: "var(--muted)" };
    return { t: "Đã bàn giao", c: "var(--ok)" };
  }
  function comboDetailHtml(group){
    var accs = comboDetailCache[group];
    if (!accs) return '<div class="cred"><div class="cred-row"><span style="font-size:13px">⏳ Đang tải chi tiết combo…</span></div></div>';
    if (!accs.length) return '<div class="cred"><div class="cred-row"><span style="font-size:13px">Combo này chưa có acc nào.</span></div></div>';
    return '<div class="cred" style="max-height:420px;overflow:auto">' + accs.map(function(a){
      var st = comboAccStatus(a);
      var cred = (a.username && a.password)
        ? '<div class="cred-row"><span class="k">' + L("credUser") + '</span><code>' + esc(a.username) + '</code><button class="copy-btn" data-copy="' + esc(a.username) + '">Copy</button></div>' +
          '<div class="cred-row"><span class="k">' + L("credPass") + '</span><code>' + esc(a.password) + '</code><button class="copy-btn" data-copy="' + esc(a.password) + '">Copy</button></div>'
        : '<div class="cred-row"><span style="font-size:13px;color:var(--muted)">' +
          (a.status === "refunded" ? "Đơn cũ đã hoàn tiền."
            : "Tài khoản + mật khẩu mở khi kiểm tra xong (combo không hoàn tiền vì ban/lỗi login).") + '</span></div>';
      return '<div style="padding:8px 0;border-bottom:1px solid var(--line)">' +
        '<div class="cred-row"><span class="k">Mã acc</span><code>' + esc(a.code) + '</code>' +
        '<span style="margin-left:auto;font-size:13px;color:' + st.c + '">' + st.t + '</span></div>' + cred + '</div>';
    }).join("") + '</div>';
  }
  var comboDetailInflight = {};
  function fetchComboDetail(group, tries, attempt){
    if (comboDetailInflight[group]) return;
    comboDetailInflight[group] = true;
    backendFetch("/api/shop/combo-orders/" + encodeURIComponent(group) + "/accounts", { timeoutMs: ORDERS_GET_TIMEOUT_MS })
      .then(function(d){
        comboDetailInflight[group] = false;
        var accs = (d && d.accounts) || [];
        comboDetailCache[group] = accs;
        accs.forEach(function(a){
          state.orders.forEach(function(o){
            if (o.code === a.code){ o.checkStatus = a.check_status; o.check_error_code = a.check_error_code || null; o.check_error_label = a.check_error_label || null; o.refunded = a.status === "refunded"; }
          });
        });
        renderOrders();
        var pending = accs.some(function(a){ return a.locked && a.check_status === "pending"; });
        if (pending && comboDetailOpen[group] && (tries || 0) < 180){
          comboDetailTimers[group] = setTimeout(function(){ fetchComboDetail(group, (tries || 0) + 1); }, 5000);
        }
      })
      .catch(function(err){
        comboDetailInflight[group] = false;
        var a = attempt || 0;
        var retryable = isNetworkError(err) || (err && (err.status === 429 || err.status >= 500));
        if (retryable && comboDetailOpen[group] && a < 2){
          comboDetailTimers[group] = setTimeout(function(){ fetchComboDetail(group, tries, a + 1); }, 1000 * Math.pow(2, a));
          return;
        }
        toast(isNetworkError(err) ? L("netErr") : ((err && err.status === 404) ? "Không tải được chi tiết combo, thử lại sau." : ((err && err.data && err.data.message) || "Không tải được chi tiết combo, thử lại sau.")), "error");
        comboDetailOpen[group] = false;
        renderOrders();
      });
  }
  function bindComboDetail(box){
    $$("[data-combo-detail]", box).forEach(function(btn){
      btn.addEventListener("click", function(){
        var group = btn.getAttribute("data-combo-detail");
        if (!group) return;
        if (comboDetailOpen[group]){
          comboDetailOpen[group] = false;
          if (comboDetailTimers[group]) clearTimeout(comboDetailTimers[group]);
          renderOrders();
          return;
        }
        comboDetailOpen[group] = true;
        renderOrders();
        fetchComboDetail(group, 0);
      });
    });
  }
  function comboOrderHtml(item){
    var list = item.orders;
    var total = list.reduce(function(x, o){ return x + (o.price || 0); }, 0);
    var pend = list.filter(function(o){ return o.checkStatus === "pending" && !o.refunded; }).length;
    var ref = list.filter(function(o){ return o.refunded; }).length;
    var open = !!comboDetailOpen[item.group];
    var badge = pend ? '<span class="badge pend">⏳ Đang kiểm tra ' + (list.length - pend) + '/' + list.length + ' acc</span>'
      : '<span class="badge">Đã bàn giao · ' + list.length + ' acc</span>';
    return '<div class="order"><div class="order-top"><b>' + esc(item.name) + '</b>' + badge + '</div>' +
      '<div class="meta">Combo ' + list.length + ' acc · ' + esc(list[0].time) + ' · ' + fmt(total) + '</div>' +
      '<div class="cred-row" style="margin-top:8px"><button type="button" class="btn btn-ghost" data-combo-detail="' + esc(item.group) + '">' +
      (open ? "Thu gọn" : "Xem chi tiết combo (" + list.length + " acc)") + '</button>' +
      (pend ? '<button type="button" class="btn btn-ghost" data-skip-check="' + esc(item.group) + '" style="margin-left:8px">Bỏ qua check</button>' : "") +
      '</div>' +
      (open ? comboDetailHtml(item.group) : "") + '</div>';
  }
  function orderDisplayItems(){
    var items = [], byGroup = {};
    state.orders.forEach(function(o, i){
      if (o.comboGroup && !o.demo){
        var it = byGroup[o.comboGroup];
        if (!it){
          it = { combo: true, group: o.comboGroup, name: o.comboName || o.productName || "Combo acc", orders: [] };
          byGroup[o.comboGroup] = it; items.push(it);
        }
        it.orders.push(o);
      } else items.push({ combo: false, order: o, index: i });
    });
    return items;
  }
  function renderOrders(){
    var box = $("#ordersList");
    if (!box) return;
    if (!state.user && state.authRestoring){
      box.innerHTML = '<div class="empty-box"><b>Đang khôi phục phiên đăng nhập…</b></div>';
      return;
    }
    if (!state.user){
      box.innerHTML = '<div class="empty-box"><b>' + L("guest") + '</b>' + L("ordLoginS") + '<br /><br /><button class="btn btn-wine" id="ordersLogin">' + L("ordLoginB") + '</button></div>';
      var b = $("#ordersLogin"); if (b) b.addEventListener("click", function(){ goLoginPage(); });
      return;
    }
    if (!state.orders.length){
      box.innerHTML = '<div class="empty-box"><b>' + L("ordEmptyT") + '</b>' + L("ordEmptyS") + '</div>';
      return;
    }
    function singleOrderHtml(o, i){
      var cred, eyeBtn = "", checkBtn = "";
      if (o.refunded){
        /* Don bi ban: backend da hoan tien + xoa acc — khong hien tk|mk,
           khong co nut mat / xem lai / kiem tra ban nua. */
        cred = '<div class="cred"><div class="cred-row"><span class="k">Hoàn tiền</span><span style="font-size:13px">AnhDev Store xin lỗi bạn: ' + esc(checkErrorLabel(o, o.checkStatus) || "acc không dùng được") + ' — hệ thống đã hoàn tiền về ví và xóa acc khỏi kho.</span></div></div>';
      } else if (o.user && o.pass){
        cred = '<div class="cred"><div class="cred-row"><span class="k">' + L("credUser") + '</span><code class="cred-val">' + CRED_MASK + '</code><button class="copy-btn" data-copy="' + esc(o.user) + '">Copy</button></div>' +
          '<div class="cred-row"><span class="k">' + L("credPass") + '</span><code class="cred-val">' + CRED_MASK + '</code><button class="copy-btn" data-copy="' + esc(o.pass) + '">Copy</button></div></div>';
        eyeBtn = '<button type="button" class="ord-eye-btn" data-eye="' + i + '" aria-pressed="false" aria-label="' + esc(L("eyeShow")) + '" title="' + esc(L("eyeShow")) + '" style="margin-left:auto;background:transparent;border:1px solid var(--line);color:var(--muted);border-radius:8px;width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none">' + EYE_SVG + '</button>';
      } else {
        /* Don khong co tk|mk local (mua o trinh duyet/may khac): giu nhan
           "da hien thi 1 lan" + them nut Xem lai tai khoan — goi
           GET /api/shop/orders/<code>/credentials (JWT, chi chu don). */
        cred = '<div class="cred"><div class="cred-row"><span class="k">' + L("ordRecv") + '</span><span style="font-size:13px">' +
          (o.checkStatus === "pending" ? "⏳ Đang kiểm tra ban — acc sạch mới mở tài khoản + mật khẩu."
            : o.checkStatus === "clean" ? "✓ Đã kiểm tra: acc không bị ban."
            : o.checkWaived ? "Đã bỏ qua kiểm tra ban (không hoàn tiền) — bấm Xem lại tài khoản để mở acc."
            : o.checkStatus === "error" || o.checkStatus === "unknown" ? checkErrorLabel(o, o.checkStatus) + " — bấm Xem lại tài khoản để thử mở acc, hoặc Không check để mở ngay."
            : L("ordRecvOnce")) + '</span></div>' +
          '<div class="cred-row" style="margin-top:8px"><button type="button" class="btn btn-ghost ord-reveal-btn" data-reveal="' + esc(o.code) + '" data-idx="' + i + '">' + L("ordReveal") + '</button>' +
          (!o.demo && !o.comboGroup && !o.checkWaived &&
            (o.checkStatus === "pending" || o.checkStatus === "error" || o.checkStatus === "unknown")
            ? '<button type="button" class="btn btn-ghost" data-single-skip="' + esc(o.code) + '" style="margin-left:8px">Không check</button>' : "") +
          '</div></div>';
      }
      if (!o.demo && !o.refunded && !o.comboGroup && !o.checkWaived &&
          (o.checkStatus === "pending" || o.checkStatus === "error" || o.checkStatus === "unknown") &&
          o.user && o.pass){
        checkBtn = '<button type="button" class="btn btn-ghost" data-single-skip="' + esc(o.code) + '" style="margin-left:8px">Không check</button>';
      } else if (!o.demo && !o.refunded && (o.kind === "random-tele" || o.kind === "random-lq")){
        /* Don acc random: nut kiem tra ban thu cong — chi xem ket qua,
           KHONG hoan tien (xem openManualCheck). Don demo / don info /
           don da hoan tien thi khong co nut nay. */
        checkBtn = '<button type="button" class="btn btn-ghost ord-check-btn' +
          (hasManualChecked(o.code) ? ' is-checked' : '') + '" data-check-ban="' + esc(o.code) +
          '" style="margin-left:8px">' + (hasManualChecked(o.code) ? 'Đã kiểm tra ban' : 'Kiểm tra ban') + '</button>'; /* shop-pagination-stamp-check-v1 */
      }
      return '<div class="order"><div class="order-top"><b>' + esc(o.productName) + '</b>' + (o.demo ? '<span class="badge pend">Demo</span>' : '') + (o.refunded ? '<span class="badge">Đã hoàn tiền</span>' : '<span class="badge">Đã bàn giao</span>') + eyeBtn + checkBtn + '</div>' +
        '<div class="meta">Mã đơn ' + esc(o.code) + ' · ' + esc(o.time) + ' · ' + fmt(o.price) + '</div>' + cred + '</div>';
    }
    box.innerHTML = orderDisplayItems().map(function(it){
      return it.combo ? comboOrderHtml(it) : singleOrderHtml(it.order, it.index);
    }).join("");
    bindComboDetail(box);
    /* Gắn eye-toggle cho từng đơn: bấm mắt đổi textContent của 2 ô tk/mk
       trong chính đơn đó (hiện = đọc data-copy của nút Copy kề bên). */
    $$(".ord-eye-btn", box).forEach(function(btn){
      btn.addEventListener("click", function(){
        var order = btn.closest(".order"); if (!order) return;
        var shown = btn.getAttribute("aria-pressed") === "true";
        $$(".cred-row", order).forEach(function(row){
          var code = row.querySelector(".cred-val");
          var copy = row.querySelector(".copy-btn");
          if (code && copy) code.textContent = shown ? CRED_MASK : copy.getAttribute("data-copy");
        });
        btn.setAttribute("aria-pressed", shown ? "false" : "true");
        btn.setAttribute("aria-label", shown ? L("eyeShow") : L("eyeHide"));
        btn.title = shown ? L("eyeShow") : L("eyeHide");
        btn.innerHTML = shown ? EYE_SVG : EYE_OFF_SVG;
      });
    });
    /* Nut "Kiem tra ban" o don acc random: mo check thu cong (chi xem). */
    $$(".ord-check-btn", box).forEach(function(btn){
      btn.addEventListener("click", function(){
        var code = btn.getAttribute("data-check-ban");
        if (code) openManualCheck(code);
      });
    });
    /* Xem lai tk|mk cho don khong co ban local: GET /api/shop/orders/<code>/
       credentials (JWT, chi chu don) -> luu tk|mk vao state.orders (CHỈ
       TRONG RAM, không ghi localStorage) roi render lai de hien dang che +
       nut mat nhu don mua trong phien. saveWebOrders() chỉ lưu metadata
       nên lần tải lại trang sau vẫn phải bấm Xem lại để gọi API lấy lại.
       Khoa nut trong luc goi de khong goi trung 2 lan; loi thi toast +
       giu nguyen fallback. */
    $$(".ord-reveal-btn", box).forEach(function(btn){
      btn.addEventListener("click", function(){
        if (btn.disabled) return;
        var code = btn.getAttribute("data-reveal");
        var idx = parseInt(btn.getAttribute("data-idx"), 10);
        var o = state.orders[idx];
        if (!code || !o || o.code !== code) return;
        abortLiveStock();
        btn.disabled = true;
        btn.textContent = L("ordRevealLoading");
        backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/credentials", credentialsGetOptions())
          .then(function(d){
            var acc = (d && d.account) || d;
            if (!acc || !acc.username || !acc.password) throw new Error("bad credentials response");
            o.user = acc.username; o.pass = acc.password;
            saveWebOrders();
            renderOrders();
          })
          .catch(function(err){
            var data = (err && err.data) || {};
            if (data.error === "check_pending" && window.CheckLoading){
              /* Acc dang check: mo man loading check tung acc, xong sach
                 thi tu mo tk|mk, ban thi bao hoan tien. */
              toast("Acc đang được kiểm tra, chờ kết quả nhé.", "warning");
              CheckLoading.open({ code: code, mode: "buy",
                onSkipCheck: function(){
                  return skipSingleCheck(code).catch(function(err){
                    toast(isNetworkError(err) ? L("netErr")
                      : ((err && err.status === 404) ? "Không bỏ qua check được, thử lại sau." : ((err && err.data && err.data.message) || "Không bỏ qua check được, thử lại sau.")), "error");
                    throw err;
                  });
                },
                onSkipConfirmed: function(){
                  toast("Đã bỏ qua check ban. Không hoàn tiền check ban.");
                  backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/credentials", credentialsGetOptions())
                    .then(function(d){ var acc = (d && d.account) || d; o.user = acc.username; o.pass = acc.password; saveWebOrders(); renderOrders(); })
                    .catch(function(){ renderOrders(); refreshBackendOrders(); });
                },
                onDone: function(verdict){
                if (verdict === "clean"){
                  backendFetch("/api/shop/orders/" + encodeURIComponent(code) + "/credentials", credentialsGetOptions())
                    .then(function(d){ var acc = (d && d.account) || d; o.user = acc.username; o.pass = acc.password; o.checkStatus = "clean"; saveWebOrders(); renderOrders(); })
                    .catch(function(){ refreshBackendOrders(); renderOrders(); });
                } else { refreshBackendOrders(); renderOrders(); }
              }, onSkip: function(){ refreshBackendOrders(); renderOrders(); } });
              renderOrders();
              return;
            }
            toast(isNetworkError(err) ? L("netErr") : ((err && err.status === 404) ? L("ordRevealFail") : (data.message || L("ordRevealFail"))), "error");
            if (data.error === "order_refunded") refreshBackendOrders();
            renderOrders(); /* khoi phuc nut Xem lai + fallback */
          });
      });
    });
  }
  function invoiceBadge(iv){
    if (iv.status === "pending") return '<span class="badge pend">Chờ xử lý</span>';
    if (iv.status === "wrong_amount") return '<span class="badge pend">Sai mệnh giá</span>';
    if (iv.status === "expired") return '<span class="badge fail">Giao dịch thất bại · Hết hạn</span>';
    if (iv.status === "failed") return '<span class="badge fail">Giao dịch thất bại</span>';
    if (iv.status === "cancelled") return '<span class="badge fail">Đã huỷ</span>';
    return '<span class="badge">Thành công</span>';
  }
  /* The hoa don cho GON o dau view Hoa don (#pendInvCard, HTML tinh trong
     index.html): ma hoa don + so tien + nut "Thanh toan ngay" dan sang view
     payment co QR (qua handler [data-pay-invoice] san co). KHONG nhung khung
     QR vao view Hoa don. An khi khong co hoa don cho. */
  function renderPendInvCard(){
    sweepExpiredDeposits();
    var card = $("#pendInvCard");
    if (!card) return;
    var pending = state.invoices.filter(function(iv){
      return iv.status === "pending" && iv.method && iv.method.indexOf("Ngân Hàng") === 0;
    })[0] || state.invoices.filter(function(iv){ return iv.status === "pending"; })[0];
    if (!pending){ card.hidden = true; return; }
    $("#pendInvCode").textContent = pending.code;
    $("#pendInvAmt").textContent = fmt(pending.amount);
    var btn = $("#pendInvPayBtn");
    if (btn) btn.setAttribute("data-pay-invoice", pending.code);
    card.hidden = false;
  }
  function renderInvoices(){
    sweepExpiredDeposits();
    renderPendInvCard();
    var box = $("#invoicesList");
    if (!state.invoices.length){
      box.innerHTML = '<div class="empty-box"><b>' + L("invEmptyT") + '</b>' + L("invEmptyS") + '</div>';
      return;
    }
    box.innerHTML = state.invoices.map(function(iv){
      var amountHtml = (iv.status === "success" || iv.status === "wrong_amount")
        ? '<b>+' + fmt(iv.credited != null ? iv.credited : iv.amount) + '</b>'
        : '<b>' + fmt(iv.amount) + '</b>';
      var detail = iv.detail ? '<div class="meta">' + esc(iv.detail) + '</div>' : '';
      var payBtn = iv.status === "pending" && iv.method.indexOf("Ngân Hàng") === 0
        ? '<div style="margin-top:11px"><button class="btn btn-wine" data-pay-invoice="' + esc(iv.code) + '" style="padding:7px 15px;min-height:38px;font-size:13px">' + L("payInvoiceBtn") + ' · ' + esc(iv.code) + '</button></div>'
        : '';
      return '<div class="order"><div class="order-top">' + amountHtml + invoiceBadge(iv) + '</div>' +
        '<div class="meta">Mã nạp ' + esc(iv.code) + ' · ' + esc(iv.method) + ' · ' + esc(iv.time) + '</div>' + detail + payBtn + '</div>';
    }).join("");
  }
  function renderAccount(){
    var box = $("#accountBody");
    if (!state.user){
      box.innerHTML = '<div class="empty-box"><b>' + L("guest") + '</b>' + L("accLoginS") + '<br /><br /><button class="btn btn-wine" id="accLogin">' + L("accLoginB") + '</button></div>';
      var b = $("#accLogin"); if (b) b.addEventListener("click", function(){ goLoginPage(); });
      return;
    }
    box.innerHTML =
      '<div class="sum-row"><span>' + L("accName") + '</span><b>' + esc(state.user.name) + '</b></div>' +
      '<div class="sum-row"><span>' + L("accUser") + '</span><b>' + esc(state.user.username) + '</b></div>' +
      '<div class="sum-row"><span>' + L("accVia") + '</span><b>' + esc(state.user.via) + '</b></div>' +
      '<div class="sum-row"><span>' + L("accBal") + '</span><b>' + fmt(state.balance) +
        (BALANCE.synced
          ? ' <span style="font-size:11px;color:var(--ok)">' + (BALANCE.web ? L("accSyncedWeb") : L("accSynced")) +
            (state.coins > 0 ? ' · ' + Number(state.coins).toLocaleString("vi-VN") + ' xu' : '') + '</span>'
          : ' <span style="font-size:11px;color:var(--danger)">' + L("accUnsync") + '</span>') + '</b></div>' +
      '<div class="sum-row"><span>' + L("accOrders") + '</span><b>' + state.orders.length + L("ordUnit") + '</b></div>' +
      '<div class="modal-actions"><button class="btn btn-ghost" id="accTopup">' + L("accTopup") + '</button><a class="btn btn-ghost" id="accSeller" href="seller.html">' + (state.user.role === "seller" ? "Quản lý gian hàng" : "Đăng ký bán hàng") + '</a><button class="btn btn-wine" id="accLogout">' + L("logout") + '</button></div>' +
      '<p style="font-size:12.5px;color:var(--muted);margin-top:14px">' + ((state.user.web && !state.user.telegram_id) ? L("accNoteWeb") : L("accNote")) + '</p>' +
      '<div id="referralBox"></div>';
    loadReferral();
    $("#accTopup").addEventListener("click", function(){ showView("topup"); });
    $("#accLogout").addEventListener("click", function(){ setUser(null); state.balance = 0; refreshUserUI(); toast("Đã đăng xuất.", "info"); showView("home"); });
  }

  /* ĐƠN MUA ACC — cache metadata ở localStorage + đồng bộ từ backend.
     NGUYÊN NHÂN GỐC CỦA BUG "lịch sử không lưu được gì": state.orders trước
     đây chỉ được thêm trong bộ nhớ khi mua ngay trong phiên (completeWebBuy /
     completePurchase) — app KHÔNG BAO GIỜ gọi GET /api/shop/orders và KHÔNG
     lưu đơn xuống localStorage. Tải lại trang là state.orders = [] nên
     renderOrders() hiện "Chưa có đơn hàng nào" dù backend đã lưu đơn trong
     shop_orders. Sửa: (a) loadWebOrders() khôi phục metadata đơn web đã mua
     từ localStorage theo từng tài khoản web; (b) refreshBackendOrders() lấy
     đơn thật từ GET /api/shop/orders rồi gộp (đơn local có tk|mk trong RAM
     thắng khi trùng mã); (c) completeWebBuy() lưu metadata đơn mới xuống
     localStorage ngay sau khi mua.
     BẢO MẬT (P1): tk|mk CHỈ nằm trong RAM của phiên mua (state.orders) —
     KHÔNG BAO GIỜ ghi xuống localStorage. localStorage chỉ giữ metadata
     không nhạy cảm {code, productId, productName, price, time, cat} để
     Lịch sử còn hiện sau khi tải lại trang; muốn xem lại tk|mk thì bấm
     "Xem lại tài khoản" để gọi GET /api/shop/orders/<code>/credentials.
     loadWebOrders() tự chữa dữ liệu cũ: gặp bản lưu cũ còn user/pass thì
     xoá các trường đó rồi lưu lại bản sạch; JSON hỏng thì về danh sách
     rỗng, không throw. Đăng xuất thì xoá đơn khỏi bộ nhớ. */
  var WEB_ORDERS_KEY_PREFIX = "anhdev_web_orders_";
  function webOrdersKey(){
    var u = state.user;
    return (u && u.web && u.username) ? WEB_ORDERS_KEY_PREFIX + u.username : null;
  }
  function sanitizeWebOrder(o){
    /* Allowlist metadata đơn — mọi trường khác (user/pass/password/...) đều
       bị vứt, kể cả khi object đầu vào là bản lưu cũ còn dính tk|mk. */
    if (!o || typeof o !== "object" || !o.code) return null;
    var clean = { code: String(o.code) };
    if (o.productId != null) clean.productId = o.productId;
    clean.productName = o.productName || productNameForCode(o.code);
    clean.price = (typeof o.price === "number") ? o.price : 0;
    clean.time = o.time || "";
    if (o.cat) clean.cat = o.cat;
    if (o.comboGroup) clean.comboGroup = String(o.comboGroup);
    if (o.comboName) clean.comboName = String(o.comboName);
    if (typeof o.ts === "number") clean.ts = o.ts;
    return clean;
  }
  function loadWebOrders(){
    var key = webOrdersKey();
    if (!key) return;
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { state.orders = []; return; }
    if (!raw){ state.orders = []; return; }
    var list;
    try { list = JSON.parse(raw); } catch (e) {
      state.orders = [];
      try { localStorage.removeItem(key); } catch (e2) { /* bỏ qua */ }
      return;
    }
    if (!Array.isArray(list)){
      state.orders = [];
      try { localStorage.removeItem(key); } catch (e) { /* bỏ qua */ }
      return;
    }
    var cleaned = [];
    var dirty = false;
    list.forEach(function(x){
      if (!x || typeof x !== "object" || !x.code || x.demo) return;
      if (x.user != null || x.pass != null || x.password != null) dirty = true;
      var c = sanitizeWebOrder(x);
      if (c) cleaned.push(c);
    });
    if (dirty || cleaned.length !== list.length){
      /* Bản lưu cũ còn tk|mk (hoặc có mục rác/demo): ghi đè bằng bản sạch
         chỉ còn metadata, để lần sau không còn gì nhạy cảm trong kho. */
      try { localStorage.setItem(key, JSON.stringify(cleaned.slice(0, 50))); } catch (e) { /* bỏ qua */ }
    }
    state.orders = cleaned.slice(0, 50);
  }
  function saveWebOrders(){
    var key = webOrdersKey();
    if (!key) return;
    try {
      var metas = [];
      state.orders.forEach(function(x){
        if (!x || !x.code || x.demo) return;
        var c = sanitizeWebOrder(x);
        if (c) metas.push(c);
      });
      localStorage.setItem(key, JSON.stringify(metas.slice(0, 50)));
    } catch (e) { /* trình duyệt chặn localStorage */ }
  }
  function productNameForCode(code){
    var found = null;
    (PRODUCTS || []).forEach(function(p){ if (p && p.code === code) found = p; });
    return found ? found.name : ("Acc " + code);
  }
  function fmtOrderTime(ts){
    /* created_at backend là "YYYY-MM-DD HH:MM:SS" (giờ UTC của SQLite) —
       đổi sang giờ máy người dùng, cùng dạng với nowStr(). */
    if (!ts) return "";
    var m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return String(ts);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)));
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }) + " · " + d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }); /* server-time-vn-v1 */
  }
  /* Đồng bộ ĐƠN MUA ACC từ backend (GET /api/shop/orders — đơn thật đã lưu
     trong shop_orders). Chỉ chạy cho tài khoản web; đơn backend thắng khi
     trùng mã, trừ đơn local đã có tk|mk trong RAM (giữ lại để hiện trong
     Lịch sử). Đơn local sau khi tải lại trang chỉ còn metadata nên sẽ
     nhận bản backend (không tk|mk) và hiện nút "Xem lại tài khoản". */
  function refreshBackendOrders(){
    if (!state.user || !state.user.web || !backendReady()) return;
    backendFetch("/api/shop/orders", ordersGetOptions())
      .then(function(d){
        var list = d && d.orders;
        if (!Array.isArray(list)) return;
        var byCode = {};
        state.orders.forEach(function(o){ if (o && o.code) byCode[o.code] = o; });
        var merged = [];
        var changed = false;
        list.forEach(function(bo){
          if (!bo || !bo.code) return;
          var local = byCode[bo.code];
          if (local && local.user && local.pass){
            if (local.checkStatus !== (bo.check_status || local.checkStatus)
                || local.refunded !== (bo.status === "refunded")) changed = true;
            local.checkStatus = bo.check_status || local.checkStatus;
            local.check_error_code = bo.check_error_code || null;
            local.check_error_label = bo.check_error_label || null;
            local.checkWaived = !!bo.check_waived;
            local.refunded = bo.status === "refunded";
            if (bo.combo_group) local.comboGroup = bo.combo_group;
            if (bo.combo_name) local.comboName = bo.combo_name;
            merged.push(local); // giữ tk|mk đã mua trong phiên này (chỉ trong RAM)
          } else {
            merged.push({
              code: bo.code, demo: false,
              productName: productNameForCode(bo.code),
              price: (typeof bo.price === "number") ? bo.price : 0,
              time: fmtOrderTime(bo.created_at),
              status: bo.status || "delivered",
              checkStatus: bo.check_status || null,
              check_error_code: bo.check_error_code || null,
              check_error_label: bo.check_error_label || null,
              checkWaived: !!bo.check_waived,
              refunded: bo.status === "refunded",
              comboGroup: bo.combo_group || null,
              comboName: bo.combo_name || null
            });
            changed = true;
          }
          delete byCode[bo.code];
        });
        /* Đơn chỉ có trong bộ nhớ (demo, hoặc vừa mua chưa kịp đồng bộ):
           giữ nguyên thứ tự, đặt trước đơn backend. */
        /* Don local khong co o backend: chi giu don vua mua (<3 phut,
           backend chua kip dong bo). Don cu/khac tai khoan con sot trong
           localStorage ma giu lai thi bam chi tiet combo an 404
           "Khong tim thay don hang nay" vi khong phai chu don hien tai. */
        var leftovers = state.orders.filter(function(o){
          return o && o.code && byCode[o.code]
            && typeof o.ts === "number" && (serverNow() - o.ts) < 180000; /* server-time-vn-v1 */
        });
        if (leftovers.length){ merged = leftovers.concat(merged); changed = true; }
        if (changed) state.orders = merged.slice(0, 5000);
        /* Luôn vẽ lại kể cả backend trả 0 đơn/không đổi: trước đây màn
           Đơn hàng vẽ lúc /me chưa xong bị kẹt "Bạn chưa đăng nhập"
           trong khi header đã hiện user + ví. */
        renderOrders();
      })
      .catch(function(){ renderOrders(); /* backend chưa sẵn / hết phiên — giữ đơn local */ });
  }

  /* Đồng bộ Hoá Đơn nạp thẻ từ backend (trạng thái thật sau callback cổng thẻ).
     Chỉ chạy cho tài khoản web; hoá đơn backend thắng khi trùng request_id. */
  function refreshBackendInvoices(){
    if (!state.user || !state.user.web || !backendReady()) return;
    backendFetch("/api/topup/invoices")
      .then(function(d){
        var list = d && d.invoices;
        if (!Array.isArray(list)) return;
        var changed = false;
        list.forEach(function(bi){
          if (!bi || !bi.request_id) return;
          var status = bi.status === "wrong_amount" ? "wrong_amount"
            : bi.status === "success" ? "success"
            : bi.status === "failed" ? "failed" : "pending";
          var detail = (bi.telco || "Thẻ cào") + " · mệnh giá " + fmt(bi.amount || 0);
          if (status === "wrong_amount") detail += " · sai mệnh giá";
          var item = {
            code: bi.request_id, amount: bi.amount || 0,
            credited: (typeof bi.credited_amount === "number") ? bi.credited_amount : null,
            method: "Thẻ cào", status: status,
            time: fmtOrderTime(bi.created_at), detail: detail
          };
          var ex = null;
          state.invoices.forEach(function(x){ if (x.code === item.code) ex = x; });
          if (ex){
            if (ex.status !== item.status || ex.credited !== item.credited){
              ex.status = item.status; ex.credited = item.credited; ex.detail = item.detail;
              changed = true;
            }
          } else {
            state.invoices.unshift(item);
            changed = true;
          }
        });
        if (changed){ saveInvoices(); renderInvoices(); }
      })
      .catch(function(){ /* backend chưa sẵn / hết phiên — giữ hoá đơn local */ });
  }

  /* ================= TOPUP ================= */
  var selectedAmount = 0;
  $("#amountGrid").addEventListener("click", function(e){
    var b = e.target.closest(".amount-btn"); if (!b) return;
    $$("#amountGrid .amount-btn").forEach(function(x){ x.classList.remove("on"); });
    b.classList.add("on");
    selectedAmount = parseInt(b.getAttribute("data-amt"), 10);
    $("#amountInput").value = selectedAmount;
  });
  $("#amountInput").addEventListener("input", function(e){
    selectedAmount = parseInt(e.target.value, 10) || 0;
    $$("#amountGrid .amount-btn").forEach(function(x){ x.classList.toggle("on", parseInt(x.getAttribute("data-amt"),10) === selectedAmount); });
  });
  /* ===== HOÁ ĐƠN NGÂN HÀNG + TRANG THANH TOÁN (kiểu accaov.store/client/payment/MÃ) =====
     Mỗi lần nạp tạo 1 hoá đơn có mã riêng (vd WKZO13). Nội dung chuyển khoản = mã hoá đơn,
     hệ thống đối soát theo mã này. Mã QR là VietQR thật trỏ về ngân hàng nhận. */
  function invoiceCode(){
    var letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    var s = "";
    for (var i = 0; i < 4; i++) s += letters[Math.floor(Math.random() * letters.length)];
    return s + Math.floor(Math.random() * 90 + 10);
  }
  function setTopupTab(which){
    state.topupTab = which;
    $("#tabQr").classList.toggle("on", which === "qr");
    $("#tabCard").classList.toggle("on", which === "card");
    $("#topupQr").style.display = which === "qr" ? "block" : "none";
    $("#topupCard").style.display = which === "card" ? "block" : "none";
    setActiveNav("topup:" + which); // 1 nguồn sự thật — không tự toggle .active lẻ nữa
  }
  $("#tabQr").addEventListener("click", function(){ setTopupTab("qr"); });
  $("#tabCard").addEventListener("click", function(){ setTopupTab("card"); });
  $("#makeQrBtn").addEventListener("click", function(){
    if (!requireLogin()) return;
    if (!selectedAmount || selectedAmount < 1000){ toast("Chọn hoặc nhập số tiền nạp từ 1.000đ.", "warning"); return; }
    var btn = this;
    var amount = selectedAmount;
    var createLocal = function(message){
      var code = invoiceCode();
      var iv = {
        code: code, amount: amount, credited: null,
        method: "Ngân Hàng · Demo (chưa đồng bộ bot)", status: "pending",
        time: nowStr(), remote: false,
        detail: "MBBank · Nội dung CK: " + code
      };
      state.invoices.unshift(iv);
      state.currentPay = iv;
      saveInvoices(); renderInvoices(); renderPayment(); showView("payment");
      syncBankLine();
      toast(message, "warning");
    };
    if (!backendReady()){
      createLocal("Chưa cấu hình backend — hoá đơn demo, số dư sẽ không tự cộng.");
      return;
    }
    btn.disabled = true;
    backendFetch("/api/deposit", {
      method: "POST",
      body: { amount: amount, method: "gpmpay" }
    })
      .then(function(d){
        var code = d && (d.code || d.invoice_code || d.deposit_id || d.id);
        if (!code) throw new Error((d && d.error) || "Không tạo được lệnh nạp");
        var iv = {
          code: code,
          amount: (typeof d.amount === "number" ? d.amount : amount),
          credited: null,
          method: "Ngân Hàng · VietQR",
          status: "pending",
          time: nowStr(),
          remote: true,
          depositId: d.deposit_id || d.id || code,
          bank: d.bank,
          qr_url: d.qr_url,
          expiresAt: depositExpiresAt(d),
          detail: "Chuyển đúng số tiền + nội dung " + code + " — hệ thống tự cộng ví"
        };
        state.invoices.unshift(iv);
        state.currentPay = iv;
        saveInvoices(); renderInvoices(); renderPayment(); showView("payment");
        syncBankLine();
        toast("Đã tạo lệnh nạp " + code + " — quét VietQR để thanh toán.", "info");
        startDepositPoll(iv);
      })
      .catch(function(err){
        var why = (err && err.message) ? err.message : "lỗi mạng";
        toast("Chưa rõ lệnh nạp đã tạo hay chưa (" + why + "). Không chuyển khoản vào QR demo; tải lại trang kiểm tra hoá đơn trước khi tạo lại.", "error");
      })
      .then(function(){ btn.disabled = false; });
  });
  /* Anh QR VietQR: an khi chua co src (chua tao hoa don) — bao ve khi co
     code nao do gan src="" ma quen an lai, hoac khi renderPayment bi goi
     voi hoa don khong co URL QR. */
  function syncPayQrVisibility(){
    var img = $("#payQrImg"); if (!img) return;
    if (!img.getAttribute("src")) img.hidden = true;
  }
  /* Dong thong tin chuyen khoan (STK + ten chu TK): chi hien khi da dang
     nhap VA da tao hoa don — khach chua login khong thay STK trong DOM. */
  function syncBankLine(){
    var el = $("#bankLine"); if (!el) return;
    var show = !!(state.user && state.invoices && state.invoices.length > 0);
    if (show){
      var bk = (state.currentPay && state.currentPay.bank) || BANK;
      el.textContent = state.lang === "en"
        ? "Receiving bank: " + (bk.name || bk.code) + " · Account " + bk.account + " · " + bk.holder
        : "Ngân hàng nhận: " + (bk.name || bk.code) + " · STK " + bk.account + " · " + bk.holder;
    } else {
      el.textContent = "";
    }
    el.hidden = !show;
  }
  function renderPayment(){
    var iv = state.currentPay; if (!iv) return;
    var bank = iv.bank || BANK;
    $("#payCodeLbl").textContent = iv.code;
    $("#payBank").textContent = bank.name || bank.code || BANK.name;
    $("#payAcc").textContent = bank.account || BANK.account;
    $("#payHolder").textContent = bank.holder || BANK.holder;
    /* Số tiền CHUYỂN KHOẢN THẬT (VND) — cố tình giữ fmtVND, không đổi theo
       tiền tệ hiển thị: khách phải chuyển đúng số VND này thì hệ thống mới khớp. */
    $("#payAmount").textContent = fmtVND(iv.amount);
    $("#payNote").textContent = iv.code;
    $("#payAccCopy").setAttribute("data-copy", bank.account || BANK.account);
    $("#payNoteCopy").setAttribute("data-copy", iv.code);
    var img = $("#payQrImg");
    $("#payQrFallback").hidden = true;
    img.src = iv.qr_url ? iv.qr_url
      : "https://img.vietqr.io/image/" + (bank.code || BANK.code) + "-" + (bank.account || BANK.account) + "-qr_only.png?amount=" + iv.amount +
        "&addInfo=" + encodeURIComponent(iv.code) + "&accountName=" + encodeURIComponent(bank.holder || BANK.holder);
    /* Chi bo hidden khi that su co src — tranh anh trong (src="") hien khung vo. */
    img.hidden = !img.getAttribute("src");
    updatePayStatus();
    if (iv.remote && iv.status === "pending") startDepositPoll(iv);
  }
  function updatePayStatus(){
    var iv = state.currentPay; if (!iv) return;
    if (depositDue(iv)){ markDepositExpired(iv); saveInvoices(); renderInvoices(); }
    if (iv.status === "approved") iv.status = "success";
    var st = $("#payStatus"), btn = $("#payConfirmBtn"), back = $("#payBackBtn"), sup = $("#paySupport");
    var link = $("#paySupportLink"); if (link) link.href = ADMIN_SUPPORT_URL;
    st.classList.remove("done", "cancelled");
    if (iv.status === "success"){
      // ĐÃ CHUYỂN: trạng thái xanh + hiện dòng Hỗ trợ (link acc admin)
      st.innerHTML = "✓ " + L("payDone") +
        (iv.remote ? " · đã cộng " + fmt(iv.credited != null ? iv.credited : iv.amount) : " · demo, chưa đồng bộ bot");
      st.classList.add("done");
      btn.style.display = "";
      btn.textContent = L("payViewInv");
      btn.setAttribute("data-pay-done", "1");
      back.style.display = "none";
      sup.hidden = false;
    } else if (iv.status === "expired"){
      st.textContent = "Giao dịch thất bại — QR đã hết hạn. Tạo lệnh nạp mới rồi chuyển khoản. Nếu đã chuyển tiền, liên hệ hỗ trợ.";
      st.classList.add("cancelled");
      btn.style.display = "none";
      back.style.display = "";
      sup.hidden = false;
    } else if (iv.status === "cancelled"){
      st.textContent = L("payCancelled");
      st.classList.add("cancelled");
      btn.style.display = "none";
      back.style.display = "none";
      sup.hidden = false;
    } else {
      // ĐANG CHỜ: icon quay tròn liên tục + đúng 2 nút Xác nhận đã chuyển / Huỷ
      var remain = iv.expiresAt ? Math.max(0, Math.min(DEPOSIT_TTL_MAX_SECONDS, Math.round((iv.expiresAt - serverNow()) / 1000) /* server-time-vn-v1 */)) : null;
      st.innerHTML = '<span class="spinner"></span> ' + L("payWaiting") +
        (remain != null ? " · QR còn hạn " + fmtCountdown(remain) : "");
      btn.style.display = "";
      btn.textContent = L("payConfirm");
      btn.removeAttribute("data-pay-done");
      back.style.display = "";
      sup.hidden = true;
    }
  }
  $("#payQrImg").addEventListener("error", function(){
    this.hidden = true;
    $("#payQrFallback").hidden = false;
  });
  $("#payConfirmBtn").addEventListener("click", function(){
    var iv = state.currentPay; if (!iv) return;
    if (this.hasAttribute("data-pay-done")){ showView("invoices"); return; }
    if (iv.remote){
      // Lệnh nạp thật: tiền do hệ thống/bot xác nhận, không tự cộng trên trình duyệt.
      toast("Đang kiểm tra giao dịch...", "info");
      checkDeposit(iv, true);
      return;
    }
    /* Hoá đơn demo (remote:false): API nạp tiền không gọi được nên lệnh này
       CHƯA đồng bộ với hệ thống — KHÔNG BAO GIỜ tự cộng số dư trên trình
       duyệt (bản cũ cộng local khiến khách tưởng nạp thành công trong khi
       bot chưa nhận được tiền). Giữ hoá đơn ở "pending", báo rõ lý do và
       lấy lại số dư thật từ máy chủ để màn hình không hiện số dư ảo. */
    toast(L("payLocalNoCredit"), "warning");
    refreshWebBalance();
    return;
  });
  $("#payBackBtn").addEventListener("click", function(){
    var iv = state.currentPay;
    if (iv && iv.status === "pending"){
      iv.status = "cancelled";
      iv.detail = "MBBank · Nội dung CK: " + iv.code + " · Đã huỷ";
      saveInvoices(); renderInvoices();
      toast("Đã huỷ hoá đơn " + iv.code + ".", "info");
    }
    showView("topup");
  });
  document.addEventListener("click", function(e){
    var b = e.target.closest("[data-pay-invoice]");
    if (!b) return;
    var code = b.getAttribute("data-pay-invoice");
    var iv = state.invoices.filter(function(x){ return x.code === code; })[0];
    if (iv){ state.currentPay = iv; renderPayment(); showView("payment"); }
  });
  /* ===== NẠP THẺ CÀO — QUA BACKEND VPS (TheSieuRe) =====
     Luồng: web gửi thẻ lên backend (POST /api/topup/card) → backend ký sign
     và gạch thẻ với TheSieuRe → callback của cổng thẻ cộng tiền vào ví.
     Frontend KHÔNG bao giờ gọi thẳng thesieure.com (partnerKey chỉ nằm trong
     .env trên VPS). Chưa cấu hình API_BASE_URL thì chạy chế độ demo
     (mô phỏng cục bộ, ghi rõ "Demo", số dư chỉ là demo). */
  function cardExpectedCredit(amount, telco){
    var fee = (CARD_DISCOUNT_RATES[telco] || 0) / 100;
    return Math.round(amount * (1 - fee));
  }
  function renderCardDiscount(){
    var box = $("#cardDiscountTable");
    if (!box) return;
    var sel = $("#cardTelco");
    var rows = CARD_TELCOS.map(function(code){
      var name = code;
      if (sel){
        for (var i = 0; i < sel.options.length; i++){
          if (sel.options[i].value === code){ name = sel.options[i].text; break; }
        }
      }
      var rate = CARD_DISCOUNT_RATES[code] || 0;
      return '<div class="card-disc-row"><b>' + esc(name) + '</b><span class="disc-rate">' +
        esc(L("discRate").replace("{r}", String(rate)).replace("{v}", fmt(cardExpectedCredit(100000, code)))) + '</span></div>';
    }).join("");
    box.innerHTML = rows;
  }
  function updateCardExpected(){
    var el = $("#cardExpected"); if (!el) return;
    var amount = parseInt($("#cardAmount").value, 10) || 0;
    var telco = $("#cardTelco").value;
    var rate = CARD_DISCOUNT_RATES[telco] || 0;
    el.textContent = L("cardExpectedA") + fmt(cardExpectedCredit(amount, telco)) +
      L("cardExpectedB").replace("{r}", String(rate));
  }
  function refreshCardBackendNote(){
    var n = $("#cardBackendNote"); if (!n) return;
    if (backendReady()){ n.hidden = true; return; }
    n.hidden = false;
    n.textContent = L("cardNoBackend");
  }
  $("#cardTelco").addEventListener("change", function(){ updateCardExpected(); });
  $("#cardAmount").addEventListener("change", function(){ updateCardExpected(); });
  $("#cardSubmit").addEventListener("click", function(){
    if (!requireLogin()) return;
    var telcoSel = $("#cardTelco");
    var telco = telcoSel.value;
    var telcoName = telcoSel.options[telcoSel.selectedIndex].text;
    var amount = parseInt($("#cardAmount").value, 10);
    var serial = $("#cardSerial").value.replace(/\s+/g, "");
    var pin = $("#cardPin").value.replace(/\s+/g, "");
    if (!serial || !pin){ toast(L("cardNeedBoth"), "warning"); return; }
    // Thẻ cào VN: chỉ gồm chữ số — seri 10–16 số, mã thẻ 10–15 số (khớp backend).
    if (!/^\d{10,16}$/.test(serial) || !/^\d{10,15}$/.test(pin)){
      toast(L("cardBadFormat"), "warning");
      return;
    }
    var cardBtn = this;
    cardBtn.disabled = true; // khoá nút chống gửi trùng trong khi chờ
    var btnLabel = cardBtn.textContent;
    cardBtn.textContent = L("sending");
    var finish = function(){ cardBtn.disabled = false; cardBtn.textContent = btnLabel; };
    if (!backendReady()){
      // Chưa có backend: chế độ demo — tạo hoá đơn "Chờ xử lý" rồi mô phỏng
      // kết quả cục bộ (không gọi cổng thẻ thật). Số dư cộng vào là demo.
      var ivDemo = {
        code: randCode("THE"),
        amount: amount, credited: null,
        method: "Thẻ cào · Demo",
        status: "pending", time: nowStr(), demo: true,
        detail: telcoName + " · mệnh giá " + fmt(amount) + " · seri …" + serial.slice(-4)
      };
      state.invoices.unshift(ivDemo);
      saveInvoices(); renderInvoices();
      $("#cardSerial").value = ""; $("#cardPin").value = "";
      toast(L("cardDemoSent"), "info");
      setTimeout(function(){
        finish();
        ivDemo.status = "success";
        ivDemo.credited = cardExpectedCredit(amount, telco);
        ivDemo.detail += " · thực nhận " + fmt(ivDemo.credited) + " (" + L("cardDemoNote") + ")";
        state.balance += ivDemo.credited;
        markBalanceUnsynced();
        refreshUserUI();
        saveInvoices(); renderInvoices(); renderAccount();
        toast(L("cardDemoOk") + fmt(ivDemo.credited) + ".");
      }, 2500);
      return;
    }
    // Có backend: gửi thẻ lên VPS, backend gạch thẻ với TheSieuRe.
    backendFetch("/api/topup/card", { method:"POST", body:{ telco: telco, amount: amount, serial: serial, code: pin } })
      .then(function(d){
        finish();
        var iv = {
          code: (d && d.request_id) || randCode("THE"),
          amount: amount,
          credited: (d && typeof d.credited_amount === "number") ? d.credited_amount : null,
          method: "Thẻ cào",
          status: (d && d.status) || "pending",
          time: nowStr(),
          detail: telcoName + " · mệnh giá " + fmt(amount) + " · seri …" + serial.slice(-4)
        };
        state.invoices.unshift(iv);
        saveInvoices(); renderInvoices();
        $("#cardSerial").value = ""; $("#cardPin").value = "";
        toast(L("cardSentOk"));
        // Callback của cổng thẻ cộng tiền ở phía server; hỏi lại số dư +
        // trạng thái hoá đơn sau ít giây.
        if (state.user && state.user.web){
          setTimeout(function(){ refreshWebBalance(); refreshBackendInvoices(); }, 15000);
        }
      })
      .catch(function(err){
        finish();
        var d = err && err.data;
        if (d && d.request_id){
          // Backend đã tạo hoá đơn (cổng từ chối hoặc không gọi được) —
          // vẫn hiện vào Hoá Đơn với trạng thái thật để khách thấy.
          var iv = {
            code: d.request_id,
            amount: amount, credited: null,
            method: "Thẻ cào",
            status: d.status || "failed",
            time: nowStr(),
            detail: telcoName + " · mệnh giá " + fmt(amount) + " · seri …" + serial.slice(-4) +
              " · " + (err.message || "")
          };
          state.invoices.unshift(iv);
          saveInvoices(); renderInvoices();
          $("#cardSerial").value = ""; $("#cardPin").value = "";
        }
        toast(isNetworkError(err) ? L("netErr") : (L("cardSendFail") + (err && err.message ? ": " + err.message : "")), "error");
      });
  });

  /* ================= ĐIỂM DANH ================= */
  function renderCheckin(){
    var body = $("#checkinBody");
    if (state.checkin != null){
      body.innerHTML = '<div class="checkin-done">' + L("ciDoneA") + fmt(state.checkin) + L("ciDoneB") + '</div>';
    } else if (state.checkinDone){
      body.innerHTML = '<div class="checkin-done">' + L("ciAlready") + '</div>';
    } else {
      body.innerHTML = '<button class="btn btn-wine" id="checkinBtn" style="width:100%">' + L("ciBtn") + '</button>';
      $("#checkinBtn").addEventListener("click", function(){
        var btn = this;
        btn.disabled = true; // khoá nút chống điểm danh 2 lần trong cùng 1 lần mở modal
        if (state.user && state.user.web && backendReady()){
          // Tài khoản web: điểm danh thật qua backend (POST /api/checkin).
          // Server cộng ngẫu nhiên 1–500đ, giới hạn 1 lần/user/ngày +
          // 2 lần/IP/ngày (kèm cờ yêu cầu liên kết Telegram / đã nạp thẻ).
          backendFetch("/api/checkin", { method:"POST" })
            .then(function(d){
              var amt = (d && typeof d.amount === "number") ? d.amount : 0;
              state.checkin = amt;
              if (d && typeof d.balance === "number") state.balance = d.balance;
              BALANCE.synced = true; BALANCE.web = true;
              refreshUserUI();
              renderCheckin();
              document.dispatchEvent(new CustomEvent("anhdev:checkin", { detail:{ amount: amt } }));
              toast(L("ciOkA") + fmt(amt) + L("ciOkB") + fmt(state.balance) + ".");
            })
            .catch(function(err){
              btn.disabled = false; // cho bấm lại (trừ khi server nói đã điểm danh)
              var code = err && err.data && err.data.error;
              if (code === "already_checked_in"){
                state.checkinDone = true;
                renderCheckin();
              }
              // Thông báo lỗi lấy từ server (409 đã điểm danh / 429 vượt IP /
              // 403 chưa đủ điều kiện) — server luôn trả message tiếng Việt rõ ràng.
              // Lỗi mạng (VPS tắt / mất mạng) thì hiện Toast rõ ràng thay vì
              // message kỹ thuật.
              toast(isNetworkError(err) ? L("netErr") : (err && err.message ? err.message : L("ciErrGeneric")), "error");
            });
          return;
        }
        // Telegram / demo: giữ nguyên điểm danh demo cục bộ.
        var amt = 1 + Math.floor(Math.random() * 500);
        state.checkin = amt;
        state.balance += amt;
        markBalanceUnsynced(); // điểm danh thật nằm trong bot
        refreshUserUI();
        renderCheckin();
        document.dispatchEvent(new CustomEvent("anhdev:checkin", { detail:{ amount: amt } }));
        toast("Điểm danh thành công! +" + fmt(amt) + " vào ví.");
      });
    }
  }
  $("#checkinItem").addEventListener("click", function(){
    if (!requireLogin()) return;
    renderCheckin();
    openModal("#checkinModal");
    closeSidebar();
  });

  /* ================= BẢNG XẾP HẠNG ================= */
  var LEADERS = [
    { name:"anh***dev", spent:4920000, orders:61 },
    { name:"kho***99",  spent:3850000, orders:48 },
    { name:"lq***pro",  spent:2740000, orders:37 },
    { name:"tra***07",  spent:1980000, orders:29 },
    { name:"min***x",   spent:1560000, orders:24 },
    { name:"phu***12",  spent:1210000, orders:19 },
    { name:"duc***88",  spent:940000,  orders:15 },
    { name:"hai***vn",  spent:720000,  orders:12 },
    { name:"son***34",  spent:515000,  orders:9 },
    { name:"tua***56",  spent:380000,  orders:7 }
  ];
  /* Buc Top 1-2-3 o tren dau (#lbPodium): Top 1 o giua cao nhat (vang),
     Top 2 ben trai (bac), Top 3 ben phai (dong); moi buc co ten + tong chi
     tieu. Danh sach ben duoi (#lbList) bat dau tu hang 4. */
  function podiumHtml(r, rank, tall){
    var medal = rank === 1 ? "gold" : rank === 2 ? "silver" : "bronze";
    return '<div style="flex:1;min-width:0;text-align:center;background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:' + (tall ? '22px 8px 14px' : '14px 8px 12px') + ';min-height:' + (tall ? '132px' : '108px') + '">' +
      '<span class="lb-rank ' + medal + '" style="margin:0 auto 8px">' + rank + '</span>' +
      '<div class="lb-name" style="font-size:13px">' + esc(r.name) + (r.me ? ' <span class="lb-you">' + L("lbYou") + '</span>' : '') + '</div>' +
      '<div class="lb-spent" style="margin-top:3px">' + fmt(r.spent) + '</div>' +
      '<div class="lb-orders" style="margin-top:1px">' + r.orders + ' ' + L("lbOrders") + '</div></div>';
  }
  function renderLeaderboard(){
    var box = $("#lbList");
    if (!box) return;
    var rows = LEADERS.map(function(x){ return { name:x.name, spent:x.spent, orders:x.orders, me:false }; });
    if (state.user){
      var mySpent = state.orders.reduce(function(s, o){ return s + o.price; }, 0);
      rows.push({ name: state.user.username, spent: mySpent, orders: state.orders.length, me:true });
      rows.sort(function(a, b){ return b.spent - a.spent; });
    }
    var podium = $("#lbPodium");
    if (podium){
      var top3 = rows.slice(0, 3);
      /* Thu tu hien thi: Top 2 (trai) - Top 1 (giua, cao nhat) - Top 3 (phai). */
      var slots = [top3[1], top3[0], top3[2]];
      var ranks = [2, 1, 3];
      var html = "";
      slots.forEach(function(r, i){
        if (r) html += podiumHtml(r, ranks[i], ranks[i] === 1);
      });
      podium.innerHTML = html ? '<div style="display:flex;align-items:flex-end;gap:10px;margin-bottom:14px">' + html + '</div>' : "";
    }
    var rest = rows.slice(3);
    box.innerHTML = rest.map(function(r, i){
      var rank = i + 4;
      return '<div class="lb-row' + (r.me ? " me" : "") + '"><span class="lb-rank">' + rank + '</span>' +
        '<span class="lb-name">' + esc(r.name) + (r.me ? ' <span class="lb-you">' + L("lbYou") + '</span>' : '') + '</span>' +
        '<span class="lb-orders">' + r.orders + ' ' + L("lbOrders") + '</span>' +
        '<span class="lb-spent">' + fmt(r.spent) + '</span></div>';
    }).join("");
  }

  /* ================= MENU CON "MUA TÀI KHOẢN" ================= */
  $("#buyMenuToggle").addEventListener("click", function(){
    var sub = $("#buySubmenu");
    var willOpen = !sub.classList.contains("open");
    sub.classList.toggle("open", willOpen);
    this.setAttribute("aria-expanded", willOpen);
    this.classList.toggle("open", willOpen);
  });
  document.addEventListener("click", function(e){
    var link = e.target.closest("[data-catlink]");
    if (!link) return;
    var cat = link.getAttribute("data-catlink");
    state.filter.cat = cat;
    state.filter.page = 1;
    state.filter.categoryId = null;
    // Render trạng thái lọc TRƯỚC, rồi cuộn thẳng tới kho — cùng 1 task JS,
    // không render/scroll qua hero Trang Chủ trước (đó là cái flash cũ).
    renderProducts();
    showView("home", { targetId: "products", navKey: "cat:" + cat });
  });
  $("#userChip").addEventListener("click", function(){ showView("account"); });

  /* ================= NGÔN NGỮ & TIỀN TỆ (mục TÙY CHỌN) ================= */
  var I18N_VI = {}, I18N_VI_HTML = {}, I18N_VI_PH = {};
  var I18N_EN = {
    brandSub:"Arena of Valor account shop", walletLbl:"Wallet:", balLabel:"Balance", balDisc:"0% off",
    navCheckin:"Daily Check-in", navHome:"Home", navBuy:"Buy Accounts", navOrders:"Purchase History", navRank:"Leaderboard",
    grpTopup:"Top up", navBank:"Bank", navCard:"Card Top-up", navInvoices:"Invoices",
    grpOptions:"Options", optLang:"Language", optCur:"Currency", grpMore:"More",
    heroKicker:"Arena of Valor Mobile · Telegram & Website Warehouse",
    heroText:"Hand-picked Liên Quân accounts with transparent info. Automatic payment — receive your account within seconds.",
    heroExplore:"Explore the warehouse ↓", heroTopup:"Top up with VietQR",
    stepsTitle:"Buy an account in 4 steps",
    step1T:"Create an account", step1P:"Register with a username + password, or log in with Telegram. Opened inside the Mini App, you are recognised automatically.",
    step2T:"Top up your wallet", step2P:"Scan the VietQR code and transfer with the exact note — your wallet is credited after the system confirms the transfer, no receipt needed.",
    step3T:"Pick an account & Buy now", step3P:"Filter by account type and price, then hit Buy now. If your wallet covers it, stock is deducted instantly.",
    step4T:"Receive your account", step4P:"Username + password appear right in My Orders.",
    prodTitle:"Products in warehouse", sortDefault:"Default", sortShuffle:"Shuffle", sortAsc:"Price low → high", sortDesc:"Price high → low", sortStock:"Most in stock", stockOnly:"In stock",
    chipAll:"All", chipRandom:"Acc Random", chipDetail:"Ready-info Accounts", chipWhite:"White Accounts", chipRandomLq:"Random Liên Quân", chipProducts:"Digital Products",
    priceAll:"All prices", priceUnder50:"Under 50k", price50to200:"50k – 200k", price200to500:"200k – 500k", priceOver500:"Over 500k",
    "ph:searchPh":"Search product names...",
    topupTitle:"Top up wallet", topupSub:"Scan the VietQR code and transfer with the exact note. The system verifies the transfer and credits your wallet automatically.",
    tabQr:"VietQR · Scan code", tabCard:"Prepaid card",
    amtLabel:"Top-up amount (đ)", amtHint:"Minimum 1,000đ. After creating the invoice, transfer the exact amount with the invoice code as the note — the system will credit your wallet after confirmation.",
    makeQr:"Create invoice & VietQR code", "ph:amtPh":"Or enter another amount...",
    cardTelcoL:"Card type", cardAmountL:"Card denomination", cardAmountHint:"Pick the correct carrier and the exact denomination printed on the card. If you declare the wrong denomination, it will be settled at the real value and the card may be lost.",
    cardSerialL:"Serial number", "ph:cardSerialPh":"Enter the serial printed on the card", cardPinL:"Card code", "ph:cardPinPh":"Scratch the silver layer and enter the code",
    cardSubmit:"Send card",
    cardDiscT:"Card discount rates",
    ordersTitle:"My orders", ordersSub:"All purchased accounts appear here.",
    invTitle:"Top-up invoices", invSub:"Track the status of your bank-transfer and prepaid-card top-ups.",
    pendInvT:"Pending invoice", pendInvBadge:"Pending", pendInvCode:"Invoice code", pendInvPay:"Pay now",
    accTitle:"My account", accSub:"Link Telegram for quick sign-in everywhere.",
    lbTitle:"Leaderboard", lbSub:"Top buyers at the shop — ranked by total spending.",
    authTitle:"Welcome to AnhDev Store", authSub:"Log in to buy accounts and top up.",
    authLoginTab:"Log In", authRegTab:"Register",
    authUserL:"Username", "ph:authUserPh":"Your username", authPassL:"Password", "ph:authPassPh":"Password",
    authPass2L:"Confirm password", "ph:authPass2Ph":"Repeat the password",
    authUserHint:"4–24 characters: letters (no accents), numbers, _",
    authWebHint:"Log in with a web account, or connect quickly via Telegram below.",
    tgBtn:"Log in with Telegram", tgHint:"Open the shop directly in the Telegram Mini App to be recognised automatically and sync your wallet.",
    ciTitle:"Daily check-in", ciSub:"Check in once a day to receive a random 1–500đ straight into your wallet.",
    paySecure:"Secure transaction", payBack:"Cancel",
    bnHome:"Home", bnShop:"Accounts", bnTopup:"Top up", bnOrders:"Orders", bnAccount:"Account",
  };
  var I18N_EN_HTML = {
    heroTitle:'Account warehouse <br />ANHDEV',
    payQrSub:'Use your <b>Internet Banking app</b> or a QR-capable camera app to scan the code',
    paySupport:'Already transferred but the balance has not arrived? Contact <a id="paySupportLink" href="https://t.me/koka113" target="_blank" rel="noopener noreferrer">Support</a> — the admin will check and credit you.'
  };
  function captureVi(){
    $$("[data-i18n]").forEach(function(el){ I18N_VI[el.getAttribute("data-i18n")] = el.textContent; });
    $$("[data-i18n-html]").forEach(function(el){ I18N_VI_HTML[el.getAttribute("data-i18n-html")] = el.innerHTML; });
    $$("[data-i18n-ph]").forEach(function(el){ I18N_VI_PH[el.getAttribute("data-i18n-ph")] = el.getAttribute("placeholder") || ""; });
  }
  function applyLang(lang){
    state.lang = lang;
    document.documentElement.setAttribute("lang", lang === "en" ? "en" : "vi");
    $("#langVal").textContent = lang === "en" ? "English" : "Vietnamese";
    $$("[data-i18n]").forEach(function(el){
      var k = el.getAttribute("data-i18n");
      var v = lang === "en" ? I18N_EN[k] : I18N_VI[k];
      if (v != null) el.textContent = v;
    });
    $$("[data-i18n-html]").forEach(function(el){
      var k = el.getAttribute("data-i18n-html");
      var v = lang === "en" ? I18N_EN_HTML[k] : I18N_VI_HTML[k];
      if (v != null) el.innerHTML = v;
    });
    $$("[data-i18n-ph]").forEach(function(el){
      var k = el.getAttribute("data-i18n-ph");
      var v = lang === "en" ? I18N_EN["ph:" + k] : I18N_VI_PH[k];
      if (v != null) el.setAttribute("placeholder", v);
    });
    syncAuthPassPlaceholder(); // placeholder mật khẩu theo tab đăng nhập/đăng ký
    syncUivLoaderText(); // chu loader (sync kho / mua hang) theo ngon ngu moi
    syncAuthSubmitGlitch(); // data-text glitch cua nut submit theo tab + VN/EN
    /* Nhan aria cua nut × va nut filter tren o tim kiem glow theo ngon ngu. */
    var uivCb = $("#uivSearchClear");
    if (uivCb) uivCb.setAttribute("aria-label", L("clearSearch"));
    /* Đổi ngôn ngữ vẽ lại placeholder ô tìm kiếm -> module admin vẽ lại
       placeholder chế độ soi skin nếu toggle đang bật. */
    if (adminModule && typeof adminModule.syncAdminPlaceholder === "function") adminModule.syncAdminPlaceholder();
    var as = $("#authSubmit");
    if (as && !authBusy) as.textContent = authMode === "register" ? L("submitRegister") : L("submitLogin");
    refreshUserUI();
    renderProducts();
    renderCombos();
      renderLeaderboard();
    renderOrders();
    renderInvoices();
    renderAccount();
    if ($("#checkinModal") && $("#checkinModal").classList.contains("open")) renderCheckin();
    if (state.currentPay) updatePayStatus();
    syncBankLine();
  }
  $("#langSelect").addEventListener("change", function(){ applyLang(this.value); });
  $("#curSelect").addEventListener("change", function(){
    state.currency = this.value;
    $("#curVal").textContent = this.value;
    refreshUserUI();
    renderProducts();
    renderCombos();
    renderStockBar();
    renderOrders();
    renderInvoices();
    renderLeaderboard();
    renderAccount();
    if (state.currentPay) updatePayStatus();
    toast(this.value === "USD" ? "Đã đổi tiền tệ hiển thị sang USD (giao dịch vẫn tính bằng VND)." : "Đã đổi tiền tệ hiển thị sang VND.", "info");
  });

  /* ===== HERO BANNER — TỰ ĐỔI SKIN MỖI LẦN TẢI LẠI TRANG =====
     Mỗi lần tải trang, chọn ngẫu nhiên 1 ảnh trong assets/heroes/
     (hero-01..hero-20), nhưng KHÔNG trùng ảnh của lần tải trước.
     Chỉ số lần trước lưu trong localStorage (fallback sessionStorage).
     Ảnh mặc định trong index.html là hero-01 — nếu ảnh chọn bị lỗi
     thì quay về hero-01, không để banner vỡ. Ken Burns chạy lại
     từ đầu cho ảnh mới. */
  var HERO_COUNT = 20;
  var HERO_KEY = "anhdev_hero_idx";
  var HERO_DEFAULT = "assets/heroes/hero-01.webp";
  function heroSrc(i){ return "assets/heroes/hero-" + String(i + 1).padStart(2, "0") + ".webp"; }
  function heroStorage(){
    try { if (window.localStorage) return window.localStorage; } catch (e) {}
    try { if (window.sessionStorage) return window.sessionStorage; } catch (e) {}
    return null;
  }
  function rotateHero(){
    var img = document.querySelector(".hero img.bg");
    if (!img) return;
    var store = heroStorage();
    var last = -1;
    if (store) {
      try { last = parseInt(store.getItem(HERO_KEY), 10); } catch (e) { last = -1; }
      if (isNaN(last) || last < 0 || last >= HERO_COUNT) last = -1;
    }
    var idx = Math.floor(Math.random() * HERO_COUNT);
    if (HERO_COUNT > 1) { while (idx === last) idx = Math.floor(Math.random() * HERO_COUNT); }
    var src = heroSrc(idx);
    /* Nếu ảnh chọn lỗi thì quay về ảnh mặc định (chỉ fallback 1 lần). */
    img.onerror = function(){
      img.onerror = null;
      if (img.getAttribute("src") !== HERO_DEFAULT) img.src = HERO_DEFAULT;
    };
    if (store) { try { store.setItem(HERO_KEY, String(idx)); } catch (e) {} }
    if (img.getAttribute("src") !== src) {
      img.src = src;
      /* Chạy lại hiệu ứng Ken Burns từ đầu cho ảnh mới. */
      img.style.animation = "none";
      void img.offsetWidth; /* reflow */
      img.style.animation = "";
    }
  }

  /* ================= INIT ================= */
  rotateHero();
  captureVi();
  syncPayQrVisibility(); /* QR VietQR an khi chua co src (chua tao hoa don) */
  syncAuthSubmitGlitch(); /* data-text glitch nut submit theo tab mac dinh */
  setSyncStatus("syncing", "Đang đồng bộ kho thật...");
  renderStockBar();
  refreshUserUI();
  renderOrders();
  renderInvoices();
  syncBankLine();
  renderAccount();
  refreshCardBackendNote();
  setTimeout(checkMaintenance, 1500);
  loadShopFeatures(); setTimeout(loadShopFeatures, 5000); /* frontend-features-v1 */ // bao tri: hien banner + khoa nut Mua (loi thi shop nhu cu)
  /* Gian hang + Combo khong can ngay luc mo trang: hoan 1.2s/2.4s de
     khong don 5-6 request cung luc len LSAPI (6 children) cung kho live. */
  setTimeout(loadShops, 100); /* store-search-seller-visibility-v1 */
  /* Số dư thật: làm mới mỗi 60 giây khi tab đang hiển thị, và ngay khi
     người dùng quay lại tab (mở lại shop). */
  setInterval(function(){
    if (document.visibilityState === "visible" && state.user) refreshWebBalance();
  }, 120000);
  document.addEventListener("visibilitychange", function(){
    if (document.visibilityState === "visible" && state.user) refreshWebBalance();
  });
  /* category-system-v1 hooks */
  window.__setCategory = function(id){
    state.filter.categoryId = id;
    state.filter.cat = 'all'; /* preserve search q */
    state.filter.price = 'all'; state.filter.onlyStock = false;
    state.filter.page = 1;
    try { if (typeof refreshStockFromServer === 'function') refreshStockFromServer(); else renderProducts(); } catch (e) { try { renderProducts(); } catch (e2) {} }
    renderCombos();
  };
  window.__setSellerCategory = function(id){ /* admin-as-shop-v1 */
    window.__sellerCategoryId = (id == null || id === "") ? null : Number(id); /* category-filter-empty-v1 */
    if (sellerCurrent === ADMIN_SHOP_SLUG) loadAdminShop(1, false);
    else if (typeof renderShopAccounts === 'function') { SELLER_PAGE = 1; renderShopAccounts(); } /* shop-pagination-stamp-check-v1 */
  };

})();


/* combo-check-cleanup-v1 */

/* combo-check-toggle-v1 */

/* store-shops-only-v1 */
