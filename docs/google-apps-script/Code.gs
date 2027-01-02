/**
 * ============================================================
 *  Urdu Novel Bank — Writer Portal Backend (Apps Script)
 *  Handles: Drive file uploads + Gmail email notifications
 * ============================================================
 */

// ── CONFIG ────────────────────────────────────────────────────
const CONFIG = {
  ROOT_FOLDER_NAME: 'Urdu Novel Bank - Writer Portal',
  POSTS_ROOT_FOLDER: 'Portal Post Images',
  SITE_URL: 'https://portal.urdunovelbanks.com',
  MAIN_SITE_URL: 'https://www.urdunovelbanks.com',
  SUPPORT_EMAIL: 'urdunovelbankofficial@gmail.com',
  SENDER_NAME: 'Urdu Novel Bank',
  BRAND_PRIMARY: '#9F5405',
  BRAND_SECONDARY: '#5C3A1E',
  BRAND_ACCENT: '#D4A24C',
  BG_CREAM: '#FDF6E9',
  TEXT_PRIMARY: '#2E1F0F',
  SOCIAL: {
    facebook: 'https://www.facebook.com/people/Urdu-novel-Bank/100090906471153/',
    whatsapp: 'https://whatsapp.com/channel/0029VaurdEY0wajrnyeAl50Y',
    pinterest: 'https://www.pinterest.com/urdunovelbanks/',
    instagram: 'https://www.instagram.com/urdunovelbank/',
    youtube: 'https://youtube.com/@urdunovelbank'
  }
};

// ── DUA POOLS (randomly selected per email) ──────────────────
const DUAS_COMPLETED = [
  'دعا ہے کہ اللہ تعالیٰ آپ کو اس ناول کی تکمیل پر بے پناہ خوشیاں اور کامیابیاں عطا فرمائے، اور آپ کا قلم یونہی رواں دواں رہے۔ آمین۔',
  'اللہ تعالیٰ آپ کی اس محنت اور کاوش کو قبول فرمائے، اور آپ کی کہانی قارئین کے دلوں میں ہمیشہ زندہ رہے۔ آمین۔',
  'دعا ہے کہ آپ کے قلم کا یہ سفر یونہی جاری رہے، اور آپ کی ہر اگلی تخلیق پچھلی سے زیادہ کامیاب ہو۔ آمین۔',
  'اللہ کرے یہ تکمیل آپ کے لیے نئی منزلوں کا آغاز بنے، اور آپ کے لیے ہر نیا قدم خوشیوں اور کامرانیوں سے بھرپور ہو۔ آمین۔'
];

const DUAS_PUBLISHED = [
  'دعا ہے کہ اللہ تعالیٰ آپ کے قلم میں ہمیشہ برکت عطا فرمائے، آپ کی تخلیق کو زیادہ سے زیادہ دلوں تک پہنچائے اور آپ کو لکھنے کی مسلسل توفیق، خوشی اور کامیابی نصیب فرمائے۔ آمین۔',
  'اللہ تعالیٰ آپ کی اس محنت اور کاوش کو قبول فرمائے، آپ کے ناول کو قارئین کے دلوں میں جگہ دے اور اسے آپ کے لیے عزت و خوشی کا ذریعہ بنائے۔ آمین۔',
  'دعا ہے کہ یہ کامیابی آپ کے تخلیقی سفر میں ایک خوبصورت سنگِ میل ثابت ہو اور اللہ تعالیٰ آپ کو اس سے بھی بڑی کامیابیاں، بلندیاں اور نئی منزلیں عطا فرمائے۔ آمین۔',
  'دعا ہے کہ اللہ تعالیٰ آپ کو صحت، ہمت، حوصلہ اور قلم کی روانی عطا فرمائے، آپ کے خیالات کو خوبصورت الفاظ کا روپ دے اور آپ کی ہر اگلی تخلیق پہلے سے زیادہ نکھری ہوئی ہو۔ آمین۔',
  'دعا ہے کہ آپ کی یہ تخلیق آپ کے لیے عزت، پہچان، خوشی اور مزید کامیابیوں کا وسیلہ بنے، اور اللہ تعالیٰ آپ کے ہر قدم پر آسانیاں اور برکتیں عطا فرمائے۔ آمین',
  'دعا ہے کہ اللہ تعالیٰ آپ کے تخیل کو وسعت، آپ کے الفاظ کو اثر اور آپ کے قلم کو ایسی طاقت عطا فرمائے کہ آپ کی تحریریں پڑھنے والوں کے دلوں میں دیر تک زندہ رہیں۔ آمین۔',
  'اللہ تعالیٰ آپ کے تخلیقی سفر کو آسان فرمائے، ہر نئی تحریر میں آپ کے لیے خیر، برکت اور کامیابی رکھے اور آپ کو اپنے خوابوں کو حقیقت میں بدلنے کی توفیق عطا فرمائے۔ آمین۔',
  'دعا ہے کہ آپ کی یہ تخلیق آپ کے لیے ایک خوبصورت یاد بنے، آپ کے قارئین کے لیے ایک حسین تجربہ ثابت ہو اور آپ کے آنے والے سفر کے لیے نئی امیدوں کے دروازے کھولے۔ آمین',
  'دعا ہے کہ اللہ تعالیٰ آپ کے اندر کے تخلیق کار کو ہمیشہ زندہ رکھے، آپ کے شوق کو قائم رکھے اور آپ کو کبھی اپنے خوابوں سے مایوس نہ ہونے دے۔ آمین۔'
];

