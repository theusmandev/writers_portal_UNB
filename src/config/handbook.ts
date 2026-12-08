export interface HandbookConfig {
  titleEn: string;
  titleUr: string;
  subtitleUr: string;
  edition: string;
  editionUr: string;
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
  numberUr: string;
  titleUr: string;
  summaryUr: string;
}

/**
 * ============================================================================
 *  OFFICIAL WRITER'S HANDBOOK — SINGLE SOURCE OF TRUTH
 * ============================================================================
 *
 *  HOW TO UPDATE OR SWITCH PDF HOSTING (1-LINE EDIT):
 *  - Option A (Local PDF):      Drop file into `public/docs/UNB_Writer_Handbook_Illustrated.pdf`
 *                               and keep `pdfUrl` below as `"/docs/UNB_Writer_Handbook_Illustrated.pdf"`.
 *  - Option B (WordPress/CDN):  Replace `pdfUrl` below with your direct HTTPS PDF link.
 *  - Option C (Google Drive):   Paste your Drive File ID or Drive share link into
 *                               `googleDriveFileId` below (ensure link sharing is enabled).
 */
export const HANDBOOK_CONFIG: HandbookConfig = {
  titleEn: "Official Writer's Handbook",
  titleUr: "آفیشل رائٹر ہینڈ بک (مکمل تصویری رہنما کتابچہ)",
  subtitleUr: "رائٹر ہینڈ بک — ناول جمع کروانے سے اشاعت تک مکمل تصویری رہنمائی",
  edition: "Edition 1.0 — December 2026",
  editionUr: "ایڈیشن 1.0 — دسمبر 2026",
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
    ...(isExternal ? { target: "_blank" as const, rel: "noopener noreferrer" } : {}),
  };
}

export const HANDBOOK_CHAPTERS: HandbookChapter[] = [
  {
    numberUr: "۱",
    titleUr: "۱۔ خوش آمدید",
    summaryUr: "اردو ناول بینک رائٹرز پورٹل کا تعارف، سہولیات اور مصنفین کے لیے اہم نکات۔",
  },
  {
    numberUr: "۲",
    titleUr: "۲۔ پورٹل کے صفحات",
    summaryUr: "ہوم پیج، مینو بار، ٹریکنگ، سبمیشن اور فوری مدد کے بٹنوں کا تصویری نقشہ۔",
  },
  {
    numberUr: "۳",
    titleUr: "۳۔ جمع کروانے سے پہلے تیاری",
    summaryUr: "مسودے کی درست ترتیب، عنوان، صنف اور خلاصہ تیار کرنے کے ضروری اصول۔",
  },
  {
    numberUr: "۴",
    titleUr: "۴۔ ناول جمع کروانے کا مرحلہ وار طریقہ",
    summaryUr: "مصنف کی معلومات، ناول فارم، آٹو فل سہولت اور فائل اپلوڈ کی مکمل رہنمائی۔",
  },
  {
    numberUr: "۵",
    titleUr: "۵۔ فائل فارمیٹس اور تکنیکی ہدایات",
    summaryUr: "یونیکوڈ اردو، Word/PDF فائلیں، فائل سائز اور کور امیج کی معیاری شرائط۔",
  },
  {
    numberUr: "۶",
    titleUr: "۶۔ قسط وار (Ongoing) ناول",
    summaryUr: "سلسلہ وار ناول جمع کروانے اور بعد میں نئی اقساط شامل کرنے کا آسان طریقہ۔",
  },
  {
    numberUr: "۷",
    titleUr: "۷۔ Submission ID اور لائیو ٹریکنگ",
    summaryUr: "منفرد ٹریکنگ کوڈ اور ای میل کے ذریعے اپنے تمام ناولز کا سٹیٹس دیکھیں۔",
  },
  {
    numberUr: "۸",
    titleUr: "۸۔ اشاعت کے 9 مراحل",
    summaryUr: "سبمیشن سے لے کر شیڈولنگ (تاریخِ اشاعت) اور لائیو اشاعت تک تمام ۹ مراحل۔",
  },
  {
    numberUr: "۹",
    titleUr: '۹۔ اگر سٹیٹس "Action Required" ہو جائے',
    summaryUr: "ادارتی ٹیم کے پیغام کو دیکھنے اور ٹریکنگ صفحے سے جواب بھیجنے کا طریقہ۔",
  },
  {
    numberUr: "۱۰",
    titleUr: "۱۰۔ ای میل اطلاعات",
    summaryUr: "سبمیشن سے تکمیل تک پورٹل کی جانب سے موصول ہونے والی ۱۰ آفیشل ای میلز کے نمونے۔",
  },
  {
    numberUr: "۱۱",
    titleUr: "۱۱۔ اشاعت کے بعد: آپ کی ڈیجیٹل پہچان",
    summaryUr: "رائٹرز ڈائریکٹری، مصنف پروفائل کارڈ اور Monthly Writer Spotlights کی تفصیلات۔",
  },
  {
    numberUr: "۱۲",
    titleUr: "۱۲۔ مواد کے اصول",
    summaryUr: "معیاری تحریر، کاپی رائٹ کی پابندی اور مسترد ہونے کی عام وجوہات سے بچاؤ۔",
  },
  {
    numberUr: "۱۳",
    titleUr: "۱۳۔ حقوق اور پالیسی",
    summaryUr: "مصنفین کے مکمل حقوقِ ملکیت (Copyright) اور غیر خصوصی اشاعتی اجازت نامہ۔",
  },
  {
    numberUr: "۱۴",
    titleUr: "۱۴۔ عام سوالات",
    summaryUr: "اشاعت کے وقت، فیس، اقساط اور ترمیم سے متعلق کثرت سے پوچھے جانے والے سوالات۔",
  },
  {
    numberUr: "۱۵",
    titleUr: "۱۵۔ رابطہ اور معاونت",
    summaryUr: "آفیشل ای میل، انسٹاگرام اور پورٹل پر فوری رابطے کے تمام مستند ذرائع۔",
  },
  {
    numberUr: "۱۶",
    titleUr: "۱۶۔ جمع کروانے سے پہلے 30 سیکنڈ کی چیک لسٹ",
    summaryUr: "بٹن دبانے سے پہلے مسودہ، خلاصہ اور رابطے کی درستگی جانچنے کی فوری فہرست۔",
  },
];
