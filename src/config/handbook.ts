export interface HandbookConfig {
  titleEn: string;
  titleUr: string;
  subtitleUr: string;
  edition: string;
  editionUr: string;
  chaptersCount: number;
  chaptersCountUr: string;
  visualGuidesCount: number;
  visualGuidesCountUr: string;
  fileName: string;
  pdfUrl: string;
  googleDriveFileId: string;
}

export interface HandbookLinks {
  previewUrl: string;
  downloadUrl: string;
  isGoogleDrive: boolean;
  fileName: string;
}

export interface HandbookChapter {
  num: number;
  numUr: string;
  titleUr: string;
  summaryUr: string;
}

/**
 * ============================================================================
 *  OFFICIAL WRITER'S HANDBOOK — SINGLE SOURCE OF TRUTH
 * ============================================================================
 *
 *  Synced with `docs/UNB_Writer_Handbook_Illustrated.docx`
 *  (17 chapters · 24 inline figures/visual guides · Edition 1.0 — December 2026)
 *
 *  HOW TO UPDATE OR SWITCH PDF HOSTING (1-LINE EDIT):
 *  - Option A (Local PDF):      Drop file into `public/docs/UNB_Writer_Handbook_Illustrated.pdf`,
 *                               set `googleDriveFileId` to `""`, and keep `pdfUrl` below as
 *                               `"/docs/UNB_Writer_Handbook_Illustrated.pdf"`.
 *  - Option B (WordPress/CDN):  Set `googleDriveFileId` to `""` and replace `pdfUrl` below with
 *                               your direct HTTPS PDF link.
 *  - Option C (Google Drive):   Paste your Drive File ID or Drive share link into
 *                               `googleDriveFileId` below (ensure link sharing is enabled).
 */
export const HANDBOOK_CONFIG: HandbookConfig = {
  titleEn: "Official Writer's Handbook",
  titleUr: "آفیشل رائٹر ہینڈ بک (مکمل تصویری رہنما کتابچہ)",
  subtitleUr: "رائٹر ہینڈ بک — ناول جمع کروانے سے اشاعت تک مکمل تصویری رہنمائی",
  edition: "Edition 1.0 — December 2026",
  editionUr: "ایڈیشن 1.0 — دسمبر 2026",
  chaptersCount: 17,
  chaptersCountUr: "۱۷",
  visualGuidesCount: 24,
  visualGuidesCountUr: "۲۴",
  fileName: "UNB_Writer_Handbook_Illustrated.pdf",
  pdfUrl: "/docs/UNB_Writer_Handbook_Illustrated.pdf",
  googleDriveFileId: "14Bkg68qEV2-ltT2hhmlp7yFS_sdVfUhP",
};

function extractGoogleDriveFileId(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];

  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryMatch?.[1]) return queryMatch[1];

  const shortMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (shortMatch?.[1]) return shortMatch[1];

  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function getHandbookLinks(): HandbookLinks {
  const driveIdFromConfig = extractGoogleDriveFileId(HANDBOOK_CONFIG.googleDriveFileId);
  const driveIdFromPdfUrl = HANDBOOK_CONFIG.pdfUrl.includes("drive.google.com")
    ? extractGoogleDriveFileId(HANDBOOK_CONFIG.pdfUrl)
    : null;
  const driveId = driveIdFromConfig || driveIdFromPdfUrl;

  if (driveId) {
    return {
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      isGoogleDrive: true,
      fileName: HANDBOOK_CONFIG.fileName,
    };
  }

  return {
    previewUrl: HANDBOOK_CONFIG.pdfUrl,
    downloadUrl: HANDBOOK_CONFIG.pdfUrl,
    isGoogleDrive: false,
    fileName: HANDBOOK_CONFIG.fileName,
  };
}

export function getHandbookDownloadProps(openInNewTab = false) {
  const { downloadUrl, fileName } = getHandbookLinks();
  const isExternal = openInNewTab || /^https?:\/\//i.test(downloadUrl);

  return {
    href: downloadUrl,
    download: fileName,
    rel: "noopener noreferrer",
    ...(isExternal ? { target: "_blank" as const } : {}),
  };
}