const DUAS_EPISODES = [
  'اللہ تعالیٰ آپ کے قلم میں ہمیشہ تسلسل، روانی اور برکت عطا فرمائے، اور آپ کی کہانی ہر نئی قسط کے ساتھ مزید خوبصورت اور دلچسپ ہوتی جائے۔ آمین۔',
  'دعا ہے کہ ہر نئی قسط قارئین کے لیے پہلے سے زیادہ دلچسپ ثابت ہو، ان کا انتظار خوبصورت لمحوں میں بدلے اور آپ کی کہانی انہیں آخر تک اپنے ساتھ جوڑے رکھے۔ آمین۔',
  'اللہ کرے آپ کو اپنی تحریر کے لیے مناسب وقت، سکونِ قلب اور تخلیقی توانائی میسر رہے، تاکہ آپ کا یہ خوبصورت سفر بغیر کسی رکاوٹ کے جاری رہے۔ آمین۔',
  'اللہ تعالیٰ آپ کی ہر نئی قسط میں برکت، آپ کے ہر لفظ میں تاثیر اور آپ کی محنت میں کامیابی عطا فرمائے، اور آپ کے قارئین کی تعداد دن بہ دن بڑھتی رہے۔ آمین۔',
  'دعا ہے کہ آپ کے قلم کا یہ سفر یونہی رواں دواں رہے، ہر قسط آپ کے لیے ایک نئی کامیابی لے کر آئے اور اللہ تعالیٰ ہر مرحلے پر آپ کی رہنمائی فرمائے۔ آمین۔',
  'اللہ کرے آپ کی کہانی کا ہر نیا موڑ قارئین کے شوق کو مزید بڑھائے، اور آپ کا قلم انہیں ہر قسط کے ساتھ ایک نئی دنیا سے روشناس کراتا رہے۔ آمین۔',
  'اللہ کرے آپ کا ناول ہر قسط کے ساتھ مزید نکھرتا جائے، کہانی اپنی خوبصورتی برقرار رکھے اور آپ کو اسے بہترین انداز میں اختتام تک پہنچانے کی توفیق ملے۔ آمین۔',
  'دعا ہے کہ ہر قسط آپ کے لیے خوشی، حوصلے اور کامیابی کا سبب بنے، اور آپ کی کہانی اپنے اختتام تک قارئین کی محبت اسی طرح سمیٹتی رہے۔ آمین۔',
  'اللہ کرے آپ کا قلم اسی جوش و جذبے کے ساتھ چلتا رہے، آپ کی تخلیقی صلاحیتیں مزید نکھرتی رہیں اور آپ کا یہ سفر ایک خوبصورت اور یادگار کامیابی پر مکمل ہو۔ آمین۔'
];

const DUAS_SCHEDULED = [
  'دعا ہے کہ اللہ تعالیٰ آپ کے ناول کی اشاعت کو آسان فرمائے، اسے قارئین کے دلوں تک پہنچائے اور آپ کے اس انتظار کو خوبصورت ثمرات سے نوازے۔ آمین۔',
  'اللہ کرے یہ انتظار آپ کے لیے مزید محنت اور تیاری کا وقت بنے، اور اشاعت کا دن آپ کے تخلیقی سفر کا ایک یادگار لمحہ ثابت ہو۔ آمین۔',
  'دعا ہے کہ اللہ تعالیٰ آپ کے ناول کو بے پناہ مقبولیت عطا فرمائے، اور اشاعت کے بعد آپ کے قلم کی عزت اور پہچان میں مزید اضافہ ہو۔ آمین۔',
  'اللہ تعالیٰ آپ کے صبر اور محنت کو قبول فرمائے، آپ کے ناول کی اشاعت کو کامیاب بنائے اور آپ کو مزید بلندیوں تک لے جائے۔ آمین۔',
  'دعا ہے کہ آپ کا ناول اپنی مقررہ تاریخ پر شائع ہو کر ہزاروں قارئین کے دلوں میں جگہ بنائے، اور یہ دن آپ کے لیے خوشی اور فخر کا دن ہو۔ آمین۔'
];

