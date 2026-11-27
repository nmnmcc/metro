export type Language = "en" | "zh-Hant" | "ar";
type Localized = Readonly<Record<Language, string>>;

export interface Photo {
  id: string;
  name: Localized;
  alt: Localized;
  date: string;
  cell?: number;
  source?: string;
  place: "coast" | "mountains" | "riverside" | "imports";
}

const text = (en: string, zh: string, ar: string): Localized => ({ en, "zh-Hant": zh, ar });

export const photos: readonly Photo[] = [
  {
    id: "coast",
    name: text("Pacific Coast", "太平洋海岸", "ساحل المحيط الهادئ"),
    alt: text(
      "Waves break around rocks below a green cliff.",
      "浪花拍打綠色懸崖下的礁石。",
      "أمواج تتكسر حول صخور أسفل جرف أخضر.",
    ),
    date: "2026-10-24",
    cell: 0,
    place: "coast",
  },
  {
    id: "hills",
    name: text("Golden Meadow", "金色草原", "المرج الذهبي"),
    alt: text(
      "A golden meadow at the foot of an evergreen forest and mountains.",
      "常綠森林與高山腳下的金色草原。",
      "مرج ذهبي عند سفح غابة دائمة الخضرة وجبال.",
    ),
    date: "2026-10-19",
    cell: 1,
    place: "mountains",
  },
  {
    id: "lake",
    name: text("Blue Hour", "藍調時刻", "الساعة الزرقاء"),
    alt: text(
      "A purple sunset reflects in a still alpine lake.",
      "紫色晚霞倒映在平靜的高山湖中。",
      "غروب أرجواني ينعكس على بحيرة جبلية هادئة.",
    ),
    date: "2026-10-08",
    cell: 2,
    place: "mountains",
  },
  {
    id: "summer",
    name: text("Alpine Lake", "高山湖泊", "البحيرة الجبلية"),
    alt: text(
      "Pines and granite frame a bright blue summer lake.",
      "松樹與花崗岩圍繞著夏季的湛藍湖泊。",
      "أشجار صنوبر وصخور تحيط ببحيرة صيفية زرقاء.",
    ),
    date: "2026-07-17",
    cell: 3,
    place: "mountains",
  },
  {
    id: "winter",
    name: text("First Snow", "初雪", "أول تساقط للثلوج"),
    alt: text(
      "Snow covers an evergreen forest below a mountain.",
      "山腳下的常綠森林被白雪覆蓋。",
      "ثلج يغطي غابة دائمة الخضرة أسفل جبل.",
    ),
    date: "2026-01-12",
    cell: 4,
    place: "mountains",
  },
  {
    id: "river",
    name: text("River Walk", "河畔漫步", "نزهة على ضفة النهر"),
    alt: text(
      "Orange trees line a river through a mountain town.",
      "橘色秋樹沿著山城的河岸排列。",
      "أشجار برتقالية اللون تصطف على جانبي نهر يمر ببلدة جبلية.",
    ),
    date: "2025-10-28",
    cell: 5,
    place: "riverside",
  },
];

export const albumPreviews = [
  { label: text("Summer", "夏季", "الصيف"), id: "summer" },
  { label: text("Winter", "冬季", "الشتاء"), id: "winter" },
  { label: text("Coast", "海岸", "الساحل"), id: "coast" },
  { label: text("Autumn", "秋季", "الخريف"), id: "river" },
] as const;

export const placeNames = {
  coast: text("Coast", "海岸", "الساحل"),
  mountains: text("Mountains", "山脈", "الجبال"),
  riverside: text("Riverside", "河畔", "ضفة النهر"),
  imports: text("Imports", "匯入", "المستوردات"),
};

