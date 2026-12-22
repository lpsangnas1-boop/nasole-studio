import type { Layer, Product } from '../data/products.ts'

export type Lang = 'en' | 'vi'
export const langKey = 'sole.lang.v1'

export const translations = {
  en: {
    navCollection: 'Collection',
    navFitFinder: 'Fit Finder',
    navBuilds: 'Builds',
    navDrops: 'Drops',
    navCare: 'Care',
    navTechnology: 'Technology',
    navAbout: 'About',
    searchOpen: 'Search',
    searchHeading: 'Quick search',
    searchSub: 'NASOLE STUDIO / COMMAND PALETTE',
    searchPlaceholder: 'Search shoes, EU 42, Obsidian, X-Ray, AR, Drops...',
    searchEmpty: 'No matching shoes, builds or commands found.',
    searchGroupProducts: 'Models & Colorways',
    searchGroupBuilds: 'Studio & Personal Builds',
    searchGroupCommands: 'Studio Commands',
    searchGroupSections: 'Tabs & Sections',
    searchHint: '↑↓ Navigate · ↵ Open · Esc Close',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    heroKicker: 'Interactive showroom',
    heroSubtitle: 'Engineered for movement.<br />Designed to be explored.',
    viewAll: 'View all 5',
    storyNav: 'Story chapters',
    storySkip: 'Skip to collection',
    storyFormTag: 'Form',
    storyFormTitle: 'Every <br />angle',
    storyLayersTag: 'Construction',
    storyLayersTitle: 'Taken <br />apart',
    storyLayersCopy: '{count} layers make the shoe, from the upper to the rubber under your foot.',
    storyXrayTag: 'X-Ray',
    storyXrayTitle: 'Under <br />the skin',
    storyStrideTag: 'Movement',
    storyStrideTitle: 'One <br />step',
    storyStrideCopy:
      'Follow the load from heel to toe. Blue is light pressure, red is the highest. The colors are an illustration, not a measurement.',
    storyHeel: 'Heel strike',
    storyMid: 'Midstance',
    storyToe: 'Toe-off',
    storyFinaleTag: 'Your turn',
    storyFinaleTitle: 'Make it <br />yours',
    storyFinaleCopy: 'Choose the colors, find your size and see the shoe in your own space.',
    skipIntro: 'Skip intro',
    replayIntro: 'Replay intro',
    swipeHint: '↔ Swipe to rotate',
    dragHint: 'Drag to rotate',
    inspectWord: 'Inspect',
    back: 'Back',
    technology: 'Technology',
    explodedView: 'Exploded',
    explodedTail: ' view',
    collectionTitle: 'Collection',
    collectionNote: 'Five silhouettes. Fifteen colorways.<br />Select a pair to inspect its construction.',
    compareModels: 'Compare models',
    compare2: 'Compare 2',
    allCategory: 'All',
    anySize: 'Any size',
    sortFeatured: 'Featured',
    sortPriceAsc: 'Price: Low → High',
    sortPriceDesc: 'Price: High → Low',
    sortWeightAsc: 'Weight: Lightest',
    resultsCount: 'Showing {shown} of {total} models',
    emptyFilter: 'No models match the active filters.',
    resetFilters: 'Reset filters',
    studioKicker: 'Studio materials dossier',
    aboutTitle: 'Built to move',
    dossier1Title: 'Last & ergonomics',
    dossier1Body:
      'The last gives each shoe its shape. Velocity X curves up at the toe. Court 01 uses a flatter base and a higher collar.',
    dossier2Title: 'Layered architecture',
    dossier2Body:
      'Peel back the upper and footbed to see how foam, a woven carbon plate and rubber tread fit together.',
    dossier3Title: 'Concept studio',
    dossier3Body:
      'NASOLE is a concept footwear studio by Nas. We use digital prototypes to explore how changing a material changes the feel of a silhouette.',
    loupeHint: 'Hover sample · 2.4× loupe',
    closingLine: 'Find the pair that moves with you.',
    exploreCollection: 'Explore the collection',
    footerNote:
      'NASOLE is a concept 3D footwear studio by Nas. All products, prices and specifications are for demonstration.',
    backToTop: 'Back to top ↑',
    layerSeparation: 'Layer separation',
    selectLayerPrompt: 'Select a layer to inspect its material.',
    colorway: 'Colorway',
    customLab: 'Custom Lab',
    bespokeTitle: 'Bespoke Lab',
    bespokeSub: 'Customize 3D parts',
    selectSize: 'Select size',
    sizeFinder: 'Size finder (cm)',
    footLength: 'Foot length',
    fitNarrow: 'Narrow',
    fitStandard: 'Standard',
    fitWide: 'Wide',
    applySize: 'Apply {label}',
    fitNote: "True to size · Concept fit, men's conversions are approximate.",
    demoSpec: 'Concept footwear · Demonstration specifications',
    addToCart: 'Add to cart',
    soldOut: 'Sold out',
    darkMode: 'Dark',
    lightMode: 'Light',
    xrayMode: 'X-Ray',
    clayMode: 'Clay',
    spinBtn: 'Spin 360°',
    flexBtn: 'Flex',
    recordBtn: 'Rec 360°',
    recordingBtn: 'Rec {pct}%',
    statsBtn: 'Stats',
    qualityAuto: 'Auto',
    qualityUltra: 'Ultra',
    qualityEco: 'Eco',
    snapshot: 'Snapshot',
    savedCheck: 'Saved ✓',
    arBtn: 'AR',
    shareBtn: 'Share',
    saveWish: 'Save',
    savedWish: 'Saved',
    resetBtn: 'Reset',
    shareLink: 'Share link',
    tabCart: 'Cart',
    tabSaved: 'Saved',
    tabOrders: 'Orders',
    yourCart: 'Your cart',
    demoReceipt: 'Demo receipt',
    savedTitle: 'Saved builds',
    ordersTitle: 'Order history',
    emptyCartTitle: 'Your cart is empty.',
    emptyCartBody: 'Start with Velocity X and explore its layered sole.',
    emptySavedTitle: 'No saved pairs yet.',
    emptySavedBody: 'Tap the heart on any silhouette or Custom Lab build to keep it here.',
    emptyOrdersTitle: 'No demo orders yet.',
    emptyOrdersBody: 'Completed demonstration orders will appear here with printable receipts.',
    checkoutOptions: 'Promo code, shipping & recipient',
    promoPlaceholder: 'Code: NASOLE10 or STUDIO20',
    applyPromo: 'Apply',
    shippingLabel: 'Shipping',
    shipStandard: 'Standard · Free',
    shipExpress: 'Express · $15',
    recipientName: 'Recipient',
    recipientEmail: 'Email',
    recipientCity: 'City',
    subtotalLabel: 'Subtotal',
    discountLabel: 'Discount',
    totalLabel: 'Total',
    completeDemoOrder: 'Complete demo order',
    returnToShowroom: 'Return to showroom',
    printReceipt: 'Print / Save receipt',
    viewReceipt: 'View receipt',
    clearHistory: 'Clear history',
    arHeading: 'View in AR',
    arSub: 'NASOLE STUDIO / AUGMENTED REALITY',
    arCopy: 'Scan this QR code with a phone camera to open the silhouette on mobile, or download the embedded GLB model.',
    arCopyPhone: 'Point your camera at the floor to place the shoe there at its real size.',
    arLaunchAndroid: 'Launch AR (Scene Viewer)',
    arLaunchIos: 'View in your space',
    arSafariNote: 'To see the shoe in your space, open this page in Safari.',
    arColorNote: 'The AR model is shown in',
    arDownloadGlb: 'Download 3D model (.glb)',
    arCopyUrl: 'Copy mobile link',
    arLocalNote: 'Local preview detected: to scan from a phone, run Vite with --host on your LAN or deploy over HTTPS.',
    compareHeading: 'Compare models',
    compareSub: 'NASOLE STUDIO / SIDE-BY-SIDE',
    tabBuilds: 'Builds',
    buildsDrawerTitle: 'Your builds',
    emptyBuildsTitle: 'No saved Bespoke builds yet.',
    emptyBuildsBody: 'Open Bespoke Lab inside any shoe inspector and click Save Build to keep your custom colorways here.',
    saveBuildBtn: 'Save build',
    buildNamePlaceholder: 'Name this build (optional)',
    buildSavedMsg: 'Saved "{name}" to Builds',
    load3d: 'Load in 3D',
    copyLink: 'Copy link',
    linkCopied: 'Copied ✓',
    fitKicker: 'NASOLE LAB / 04-STEP ADVISOR',
    fitTitle: 'Fit Finder',
    fitNoteSub: 'Answer four quick prompts to score every silhouette across five studio performance metrics.',
    fitStep1: '01 · Primary purpose',
    fitStep2: '02 · Typical surface',
    fitStep3: '03 · Preferred ride feel',
    fitStep4: '04 · Foot length & width',
    fitActRunning: 'Tempo Running',
    fitActRunningSub: 'Speedwork, daily road miles & rebound',
    fitActBasketball: 'Court & Hoops',
    fitActBasketballSub: 'Lateral cuts, ankle collar & hardwood grip',
    fitActStreet: 'Everyday Street',
    fitActStreetSub: 'Clean silhouette for all-day city walking',
    fitActRecovery: 'Post-Run Recovery',
    fitActRecoverySub: 'Featherweight slip-on arch relief',
    fitActOutdoor: 'Trail & Outdoor',
    fitActOutdoorSub: 'Deep lugs, toe armor & wet rock stability',
    fitSurfRoad: 'Paved Road & Track',
    fitSurfCourt: 'Indoor / Outdoor Court',
    fitSurfCity: 'City Concrete',
    fitSurfIndoor: 'Home / Gym / Poolside',
    fitSurfTrail: 'Dirt, Gravel & Ridge',
    fitFeelUltralight: 'Ultralight',
    fitFeelUltralightSub: 'Minimum grams, maximum airflow',
    fitFeelResponsive: 'Responsive Snap',
    fitFeelResponsiveSub: 'Carbon bounce and energetic toe-off',
    fitFeelPlush: 'Plush Cushion',
    fitFeelPlushSub: 'Soft step-in and forgiving impact',
    fitFeelLocked: 'Locked & Rugged',
    fitFeelLockedSub: 'High stability and aggressive traction',
    fitPrev: 'Back',
    fitNext: 'Next step',
    fitTopMatch: 'Top studio match',
    fitMatchBadge: '{pct}% Match',
    fitRecommendedSize: 'Recommended size: EU {eu}',
    fitRunnerUp: 'Runner-up',
    fitInspectCta: 'Inspect {name} · EU {eu}',
    radarWeight: 'Light',
    radarCushion: 'Cushion',
    radarGrip: 'Grip',
    radarBreath: 'Airflow',
    radarStability: 'Stable',
    buildsKicker: 'BESPOKE ARCHIVE / CUSTOM 3D',
    buildsTitle: 'Studio Builds',
    buildsSub: 'Curated Bespoke Lab editions and your own saved builds — load any colorway live into the 3D inspector.',
    buildsFilterAll: 'All builds',
    buildsFilterStudio: 'Studio curated',
    buildsFilterMine: 'My builds ({count})',
    buildsEmptyMine: 'You have not saved a personal build yet. Customize any shoe in Bespoke Lab and click Save Build.',
    dropsKicker: 'RELEASE CALENDAR / LIMITED',
    dropsTitle: 'Drops & Lookbook',
    dropsSub: 'Upcoming numbered studio prototypes with live countdowns and editorial styling cards.',
    dropsUpcoming: 'Next in queue',
    dropsLookbookTitle: 'Editorial Lookbook',
    dropsDays: 'Days',
    dropsHours: 'Hrs',
    dropsMins: 'Min',
    dropsSecs: 'Sec',
    dropsNotifyPlaceholder: 'Enter email for drop alert',
    dropsNotifyBtn: 'Notify me',
    dropsSubscribedBtn: 'Subscribed ✓',
    dropsInvalidEmail: 'Enter a valid email address.',
    dropsSubscribedNote: 'Alert saved locally for {email} (concept demo).',
    dropsPreview3d: 'Preview 3D proto',
    dropsOpenLook: 'Inspect look',
    careKicker: 'JOURNAL / CARE & SUPPORT',
    careTitle: 'Journal & Care',
    careSub: 'Cleaning protocols for all four NASOLE materials, concept studio policies and quick answers.',
    careDoLabel: 'Recommended',
    careDontLabel: 'Avoid',
    careInspectMaterial: 'Inspect {name} loupe →',
    carePoliciesTitle: 'Studio Standards',
    careFaqTitle: 'Frequently Asked Questions',
    careFaqSearch: 'Filter questions (e.g. AR, size, X-Ray, knit, NASOLE10)...',
    careFaqEmpty: 'No questions match that keyword.',
  },
  vi: {
    navCollection: 'Bộ sưu tập',
    navFitFinder: 'Tìm giày',
    navBuilds: 'Bản phối',
    navDrops: 'Mở bán',
    navCare: 'Bảo quản',
    navTechnology: 'Công nghệ',
    navAbout: 'Vật liệu',
    searchOpen: 'Tìm kiếm',
    searchHeading: 'Tìm kiếm nhanh',
    searchSub: 'NASOLE STUDIO / BẢNG LỆNH NHANH',
    searchPlaceholder: 'Tìm mẫu giày, EU 42, Obsidian, X-Ray, AR, Drops...',
    searchEmpty: 'Không tìm thấy mẫu giày, bản phối hoặc lệnh phù hợp.',
    searchGroupProducts: 'Mẫu giày & Phối màu',
    searchGroupBuilds: 'Bản phối Studio & Cá nhân',
    searchGroupCommands: 'Lệnh nhanh Studio',
    searchGroupSections: 'Các mục trên trang',
    searchHint: '↑↓ Di chuyển · ↵ Mở ngay · Esc Đóng',
    soundOn: 'Bật âm',
    soundOff: 'Tắt âm',
    heroKicker: 'Phòng trưng bày tương tác',
    heroSubtitle: 'Thiết kế cho chuyển động.<br />Chế tác để khám phá.',
    viewAll: 'Xem cả 5 mẫu',
    storyNav: 'Các chương giới thiệu',
    storySkip: 'Tới bộ sưu tập',
    storyFormTag: 'Hình dáng',
    storyFormTitle: 'Mọi <br />góc nhìn',
    storyLayersTag: 'Cấu tạo',
    storyLayersTitle: 'Tách <br />từng lớp',
    storyLayersCopy: 'Đôi giày gồm {count} lớp, từ thân giày đến lớp cao su dưới bàn chân.',
    storyXrayTag: 'X-Ray',
    storyXrayTitle: 'Nhìn <br />xuyên thấu',
    storyStrideTag: 'Chuyển động',
    storyStrideTitle: 'Một <br />bước chân',
    storyStrideCopy:
      'Theo dõi lực đi từ gót đến mũi. Màu xanh dương là lực nhẹ, màu đỏ là mạnh nhất. Màu chỉ để minh họa, không phải số đo.',
    storyHeel: 'Chạm gót',
    storyMid: 'Cả bàn chân',
    storyToe: 'Nhấc gót',
    storyFinaleTag: 'Đến lượt bạn',
    storyFinaleTitle: 'Tạo đôi <br />của bạn',
    storyFinaleCopy: 'Chọn màu, tìm cỡ vừa chân và xem giày trong không gian của bạn.',
    skipIntro: 'Bỏ qua intro',
    replayIntro: 'Xem lại intro',
    swipeHint: '↔ Vuốt để xoay',
    dragHint: 'Kéo để xoay',
    inspectWord: 'Khám phá',
    back: 'Quay lại',
    technology: 'Công nghệ',
    explodedView: 'Tách lớp',
    explodedTail: '',
    collectionTitle: 'Bộ sưu tập',
    collectionNote: 'Năm phom dáng. Mười lăm phối màu.<br />Chọn một đôi để soi chi tiết kết cấu.',
    compareModels: 'So sánh mẫu',
    compare2: 'So sánh 2',
    allCategory: 'Tất cả',
    anySize: 'Mọi cỡ',
    sortFeatured: 'Mặc định',
    sortPriceAsc: 'Giá: Thấp → Cao',
    sortPriceDesc: 'Giá: Cao → Thấp',
    sortWeightAsc: 'Nhẹ nhất',
    resultsCount: 'Hiển thị {shown} / {total} mẫu',
    emptyFilter: 'Không có mẫu giày nào khớp bộ lọc hiện tại.',
    resetFilters: 'Đặt lại bộ lọc',
    studioKicker: 'Hồ sơ vật liệu studio',
    aboutTitle: 'Sinh ra để chuyển động',
    dossier1Title: 'Phom dáng & công thái học',
    dossier1Body:
      'Phom tạo nên cá tính từng đôi giày. Velocity X vuốt cong phần mũi, còn Court 01 dùng đế phẳng và cổ cao ôm cổ chân.',
    dossier2Title: 'Kiến trúc đa lớp',
    dossier2Body:
      'Tách rời thân giày và lót đế để xem lớp đệm EVA, tấm sợi carbon và vân cao su khớp nối với nhau ra sao.',
    dossier3Title: 'Concept studio',
    dossier3Body:
      'NASOLE là studio giày concept 3D của Nas. Các nguyên mẫu số giúp khám phá cách vật liệu thay đổi cảm giác của từng phom dáng.',
    loupeHint: 'Rê chuột soi · Kính lúp 2.4×',
    closingLine: 'Tìm đôi giày đồng điệu với nhịp bước của bạn.',
    exploreCollection: 'Khám phá bộ sưu tập',
    footerNote:
      'NASOLE là studio giày concept 3D của Nas. Toàn bộ sản phẩm, giá và thông số chỉ phục vụ trình diễn.',
    backToTop: 'Lên đầu trang ↑',
    layerSeparation: 'Độ tách lớp',
    selectLayerPrompt: 'Chọn một lớp để xem mô tả vật liệu.',
    colorway: 'Phối màu',
    customLab: 'Custom Lab',
    bespokeTitle: 'Bespoke Lab',
    bespokeSub: 'Tự phối màu 3D',
    selectSize: 'Chọn cỡ giày',
    sizeFinder: 'Đo cỡ chân (cm)',
    footLength: 'Chiều dài bàn chân',
    fitNarrow: 'Thon',
    fitStandard: 'Chuẩn',
    fitWide: 'Bè ngang',
    applySize: 'Chọn cỡ {label}',
    fitNote: 'Đúng cỡ tiêu chuẩn · Quy đổi cỡ nam mang tính tham khảo.',
    demoSpec: 'Giày concept · Thông số minh họa',
    addToCart: 'Thêm vào giỏ',
    soldOut: 'Hết hàng',
    darkMode: 'Tối',
    lightMode: 'Sáng',
    xrayMode: 'X-Ray',
    clayMode: 'Đất sét',
    spinBtn: 'Xoay 360°',
    flexBtn: 'Nhún đế',
    recordBtn: 'Quay 360°',
    recordingBtn: 'Quay {pct}%',
    statsBtn: 'Thông số',
    qualityAuto: 'Tự động',
    qualityUltra: 'Siêu nét',
    qualityEco: 'Tiết kiệm',
    snapshot: 'Chụp ảnh',
    savedCheck: 'Đã lưu ✓',
    arBtn: 'AR',
    shareBtn: 'Chia sẻ',
    saveWish: 'Lưu',
    savedWish: 'Đã lưu',
    resetBtn: 'Đặt lại',
    shareLink: 'Chia sẻ link',
    tabCart: 'Giỏ hàng',
    tabSaved: 'Đã lưu',
    tabOrders: 'Đơn hàng',
    yourCart: 'Giỏ hàng',
    demoReceipt: 'Phiếu minh họa',
    savedTitle: 'Mẫu đã lưu',
    ordersTitle: 'Lịch sử đơn hàng',
    emptyCartTitle: 'Giỏ hàng đang trống.',
    emptyCartBody: 'Bắt đầu với Velocity X để khám phá bộ đế đa lớp.',
    emptySavedTitle: 'Chưa có mẫu nào được lưu.',
    emptySavedBody: 'Bấm biểu tượng tim trên bất kỳ mẫu giày hoặc bản Bespoke Lab nào để lưu tại đây.',
    emptyOrdersTitle: 'Chưa có đơn minh họa nào.',
    emptyOrdersBody: 'Các đơn demo đã tạo sẽ lưu tại đây để bạn xem hoặc in lại phiếu bất cứ lúc nào.',
    checkoutOptions: 'Mã ưu đãi, vận chuyển & người nhận',
    promoPlaceholder: 'Mã: NASOLE10 hoặc STUDIO20',
    applyPromo: 'Áp dụng',
    shippingLabel: 'Vận chuyển',
    shipStandard: 'Tiêu chuẩn · Miễn phí',
    shipExpress: 'Hỏa tốc · $15',
    recipientName: 'Người nhận',
    recipientEmail: 'Email',
    recipientCity: 'Thành phố',
    subtotalLabel: 'Tạm tính',
    discountLabel: 'Giảm giá',
    totalLabel: 'Tổng cộng',
    completeDemoOrder: 'Hoàn tất đơn demo',
    returnToShowroom: 'Quay lại showroom',
    printReceipt: 'In / Lưu phiếu',
    viewReceipt: 'Xem phiếu',
    clearHistory: 'Xóa lịch sử',
    arHeading: 'Xem thử AR',
    arSub: 'NASOLE STUDIO / THỰC TẾ TĂNG CƯỜNG',
    arCopy: 'Quét mã QR bằng camera điện thoại để mở mẫu giày trên di động, hoặc tải trực tiếp tệp mô hình 3D GLB.',
    arCopyPhone: 'Hướng camera xuống sàn để đặt giày vào đó với kích thước thật.',
    arLaunchAndroid: 'Mở AR (Scene Viewer)',
    arLaunchIos: 'Xem trong phòng của bạn',
    arSafariNote: 'Để xem giày trong phòng của bạn, hãy mở trang này bằng Safari.',
    arColorNote: 'Mẫu AR hiển thị màu',
    arDownloadGlb: 'Tải mô hình 3D (.glb)',
    arCopyUrl: 'Sao chép link di động',
    arLocalNote: 'Đang chạy cục bộ (localhost): để quét bằng điện thoại, hãy chạy Vite với --host trong mạng LAN hoặc deploy HTTPS.',
    compareHeading: 'So sánh mẫu',
    compareSub: 'NASOLE STUDIO / SO SÁNH SONG SONG',
    tabBuilds: 'Bản phối',
    buildsDrawerTitle: 'Bản phối đã lưu',
    emptyBuildsTitle: 'Chưa có bản phối Bespoke nào.',
    emptyBuildsBody: 'Mở Bespoke Lab trong Inspector của bất kỳ đôi giày nào và bấm Lưu bản phối để quản lý tại đây.',
    saveBuildBtn: 'Lưu bản phối',
    buildNamePlaceholder: 'Đặt tên bản phối (tuỳ chọn)',
    buildSavedMsg: 'Đã lưu "{name}" vào Bản phối',
    load3d: 'Mở trên 3D',
    copyLink: 'Chép link',
    linkCopied: 'Đã chép ✓',
    fitKicker: 'NASOLE LAB / TƯ VẤN 4 BƯỚC',
    fitTitle: 'Tìm đôi phù hợp',
    fitNoteSub: 'Chọn nhanh 4 tiêu chí để chấm điểm từng mẫu giày theo 5 chỉ số hiệu năng của studio.',
    fitStep1: '01 · Mục đích sử dụng',
    fitStep2: '02 · Bề mặt di chuyển',
    fitStep3: '03 · Cảm giác đệm mong muốn',
    fitStep4: '04 · Chiều dài & độ rộng chân',
    fitActRunning: 'Chạy tốc độ',
    fitActRunningSub: 'Chạy bộ hàng ngày, nhẹ và bật lực tốt',
    fitActBasketball: 'Bóng rổ & Sân đấu',
    fitActBasketballSub: 'Khóa cổ chân cao và bám sân chuyển hướng',
    fitActStreet: 'Đi phố hằng ngày',
    fitActStreetSub: 'Phom gọn đẹp, mang êm suốt cả ngày',
    fitActRecovery: 'Phục hồi sau tập',
    fitActRecoverySub: 'Siêu nhẹ không dây, nâng đỡ vòm chân',
    fitActOutdoor: 'Địa hình & Dã ngoại',
    fitActOutdoorSub: 'Đế gai sâu, giáp mũi và chống trượt đá ướt',
    fitSurfRoad: 'Đường nhựa & Sân chạy',
    fitSurfCourt: 'Sân gỗ / Sân bóng rổ',
    fitSurfCity: 'Vỉa hè & Đô thị',
    fitSurfIndoor: 'Trong nhà / Gym / Hồ bơi',
    fitSurfTrail: 'Đường đất, sỏi & Núi',
    fitFeelUltralight: 'Siêu nhẹ thoáng',
    fitFeelUltralightSub: 'Tối giản trọng lượng và thoáng khí tối đa',
    fitFeelResponsive: 'Đàn hồi bật lực',
    fitFeelResponsiveSub: 'Tấm carbon đẩy bước nhanh nhạy',
    fitFeelPlush: 'Êm ái thư giãn',
    fitFeelPlushSub: 'Đệm mềm giảm chấn mượt mà',
    fitFeelLocked: 'Chắc chắn & Bám chặt',
    fitFeelLockedSub: 'Ổn định cao và bám mặt đường tối đa',
    fitPrev: 'Quay lại',
    fitNext: 'Bước tiếp',
    fitTopMatch: 'Gợi ý phù hợp nhất',
    fitMatchBadge: 'Hợp {pct}%',
    fitRecommendedSize: 'Cỡ khuyên dùng: EU {eu}',
    fitRunnerUp: 'Lựa chọn thứ 2',
    fitInspectCta: 'Mở {name} · EU {eu}',
    radarWeight: 'Nhẹ',
    radarCushion: 'Độ êm',
    radarGrip: 'Độ bám',
    radarBreath: 'Thoáng',
    radarStability: 'Ổn định',
    buildsKicker: 'KHO BESPOKE / PHỐI MÀU 3D',
    buildsTitle: 'Bản phối Studio',
    buildsSub: 'Các phiên bản Bespoke Lab tuyển chọn và bản thiết kế cá nhân — bấm để nạp trực tiếp vào 3D Inspector.',
    buildsFilterAll: 'Tất cả bản phối',
    buildsFilterStudio: 'Studio tuyển chọn',
    buildsFilterMine: 'Của tôi ({count})',
    buildsEmptyMine: 'Bạn chưa lưu bản phối cá nhân nào. Hãy mở Bespoke Lab trên một mẫu giày và bấm Lưu bản phối.',
    dropsKicker: 'LỊCH MỞ BÁN / GIỚI HẠN',
    dropsTitle: 'Drops & Lookbook',
    dropsSub: 'Đếm ngược các phiên bản prototype giới hạn kèm thẻ Lookbook mở thẳng phối màu 3D.',
    dropsUpcoming: 'Sắp mở bán tiếp theo',
    dropsLookbookTitle: 'Editorial Lookbook',
    dropsDays: 'Ngày',
    dropsHours: 'Giờ',
    dropsMins: 'Phút',
    dropsSecs: 'Giây',
    dropsNotifyPlaceholder: 'Nhập email nhận thông báo mở bán',
    dropsNotifyBtn: 'Báo cho tôi',
    dropsSubscribedBtn: 'Đã đăng ký ✓',
    dropsInvalidEmail: 'Vui lòng nhập địa chỉ email hợp lệ.',
    dropsSubscribedNote: 'Đã lưu đăng ký cục bộ cho {email} (minh họa).',
    dropsPreview3d: 'Xem trước 3D',
    dropsOpenLook: 'Mở phối màu 3D',
    careKicker: 'NHẬT KÝ / BẢO QUẢN & HỖ TRỢ',
    careTitle: 'Bảo quản & FAQ',
    careSub: 'Hướng dẫn vệ sinh chuẩn cho 4 vật liệu NASOLE, chính sách studio và câu hỏi thường gặp.',
    careDoLabel: 'Nên làm',
    careDontLabel: 'Tránh',
    careInspectMaterial: 'Soi kính lúp {name} →',
    carePoliciesTitle: 'Tiêu chuẩn Studio',
    careFaqTitle: 'Câu hỏi thường gặp',
    careFaqSearch: 'Lọc câu hỏi (vd: AR, size, X-Ray, knit, NASOLE10)...',
    careFaqEmpty: 'Không có câu hỏi nào khớp từ khóa vừa nhập.',
  },
} as const