export const HANDBOOK_CHAPTERS: HandbookChapter[] = [
  {
    num: 1,
    numUr: "۱",
    titleUr: "خوش آمدید",
    summaryUr: "اُردو ناول بینک رائٹر پورٹل کا تعارف، بنیادی سہولیات اور شفاف نظام کا جائزہ۔",
  },
  {
    num: 2,
    numUr: "۲",
    titleUr: "ہم نے یہ پورٹل کیوں بنایا؟",
    summaryUr: "ای میل کے بجائے منظم پورٹل کی ضرورت، مصنفین کا اعتماد اور ہمارے مستقبل کے اہداف۔",
  },
  {
    num: 3,
    numUr: "۳",
    titleUr: "پورٹل کے صفحات",
    summaryUr: "ہوم، رائٹرز ڈائریکٹری، اسپاٹ لائٹس، ٹریکنگ، سبمیشن فارم اور مدد کے صفحات کا نقشہ۔",
  },
  {
    num: 4,
    numUr: "۴",
    titleUr: "جمع کروانے سے پہلے تیاری",
    summaryUr: "مسودے کی ترتیب، یونی کوڈ اُردو فونٹ، عنوان، صنف اور خلاصے کی پیشگی تیاری۔",
  },
  {
    num: 5,
    numUr: "۵",
    titleUr: "ناول جمع کروانے کا مرحلہ وار طریقہ",
    summaryUr: "مصنف کی معلومات، Auto-fill سہولت، ناول فارم اور مسودہ و کور اپلوڈ کرنے کا طریقہ۔",
  },
  {
    num: 6,
    numUr: "۶",
    titleUr: "فائل فارمیٹس اور تکنیکی ہدایات",
    summaryUr: "یونی کوڈ .docx اور .txt فائلیں، 25 MB حد، فائل کا نام اور Spam فولڈر کی احتیاط۔",
  },
  {
    num: 7,
    numUr: "۷",
    titleUr: "قسط وار (Ongoing) ناول",
    summaryUr:
      "کم از کم 3 الگ اقساط کی شرط اور Track صفحے سے Add New Episodes کے ذریعے نئی اقساط بھیجنا۔",
  },
  {
    num: 8,
    numUr: "۸",
    titleUr: "Submission ID اور لائیو ٹریکنگ",
    summaryUr: "منفرد آئی ڈی محفوظ کرنا اور ای میل یا کوڈ سے اپنے تمام ناولز ایک ساتھ ٹریک کرنا۔",
  },
  {
    num: 9,
    numUr: "۹",
    titleUr: "اشاعت کے 9 مراحل",
    summaryUr:
      "سبمیشن سے جائزے، شیڈولنگ (Scheduled for Publication) اور لائیو اشاعت تک تمام ۹ مراحل و مدت۔",
  },
  {
    num: 10,
    numUr: "۱۰",
    titleUr: 'اگر سٹیٹس "Action Required" ہو جائے',
    summaryUr:
      "ادارتی ٹیم کی اصلاحی ہدایات دیکھنے اور Track صفحے یا ای میل سے جواب بھیجنے کا طریقہ۔",
  },
  {
    num: 11,
    numUr: "۱۱",
    titleUr: "ای میل اطلاعات",
    summaryUr: "سبمیشن کی تصدیق سے اشاعت اور تکمیل تک موصول ہونے والی ۱۰ آفیشل ای میلز کی تفصیل۔",
  },
  {
    num: 12,
    numUr: "۱۲",
    titleUr: "اشاعت کے بعد: آپ کی ڈیجیٹل پہچان",
    summaryUr:
      "رائٹرز ڈائریکٹری، ماہانہ اسپاٹ لائٹ (Initial Push)، گوگل پہچان اور واٹس ایپ کمیونٹی شیئرنگ۔",
  },
  {
    num: 13,
    numUr: "۱۳",
    titleUr: "مواد کے اصول",
    summaryUr:
      "اصل اُردو تحریر، سرقہ و AI مواد کی ممانعت، اخلاقی حدود اور مسترد ہونے کی وجوہات سے بچاؤ۔",
  },
  {
    num: 14,
    numUr: "۱۴",
    titleUr: "حقوق اور پالیسی",
    summaryUr: "کاپی رائٹ کا مکمل حقِ ملکیت، غیر خصوصی اشاعتی اجازت نامہ اور پورٹل کی ذمہ داریاں۔",
  },
  {
    num: 15,
    numUr: "۱۵",
    titleUr: "عام سوالات",
    summaryUr:
      "بغیر اکاؤنٹ سبمیشن، قسط وار ناول، متعدد ناولز اور فیس سے متعلق کثرت سے پوچھے گئے سوالات۔",
  },
  {
    num: 16,
    numUr: "۱۶",
    titleUr: "رابطہ اور معاونت",
    summaryUr: "آفیشل ای میل، انسٹاگرام، ٹریکنگ، رائٹر پورٹل اور فوری مدد کے تمام مستند ذرائع۔",
  },
  {
    num: 17,
    numUr: "۱۷",
    titleUr: "جمع کروانے سے پہلے 30 سیکنڈ کی چیک لسٹ",
    summaryUr: "فارم بھیجنے سے قبل تحریر، فائل فارمیٹ، 3 اقساط، خلاصے اور رابطے کی آخری تصدیق۔",
  },
];