export const labels = {
  library: text("Photo library", "相片圖書館", "مكتبة الصور"),
  recent: text("Recent", "最近", "الأخيرة"),
  albums: text("Albums", "相簿", "الألبومات"),
  places: text("Places", "地點", "الأماكن"),
  viewAll: text("View all", "查看全部", "عرض الكل"),
  browse: text("Browse photos", "瀏覽相片", "تصفح الصور"),
  loadingControls: text("Loading components…", "正在載入元件…", "جارٍ تحميل المكونات…"),
  components: text("Components", "元件", "المكونات"),
  settings: text("Settings", "設定", "الإعدادات"),
  language: text("Language", "語言", "اللغة"),
  navigation: text("Navigation", "導覽", "التنقل"),
  commands: text("Photo commands", "相片命令", "أوامر الصور"),
  close: text("Close", "關閉", "إغلاق"),
  back: text("Back", "返回", "رجوع"),
  search: text("Find a photo", "尋找相片", "ابحث عن صورة"),
  sort: text("Sort by", "排序方式", "ترتيب حسب"),
  newest: text("Newest first", "由新到舊", "الأحدث أولاً"),
  name: text("Photo name", "相片名稱", "اسم الصورة"),
  overview: text("Show groups", "顯示群組", "عرض المجموعات"),
  items: text("Show photos", "顯示相片", "عرض الصور"),
  select: text("Select", "選取", "تحديد"),
  selectAll: text("Select all", "全選", "تحديد الكل"),
  clear: text("Clear selection", "清除選取", "مسح التحديد"),
  clearSearch: text("Clear search", "清除搜尋", "امسح البحث"),
  none: text("No photos match your search.", "沒有符合搜尋的相片。", "لا توجد صور تطابق بحثك."),
  remove: text("Remove", "移除", "إزالة"),
  add: text("Add photos", "新增相片", "إضافة صور"),
  removeTitle: text("Remove selected photos?", "要移除選取的相片嗎？", "هل تريد إزالة الصور المحددة؟"),
  removeDescription: text(
    "This removes the photos from this collection.",
    "這會將相片從此收藏中移除。",
    "سيؤدي هذا إلى إزالة الصور من هذه المجموعة.",
  ),
  cancel: text("Cancel", "取消", "إلغاء"),
  previous: text("Previous photo", "上一張相片", "الصورة السابقة"),
  next: text("Next photo", "下一張相片", "الصورة التالية"),
  zoomIn: text("Zoom in", "放大", "تكبير"),
  zoomOut: text("Zoom out", "縮小", "تصغير"),
  share: text("Share photo", "分享相片", "مشاركة الصورة"),
  print: text("Print", "列印", "طباعة"),
  copy: text("Copy link", "複製連結", "نسخ الرابط"),
  copied: text("Link copied.", "已複製連結。", "تم نسخ الرابط."),
  link: text("Photo link", "相片連結", "رابط الصورة"),
  notes: text("Photo notes", "相片備註", "ملاحظات الصورة"),
  draft: text("Notes are saved on this device.", "備註會儲存在此裝置。", "تحفظ الملاحظات على هذا الجهاز."),
  missing: text("Photo unavailable", "找不到相片", "الصورة غير متاحة"),
  goToLibrary: text("Open photo library", "開啟相片圖書館", "فتح مكتبة الصور"),
  importing: text("Adding photos…", "正在新增相片…", "جارٍ إضافة الصور…"),
  imported: text("Photos added.", "已新增相片。", "تمت إضافة الصور."),
  importFailed: text(
    "The photos could not be added. Try a smaller image file.",
    "無法新增相片。請嘗試較小的圖片檔案。",
    "تعذرت إضافة الصور. جرّب ملف صورة أصغر.",
  ),
  grid: text("Photo grid", "相片格線", "شبكة الصور"),
  selected: text("selected", "已選取", "محددة"),
  actionsFor: text("Actions for", "操作", "إجراءات"),
};

export type Label = keyof typeof labels;
export type Translate = (key: Label) => string;
export { default as imageSheet } from "./assets/landscapes.jpg";

export function photoCount(count: number, locale: Language): string {
  const number = new Intl.NumberFormat(locale).format(count);
  if (locale === "zh-Hant") return `${number} 張相片`;
  if (locale === "en") return `${number} ${count === 1 ? "photo" : "photos"}`;
  const forms: Record<Intl.LDMLPluralRule, string> = {
    zero: "صور",
    one: "صورة",
    two: "صورتان",
    few: "صور",
    many: "صورة",
    other: "صورة",
  };
  const plural = new Intl.PluralRules(locale).select(count);
  return plural === "one" || plural === "two" ? forms[plural] : `${number} ${forms[plural]}`;
}