export type I18nKey = keyof typeof translations.en

const viProducts: Record<
  string,
  { category: string; description: string; hotspots: readonly { title: string; description: string }[] }
> = {
  'velocity-x': {
    category: 'Chạy bộ hiệu năng',
    description:
      'Giày chạy cổ thấp với thân lưới thoáng khí, đế đệm tạo khối và điểm nhấn acid lime dưới gót.',
    hotspots: [
      { title: 'Thân lưới mở', description: 'Lưới dệt mở ôm gọn mũi bàn chân với lớp phủ cong bảo vệ mép mũi.' },
      { title: 'Cầu dây đan', description: 'Hệ dây đan chéo đi qua các cặp khoen dọc theo lưỡi gà có đệm.' },
      { title: 'Đế giữa tạo khối', description: 'Lớp đệm EVA liền mạch nằm giữa lót chân và các mảng cao su bám đường.' },
      { title: 'Đế cao su rời', description: 'Các mảng cao su tách riêng ở gót và mũi, tạo rãnh giảm trọng lượng ở eo đế.' },
    ],
  },
  'court-01': {
    category: 'Bóng rổ',
    description:
      'Cổ cao ôm chắc và các mảng thân xếp lớp tạo dáng đặc trưng, kết thúc bằng đế cao su phẳng bám sân.',
    hotspots: [
      { title: 'Cổ cao đệm dày', description: 'Lớp đệm dày bao quanh cổ chân phía trên mảng thân da có vân.' },
      { title: 'Cầu dây đan', description: 'Hệ dây đan chéo giữ chắc mu bàn chân khi đổi hướng gấp.' },
      { title: 'Đế cao su bám sân', description: 'Rãnh xoay tròn dưới mũi hỗ trợ xoay trụ nhanh và ổn định.' },
    ],
  },
  'street-90': {
    category: 'Sneaker đường phố',
    description:
      'Sneaker cổ thấp với đường may đồng màu, mũi bọc da lộn nhiều lớp và bộ đế cupsole cổ điển.',
    hotspots: [
      { title: 'Mũi da lộn', description: 'Mảng da lộn bo cong bao viền phía trước phần thân dệt.' },
      { title: 'Đế Cupsole', description: 'Thành đế có vân ôm quanh lòng chân và nối thân giày bằng đường chỉ nổi.' },
      { title: 'Vân cao su hình thoi', description: 'Các khối cao su bám đường phân bổ đều dọc mũi và gót.' },
    ],
  },
  drift: {
    category: 'Dép đúc',
    description:
      'Dép mũi hở đúc từ một quai bản rộng có gân, lòng dép nâng vòm bàn chân và đế cong êm ái.',
    hotspots: [
      { title: 'Quai đúc có gân', description: 'Một dải quai cong vắt ngang mu bàn chân với các đường gân đúc nổi.' },
      { title: 'Lòng dép ôm gót', description: 'Gờ nâng nhẹ quanh gót giúp cố định bàn chân trên bề mặt chống trượt.' },
      { title: 'Đế đệm nguyên khối', description: 'Lớp đệm EVA cong nhẹ nâng đỡ vòm chân suốt cả ngày.' },
    ],
  },
  terrain: {
    category: 'Boot dã ngoại',
    description:
      'Boot buộc dây cổ đệm đôi, khoen kim loại tương phản và đế gai khối sâu cho địa hình gồ ghề.',
    hotspots: [
      { title: 'Cổ đệm đôi', description: 'Hai lớp đệm mềm bao quanh miệng cổ boot bảo vệ mắt cá.' },
      { title: 'Mũi bọc cao su', description: 'Viền cao su gia cố ôm sát mũi và hai bên sườn chống va đập.' },
      { title: 'Đế gai khối sâu', description: 'Các khối cao su sâu xếp so le dưới gót và mũi giúp bám địa hình tốt.' },
    ],
  },
}

