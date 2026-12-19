export interface MaterialCareGuide {
  id: string
  sampleIndex: number
  code: string
  nameEn: string
  nameVi: string
  methodEn: string
  methodVi: string
  doEn: string
  doVi: string
  dontEn: string
  dontVi: string
}

export interface StudioPolicy {
  code: string
  titleEn: string
  titleVi: string
  bodyEn: string
  bodyVi: string
}

export interface FaqItem {
  id: string
  qEn: string
  qVi: string
  aEn: string
  aVi: string
  tags: string
}

export const materialCareGuides: readonly MaterialCareGuide[] = [
  {
    id: 'knit',
    sampleIndex: 0,
    code: '01 · UPPER',
    nameEn: 'Engineered Knit',
    nameVi: 'Vải dệt kim kỹ thuật (Knit)',
    methodEn: 'Cold water (<= 30°C) · Soft nylon brush · Air dry in shade',
    methodVi: 'Nước mát (<= 30°C) · Bàn chải lông mềm · Phơi mát tự nhiên',
    doEn: 'Blot stains gently with mild pH-neutral soap and stuff with unbleached paper to keep toe shape.',
    doVi: 'Chấm sạch vết bẩn bằng xà phòng trung tính và nhét giấy giữ phom phần mũi giày.',
    dontEn: 'Avoid hot washing machines, bleach, or direct radiator drying that can shrink knit tension.',
    dontVi: 'Tránh giặt máy nước nóng, thuốc tẩy hoặc sấy nhiệt trực tiếp làm co giãn sợi dệt.',
  },
  {
    id: 'eva',
    sampleIndex: 1,
    code: '02 · MIDSOLE',
    nameEn: 'Dual-Density EVA Foam',
    nameVi: 'Đệm bọt EVA hai mật độ',
    methodEn: 'Damp microfiber cloth · Mild foam cleanser · Room-temp rest',
    methodVi: 'Khăn sợi nhỏ ẩm · Dung dịch vệ sinh nhẹ · Nghỉ ở nhiệt độ phòng',
    doEn: 'Wipe sidewalls after rain or clay runs and rotate pairs 24h so foam cells rebound fully.',
    doVi: 'Lau viền đế sau khi đi mưa và luân phiên nghỉ 24 giờ để bọt EVA phục hồi độ đàn hồi tối đa.',
    dontEn: 'Never leave footwear inside hot car trunks (> 50°C), which permanently compresses EVA.',
    dontVi: 'Không để giày trong cốp xe nóng (> 50°C) vì nhiệt cao sẽ làm xẹp vĩnh viễn cấu trúc EVA.',
  },
  {
    id: 'carbon',
    sampleIndex: 2,
    code: '03 · SHANK',
    nameEn: 'Woven Carbon Plate',
    nameVi: 'Tấm sợi Carbon dệt',
    methodEn: 'Zero-solvent wipe · Dry storage · Inspect flex arch',
    methodVi: 'Lau khô không dung môi · Bảo quản khô ráo · Kiểm tra độ nảy vòm',
    doEn: 'Rinse grit out of the recessed outsole arch channel so debris cannot abrade the exposed shank.',
    doVi: 'Xịt sạch cát sỏi ở rãnh vòm đế ngoài để tránh làm trầy xước tấm sợi carbon bên trong.',
    dontEn: 'Do not fold the shoe sharply in half inside luggage; allow the shank to hold its natural curve.',
    dontVi: 'Không gập đôi giày khi đóng gói hành lý để giữ nguyên độ cong đàn hồi của tấm carbon.',
  },
  {
    id: 'rubber',
    sampleIndex: 3,
    code: '04 · OUTSOLE',
    nameEn: 'High-Abrasion Rubber',
    nameVi: 'Cao su chống mài mòn',
    methodEn: 'Medium bristle brush · Warm soapy rinse · Dry tread grooves',
    methodVi: 'Bàn chải lông vừa · Rửa nước xà phòng ấm · Lau khô rãnh đế',
    doEn: 'Clear mud and small pebbles from herringbone and lug channels to maintain wet-surface grip.',
    doVi: 'Gỡ bùn đất và sỏi kẹt trong rãnh đế xương cá / vấu đế để giữ độ bám trên mặt đường ướt.',
    dontEn: 'Avoid petroleum solvents or silicone sprays that make outsole traction dangerously slick.',
    dontVi: 'Tránh dung môi dầu mỏ hoặc xịt bóng silicone làm mất độ ma sát của đế cao su.',
  },
]