function getRandomDua(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

// ── ENTRY POINTS ──────────────────────────────────────────────
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'checkQuota') {
    return jsonResponse(handleCheckQuota());
  }
  return jsonResponse({ success: true, message: 'UNB Portal Backend is running.' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    switch (action) {
      case 'uploadFile':
        return jsonResponse(handleFileUpload(body));
      case 'sendEmail':
        return jsonResponse(handleSendEmail(body));
      case 'checkQuota':
        return jsonResponse(handleCheckQuota());
      case 'broadcastEmail':
        return jsonResponse(handleBroadcastEmail(body));
      case 'renamePostFolder':
        return jsonResponse(handleRenamePostFolder(body));
      case 'deleteSubmissionFolder':
        return jsonResponse(handleDeleteSubmissionFolder(body));
      default:
        return jsonResponse({ success: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── PART 1: FILE UPLOAD TO DRIVE ─────────────────────────────
function handleFileUpload(body) {
  const { submissionCode, fileType, fileName, mimeType, base64Data, episodeNumber } = body;

  if (!submissionCode || !fileType || !fileName || !base64Data) {
    return { success: false, error: 'Missing required file upload fields.' };
  }

  let rootFolder;
  let targetFolder;

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    
    rootFolder = getOrCreateFolder(CONFIG.ROOT_FOLDER_NAME, DriveApp.getRootFolder());

    if (fileType === 'image') {
      const postsRoot = getOrCreateFolder(CONFIG.POSTS_ROOT_FOLDER, rootFolder);
      const shortToken = submissionCode.substring(0, 8);
      const prefix = 'post-' + shortToken;
      
      const existing = postsRoot.getFolders();
      let found = null;
      while (existing.hasNext()) {
        const folder = existing.next();
        if (folder.getName().startsWith(prefix)) {
          found = folder;
          break;
        }
      }
      
      if (found) {
        targetFolder = found;
      } else {
        targetFolder = postsRoot.createFolder(prefix);
      }
    } else {
      const year = submissionCode.match(/UNB-(\d{4})-/)
        ? submissionCode.match(/UNB-(\d{4})-/)[1]
        : new Date().getFullYear().toString();
    
      const submissionsFolder = getOrCreateFolder('Submissions', rootFolder);
      const yearFolder = getOrCreateFolder(year, submissionsFolder);
      const submissionFolder = getOrCreateFolder(submissionCode, yearFolder);
      
      if (fileType === 'episode') {
        targetFolder = getOrCreateFolder('Episodes', submissionFolder);
      } else {
        targetFolder = submissionFolder;
      }
    }
  } catch (err) {
    return { success: false, error: 'Failed to acquire folder lock: ' + err.message };
  } finally {
    lock.releaseLock();
  }

  const decoded = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(decoded, mimeType, fileName);

  if (fileType === 'image') {
    blob.setName(`${submissionCode.substring(0, 8)}-${Date.now()}-${fileName}`);
  } else if (fileType === 'episode') {
    blob.setName(`${submissionCode}-episode-${episodeNumber}-${fileName}`);
  } else {
    const prefix = fileType === 'cover' ? 'cover' : 'manuscript';
    blob.setName(`${submissionCode}-${prefix}-${fileName}`);
  }

  const file = targetFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    success: true,
    fileId: file.getId(),
    fileUrl: file.getUrl(),
    downloadUrl: `https://drive.google.com/uc?id=${file.getId()}&export=download`
  };
}

function getOrCreateFolder(name, parentFolder) {
  const existing = parentFolder.getFoldersByName(name);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(name);
}

// ── PART 1B: RENAME POST FOLDER ──────────────────────────────
function handleRenamePostFolder(body) {
  const { token, title } = body;
  
  if (!token) {
    return { success: false, error: 'Missing token.' };
  }

  const shortToken = token.substring(0, 8);
  const prefix = 'post-' + shortToken;
  
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    
    const rootFolder = getOrCreateFolder(CONFIG.ROOT_FOLDER_NAME, DriveApp.getRootFolder());
    const postsRoot = getOrCreateFolder(CONFIG.POSTS_ROOT_FOLDER, rootFolder);
    
    const existing = postsRoot.getFolders();
    let targetFolder = null;
    while (existing.hasNext()) {
      const folder = existing.next();
      if (folder.getName().startsWith(prefix)) {
        targetFolder = folder;
        break;
      }
    }

    if (targetFolder) {
      const safeTitle = (title || 'Untitled')
        .replace(/[\\/:*?"<>|]/g, '-')
        .replace(/\s+/g, ' ')
        .trim();
      
      const newName = `${prefix} - ${safeTitle}`;
      
      if (targetFolder.getName() !== newName) {
        targetFolder.setName(newName);
      }
    }
  } catch (err) {
    return { success: false, error: 'Failed to acquire folder lock: ' + err.message };
  } finally {
    lock.releaseLock();
  }

  return { success: true };
}

// ── PART 1C: DELETE SUBMISSION FOLDER (TRASH) ────────────────
function handleDeleteSubmissionFolder(body) {
  const { submissionCode } = body;
  
  if (!submissionCode) {
    return { success: false, error: 'Missing submissionCode.' };
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    
    const rootFolder = getOrCreateFolder(CONFIG.ROOT_FOLDER_NAME, DriveApp.getRootFolder());
    
    const year = submissionCode.match(/UNB-(\d{4})-/)
        ? submissionCode.match(/UNB-(\d{4})-/)[1]
        : new Date().getFullYear().toString();
        
    const submissionsFolder = getOrCreateFolder('Submissions', rootFolder);
    const yearFolder = getOrCreateFolder(year, submissionsFolder);
    
    const existing = yearFolder.getFoldersByName(submissionCode);
    if (existing.hasNext()) {
      const submissionFolder = existing.next();
      submissionFolder.setTrashed(true);
    }
    
  } catch (err) {
    return { success: false, error: 'Failed to delete folder: ' + err.message };
  } finally {
    lock.releaseLock();
  }

  return { success: true };
}


// ── PART 2: EMAIL NOTIFICATIONS ──────────────────────────────
function handleSendEmail(body) {
  const {
    emailType, writerEmail, writerName, novelTitle, submissionCode,
    statusNote, publishedUrl, missingFiles, estimatedPublishAt
  } = body;

  if (!emailType || !writerEmail || !submissionCode) {
    return { success: false, error: 'Missing required email fields.' };
  }

  const trackLink = `${CONFIG.SITE_URL}/track?code=${encodeURIComponent(submissionCode)}&email=${encodeURIComponent(writerEmail)}`;
  const safeTitle = novelTitle || 'your novel';

  let subject, html;

  switch (emailType) {
    case 'received': {
      subject = `Your Submission of "${safeTitle}" Received — ${submissionCode}`;

      const missingFilesNote = missingFiles
        ? `
          <div style="background:#FDEDEC; border-left:4px solid #DC2626; padding:14px 16px; margin:16px 0; border-radius:6px;">
            <strong>Please note:</strong> We couldn't upload your ${escapeHtml(missingFiles)}. 
            Please email it directly to ${CONFIG.SUPPORT_EMAIL} along with your Submission ID: 
            <strong>${escapeHtml(submissionCode)}</strong>.
          </div>
        `
        : '';

      let headingUrduText = 'آپ کی تحریر موصول ہو گئی';
      if (body.episodeCount === 1 || body.episodeCount === "1") {
        headingUrduText = 'آپ کے ناول کی 1 قسط موصول ہو گئی ہے';
      } else if (body.episodeCount > 1) {
        headingUrduText = `آپ کے ناول کی ${body.episodeCount} اقساط موصول ہو گئی ہیں`;
      }

      html = buildEmailTemplate({
        heading: `Your Submission of "${escapeHtml(safeTitle)}" is Received`,
        headingUrdu: headingUrduText,
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>Thank you for submitting <strong>${escapeHtml(safeTitle)}</strong> to Urdu Novel Bank. 
          We have received your manuscript and it will now go through our review process.</p>
          <p style="margin-bottom:6px;"><strong>Your Submission ID:</strong></p>
          <div style="font-size:20px; font-weight:bold; color:${CONFIG.BRAND_PRIMARY}; margin:4px 0 16px 0;">
            ${escapeHtml(submissionCode)}
          </div>
          ${missingFilesNote}
          <p>Please save this ID — you'll need it to track your submission's progress.</p>
        `,
        bodyUrdu: 'براہِ کرم اپنی سبمیشن آئی ڈی محفوظ کریں، آپ اپنی تحریر کی صورتحال ٹریک کرنے کے لیے اسے استعمال کر سکتے ہیں۔',
        duaUrdu: 'دعا ہے کہ اللہ تعالیٰ آپ کے قلم کو مزید طاقت دے اور آپ کی یہ کہانی جلد ہی قارئین کے دلوں میں گھر کر جائے۔ آمین۔',
        ctaText: 'Track Your Submission',
        ctaLink: trackLink,
        footerNote: `New to the portal? Read our Illustrated Urdu Writer's Handbook: <a href="${CONFIG.SITE_URL}/handbook" style="color:${CONFIG.BRAND_PRIMARY}; font-weight:bold; text-decoration:underline;">portal.urdunovelbanks.com/handbook</a>`
      });
      break;
    }

    case 'action_required':
      subject = `Action Required — ${submissionCode}`;
      html = buildEmailTemplate({
        heading: 'Action Required on Your Submission',
        headingUrdu: 'آپ کی تحریر پر کارروائی درکار ہے',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>We need some additional information or corrections regarding your submission 
          <strong>${escapeHtml(safeTitle)}</strong> (${escapeHtml(submissionCode)}).</p>
          ${statusNote ? `
            <div style="background:${CONFIG.BG_CREAM}; border-left:4px solid ${CONFIG.BRAND_ACCENT}; padding:14px 16px; margin:16px 0; border-radius:6px;">
              ${nl2br(statusNote)}
            </div>
          ` : ''}
          <p>Please visit your tracking page to respond.</p>
        `,
        bodyUrdu: 'براہِ کرم اپنی تحریر کی صورتحال دیکھنے کے لیے ٹریکنگ صفحہ ملاحظہ کریں۔',
        duaUrdu: 'دعا ہے کہ یہ مرحلہ آپ کے لیے آسان ہو، اور اللہ تعالیٰ آپ کی محنت کو بہترین نتیجے سے نوازے۔ آمین۔',
        ctaText: 'Respond Now',
        ctaLink: trackLink
      });
      break;

    case 'rejected':
      // Subject now just: Update on "Novel Name" (code removed per request)
      subject = `Update on "${safeTitle}"`;
      html = buildEmailTemplate({
        heading: 'Submission Update',
        headingUrdu: 'آپ کی تحریر سے متعلق اپڈیٹ',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>After careful review, we're unable to move forward with 
          <strong>${escapeHtml(safeTitle)}</strong> (${escapeHtml(submissionCode)}) at this time.</p>
          ${statusNote ? `
            <div style="background:${CONFIG.BG_CREAM}; border-left:4px solid #999; padding:14px 16px; margin:16px 0; border-radius:6px;">
              ${nl2br(statusNote)}
            </div>
          ` : ''}
          <p>You're welcome to revise and submit again in the future. Thank you for considering Urdu Novel Bank.</p>
        `,
        bodyUrdu: 'آپ مستقبل میں نظرثانی کے بعد دوبارہ جمع کروا سکتے ہیں۔',
        duaUrdu: 'دعا ہے کہ اللہ تعالیٰ آپ کو مزید بہتر لکھنے کی توفیق دے، اور آپ کی اگلی تحریر کامیابی سے ہمکنار ہو۔ آمین۔',
        ctaText: 'View Details',
        ctaLink: trackLink
      });
      break;

    case 'published': {
      subject = `🎉 Your Novel "${safeTitle}" is Published! — ${submissionCode}`;
      html = buildEmailTemplate({
        heading: '🎉 Congratulations! Your Novel is Published',
        headingUrdu: 'مبارک ہو! آپ کا ناول شائع ہو گیا',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>We're excited to let you know that <strong>${escapeHtml(safeTitle)}</strong> 
          is now published on Urdu Novel Bank!</p>
        `,
        bodyUrdu: 'ہمیں خوشی ہے کہ آپ کا ناول اردو ناول بینک پر شائع ہو گیا ہے۔',
        duaUrdu: getRandomDua(DUAS_PUBLISHED),
        // Always "Track Submission" -> tracking page, never a direct publishedUrl link
        ctaText: 'Track Submission',
        ctaLink: trackLink
      });
      break;
    }

    case 'novel_completed': {
      subject = `🎉 Congratulations on Completing Your Novel! — ${submissionCode}`;
      html = buildEmailTemplate({
        heading: '🎉 Congratulations on Completing Your Novel',
        headingUrdu: 'ناول مکمل ہونے پر بہت بہت مبارک باد',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>Congratulations! You have successfully completed all episodes of your episodic novel <strong>${escapeHtml(safeTitle)}</strong>.</p>
          <p>This is a huge milestone, and we are incredibly proud of your hard work and dedication. Your complete novel is now available for readers to enjoy in its entirety.</p>
        `,
        bodyUrdu: 'یہ ایک بڑی کامیابی ہے، اور ہم آپ کی محنت اور لگن کو سراہتے ہیں۔ آپ کا مکمل ناول اب قارئین کے لیے دستیاب ہے۔',
        duaUrdu: getRandomDua(DUAS_COMPLETED),
        ctaText: 'Track Your Submission',
        ctaLink: trackLink
      });
      break;
    }

    case 'episodes_added': {
      const newCount = body.newEpisodesCount || 1;
      const totalCount = body.episodeCount || newCount;
      const isSingularNew = newCount === 1;

      subject = `New Episode${isSingularNew ? '' : 's'} of "${safeTitle}" Added — ${submissionCode}`;

      html = buildEmailTemplate({
        heading: isSingularNew ? 'New Episode Received' : 'New Episodes Received',
        headingUrdu: isSingularNew ? 'نئی قسط موصول ہو گئی' : 'نئی اقساط موصول ہو گئیں',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>Thank you for submitting ${isSingularNew ? 'a new episode' : `${newCount} new episodes`} for your ongoing novel <strong>${escapeHtml(safeTitle)}</strong>.</p>
          <p>We have successfully received ${isSingularNew ? 'the new episode' : 'the new episodes'}. Your submission now has a total of <strong>${totalCount}</strong> episode${totalCount === 1 ? '' : 's'}.</p>
          <p>You can track the status of your submission using your Submission ID: <strong>${escapeHtml(submissionCode)}</strong>.</p>
        `,
        bodyUrdu: isSingularNew
          ? 'آپ کی نئی قسط ہمیں موصول ہو گئی ہے، شکریہ۔'
          : 'آپ کی نئی اقساط ہمیں موصول ہو گئی ہیں، شکریہ۔',
        duaUrdu: getRandomDua(DUAS_EPISODES),
        ctaText: 'Track Your Submission',
        ctaLink: trackLink
      });
      break;
    }

    case 'episodes_published': {
      const epNumsStr = body.episodeNumbers || "";
      const epCount = epNumsStr.split(',').length;
      const isSingular = epCount === 1;

      subject = isSingular 
        ? `🎉 New Episode of "${safeTitle}" Published! — ${submissionCode}` 
        : `🎉 New Episodes of "${safeTitle}" Published! — ${submissionCode}`;

      html = buildEmailTemplate({
        heading: isSingular ? '🎉 New Episode Is Live' : '🎉 New Episodes Are Live',
        headingUrdu: isSingular ? 'نئی قسط شائع ہو گئی' : 'نئی اقساط شائع ہو گئیں',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>We're excited to let you know that ${isSingular ? `episode ${escapeHtml(epNumsStr)}` : `episodes ${escapeHtml(epNumsStr)}`} of 
          <strong>${escapeHtml(safeTitle)}</strong> ${isSingular ? 'is' : 'are'} now published on Urdu Novel Bank!</p>
        `,
        bodyUrdu: isSingular 
          ? `ہمیں خوشی ہے کہ آپ کے ناول کی قسط نمبر ${escapeHtml(epNumsStr)} اردو ناول بینک پر شائع ہو گئی ہے۔`
          : 'ہمیں خوشی ہے کہ آپ کے ناول کی مزید اقساط اردو ناول بینک پر شائع ہو گئی ہیں۔',
        duaUrdu: getRandomDua(DUAS_EPISODES),
        // Always "Track Submission" -> tracking page, never a direct publishedUrl link
        ctaText: 'Track Submission',
        ctaLink: trackLink
      });
      break;
    }

    case 'publish_scheduled': {
      // Format the ISO timestamp to Pakistan Standard Time (PKT = Asia/Karachi, UTC+5)
      let formattedDatePKT = 'a scheduled date';
      if (estimatedPublishAt) {
        try {
          const dateObj = new Date(estimatedPublishAt);
          // Utilities.formatDate uses Java SimpleDateFormat patterns
          formattedDatePKT = Utilities.formatDate(
            dateObj,
            'Asia/Karachi',
            'MMMM dd, yyyy \'at\' h:mm a'
          ) + ' (PKT)';
        } catch (dateErr) {
          console.error('Failed to parse estimatedPublishAt:', dateErr);
          formattedDatePKT = estimatedPublishAt; // fallback: show raw value
        }
      }

      subject = `⏰ Your Novel "${safeTitle}" is Now Scheduled! — ${submissionCode}`;
      html = buildEmailTemplate({
        heading: '⏰ Your Novel is Scheduled for Publishing',
        headingUrdu: 'آپ کے ناول کی اشاعت کی تاریخ مقرر ہو گئی',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>Great news! Your novel <strong>${escapeHtml(safeTitle)}</strong> 
          (${escapeHtml(submissionCode)}) has been scheduled for publishing.</p>
          <div style="background:${CONFIG.BG_CREAM}; border-left:4px solid ${CONFIG.BRAND_ACCENT}; padding:14px 16px; margin:16px 0; border-radius:6px;">
            <strong>Estimated Publish Date:</strong><br>
            <span style="font-size:18px; font-weight:bold; color:${CONFIG.BRAND_PRIMARY};">${escapeHtml(formattedDatePKT)}</span>
          </div>
          <p>We'll notify you again once your novel goes live. You can track the status of your submission anytime using the button below.</p>
        `,
        bodyUrdu: 'آپ کے ناول کی اشاعت کی تاریخ مقرر کر دی گئی ہے۔ جب آپ کا ناول شائع ہو گا تو ہم آپ کو دوبارہ مطلع کریں گے۔',
        duaUrdu: getRandomDua(DUAS_SCHEDULED),
        ctaText: 'Track Your Submission',
        ctaLink: trackLink
      });
      break;
    }

    case 'episode_scheduled': {
      // Format the ISO timestamp to Pakistan Standard Time (PKT = Asia/Karachi, UTC+5)
      let formattedDatePKT = 'a scheduled date';
      if (estimatedPublishAt) {
        try {
          const dateObj = new Date(estimatedPublishAt);
          // Utilities.formatDate uses Java SimpleDateFormat patterns
          formattedDatePKT = Utilities.formatDate(
            dateObj,
            'Asia/Karachi',
            'MMMM dd, yyyy \'at\' h:mm a'
          ) + ' (PKT)';
        } catch (dateErr) {
          console.error('Failed to parse estimatedPublishAt:', dateErr);
          formattedDatePKT = estimatedPublishAt; // fallback: show raw value
        }
      }

      subject = `⏰  Next Episode of "${safeTitle}" is Scheduled! — ${submissionCode}`;
      html = buildEmailTemplate({
        heading: '⏰  Your Next Episode is Scheduled',
        headingUrdu: 'آپ کی اگلی قسط کی اشاعت کی تاریخ مقرر ہو گئی',
        body: `
          <p>Dear ${escapeHtml(writerName || 'Writer')},</p>
          <p>Great news! The next episode(s) for your ongoing novel <strong>${escapeHtml(safeTitle)}</strong> (${escapeHtml(submissionCode)}) have been scheduled for publishing.</p>
          <div style="background:${CONFIG.BG_CREAM}; border-left:4px solid ${CONFIG.BRAND_ACCENT}; padding:14px 16px; margin:16px 0; border-radius:6px;">
            <strong>Estimated Publish Date:</strong><br>
            <span style="font-size:18px; font-weight:bold; color:${CONFIG.BRAND_PRIMARY};">${escapeHtml(formattedDatePKT)}</span>
          </div>
          <p>We'll notify you again once the episode goes live. You can track the status of your submission anytime using the button below.</p>
        `,
        bodyUrdu: 'آپ کے ناول کی اگلی قسط کی اشاعت کی تاریخ مقرر کر دی گئی ہے۔ جب یہ قسط شائع ہو گی تو ہم آپ کو دوبارہ مطلع کریں گے۔',
        duaUrdu: getRandomDua(DUAS_SCHEDULED),
        ctaText: 'Track Your Submission',
        ctaLink: trackLink
      });
      break;
    }

    default:
      return { success: false, error: 'Unknown emailType: ' + emailType };
  }

  MailApp.sendEmail({
    to: writerEmail,
    subject: subject,
    htmlBody: html,
    name: CONFIG.SENDER_NAME
  });

  var remaining = 0;
  try {
    remaining = MailApp.getRemainingDailyQuota();
  } catch (qErr) {
    remaining = 0;
  }

  return {
    success: true,
    message: 'Email sent to ' + writerEmail,
    remainingQuota: remaining
  };
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function nl2br(str) {
  if (!str) return '';
  return escapeHtml(str).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n/g, '<br>');
}

// ── EMAIL TEMPLATE BUILDER (v2 — mobile-first, social links, dua) ────
function buildEmailTemplate({ heading, headingUrdu, body, bodyUrdu, duaUrdu, ctaText, ctaLink, footerNote }) {
  const socialBadge = (label, url, color) => `
    <a href="${url}" style="display:inline-block; margin:4px 6px; padding:8px 14px; background:#FFFCF5; border:1px solid #E8D9BE; border-radius:20px; color:${color}; text-decoration:none; font-size:12px; font-family: Georgia, 'Times New Roman', serif;">
      ${label}
    </a>
  `;

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  @media only screen and (max-width: 480px) {
    .unb-container { width: 100% !important; border-radius: 0 !important; }
    .unb-padded { padding: 22px 18px !important; }
    .unb-header-padded { padding: 20px 18px !important; }
    .unb-cta { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .unb-heading { font-size: 20px !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background:${CONFIG.BG_CREAM};">

<div style="font-family: Georgia, 'Times New Roman', serif; background:${CONFIG.BG_CREAM}; padding:24px 12px;">
  <div class="unb-container" style="max-width:560px; margin:0 auto; background:#FFFCF5; border-radius:10px; overflow:hidden; border:1px solid #E8D9BE;">

    <!-- Header -->
    <div class="unb-header-padded" style="background:${CONFIG.BRAND_PRIMARY}; padding:24px 32px;">
      <div style="color:#fff; font-size:19px; font-weight:bold;">📖 Urdu Novel Bank</div>
      <div style="color:${CONFIG.BRAND_ACCENT}; font-size:12px; margin-top:2px;">Writer &amp; Publication Portal</div>
    </div>

    <!-- Body -->
    <div class="unb-padded" style="padding:30px 32px;">
      ${heading ? `<h1 class="unb-heading" style="font-size:22px; color:${CONFIG.TEXT_PRIMARY}; margin:0 0 6px 0; line-height:1.3;">${heading}</h1>` : ''}
      ${headingUrdu ? `
      <div dir="rtl" style="font-size:16px; color:${CONFIG.BRAND_PRIMARY}; margin:0 0 20px 0; font-family: 'Noto Nastaliq Urdu', serif; line-height:1.9;">
        ${headingUrdu}
      </div>
      ` : ''}

      ${body ? `
      <div style="font-size:15px; line-height:1.75; color:${CONFIG.TEXT_PRIMARY};">
        ${body}
      </div>
      ` : ''}

      ${bodyUrdu ? `
      <div dir="rtl" style="font-size:14px; color:#6B5842; margin-top:14px; font-family: 'Noto Nastaliq Urdu', serif; line-height:1.9;">
        ${bodyUrdu}
      </div>
      ` : ''}

      <!-- Dua -->
      ${duaUrdu ? `
      <div dir="rtl" style="margin-top:22px; background:${CONFIG.BG_CREAM}; border:1px solid #E8D9BE; border-radius:8px; padding:16px 18px; font-family: 'Noto Nastaliq Urdu', serif; font-size:15px; color:${CONFIG.BRAND_SECONDARY}; line-height:2;">
        🤲 ${duaUrdu}
      </div>
      ` : ''}

      ${ctaText && ctaLink ? `
      <!-- CTA Button -->
      <div style="text-align:center; margin-top:28px;">
        <a href="${ctaLink}" class="unb-cta" style="background:${CONFIG.BRAND_PRIMARY}; color:#fff; text-decoration:none; padding:14px 36px; border-radius:8px; font-size:15px; font-weight:bold; display:inline-block; letter-spacing:0.3px; box-shadow:0 2px 6px rgba(159,84,5,0.35);">
          ${ctaText} →
        </a>
      </div>
      ` : ''}

      <!-- Instagram quick-question line -->
      <div style="text-align:center; margin-top:26px; padding-top:20px; border-top:1px solid #E8D9BE;">
        <p style="font-size:13px; color:#6B5842; margin:0 0 10px 0;">
          Have a quick question? Message us on Instagram — we're happy to help.
        </p>
        <a href="${CONFIG.SOCIAL.instagram}" style="display:inline-block; padding:8px 18px; background:${CONFIG.BRAND_ACCENT}; color:#fff; text-decoration:none; border-radius:20px; font-size:13px; font-weight:bold;">
          📷 Message us on Instagram
        </a>
      </div>

      <!-- Social row -->
      <div style="text-align:center; margin-top:22px;">
        ${socialBadge('📘 Facebook', CONFIG.SOCIAL.facebook, CONFIG.BRAND_SECONDARY)}
        ${socialBadge('💬 WhatsApp', CONFIG.SOCIAL.whatsapp, CONFIG.BRAND_SECONDARY)}
        ${socialBadge('📌 Pinterest', CONFIG.SOCIAL.pinterest, CONFIG.BRAND_SECONDARY)}
        ${socialBadge('▶️ YouTube', CONFIG.SOCIAL.youtube, CONFIG.BRAND_SECONDARY)}
      </div>

      ${footerNote ? `
      <!-- Helper Footer Note -->
      <div style="margin-top:20px; padding-top:16px; border-top:1px solid #E8D9BE; text-align:center; font-size:12.5px; color:#6B5842; line-height:1.6;">
        ${footerNote}
      </div>
      ` : ''}
    </div>

    <!-- Footer -->
    <div style="background:${CONFIG.BRAND_SECONDARY}; padding:18px 32px; text-align:center;">
      <div style="color:#D9C6AC; font-size:12px;">
        © ${new Date().getFullYear()} Urdu Novel Bank &nbsp;•&nbsp; 
        <a href="${CONFIG.MAIN_SITE_URL}" style="color:${CONFIG.BRAND_ACCENT};">urdunovelbanks.com</a>
      </div>
    </div>

  </div>
</div>

</body>
</html>
  `;
}

// ── PART 2B: BROADCAST EMAILS & QUOTA TRACKING ────────────────
function handleCheckQuota() {
  try {
    var quota = MailApp.getRemainingDailyQuota();
    return {
      success: true,
      remainingQuota: quota
    };
  } catch (err) {
    return {
      success: false,
      error: 'Failed to retrieve email quota: ' + err.message
    };
  }
}

function formatEmailParagraphs(text, isUrdu) {
  if (!text) return '';
  var cleanText = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanText) return '';

  var paragraphs = cleanText.split(/\n\s*\n/);
  return paragraphs.map(function(para) {
    var trimmed = para.trim();
    if (!trimmed) return '';
    var content = escapeHtml(trimmed).replace(/\n/g, '<br>');
    var dirAttr = isUrdu ? ' dir="rtl"' : '';
    var styleAttr = isUrdu
      ? 'margin:0 0 14px 0; line-height:1.9; font-family:\'Noto Nastaliq Urdu\', serif;'
      : 'margin:0 0 14px 0; line-height:1.75;';
    return '<p' + dirAttr + ' style="' + styleAttr + '">' + content + '</p>';
  }).filter(Boolean).join('');
}

function parseAndValidateBccList(rawBcc, writerEmail, emailRegex) {
  if (rawBcc === undefined || rawBcc === null || rawBcc === '') {
    return { success: true, emails: [] };
  }

  var rawEntries = [];
  if (typeof rawBcc === 'string') {
    rawEntries = rawBcc.split(/[,;\r\n]+/);
  } else if (Array.isArray(rawBcc)) {
    for (var i = 0; i < rawBcc.length; i++) {
      var item = rawBcc[i];
      if (item === undefined || item === null) continue;
      if (typeof item !== 'string') {
        return { success: false, error: 'Invalid BCC email address: ' + String(item) };
      }
      var parts = item.split(/[,;\r\n]+/);
      for (var j = 0; j < parts.length; j++) {
        rawEntries.push(parts[j]);
      }
    }
  } else {
    return {
      success: false,
      error: 'Invalid BCC format. Expected a string or array of email addresses.'
    };
  }

  var writerEmailLower = writerEmail.toLowerCase();
  var seen = Object.create(null);
  var validEmails = [];

  for (var k = 0; k < rawEntries.length; k++) {
    var trimmed = String(rawEntries[k]).trim();
    if (!trimmed) continue;

    if (!emailRegex.test(trimmed)) {
      return { success: false, error: 'Invalid BCC email address: ' + trimmed };
    }

    var lower = trimmed.toLowerCase();
    if (lower === writerEmailLower || seen[lower]) {
      continue;
    }

    seen[lower] = true;
    validEmails.push(trimmed);
  }

  if (validEmails.length > 5) {
    return { success: false, error: 'Too many BCC addresses (maximum 5 per email).' };
  }

  return { success: true, emails: validEmails };
}

function handleBroadcastEmail(body) {
  try {
    var writerEmail = body.writerEmail ? String(body.writerEmail).trim() : '';
    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!writerEmail || !emailRegex.test(writerEmail)) {
      return { success: false, error: 'A valid writerEmail is required.' };
    }

    var bccResult = parseAndValidateBccList(body.bcc, writerEmail, emailRegex);
    if (!bccResult.success) {
      return { success: false, error: bccResult.error };
    }
    var validBccList = bccResult.emails;

    var subject = body.subject ? String(body.subject).trim() : '';
    if (!subject) {
      return { success: false, error: 'Email subject is required.' };
    }

    var rawBodyEn = body.bodyEn ? String(body.bodyEn).trim() : '';
    var rawBodyUr = body.bodyUr ? String(body.bodyUr).trim() : '';
    if (!rawBodyEn && !rawBodyUr) {
      return { success: false, error: 'At least one of bodyEn or bodyUr must be provided.' };
    }

    var writerName = body.writerName ? String(body.writerName).trim() : 'Writer';
    var headingEn = body.headingEn ? String(body.headingEn).trim() : subject;
    var headingUr = body.headingUr ? String(body.headingUr).trim() : '';
    var duaUr = body.duaUr ? String(body.duaUr).trim() : '';

    var ctaText = body.ctaText ? String(body.ctaText).trim() : '';
    var ctaUrl = body.ctaUrl ? String(body.ctaUrl).trim() : '';
    if (ctaText && !ctaUrl) {
      ctaUrl = CONFIG.SITE_URL;
    } else if (ctaUrl && !ctaText) {
      ctaText = 'Visit Writer Portal';
    }

    var formattedBodyEn = formatEmailParagraphs(rawBodyEn, false);
    var formattedBodyUr = formatEmailParagraphs(rawBodyUr, true);

    var html = buildEmailTemplate({
      heading: escapeHtml(headingEn),
      headingUrdu: escapeHtml(headingUr),
      body: formattedBodyEn,
      bodyUrdu: formattedBodyUr,
      duaUrdu: escapeHtml(duaUr),
      ctaText: escapeHtml(ctaText),
      ctaLink: ctaUrl
    });

    // Process optional attachments (inline Base64 or Google Drive file references)
    var attachmentBlobs = [];
    var attachmentNames = [];
    if (body.attachments && Array.isArray(body.attachments)) {
      for (var i = 0; i < body.attachments.length; i++) {
        var att = body.attachments[i];
        if (!att) continue;

        // Option A: Google Drive file reference
        if (att.driveFileId) {
          try {
            var rawDriveId = String(att.driveFileId).trim();
            var driveIdMatch = rawDriveId.match(/[-\w]{25,}/);
            var cleanDriveId = driveIdMatch ? driveIdMatch[0] : rawDriveId;
            var driveFile = DriveApp.getFileById(cleanDriveId);
            var driveBlob = driveFile.getBlob();
            // If custom fileName with extension is supplied, rename the blob; otherwise keep the Drive file's original name
            if (att.fileName && String(att.fileName).trim() && att.fileName.indexOf('.') !== -1) {
              driveBlob.setName(String(att.fileName).trim());
            }
            attachmentBlobs.push(driveBlob);
            attachmentNames.push(driveBlob.getName());
          } catch (driveErr) {
            return {
              success: false,
              error: 'Failed to access Google Drive file (' + (att.fileName || att.driveFileId) + '): ' + driveErr.message
            };
          }
        }
        // Option B: Inline Base64 file
        else if (att.base64Data) {
          try {
            var rawBase64 = String(att.base64Data);
            // Robustly strip data URL prefix (e.g., "data:application/pdf;base64,") and any whitespace/newlines
            var cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '').replace(/\s/g, '');
            var commaIdx = cleanBase64.indexOf(',');
            if (commaIdx !== -1) {
              cleanBase64 = cleanBase64.substring(commaIdx + 1).replace(/\s/g, '');
            }
            if (!cleanBase64) {
              return {
                success: false,
                error: 'Attachment (' + (att.fileName || 'unnamed') + ') has empty base64 data.'
              };
            }
            var decodedBytes = Utilities.base64Decode(cleanBase64);
            var fileName = att.fileName ? String(att.fileName).trim() : 'attachment';
            var mimeType = (att.mimeType && String(att.mimeType).trim()) ? String(att.mimeType).trim() : 'application/octet-stream';
            var fileBlob = Utilities.newBlob(decodedBytes, mimeType, fileName);
            attachmentBlobs.push(fileBlob);
            attachmentNames.push(fileName);
          } catch (blobErr) {
            return {
              success: false,
              error: 'Failed to process attachment (' + (att.fileName || 'unnamed') + '): ' + blobErr.message
            };
          }
        }
        else {
          return {
            success: false,
            error: 'Attachment (' + (att.fileName || 'unnamed') + ') is missing both base64Data and driveFileId.'
          };
        }
      }
    }

    var sendOptions = {
      to: writerEmail,
      subject: subject,
      htmlBody: html,
      name: CONFIG.SENDER_NAME
    };

    if (validBccList.length > 0) {
      sendOptions.bcc = validBccList.join(', ');
    }

    if (attachmentBlobs.length > 0) {
      sendOptions.attachments = attachmentBlobs;
    }

    MailApp.sendEmail(sendOptions);

    var remaining = 0;
    try {
      remaining = MailApp.getRemainingDailyQuota();
    } catch (qErr) {
      remaining = 0;
    }

    return {
      success: true,
      message: 'Broadcast email sent to ' + writerEmail,
      attachedCount: attachmentBlobs.length,
      attachedFiles: attachmentNames,
      bccCount: validBccList.length,
      remainingQuota: remaining
    };
  } catch (err) {
    return { success: false, error: 'Broadcast email failed: ' + err.message };
  }
}

// ── PART 3: AUTO-PUBLISH CHECKER ──────────────────────────────
function checkAndSendAutoPublishNotifications() {
  const props = PropertiesService.getScriptProperties();
  const supabaseUrl = props.getProperty('SUPABASE_URL');
  const supabaseAnonKey = props.getProperty('SUPABASE_ANON_KEY');

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in Script Properties. Aborting auto-publish check.');
    return;
  }

  const baseOptions = {
    method: 'post',
    headers: {
      'apikey': supabaseAnonKey,
      'Authorization': `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json'
    },
    payload: JSON.stringify({}),
    muteHttpExceptions: true
  };

  let completeFoundCount = 0;
  let completeSuccessCount = 0;
  let completeFailCount = 0;

  const endpointComplete = `${supabaseUrl}/rest/v1/rpc/auto_publish_due_submissions`;
  let responseComplete;
  try {
    responseComplete = UrlFetchApp.fetch(endpointComplete, baseOptions);
  } catch (err) {
    console.error('Failed to call Supabase RPC (auto_publish_due_submissions):', err);
  }

  if (responseComplete) {
    if (responseComplete.getResponseCode() === 200) {
      let publishedSubmissions = [];
      try {
        publishedSubmissions = JSON.parse(responseComplete.getContentText());
      } catch (err) {
        console.error('Failed to parse Supabase JSON response (Complete):', err);
      }

      if (Array.isArray(publishedSubmissions) && publishedSubmissions.length > 0) {
        completeFoundCount = publishedSubmissions.length;
        for (const sub of publishedSubmissions) {
          try {
            const emailBody = {
              emailType: 'published',
              writerEmail: sub.writer_email,
              writerName: sub.writer_name,
              novelTitle: sub.novel_title,
              submissionCode: sub.submission_code,
              publishedUrl: sub.published_url
            };
            
            const emailResult = handleSendEmail(emailBody);
            
            if (emailResult.success) {
              completeSuccessCount++;
              console.log(`Successfully sent published email for ${sub.submission_code}`);
            } else {
              completeFailCount++;
              console.error(`Failed to send published email for ${sub.submission_code}: ${emailResult.error}`);
            }
          } catch (err) {
            completeFailCount++;
            console.error(`Exception while sending email for ${sub.submission_code}:`, err);
          }
        }
      }
    } else {
      console.error(`Supabase RPC error Complete (${responseComplete.getResponseCode()}): ${responseComplete.getContentText()}`);
    }
  }

  let episodeFoundCount = 0;
  let episodeSuccessCount = 0;
  let episodeFailCount = 0;

  const endpointEpisodes = `${supabaseUrl}/rest/v1/rpc/auto_publish_due_episodes`;
  let responseEpisodes;
  try {
    responseEpisodes = UrlFetchApp.fetch(endpointEpisodes, baseOptions);
  } catch (err) {
    console.error('Failed to call Supabase RPC (auto_publish_due_episodes):', err);
  }

  if (responseEpisodes) {
    if (responseEpisodes.getResponseCode() === 200) {
      let publishedEpisodes = [];
      try {
        publishedEpisodes = JSON.parse(responseEpisodes.getContentText());
      } catch (err) {
        console.error('Failed to parse Supabase JSON response (Episodes):', err);
      }

      if (Array.isArray(publishedEpisodes) && publishedEpisodes.length > 0) {
        episodeFoundCount = publishedEpisodes.length;
        for (const sub of publishedEpisodes) {
          try {
            const emailBody = {
              emailType: 'episodes_published',
              writerEmail: sub.writer_email,
              writerName: sub.writer_name,
              novelTitle: sub.novel_title,
              submissionCode: sub.submission_code,
              publishedUrl: sub.published_url,
              episodeNumbers: sub.episode_numbers
            };
            
            const emailResult = handleSendEmail(emailBody);
            
            if (emailResult.success) {
              episodeSuccessCount++;
              console.log(`Successfully sent episodes_published email for ${sub.submission_code} (episodes: ${sub.episode_numbers})`);
            } else {
              episodeFailCount++;
              console.error(`Failed to send episodes_published email for ${sub.submission_code}: ${emailResult.error}`);
            }
          } catch (err) {
            episodeFailCount++;
            console.error(`Exception while sending episodes_published email for ${sub.submission_code}:`, err);
          }
        }
      }
    } else {
      console.error(`Supabase RPC error Episodes (${responseEpisodes.getResponseCode()}): ${responseEpisodes.getContentText()}`);
    }
  }

  if (completeFoundCount === 0 && episodeFoundCount === 0) {
    console.log('No due submissions or episodes found for auto-publishing.');
  } else {
    console.log(`Auto-publish summary: Complete novels — Found ${completeFoundCount}, Sent ${completeSuccessCount}, Failed ${completeFailCount}. Episodes — Found ${episodeFoundCount}, Sent ${episodeSuccessCount}, Failed ${episodeFailCount}.`);
  }
}