const viLayers: Record<Layer, (p: Product) => string> = {
  Upper: (p) =>
    p.profile === 'slide'
      ? 'Quai đơn có gân vắt cong ôm qua mu bàn chân.'
      : p.profile === 'boot'
        ? 'Mũi bọc cao su gia cố nối liền cổ đệm bảo vệ mắt cá.'
        : 'Thân giày tạo hình theo phom, liên kết eo giày và gót bằng cầu đỡ đúc.',
  Insole: () => 'Lót đế tạo khối nâng vòm bàn chân và ôm gọn phần gót.',
  Midsole: (p) =>
    p.profile === 'slide'
      ? 'Đệm EVA đúc nguyên khối tạo mặt đế cong nâng đỡ bàn chân.'
      : 'Khung đệm EVA tạo khối bao bọc lõi giảm chấn nằm dưới vòm chân.',
  Shank: () => 'Tấm sợi carbon dệt chéo mỏng bắc qua eo đế, hai đầu uốn cong ẩn trong đế giữa.',
  Core: () => 'Hai mật độ đệm lồng nhau tạo lõi trong mềm mại và viền ngoài chắc chắn.',
  Outsole: (p) =>
    p.profile === 'boot'
      ? 'Các khối gai cao su sâu xếp hàng so le tại gót và mũi.'
      : 'Bề mặt cao su phân vùng trải dọc gót và phần tiếp đất mũi chân.',
}