export const studioPolicies: readonly StudioPolicy[] = [
  {
    code: 'FIT 30',
    titleEn: '30-Day Fit Exchange',
    titleVi: 'Đổi cỡ miễn phí 30 ngày',
    bodyEn: 'Try indoors on clean floors. Swap EU sizes or switch silhouettes within 30 days (concept policy).',
    bodyVi: 'Thử giày trong nhà trên sàn sạch. Hỗ trợ đổi size EU hoặc đổi phom trong 30 ngày (chính sách mẫu).',
  },
  {
    code: 'CRAFT 12M',
    titleEn: '1-Year Structural Warranty',
    titleVi: 'Bảo hành kết cấu 12 tháng',
    bodyEn: 'Covers delamination between upper, EVA chassis, carbon plate and outsole under normal wear.',
    bodyVi: 'Bảo hành lỗi bong keo giữa thân giày, khung EVA, tấm carbon và đế ngoài trong sử dụng tiêu chuẩn.',
  },
  {
    code: 'DISPATCH',
    titleEn: 'Standard Free · Express $15',
    titleVi: 'Tiêu chuẩn Miễn phí · Nhanh $15',
    bodyEn: 'Demo checkout supports promo codes NASOLE10 (10% off) and STUDIO20 (20% off) with printable receipts.',
    bodyVi: 'Thanh toán demo hỗ trợ mã NASOLE10 (giảm 10%) và STUDIO20 (giảm 20%) kèm hóa đơn có thể in/lưu.',
  },
]