let currentLang: Lang = 'en'
const listeners = new Set<(lang: Lang) => void>()

export function initLang(): Lang {
  try {
    const stored = localStorage.getItem(langKey)
    if (stored === 'vi' || stored === 'en') currentLang = stored
  } catch {
    /* Continue with default English. */
  }
  return currentLang
}

export function getLang(): Lang {
  return currentLang
}

export function setLang(next: Lang) {
  if (next === currentLang) return
  currentLang = next
  try {
    localStorage.setItem(langKey, next)
  } catch {
    /* Continue without storage. */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next
  for (const fn of listeners) fn(next)
}

export function onLangChange(fn: (lang: Lang) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function formatText(lang: Lang, key: I18nKey, vars?: Record<string, string | number>) {
  let out: string = translations[lang][key]
  if (vars) {
    for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v))
  }
  return out
}

export function t(key: I18nKey, vars?: Record<string, string | number>) {
  return formatText(currentLang, key, vars)
}

export function productCopy(p: Product, lang: Lang = currentLang) {
  if (lang === 'vi' && viProducts[p.id]) return viProducts[p.id]
  return {
    category: p.category,
    description: p.description,
    hotspots: p.hotspots.map((h) => ({ title: h.title, description: h.description })),
  }
}

export function layerCopy(part: Layer, p: Product, lang: Lang = currentLang) {
  if (lang === 'vi') return viLayers[part](p)
  const en: Record<Layer, string> = {
    Upper:
      p.profile === 'slide'
        ? 'A single ribbed band arches over the foot.'
        : p.profile === 'boot'
          ? 'A reinforced toe guard meets the padded ankle cuff.'
          : 'A shaped upper wraps the last. A molded bridge links the waist and heel.',
    Insole: 'A contoured footbed follows the arch and cups the heel.',
    Midsole:
      p.profile === 'slide'
        ? 'Molded foam forms the curved platform under the foot.'
        : 'A sculpted EVA shell surrounds the insert beneath the arch.',
    Shank: 'A thin carbon twill plate bridges the arch. Its curved tips sit inside the midsole.',
    Core: 'Two nested foam densities form a soft inner cushion and a firmer perimeter.',
    Outsole:
      p.profile === 'boot'
        ? 'Deep rubber lugs form staggered rows at the heel and toe.'
        : 'A segmented rubber surface traces the heel and forefoot.',
  }
  return en[part]
}

export function applyStaticTranslations() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = currentLang
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as I18nKey | undefined
    if (!key || !(key in translations.en)) return
    if (node.dataset.i18nHtml === 'true') node.innerHTML = t(key)
    else node.textContent = t(key)
  })
}