export const studioFaqs: readonly FaqItem[] = [
  {
    id: 'faq-size',
    qEn: 'How accurate is the Size Finder (cm) and Fit Finder quiz?',
    qVi: 'Công cụ đo cỡ chân (cm) và bài trắc nghiệm Fit Finder chính xác ra sao?',
    aEn: 'Measure from heel to longest toe against a wall in centimeters. Standard fit maps directly to our EU last, while Wide automatically recommends +1 EU size for extra forefoot volume.',
    aVi: 'Đo từ gót tới ngón chân dài nhất áp tường theo đơn vị cm. Form Chuẩn quy đổi trực tiếp sang size EU của NASOLE, còn form Rộng tự động cộng thêm 1 cỡ EU để mũi chân thoải mái.',
    tags: 'size fit cm eu narrow wide quiz',
  },
  {
    id: 'faq-bespoke',
    qEn: 'Can I save and share my custom Bespoke Lab colorways?',
    qVi: 'Tôi có thể lưu và chia sẻ bản phối màu Bespoke Lab của mình không?',
    aEn: 'Yes. Open Bespoke Lab inside any shoe inspector, recolor up to 6 zones, then click Save Build to store it in the Builds tab (and Studio Builds gallery) or Share link to encode all 9 material slots in the URL.',
    aVi: 'Có. Mở Bespoke Lab trong Inspector của bất kỳ đôi giày nào, đổi màu tối đa 6 vùng, rồi bấm Lưu bản phối để lưu vào tab Builds (và mục Bản phối Studio) hoặc Chia sẻ link để mã hóa trọn 9 vùng màu vào URL.',
    tags: 'bespoke custom color save build share url',
  },
  {
    id: 'faq-ar',
    qEn: 'How do I preview a shoe in AR on my phone?',
    qVi: 'Làm sao xem trước đôi giày bằng AR trên điện thoại?',
    aEn: 'Open any product in the Inspector and click AR. Scan the offline-generated QR code on your phone or download the embedded .glb model directly. On localhost, run Vite with --host so phones on the same Wi-Fi can connect.',
    aVi: 'Mở bất kỳ mẫu giày nào trong Inspector và bấm AR. Quét mã QR tạo trực tiếp trên trình duyệt hoặc tải tệp .glb. Khi chạy máy cá nhân, khởi động Vite kèm --host để điện thoại chung Wi-Fi truy cập được.',
    tags: 'ar qr glb mobile 3d phone',
  },
  {
    id: 'faq-xray',
    qEn: 'What does X-Ray Cutaway show inside each silhouette?',
    qVi: 'Chế độ X-Ray Cutaway hiển thị gì bên trong mỗi mẫu giày?',
    aEn: 'Press X (or click X-Ray in Inspector) to turn outer shell layers translucent wireframe, revealing the internal woven Carbon Shank and dual-density Acid Lime Core without separating the shoe.',
    aVi: 'Nhấn phím X (hoặc bấm X-Ray trong Inspector) để chuyển lớp vỏ ngoài sang khung dây bán trong suốt, làm lộ rõ tấm Carbon Shank và lõi Acid Lime Core ngay khi giày đang lắp nguyên khối.',
    tags: 'xray x-ray cutaway carbon shank core layer exploded',
  },
  {
    id: 'faq-shortcuts',
    qEn: 'What keyboard shortcuts work in the NASOLE Showroom?',
    qVi: 'Phòng trưng bày NASOLE hỗ trợ những phím tắt bàn phím nào?',
    aEn: 'Press Ctrl+K (or Cmd+K) anywhere to open Quick Search. In Inspector: keys 1–6 jump to camera presets, 0 resets camera, arrow keys orbit, L toggles Dark/Daylight studio, X toggles X-Ray, and Esc steps back.',
    aVi: 'Nhấn Ctrl+K (hoặc Cmd+K) ở bất cứ đâu để mở Tìm kiếm nhanh. Trong Inspector: phím 1–6 chọn góc máy, 0 đặt lại góc, phím mũi tên xoay giày, L chuyển Sáng/Tối, X bật/tắt X-Ray, và Esc quay lại.',
    tags: 'shortcut keyboard ctrl k search navigation',
  },
  {
    id: 'faq-promo',
    qEn: 'Are orders real and what promo codes work in the Cart?',
    qVi: 'Đơn hàng có tính phí thật không và có mã giảm giá nào trong Giỏ hàng?',
    aEn: 'NASOLE Studio is an interactive concept demonstration by Nas — no payment is processed and no items ship. You can test promo codes NASOLE10 (10% off) and STUDIO20 (20% off), choose Express shipping, and print or inspect past orders.',
    aVi: 'NASOLE Studio là dự án trưng bày concept tương tác của Nas — không thu tiền thật và không giao hàng. Bạn có thể thử mã NASOLE10 (giảm 10%) và STUDIO20 (giảm 20%), chọn giao nhanh Express và xem/in lại đơn hàng demo.',
    tags: 'promo code nasole10 sole10 studio20 cart checkout order payment',
  },
  {
    id: 'faq-webgl',
    qEn: 'Does NASOLE still work if my device has WebGL disabled?',
    qVi: 'Trang web có hoạt động nếu thiết bị tắt WebGL không?',
    aEn: 'Yes. NASOLE automatically falls back to high-resolution product stills while keeping the catalog filters, Fit Finder quiz, Care & FAQ, Wishlist, Cart, Promo Checkout, and AR GLB downloads fully operational.',
    aVi: 'Có. NASOLE tự động chuyển sang chế độ ảnh sản phẩm độ phân giải cao, giữ nguyên đầy đủ bộ lọc, Fit Finder, Bảo quản & FAQ, Wishlist, Giỏ hàng, Thanh toán demo và tải file AR .glb.',
    tags: 'webgl fallback gallery offline performance',
  },
  {
    id: 'faq-care',
    qEn: 'Can I machine-wash NASOLE Knit or EVA slides?',
    qVi: 'Có thể giặt máy vải dệt Knit hoặc dép EVA của NASOLE không?',
    aEn: 'We recommend cold hand-cleaning with mild soap and air drying in the shade. High heat from dryers or hot cycles weakens EVA foam recovery and knit elasticity.',
    aVi: 'Khuyên dùng vệ sinh tay bằng nước mát với xà phòng nhẹ và phơi nơi râm mát. Nhiệt độ cao từ máy sấy hoặc chu trình giặt nóng sẽ làm giảm độ đàn hồi của EVA và sợi dệt.',
    tags: 'wash clean care knit eva water heat',
  },
]
