import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT_DIR, "docs", "handbook-screenshots");
const CODE_GS_PATH = path.join(ROOT_DIR, "docs", "google-apps-script", "Code.gs");

const VIEWPORT = { width: 1280, height: 800 };
const PORT = 4173;
const BASE_URL = process.env.PORTAL_BASE_URL || `http://127.0.0.1:${PORT}`;

const DEMO_SITE_SETTINGS = {
  id: 1,
  submissions_paused: false,
  pause_message: null,
  notification_enabled: false,
  notification_message: null,
  notification_link_url: null,
  notification_link_text: null,
  notification_version: 99,
  custom_head_code: null,
  preferred_publish_site: "unb",
  support_email: "urdunovelbankofficial@gmail.com",
  main_website_url: "https://www.urdunovelbanks.com",
  instagram_handle: "@urdunovelbank",
  instagram_url: "https://www.instagram.com/urdunovelbank",
  show_floating_widget: true,
  trustpilot_url: "https://www.trustpilot.com/review/urdunovelbanks.com",
  show_trustpilot: true,
};

async function isServerUp(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp(url)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

async function ensurePreviewServer() {
  if (await isServerUp(BASE_URL)) {
    console.log(`[handbook] Reusing running server at ${BASE_URL}`);
    return null;
  }

  const distIndex = path.join(ROOT_DIR, "dist", "index.html");
  if (!fs.existsSync(distIndex)) {
    throw new Error("dist/index.html not found. Run `npm run build` first.");
  }

  const viteBin = path.join(ROOT_DIR, "node_modules", "vite", "bin", "vite.js");
  console.log(`[handbook] Starting vite preview on ${BASE_URL}...`);
  const child = spawn(
    process.execPath,
    [viteBin, "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"],
    {
      cwd: ROOT_DIR,
      stdio: "ignore",
      windowsHide: true,
    },
  );

  await waitForServer(BASE_URL);
  console.log("[handbook] Preview server ready.");
  return child;
}

async function settlePage(page, extraMs = 450) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(extraMs);
}

/**
 * Injects high-contrast copper/amber numbered callout badges & highlight frames.
 * Supports multiple highlight rects sharing a single numbered callout badge.
 * Works cleanly in either viewport ("fixed") or full-document ("absolute") mode.
 */
async function injectAnnotations(page, annotations, mode = "fixed") {
  await page.evaluate(
    ({ items, overlayMode }) => {
      const existing = document.getElementById("__unb-handbook-overlay__");
      if (existing) existing.remove();

      const overlay = document.createElement("div");
      overlay.id = "__unb-handbook-overlay__";
      overlay.style.position = overlayMode === "absolute" ? "absolute" : "fixed";
      overlay.style.left = "0";
      overlay.style.top = "0";
      overlay.style.width =
        overlayMode === "absolute" ? `${document.documentElement.scrollWidth}px` : "100vw";
      overlay.style.height =
        overlayMode === "absolute" ? `${document.documentElement.scrollHeight}px` : "100vh";
      overlay.style.pointerEvents = "none";
      overlay.style.zIndex = "2147483647";

      const yOffset = overlayMode === "absolute" ? window.scrollY : 0;
      const xOffset = overlayMode === "absolute" ? window.scrollX : 0;
      const maxWidth = window.innerWidth;
      const maxHeight =
        overlayMode === "absolute" ? document.documentElement.scrollHeight : window.innerHeight;

      for (const item of items) {
        const pad = item.pad ?? 6;
        const boxes = item.rects.map((r) => ({
          left: r.left + xOffset - pad,
          top: r.top + yOffset - pad,
          width: r.width + pad * 2,
          height: r.height + pad * 2,
          right: r.right + xOffset + pad,
          bottom: r.bottom + yOffset + pad,
        }));

        // Draw subtle highlight border around each target region
        for (let idx = 0; idx < boxes.length; idx++) {
          const b = boxes[idx];
          const boxEl = document.createElement("div");
          boxEl.style.position = "absolute";
          boxEl.style.left = `${b.left}px`;
          boxEl.style.top = `${b.top}px`;
          boxEl.style.width = `${b.width}px`;
          boxEl.style.height = `${b.height}px`;
          boxEl.style.borderRadius = `${item.radius ?? 10}px`;
          boxEl.style.border = `2.5px ${item.dashed ? "dashed" : "solid"} #B45309`;
          boxEl.style.background = item.tint ?? "rgba(217, 119, 6, 0.065)";
          boxEl.style.boxShadow =
            "0 0 0 2px rgba(255, 252, 245, 0.85), 0 4px 14px rgba(159, 84, 5, 0.16)";
          overlay.appendChild(boxEl);

          // Determine if this rect also receives a badge
          const showBadgeHere = item.badgeOnAllRects ? true : idx === (item.badgeRectIndex ?? 0);
          if (showBadgeHere && item.number != null) {
            const badgeSize = 30;
            const anchor = item.anchor ?? "top-left";
            let bx = b.left - badgeSize / 2 + (item.dx ?? 0);
            let by = b.top - badgeSize / 2 + (item.dy ?? 0);

            if (anchor === "top-right") {
              bx = b.right - badgeSize / 2 + (item.dx ?? 0);
              by = b.top - badgeSize / 2 + (item.dy ?? 0);
            } else if (anchor === "bottom-left") {
              bx = b.left - badgeSize / 2 + (item.dx ?? 0);
              by = b.bottom - badgeSize / 2 + (item.dy ?? 0);
            } else if (anchor === "bottom-right") {
              bx = b.right - badgeSize / 2 + (item.dx ?? 0);
              by = b.bottom - badgeSize / 2 + (item.dy ?? 0);
            } else if (anchor === "bottom-center") {
              bx = b.left + b.width / 2 - badgeSize / 2 + (item.dx ?? 0);
              by = b.bottom + 6 + (item.dy ?? 0);
            } else if (anchor === "top-center") {
              bx = b.left + b.width / 2 - badgeSize / 2 + (item.dx ?? 0);
              by = b.top - badgeSize - 6 + (item.dy ?? 0);
            } else if (anchor === "right") {
              bx = b.right + 8 + (item.dx ?? 0);
              by = b.top + b.height / 2 - badgeSize / 2 + (item.dy ?? 0);
            } else if (anchor === "left") {
              bx = b.left - badgeSize - 8 + (item.dx ?? 0);
              by = b.top + b.height / 2 - badgeSize / 2 + (item.dy ?? 0);
            }

            // Keep badge safely inside image boundaries
            bx = Math.max(8, Math.min(maxWidth - badgeSize - 8, bx));
            by = Math.max(8, Math.min(maxHeight - badgeSize - 8, by));

            const badge = document.createElement("div");
            badge.textContent = String(item.number);
            badge.style.position = "absolute";
            badge.style.left = `${bx}px`;
            badge.style.top = `${by}px`;
            badge.style.width = `${badgeSize}px`;
            badge.style.height = `${badgeSize}px`;
            badge.style.borderRadius = "9999px";
            badge.style.background = "linear-gradient(145deg, #C25E00 0%, #9F5405 100%)";
            badge.style.color = "#FFFFFF";
            badge.style.border = "2.5px solid #FFFCF5";
            badge.style.boxShadow = "0 4px 12px rgba(46, 31, 15, 0.38)";
            badge.style.display = "flex";
            badge.style.alignItems = "center";
            badge.style.justifyContent = "center";
            badge.style.fontFamily = "'Manrope', system-ui, -apple-system, sans-serif";
            badge.style.fontWeight = "800";
            badge.style.fontSize = "15px";
            badge.style.lineHeight = "1";
            badge.style.letterSpacing = "-0.02em";
            overlay.appendChild(badge);
          }
        }
      }

      document.body.appendChild(overlay);
    },
    { items: annotations, overlayMode: mode },
  );
}

async function clearAnnotations(page) {
  await page.evaluate(() => {
    const existing = document.getElementById("__unb-handbook-overlay__");
    if (existing) existing.remove();
  });
}

async function getUnionRect(page, selectors) {
  return page.evaluate((sels) => {
    const rects = sels
      .map((sel) => document.querySelector(sel))
      .filter(Boolean)
      .map((el) => el.getBoundingClientRect());
    if (rects.length === 0) {
      throw new Error(`No elements found for selectors: ${sels.join(", ")}`);
    }
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  }, selectors);
}

/**
 * Adds a crisp white outer margin, subtle warm rounded border, and ambient drop shadow
 * around a captured screenshot buffer at 2x DPR so it sits cleanly on white Word pages.
 */
async function saveFramedScreenshot(framePage, rawBuffer, outPath, logicalW, logicalH) {
  const pad = 16;
  const totalW = Math.ceil(logicalW + pad * 2);
  const totalH = Math.ceil(logicalH + pad * 2);
  const b64 = rawBuffer.toString("base64");

  await framePage.setViewportSize({ width: totalW, height: totalH });
  await framePage.setContent(
    `<!doctype html>
    <html>
      <body style="margin:0; padding:${pad}px; background:#ffffff; box-sizing:border-box;">
        <div style="
          width:${logicalW}px;
          height:${logicalH}px;
          border-radius:14px;
          overflow:hidden;
          border:1.5px solid #DFCDAE;
          box-shadow: 0 8px 26px rgba(46, 31, 15, 0.12), 0 2px 6px rgba(46, 31, 15, 0.06);
          background:#FDF6E9;
          box-sizing:border-box;
        ">
          <img
            src="data:image/png;base64,${b64}"
            style="width:${logicalW}px; height:${logicalH}px; display:block;"
          />
        </div>
      </body>
    </html>`,
    { waitUntil: "load" },
  );

  await framePage.screenshot({ path: outPath });
  const stat = fs.statSync(outPath);
  console.log(
    `[handbook] Saved ${path.basename(outPath)} (${totalW}x${totalH} @2x = ${totalW * 2}x${totalH * 2}px, ${(stat.size / 1024).toFixed(1)} KB)`,
  );
}

async function launchBrowser() {
  const candidates = [
    { headless: true },
    { channel: "chrome", headless: true },
    { channel: "msedge", headless: true },
  ];
  let lastErr;
  for (const opts of candidates) {
    try {
      return await chromium.launch(opts);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function stabilizeStickyHeaderAndWidget(page, showWidget = false) {
  await page.evaluate((visible) => {
    const widget = document.querySelector("div.fixed.bottom-6.left-6");
    if (widget) {
      if (visible) {
        widget.style.display = "flex";
        widget.style.transition = "none";
        widget.classList.remove("opacity-0", "translate-y-10", "pointer-events-none");
        widget.classList.add("opacity-100", "translate-y-0");
      } else {
        widget.style.transition = "none";
        widget.style.display = "none";
      }
    }
    const header = document.querySelector("header");
    if (header) {
      header.style.backgroundColor = "#FFFCF5";
      header.style.backdropFilter = "none";
    }
  }, showWidget);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const onlyEmails = process.argv.includes("--only-emails");
  const serverProc = onlyEmails ? null : await ensurePreviewServer();

  const browser = await launchBrowser();

  // Shared mutable state for mocked tracking RPC responses
  let mockTrackingRow = null;
  let mockTrackingByEmailRows = [];

  try {
    const frameContext = await browser.newContext({
      viewport: { width: 1320, height: 840 },
      deviceScaleFactor: 2,
    });
    const framePage = await frameContext.newPage();

    if (onlyEmails) {
      await captureEmailScreenshots(browser, framePage);
      console.log("[handbook] Email screenshots captured cleanly.");
      return;
    }

    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
      locale: "en-US",
    });

    const page = await context.newPage();

    // Global network interceptors so screenshots use clean demo data & never fail on backend
    await page.route("**/rest/v1/site_settings*", async (route) => {
      const accept = route.request().headers()["accept"] || "";
      const body = accept.includes("vnd.pgrst.object") ? DEMO_SITE_SETTINGS : [DEMO_SITE_SETTINGS];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });

    await page.route("**/rest/v1/rpc/get_submission_by_code*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockTrackingRow ? [mockTrackingRow] : []),
      });
    });

    await page.route("**/rest/v1/rpc/get_submissions_by_email*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockTrackingByEmailRows),
      });
    });

    await page.route("**/rest/v1/rpc/submit_novel*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          submission_code: "UNB-2026-0001",
          submission_date: "2026-12-01T10:30:00.000Z",
          current_status: "Received",
          current_stage: "Submission Confirmation",
        }),
      });
    });

    await page.route("**/rest/v1/rpc/update_submission_files*", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    });

    await page.route("**/rest/v1/rpc/is_episode_minimum_exception*", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "false" });
    });

    await page.route("**/rest/v1/rpc/check_episode_minimum_exception*", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: "false" });
    });

    await page.route("https://script.google.com/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          fileId: "demo-drive-id-001",
          fileUrl: "https://drive.google.com/file/d/demo-drive-id-001/view",
          downloadUrl: "https://drive.google.com/uc?id=demo-drive-id-001",
        }),
      });
    });

    await page.route("https://script.googleusercontent.com/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });

    // ── 1. 01-portal-navigation.png ───────────────────────────────────────────
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await settlePage(page, 500);

    // Reveal the floating "Need help?" widget alongside the hero header
    await page.evaluate(() => {
      const widget = document.querySelector("div.fixed.bottom-6.left-6");
      if (widget) {
        widget.classList.remove("opacity-0", "translate-y-10", "pointer-events-none");
        widget.classList.add("opacity-100", "translate-y-0");
      }
    });
    await page.waitForTimeout(150);

    const navMenuRect = await getUnionRect(page, [
      'header nav a[href="/writers"]',
      'header nav a[href="/spotlights"]',
      'header nav a[href="/updates"]',
      "header nav button",
    ]);
    const trackBtnRect = await getUnionRect(page, ['header a[href="/track"]']);
    const submitBtnRect = await getUnionRect(page, ['header a[href="/submit"]']);
    const helpWidgetRect = await getUnionRect(page, ["div.fixed.bottom-6.left-6"]);

    await injectAnnotations(page, [
      { number: 1, rects: [navMenuRect], anchor: "bottom-center", dy: 4, pad: 5 },
      { number: 2, rects: [trackBtnRect], anchor: "bottom-center", dy: 4, dx: -8, pad: 4 },
      { number: 3, rects: [submitBtnRect], anchor: "bottom-center", dy: 4, dx: 8, pad: 4 },
      { number: 4, rects: [helpWidgetRect], anchor: "top-left", dx: 4, dy: -6, pad: 6 },
    ]);

    const raw01 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw01,
      path.join(OUT_DIR, "01-portal-navigation.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 2. 02-submit-writer-info.png ──────────────────────────────────────────
    await page.goto(`${BASE_URL}/submit`, { waitUntil: "networkidle" });
    await page.locator("#fullName").waitFor({ state: "visible" });
    await settlePage(page, 400);

    // Populate clean demo writer fields
    await page.fill("#autoFillEmail", "writer@example.com");
    await page.fill("#fullName", "Amna Ahmad");
    await page.fill("#penName", "آمنہ احمد");
    await page.fill("#email", "writer@example.com");
    await page.fill("#whatsapp", "+92 300 1234567");
    await page.fill("#location", "Lahore, Pakistan");
    await page.fill("#bio", "اردو ادب کی مصنفہ — سماجی اور اصلاحی موضوعات پر ناول لکھتی ہوں۔");
    await page.fill("#socialMediaLink", "instagram.com/amnaahmadwriter");

    // Temporarily unstick header so the entire Writer Information card frames without bottom clipping
    await page.addStyleTag({
      content: "header { position: relative !important; }",
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);

    const writerMeta = await page.evaluate(() => {
      const sec = document.querySelector("form section");
      const secRect = sec.getBoundingClientRect();
      const clipTop = Math.max(0, Math.floor(secRect.top + window.scrollY - 24));
      const clipBottom = Math.ceil(secRect.bottom + window.scrollY + 24);

      const fullBox = document.querySelector("#fullName").closest("div.space-y-1\\.5").getBoundingClientRect();
      const penBox = document.querySelector("#penName").closest("div.space-y-1\\.5").getBoundingClientRect();
      const autoBox = document.querySelector("form section div.mb-6.rounded-lg").getBoundingClientRect();
      const emailBox = document.querySelector("#email").closest("div.space-y-1\\.5").getBoundingClientRect();
      const waBox = document.querySelector("#whatsapp").closest("div.space-y-1\\.5").getBoundingClientRect();
      const bioBox = document.querySelector("#bio").closest("div.space-y-1\\.5").getBoundingClientRect();
      const socBox = document
        .querySelector("#socialMediaLink")
        .closest("div.space-y-1\\.5")
        .getBoundingClientRect();

      const union = (a, b) => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
        width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
        height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
      });
      const pick = (r) => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });

      return {
        clipTop,
        clipHeight: clipBottom - clipTop,
        names: union(fullBox, penBox),
        autoFill: pick(autoBox),
        email: pick(emailBox),
        whatsapp: pick(waBox),
        bioSocial: union(bioBox, socBox),
      };
    });

    await injectAnnotations(
      page,
      [
        { number: 1, rects: [writerMeta.names], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 2, rects: [writerMeta.autoFill], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 2, rects: [writerMeta.email], anchor: "top-right", dx: -14, dy: 2, pad: 4 },
        { number: 3, rects: [writerMeta.whatsapp], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 3, rects: [writerMeta.bioSocial], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
      ],
      "absolute",
    );

    const raw02 = await page.screenshot({
      fullPage: true,
      clip: {
        x: 0,
        y: writerMeta.clipTop,
        width: VIEWPORT.width,
        height: writerMeta.clipHeight,
      },
    });
    await saveFramedScreenshot(
      framePage,
      raw02,
      path.join(OUT_DIR, "02-submit-writer-info.png"),
      VIEWPORT.width,
      writerMeta.clipHeight,
    );
    await clearAnnotations(page);

    // ── 3. 03-submit-novel-files.png ──────────────────────────────────────────
    await page.fill("#novelTitle", "سفرِ شوق");
    await page.selectOption("#genre", "Social / Samaji");
    await page.selectOption("#novelStatus", "Complete");
    await page.selectOption("#language", "Urdu");
    await page.fill(
      "#synopsis",
      "یہ کہانی ایک ایسے سفر کی عکاسی کرتی ہے جہاں کردار زندگی کی مشکلات، رشتوں کی آزمائش اور امید کے درمیان اپنا راستہ تلاش کرتے ہیں۔",
    );

    // Attach clean demo manuscript & cover files so upload confirmation badges show
    await page.locator("#manuscript").setInputFiles({
      name: "Safar-e-Shauq-Amna-Ahmad.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.from("Demo manuscript content for handbook screenshot."),
    });
    await page.locator("#cover").setInputFiles({
      name: "Safar-e-Shauq-Cover.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("Demo JPEG placeholder"),
    });

    // Check confirmation checkboxes cleanly
    const checkboxes = page.locator('form section button[role="checkbox"]');
    const cbCount = await checkboxes.count();
    for (let i = 0; i < cbCount; i++) {
      await checkboxes.nth(i).click();
    }

    // Temporarily unstick header so Novel Info + Files + Confirmation clip cleanly together
    await page.addStyleTag({
      content: "header { position: relative !important; }",
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);

    const novelSectionMeta = await page.evaluate(() => {
      const sections = Array.from(document.querySelectorAll("form section"));
      // sections[1] = Novel Information, sections[2] = Files, sections[3] = Confirmation
      const s1 = sections[1].getBoundingClientRect();
      const s3 = sections[3].getBoundingClientRect();
      const clipTop = Math.max(0, Math.floor(s1.top + window.scrollY - 22));
      const clipBottom = Math.ceil(s3.bottom + window.scrollY + 24);

      const genreBox = document.querySelector("#genre").closest("div.space-y-1\\.5").getBoundingClientRect();
      const statusBox = document
        .querySelector("#novelStatus")
        .closest("div.space-y-1\\.5")
        .getBoundingClientRect();
      const synopsisBox = document
        .querySelector("#synopsis")
        .closest("div.space-y-1\\.5")
        .getBoundingClientRect();
      const manuscriptBox = document
        .querySelector("#manuscript")
        .closest("div.space-y-1\\.5")
        .getBoundingClientRect();
      const coverBox = document.querySelector("#cover").closest("div.space-y-1\\.5").getBoundingClientRect();
      const confirmSectionBox = s3;

      const toUnion = (a, b) => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
        width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
        height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
      });

      const pick = (r) => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });

      return {
        clipTop,
        clipHeight: clipBottom - clipTop,
        genreStatus: toUnion(genreBox, statusBox),
        synopsis: pick(synopsisBox),
        files: toUnion(manuscriptBox, coverBox),
        confirm: pick(confirmSectionBox),
      };
    });

    await injectAnnotations(
      page,
      [
        { number: 1, rects: [novelSectionMeta.genreStatus], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 2, rects: [novelSectionMeta.synopsis], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 3, rects: [novelSectionMeta.files], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
        { number: 4, rects: [novelSectionMeta.confirm], anchor: "top-right", dx: -4, dy: 12, pad: 3 },
      ],
      "absolute",
    );

    const raw03 = await page.screenshot({
      fullPage: true,
      clip: {
        x: 0,
        y: novelSectionMeta.clipTop,
        width: VIEWPORT.width,
        height: novelSectionMeta.clipHeight,
      },
    });
    await saveFramedScreenshot(
      framePage,
      raw03,
      path.join(OUT_DIR, "03-submit-novel-files.png"),
      VIEWPORT.width,
      novelSectionMeta.clipHeight,
    );

    // ── 4. 04-submit-success-id.png ───────────────────────────────────────────
    await clearAnnotations(page);
    await page.click('form button[type="submit"]');
    await page.locator('h1:has-text("Submission Successful")').waitFor({ state: "visible" });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);

    const idTextRect = await getUnionRect(page, ["div.border-dashed p.font-display"]);
    const copyBtnRect = await getUnionRect(page, ['button[aria-label="Copy Submission ID"]']);

    await injectAnnotations(page, [
      { number: 1, rects: [idTextRect], anchor: "left", dx: -8, pad: 6 },
      { number: 2, rects: [copyBtnRect], anchor: "right", dx: 8, pad: 5 },
    ]);

    const raw04 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw04,
      path.join(OUT_DIR, "04-submit-success-id.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 5. 05-track-search.png ────────────────────────────────────────────────
    await page.goto(`${BASE_URL}/track`, { waitUntil: "networkidle" });
    await page.locator("#sid").waitFor({ state: "visible" });
    await settlePage(page, 400);

    await page.fill("#sid", "UNB-2026-0001");
    await page.fill("#temail", "writer@example.com");

    const sidRect = await page.evaluate(() => {
      const r = document.querySelector("#sid").closest("div.space-y-1\\.5").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const temailRect = await page.evaluate(() => {
      const r = document.querySelector("#temail").closest("div.space-y-1\\.5").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const trackSubmitRect = await getUnionRect(page, ['form button[type="submit"]']);

    await injectAnnotations(page, [
      { number: 1, rects: [sidRect], anchor: "top-right", dx: -14, dy: 2, pad: 5 },
      { number: 2, rects: [temailRect], anchor: "top-right", dx: 2, dy: 2, pad: 5 },
      { number: 3, rects: [trackSubmitRect], anchor: "right", dx: 10, pad: 4 },
    ]);

    const raw05 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw05,
      path.join(OUT_DIR, "05-track-search.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 6. 06-track-progress-timeline.png ─────────────────────────────────────
    await clearAnnotations(page);
    mockTrackingRow = {
      submission_code: "UNB-2026-0001",
      novel_title: "سفرِ شوق",
      genre: "Social",
      submission_date: "2026-11-18T10:30:00.000Z",
      current_status: "Approved",
      current_stage: "Approval",
      last_updated: "2026-11-23T14:20:00.000Z",
      admin_notes: null,
      status_note: null,
      published_url: null,
      resolved_published_url: null,
      pen_name: "آمنہ احمد",
      full_name: "Amna Ahmad",
      has_response: false,
      manuscript_drive_url: "https://drive.google.com/file/d/demo-manuscript/view",
      cover_drive_url: "https://drive.google.com/file/d/demo-cover/view",
      manuscript_upload_failed: false,
      cover_upload_failed: false,
      novel_status: "Complete",
      is_completed: false,
      episode_count: null,
      episodes: null,
      estimated_publish_at: null,
    };

    await page.click('form button[type="submit"]');
    await page.locator("#novel-title").waitFor({ state: "visible" });
    await settlePage(page, 350);

    // Scroll so the whole tracking result card sits neatly below opaque sticky header
    await page.evaluate(() => {
      const headerH = document.querySelector("header")?.getBoundingClientRect().height || 0;
      const card = document.querySelector("#novel-title")?.closest("div.rounded-xl");
      if (card) {
        const cardTop = card.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, cardTop - headerH - 20));
      }
    });
    await page.waitForTimeout(200);
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(100);

    const pill06 = await page.evaluate(() => {
      const card = document.querySelector("#novel-title").closest("div.rounded-xl");
      const r = card.querySelector("span.rounded-full").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const metaRow06 = await getUnionRect(page, ["div.rounded-xl dl"]);
    const timeline06 = await page.evaluate(() => {
      const ol = document.querySelector("div.rounded-xl ol");
      const container = ol.closest("div.mt-6");
      const r = container.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });

    await injectAnnotations(page, [
      { number: 1, rects: [pill06], anchor: "left", dx: -8, pad: 5 },
      { number: 2, rects: [metaRow06], anchor: "top-right", dx: -4, dy: 4, pad: 5 },
      { number: 3, rects: [timeline06], anchor: "top-right", dx: -4, dy: 12, pad: 5 },
    ]);

    const raw06 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw06,
      path.join(OUT_DIR, "06-track-progress-timeline.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 6b. 06b-track-view-all-submissions.png ────────────────────────────────
    const futureScheduleIso =
      Date.now() < Date.parse("2026-12-14T00:00:00Z")
        ? "2026-12-15T15:00:00+05:00"
        : new Date(Date.now() + 8 * 86400_000).toISOString();

    await page.goto(`${BASE_URL}/track`, { waitUntil: "networkidle" });
    await page.locator('button:has-text("View All My Submissions")').waitFor({ state: "visible" });
    await settlePage(page, 300);

    mockTrackingByEmailRows = [
      {
        submission_code: "UNB-2026-0001",
        novel_title: "سفرِ شوق",
        genre: "Social / Samaji",
        novel_status: "Complete",
        current_status: "Published",
        submission_date: "2026-10-12T09:00:00.000Z",
        last_updated: "2026-10-20T14:30:00.000Z",
        published_url: "https://www.urdunovelbanks.com/safar-e-shauq",
        resolved_published_url: "https://www.urdunovelbanks.com/safar-e-shauq",
        manuscript_drive_url: "https://drive.google.com/file/d/demo-1/view",
        cover_drive_url: "https://drive.google.com/file/d/demo-c1/view",
        manuscript_upload_failed: false,
        cover_upload_failed: false,
        full_name: "آمنہ احمد",
        estimated_publish_at: null,
      },
      {
        submission_code: "UNB-2026-0002",
        novel_title: "خوابوں کا جزیرہ",
        genre: "Romantic",
        novel_status: "Ongoing",
        current_status: "Scheduled for Publication",
        submission_date: "2026-11-28T11:15:00.000Z",
        last_updated: "2026-12-05T16:00:00.000Z",
        published_url: null,
        resolved_published_url: null,
        manuscript_drive_url: "https://drive.google.com/file/d/demo-2/view",
        cover_drive_url: "https://drive.google.com/file/d/demo-c2/view",
        manuscript_upload_failed: false,
        cover_upload_failed: false,
        full_name: "آمنہ احمد",
        estimated_publish_at: futureScheduleIso,
      },
      {
        submission_code: "UNB-2026-0003",
        novel_title: "صبحِ نو",
        genre: "Family Drama",
        novel_status: "Complete",
        current_status: "Under Editorial Review",
        submission_date: "2026-12-04T08:45:00.000Z",
        last_updated: "2026-12-06T12:10:00.000Z",
        published_url: null,
        resolved_published_url: null,
        manuscript_drive_url: "https://drive.google.com/file/d/demo-3/view",
        cover_drive_url: "https://drive.google.com/file/d/demo-c3/view",
        manuscript_upload_failed: false,
        cover_upload_failed: false,
        full_name: "آمنہ احمد",
        estimated_publish_at: null,
      },
    ];

    await page.click('button:has-text("View All My Submissions")');
    await page.locator("#search-email").waitFor({ state: "visible" });
    await page.fill("#search-email", "writer@example.com");
    await page.click('button:has-text("Find My Novels")');
    await page.locator('h3:has-text("Total Submissions")').waitFor({ state: "visible" });
    await settlePage(page, 350);

    await page.addStyleTag({ content: "header { position: relative !important; }" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(150);

    const viewAllMeta = await page.evaluate(() => {
      const tabBar = document.querySelector('button:has(svg), div.flex.border-b.border-border');
      const tabsEl = Array.from(document.querySelectorAll("div.flex.border-b.border-border"))[0];
      const searchForm = document.querySelector("#search-email").closest("form");
      const grid = document.querySelector("div.grid.gap-4.sm\\:grid-cols-2");
      const trackStatusSpan = Array.from(grid.querySelectorAll("span")).find((el) =>
        el.textContent?.includes("Track Status"),
      );

      const tRect = tabsEl.getBoundingClientRect();
      const fRect = searchForm.getBoundingClientRect();
      const gRect = grid.getBoundingClientRect();
      const tsRect = trackStatusSpan.getBoundingClientRect();

      const union = (a, b) => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
        width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
        height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
      });
      const pick = (r) => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });

      const clipTop = Math.max(0, Math.floor(tRect.top + window.scrollY - 26));
      const clipBottom = Math.ceil(gRect.bottom + window.scrollY + 34);
      void tabBar;

      return {
        clipTop,
        clipHeight: Math.max(800, clipBottom - clipTop),
        tabAndForm: union(tRect, fRect),
        listGrid: pick(gRect),
        trackQuickBtn: pick(tsRect),
      };
    });

    await injectAnnotations(
      page,
      [
        { number: 1, rects: [viewAllMeta.tabAndForm], anchor: "top-right", dx: 4, dy: 4, pad: 5 },
        { number: 2, rects: [viewAllMeta.listGrid], anchor: "top-right", dx: 4, dy: 4, pad: 6 },
        { number: 3, rects: [viewAllMeta.trackQuickBtn], anchor: "left", dx: -8, pad: 5 },
      ],
      "absolute",
    );

    const raw06b = await page.screenshot({
      fullPage: true,
      clip: {
        x: 0,
        y: viewAllMeta.clipTop,
        width: VIEWPORT.width,
        height: viewAllMeta.clipHeight,
      },
    });
    await saveFramedScreenshot(
      framePage,
      raw06b,
      path.join(OUT_DIR, "06b-track-view-all-submissions.png"),
      VIEWPORT.width,
      viewAllMeta.clipHeight,
    );

    // ── 7. 07-track-ongoing-episodes.png ──────────────────────────────────────
    await page.goto(`${BASE_URL}/track`, { waitUntil: "networkidle" });
    await page.locator("#sid").waitFor({ state: "visible" });
    mockTrackingRow = {
      submission_code: "UNB-2026-0002",
      novel_title: "سفرِ شوق",
      genre: "Social",
      submission_date: "2026-11-18T10:30:00.000Z",
      current_status: "Approved",
      current_stage: "Approval",
      last_updated: "2026-11-23T14:20:00.000Z",
      admin_notes: null,
      status_note: null,
      published_url: null,
      resolved_published_url: null,
      pen_name: "آمنہ احمد",
      full_name: "Amna Ahmad",
      has_response: false,
      manuscript_drive_url: "https://drive.google.com/file/d/demo-manuscript/view",
      cover_drive_url: "https://drive.google.com/file/d/demo-cover/view",
      manuscript_upload_failed: false,
      cover_upload_failed: false,
      novel_status: "Ongoing",
      is_completed: false,
      episode_count: 3,
      episodes: [
        {
          episode_number: 1,
          upload_failed: false,
          drive_url: "https://drive.google.com/demo1",
          published: false,
        },
        {
          episode_number: 2,
          upload_failed: false,
          drive_url: "https://drive.google.com/demo2",
          published: false,
        },
        {
          episode_number: 3,
          upload_failed: false,
          drive_url: "https://drive.google.com/demo3",
          published: false,
        },
      ],
      estimated_publish_at: null,
    };

    await page.fill("#sid", "UNB-2026-0002");
    await page.fill("#temail", "writer@example.com");
    await page.click('form button[type="submit"]');
    await page.locator('button:has-text("Add New Episodes")').waitFor({ state: "visible" });
    await settlePage(page, 350);

    await page.evaluate(() => {
      const headerH = document.querySelector("header")?.getBoundingClientRect().height || 0;
      const card = document.querySelector("#novel-title")?.closest("div.rounded-xl");
      if (card) {
        const cardTop = card.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, cardTop - headerH - 12));
      }
    });
    await page.waitForTimeout(200);
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(100);

    const epListRect = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("div.rounded-xl.bg-muted\\/30"));
      const r = cards[0].getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const addEpBtnRect = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll("button"));
      const btn = btns.find((b) => b.textContent?.includes("Add New Episodes"));
      const r = btn.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });

    await injectAnnotations(page, [
      { number: 1, rects: [epListRect], anchor: "top-right", dx: -4, dy: 4, pad: 5 },
      { number: 2, rects: [addEpBtnRect], anchor: "right", dx: 10, pad: 6 },
    ]);

    const raw07 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw07,
      path.join(OUT_DIR, "07-track-ongoing-episodes.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 7b. 07b-track-scheduled-date.png ──────────────────────────────────────
    await page.goto(`${BASE_URL}/track`, { waitUntil: "networkidle" });
    await page.locator("#sid").waitFor({ state: "visible" });
    mockTrackingRow = {
      submission_code: "UNB-2026-0001",
      novel_title: "سفرِ شوق",
      genre: "Social / Samaji",
      submission_date: "2026-11-18T10:30:00.000Z",
      current_status: "Scheduled for Publication",
      current_stage: "Publication Scheduling",
      last_updated: "2026-12-06T11:00:00.000Z",
      admin_notes:
        "\u202Bآپ کے ناول کی اشاعت 15 دسمبر 2026 (Dec 15, 2026) کو مقرر کر دی گئی ہے۔ مقررہ وقت پر آپ کا ناول آن لائن شائع ہو جائے گا۔\u202C\nScheduled Publication Date: Dec 15, 2026 at 3:00 PM (PKT)",
      status_note: null,
      published_url: null,
      resolved_published_url: null,
      pen_name: "آمنہ احمد",
      full_name: "Amna Ahmad",
      has_response: false,
      manuscript_drive_url: "https://drive.google.com/file/d/demo-manuscript/view",
      cover_drive_url: "https://drive.google.com/file/d/demo-cover/view",
      manuscript_upload_failed: false,
      cover_upload_failed: false,
      novel_status: "Complete",
      is_completed: false,
      episode_count: null,
      episodes: null,
      estimated_publish_at: futureScheduleIso,
    };

    await page.fill("#sid", "UNB-2026-0001");
    await page.fill("#temail", "writer@example.com");
    await page.click('form button[type="submit"]');
    await page.locator("#novel-title").waitFor({ state: "visible" });
    await page.locator('text="Estimated publish in:"').waitFor({ state: "visible" });
    await settlePage(page, 400);

    await page.addStyleTag({ content: "header { position: relative !important; }" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(150);

    const schedMeta = await page.evaluate(() => {
      const card = document.querySelector("#novel-title").closest("div.rounded-xl");
      const cardRect = card.getBoundingClientRect();
      const pillRect = card.querySelector("span.rounded-full").getBoundingClientRect();
      const updateH3 = Array.from(card.querySelectorAll("h3")).find((el) =>
        el.textContent?.includes("Editorial Update"),
      );
      const updateCardRect = updateH3.closest("div.rounded-xl").getBoundingClientRect();
      const countdownEl = Array.from(card.querySelectorAll("span"))
        .find((el) => el.textContent?.includes("Estimated publish in:"))
        .closest("div.mt-6")
        .getBoundingClientRect();
      const timelineContainer = card.querySelector("ol").closest("div.mt-6").getBoundingClientRect();

      const union = (a, b) => ({
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
        width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
        height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
      });
      const pick = (r) => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });

      const clipTop = Math.max(0, Math.floor(cardRect.top + window.scrollY - 24));
      const clipBottom = Math.ceil(cardRect.bottom + window.scrollY + 26);

      return {
        clipTop,
        clipHeight: Math.max(800, clipBottom - clipTop),
        pill: pick(pillRect),
        schedBox: union(updateCardRect, countdownEl),
        timeline: pick(timelineContainer),
      };
    });

    await injectAnnotations(
      page,
      [
        { number: 1, rects: [schedMeta.pill], anchor: "left", dx: -8, pad: 4 },
        { number: 2, rects: [schedMeta.schedBox], anchor: "top-right", dx: 4, dy: 4, pad: 5 },
        { number: 3, rects: [schedMeta.timeline], anchor: "top-right", dx: 4, dy: 10, pad: 5 },
      ],
      "absolute",
    );

    const raw07b = await page.screenshot({
      fullPage: true,
      clip: {
        x: 0,
        y: schedMeta.clipTop,
        width: VIEWPORT.width,
        height: schedMeta.clipHeight,
      },
    });
    await saveFramedScreenshot(
      framePage,
      raw07b,
      path.join(OUT_DIR, "07b-track-scheduled-date.png"),
      VIEWPORT.width,
      schedMeta.clipHeight,
    );

    // ── 8. 08-track-action-required.png ───────────────────────────────────────
    await page.goto(`${BASE_URL}/track`, { waitUntil: "networkidle" });
    await page.locator("#sid").waitFor({ state: "visible" });
    mockTrackingRow = {
      submission_code: "UNB-2026-0001",
      novel_title: "سفرِ شوق",
      genre: "Social",
      submission_date: "2026-11-18T10:30:00.000Z",
      current_status: "Action Required",
      current_stage: "Corrections / Information Required",
      last_updated: "2026-11-23T14:20:00.000Z",
      admin_notes: null,
      status_note:
        "\u202Bبراہِ کرم اپنے ناول کی ایڈیٹیبل Word (.docx) فائل ارسال کریں تاکہ فارمیٹنگ اور تصحیح کا عمل مکمل کیا جا سکے۔\u202C\nPlease provide an editable .docx manuscript file or send your reply below.",
      published_url: null,
      resolved_published_url: null,
      pen_name: "آمنہ احمد",
      full_name: "Amna Ahmad",
      has_response: false,
      manuscript_drive_url: "https://drive.google.com/file/d/demo-manuscript/view",
      cover_drive_url: "https://drive.google.com/file/d/demo-cover/view",
      manuscript_upload_failed: false,
      cover_upload_failed: false,
      novel_status: "Complete",
      is_completed: false,
      episode_count: null,
      episodes: null,
      estimated_publish_at: null,
    };

    await page.fill("#sid", "UNB-2026-0001");
    await page.fill("#temail", "writer@example.com");
    await page.click('form button[type="submit"]');
    await page.locator("#response-text").waitFor({ state: "visible" });
    await settlePage(page, 350);

    await page.evaluate(() => {
      const headerH = document.querySelector("header")?.getBoundingClientRect().height || 0;
      const card = document.querySelector("#novel-title")?.closest("div.rounded-xl");
      if (card) {
        const cardTop = card.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, cardTop - headerH - 18));
      }
    });
    await page.waitForTimeout(200);
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(100);

    const pill08 = await page.evaluate(() => {
      const card = document.querySelector("#novel-title").closest("div.rounded-xl");
      const r = card.querySelector("span.rounded-full").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const alertCard08 = await page.evaluate(() => {
      const h3 = Array.from(document.querySelectorAll("h3")).find((el) =>
        el.textContent?.includes("Action Required — Editorial Message"),
      );
      const r = h3.closest("div.rounded-xl").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const responseForm08 = await page.evaluate(() => {
      const ta = document.querySelector("#response-text");
      const r = ta.closest("form").getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });

    await injectAnnotations(page, [
      { number: 1, rects: [pill08], anchor: "left", dx: -8, pad: 4 },
      { number: 2, rects: [alertCard08], anchor: "top-right", dx: 4, dy: 4, pad: 4 },
      { number: 3, rects: [responseForm08], anchor: "top-right", dx: 4, dy: 4, pad: 5 },
    ]);

    const raw08 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw08,
      path.join(OUT_DIR, "08-track-action-required.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 9. 09-writers-directory.png ───────────────────────────────────────────
    await page.goto(`${BASE_URL}/writers`, { waitUntil: "networkidle" });
    await page.locator("article").first().waitFor({ state: "visible" });
    await settlePage(page, 400);

    // Toggle "Featured First" so the Featured badge card is visible in row 1
    const featuredToggle = page.locator("#featured-first");
    if (await featuredToggle.isVisible()) {
      await featuredToggle.click();
      await page.waitForTimeout(250);
    }

    await page.evaluate(() => {
      const headerH = document.querySelector("header")?.getBoundingClientRect().height || 0;
      const bar = document.querySelector('input[placeholder="Search writers..."]')?.closest("div.mb-8");
      if (bar) {
        const top = bar.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, Math.max(0, top - headerH - 22));
      }
    });
    await page.waitForTimeout(200);
    await stabilizeStickyHeaderAndWidget(page, false);
    await page.waitForTimeout(100);

    const searchBar09 = await page.evaluate(() => {
      const bar = document.querySelector('input[placeholder="Search writers..."]').closest("div.mb-8");
      const r = bar.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const featuredCard09 = await page.evaluate(() => {
      const card = document.querySelector("article");
      const r = card.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });

    await injectAnnotations(page, [
      { number: 1, rects: [searchBar09], anchor: "top-right", dx: 4, dy: 4, pad: 6 },
      { number: 2, rects: [featuredCard09], anchor: "top-right", dx: 4, dy: 4, pad: 5 },
    ]);

    const raw09 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw09,
      path.join(OUT_DIR, "09-writers-directory.png"),
      VIEWPORT.width,
      VIEWPORT.height,
    );

    // ── 10. 10-monthly-spotlights.png ─────────────────────────────────────────
    await page.goto(`${BASE_URL}/spotlights`, { waitUntil: "networkidle" });
    await page.locator("article").first().waitFor({ state: "visible" });
    await settlePage(page, 400);

    const spotClipHeight = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("article"));
      const targetCard = cards[Math.min(1, cards.length - 1)];
      if (!targetCard) return 800;
      return Math.max(800, Math.ceil(targetCard.getBoundingClientRect().bottom + window.scrollY + 32));
    });

    const raw10 = await page.screenshot({
      fullPage: true,
      clip: { x: 0, y: 0, width: VIEWPORT.width, height: spotClipHeight },
    });
    await saveFramedScreenshot(
      framePage,
      raw10,
      path.join(OUT_DIR, "10-monthly-spotlights.png"),
      VIEWPORT.width,
      spotClipHeight,
    );

    // ── 11. 11-contact-support.png ────────────────────────────────────────────
    await page.goto(`${BASE_URL}/contact`, { waitUntil: "networkidle" });
    await page.locator('a[href^="mailto:"]').waitFor({ state: "visible" });
    await settlePage(page, 400);

    // Frame PageHero + Email card + Instagram/Website & Urdu guidance card + "Need help?" widget cleanly
    const contactBottom = await page.evaluate(() => {
      const grid = document.querySelector("div.grid.gap-5.sm\\:grid-cols-3");
      const urduCard = grid?.nextElementSibling;
      return Math.max(
        800,
        Math.ceil((urduCard ? urduCard.getBoundingClientRect().bottom : 760) + window.scrollY + 34),
      );
    });

    await stabilizeStickyHeaderAndWidget(page, true);
    // Resize viewport cleanly to contactBottom so fixed Need help? sits cleanly at bottom-left
    await page.setViewportSize({ width: VIEWPORT.width, height: contactBottom });
    await page.waitForTimeout(150);

    const emailCard11 = await page.evaluate(() => {
      const el = document.querySelector('a[href^="mailto:"]').closest("div.rounded-xl");
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    });
    const otherContact11 = await page.evaluate(() => {
      const grid = document.querySelector("div.grid.gap-5.sm\\:grid-cols-3");
      const cards = Array.from(grid.children);
      const r1 = cards[1].getBoundingClientRect();
      const r2 = cards[2].getBoundingClientRect();
      const urduCard = grid.nextElementSibling.getBoundingClientRect();
      return [
        {
          left: Math.min(r1.left, r2.left),
          top: Math.min(r1.top, r2.top),
          right: Math.max(r1.right, r2.right),
          bottom: Math.max(r1.bottom, r2.bottom),
          width: Math.max(r1.right, r2.right) - Math.min(r1.left, r2.left),
          height: Math.max(r1.bottom, r2.bottom) - Math.min(r1.top, r2.top),
        },
        {
          left: urduCard.left,
          top: urduCard.top,
          right: urduCard.right,
          bottom: urduCard.bottom,
          width: urduCard.width,
          height: urduCard.height,
        },
      ];
    });
    const helpWidget11 = await getUnionRect(page, ["div.fixed.bottom-6.left-6"]);

    await injectAnnotations(page, [
      { number: 1, rects: [emailCard11], anchor: "top-left", dx: 4, dy: 4, pad: 5 },
      {
        number: 2,
        rects: otherContact11,
        badgeRectIndex: 0,
        anchor: "top-right",
        dx: 4,
        dy: 4,
        pad: 5,
      },
      { number: 3, rects: [helpWidget11], anchor: "top-right", dx: 6, dy: -4, pad: 6 },
    ]);

    const raw11 = await page.screenshot();
    await saveFramedScreenshot(
      framePage,
      raw11,
      path.join(OUT_DIR, "11-contact-support.png"),
      VIEWPORT.width,
      contactBottom,
    );

    await captureEmailScreenshots(browser, framePage);

    console.log("[handbook] All portal & email screenshots captured cleanly.");
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill();
    }
  }
}

/**
 * Loads docs/google-apps-script/Code.gs inside a sandboxed Node vm context
 * so every preview screenshot uses the exact HTML layout, copy, colors, and
 * Dua logic generated by the production Apps Script backend.
 */
function loadCodeGsEmailRenderer() {
  const codeGsSource = fs.readFileSync(CODE_GS_PATH, "utf8");
  let lastSentEmail = null;

  const mockMath = Object.create(Math);
  mockMath.random = () => 0;

  const sandbox = {
    console,
    Date,
    Math: mockMath,
    String,
    Array,
    RegExp,
    JSON,
    encodeURIComponent,
    decodeURIComponent,
    Utilities: {
      formatDate(dateObj, tz) {
        const d = new Date(dateObj);
        const datePart = new Intl.DateTimeFormat("en-US", {
          timeZone: tz || "Asia/Karachi",
          month: "long",
          day: "2-digit",
          year: "numeric",
        }).format(d);
        const timePart = new Intl.DateTimeFormat("en-US", {
          timeZone: tz || "Asia/Karachi",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }).format(d);
        return `${datePart} at ${timePart}`;
      },
      base64Decode(b64) {
        return Buffer.from(b64, "base64");
      },
      newBlob(_bytes, _mime, name) {
        return {
          _name: name,
          setName(n) {
            this._name = n;
          },
          getName() {
            return this._name;
          },
        };
      },
    },
    MailApp: {
      sendEmail(opts) {
        lastSentEmail = opts;
      },
      getRemainingDailyQuota() {
        return 100;
      },
    },
    DriveApp: {},
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    ContentService: { createTextOutput: () => ({ setMimeType: () => ({}) }), MimeType: { JSON: "JSON" } },
    UrlFetchApp: {},
  };

  const ctx = vm.createContext(sandbox);
  vm.runInContext(codeGsSource, ctx);

  return {
    renderNotification(payload) {
      lastSentEmail = null;
      const res = ctx.handleSendEmail(payload);
      if (!res?.success || !lastSentEmail) {
        throw new Error(`Code.gs handleSendEmail failed (${payload.emailType}): ${res?.error}`);
      }
      return lastSentEmail;
    },
    renderBroadcast(payload) {
      lastSentEmail = null;
      const res = ctx.handleBroadcastEmail(payload);
      if (!res?.success || !lastSentEmail) {
        throw new Error(`Code.gs handleBroadcastEmail failed: ${res?.error}`);
      }
      return { ...lastSentEmail, attachedFiles: res.attachedFiles || [] };
    },
  };
}

function extractBodyInnerHtml(fullHtml) {
  const styleMatch = fullHtml.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const bodyMatch = fullHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return {
    styles: styleMatch ? styleMatch[1] : "",
    bodyInner: bodyMatch ? bodyMatch[1] : fullHtml,
  };
}

async function captureEmailScreenshots(browser, framePage) {
  const renderer = loadCodeGsEmailRenderer();
  const LOGICAL_WIDTH = 700;

  const emailContext = await browser.newContext({
    viewport: { width: LOGICAL_WIDTH, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const emailPage = await emailContext.newPage();

  const specs = [
    {
      filename: "10a-email-confirmation.png",
      badgeLabel: "Automated Confirmation",
      sent: renderer.renderNotification({
        emailType: "received",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "سفرِ شوق",
        submissionCode: "UNB-2026-0001",
      }),
      callouts: [
        { number: 1, key: "subject", anchor: "right", dx: 10, dy: 0 },
        { number: 2, key: "submissionId", anchor: "left", dx: -8, dy: 0 },
        { number: 3, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10b-email-action-required.png",
      badgeLabel: "Correction Request",
      sent: renderer.renderNotification({
        emailType: "action_required",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "سفرِ شوق",
        submissionCode: "UNB-2026-0001",
        statusNote:
          "\u202Bبراہِ کرم اپنے ناول کی ایڈیٹیبل Word (.docx) فائل فراہم کریں تاکہ فارمیٹنگ مکمل کی جا سکے۔\u202C\nPlease submit an editable .docx file or reply via your tracking link.",
      }),
      callouts: [
        { number: 1, key: "subject", anchor: "right", dx: 10, dy: 0 },
        { number: 2, key: "noteBox", anchor: "top-right", dx: 4, dy: 4 },
        { number: 3, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10c-email-scheduled.png",
      badgeLabel: "Schedule Notice",
      sent: renderer.renderNotification({
        emailType: "publish_scheduled",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "سفرِ شوق",
        submissionCode: "UNB-2026-0001",
        estimatedPublishAt: "2026-12-15T15:00:00+05:00",
      }),
      callouts: [
        { number: 1, key: "noteBox", anchor: "top-right", dx: 4, dy: 4 },
        { number: 2, key: "dua", anchor: "top-right", dx: 4, dy: 4 },
        { number: 3, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10d-email-episode-scheduled.png",
      badgeLabel: "Ongoing Episode Schedule",
      sent: renderer.renderNotification({
        emailType: "episode_scheduled",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "خوابوں کا جزیرہ",
        submissionCode: "UNB-2026-0002",
        estimatedPublishAt: "2026-12-18T18:00:00+05:00",
      }),
      callouts: [
        { number: 1, key: "noteBox", anchor: "top-right", dx: 4, dy: 4 },
        { number: 2, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10e-email-episodes-added.png",
      badgeLabel: "Ongoing Submission",
      sent: renderer.renderNotification({
        emailType: "episodes_added",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "خوابوں کا جزیرہ",
        submissionCode: "UNB-2026-0002",
        newEpisodesCount: 2,
        episodeCount: 5,
      }),
      callouts: [
        { number: 1, key: "bodyGroup", anchor: "top-right", dx: 4, dy: 4, pad: 8 },
        { number: 2, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10f-email-published.png",
      badgeLabel: "Publication Notice",
      sent: renderer.renderNotification({
        emailType: "published",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "سفرِ شوق",
        submissionCode: "UNB-2026-0001",
        publishedUrl: "https://www.urdunovelbanks.com/safar-e-shauq",
      }),
      callouts: [
        { number: 1, key: "headingAndBody", anchor: "top-right", dx: 4, dy: 4, pad: 8 },
        { number: 2, key: "dua", anchor: "top-right", dx: 4, dy: 4 },
        { number: 3, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10g-email-episodes-published.png",
      badgeLabel: "Episode Published",
      sent: renderer.renderNotification({
        emailType: "episodes_published",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "خوابوں کا جزیرہ",
        submissionCode: "UNB-2026-0002",
        episodeNumbers: "4",
        publishedUrl: "https://www.urdunovelbanks.com/khwabon-ka-jazeera",
      }),
      callouts: [
        { number: 1, key: "headingAndBody", anchor: "top-right", dx: 4, dy: 4, pad: 8 },
        { number: 2, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10h-email-novel-completed.png",
      badgeLabel: "Milestone Celebration",
      sent: renderer.renderNotification({
        emailType: "novel_completed",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "خوابوں کا جزیرہ",
        submissionCode: "UNB-2026-0002",
      }),
      callouts: [
        { number: 1, key: "headingAndBody", anchor: "top-right", dx: 4, dy: 4, pad: 8 },
        { number: 2, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10i-email-rejected.png",
      badgeLabel: "Editorial Decision",
      sent: renderer.renderNotification({
        emailType: "rejected",
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        novelTitle: "صبحِ نو",
        submissionCode: "UNB-2026-0003",
        statusNote:
          "The current draft appears incomplete. Please revise the closing chapters and feel free to resubmit once finalized.",
      }),
      callouts: [
        { number: 1, key: "noteBox", anchor: "top-right", dx: 4, dy: 4 },
        { number: 2, key: "cta", anchor: "right", dx: 10, dy: 0 },
      ],
    },
    {
      filename: "10j-email-broadcast.png",
      badgeLabel: "Official Broadcast",
      attachmentInfo: { name: "UNB-Writer-Formatting-Guide.pdf", size: "245 KB" },
      sent: renderer.renderBroadcast({
        writerEmail: "writer@example.com",
        writerName: "Amna Ahmad (آمنہ احمد)",
        subject: "Important Portal Update & Writer Guidelines",
        headingEn: "Important Update for Urdu Novel Bank Writers",
        headingUr: "اردو ناول بینک کے مصنفین کے لیے اہم پیغام",
        bodyEn:
          "Dear Amna Ahmad (آمنہ احمد),\n\nWe have updated our formatting guidelines and live tracking features on the Writer Portal. Please review the attached guide before submitting your next manuscript.",
        bodyUr:
          "معزز مصنفہ آمنہ احمد، رائٹر پورٹل پر نئی سہولیات اور فارمیٹنگ ہدایات شامل کر دی گئی ہیں۔ اگلا مسودہ بھیجنے سے قبل منسلک رہنما فائل ضرور ملاحظہ فرمائیں۔",
        duaUr: "دعا ہے کہ اللہ تعالیٰ آپ کے قلم میں برکت عطا فرمائے اور آپ کا ادبی سفر کامیاب رہے۔ آمین۔",
        ctaText: "Visit Writer Portal",
        ctaUrl: "https://portal.urdunovelbanks.com",
        attachments: [
          {
            fileName: "UNB-Writer-Formatting-Guide.pdf",
            mimeType: "application/pdf",
            base64Data: Buffer.from("%PDF-1.4 demo").toString("base64"),
          },
        ],
      }),
      callouts: [
        { number: 1, key: "bodyGroup", anchor: "top-right", dx: 4, dy: 4, pad: 8 },
        { number: 2, key: "duaAndCta", anchor: "top-right", dx: 4, dy: 4, pad: 7 },
        { number: 3, key: "attachment", anchor: "top-right", dx: -4, dy: 4 },
      ],
    },
  ];

  try {
    for (const spec of specs) {
      const { styles, bodyInner } = extractBodyInnerHtml(spec.sent.htmlBody);
      const attachmentHtml = spec.attachmentInfo
        ? `
        <div data-inbox-attachment style="border-top:1px solid #E8D9BE; background:#FAF5EC; padding:12px 20px; font-family:'Manrope', system-ui, -apple-system, sans-serif;">
          <div style="font-size:11px; font-weight:700; color:#6B5842; text-transform:uppercase; letter-spacing:0.06em; margin-bottom:8px; display:flex; align-items:center; gap:5px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9F5405" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            1 Attachment Included
          </div>
          <div style="display:inline-flex; align-items:center; gap:8px; padding:7px 12px; background:#FFFFFF; border:1px solid #D8C7AE; border-radius:8px; font-size:12.5px; color:#2E1F0F;">
            <span style="font-weight:700;">${spec.attachmentInfo.name}</span>
            <span style="padding:2px 6px; border-radius:4px; background:#EDE2D0; color:#5C4028; font-size:11px; font-weight:700;">${spec.attachmentInfo.size}</span>
          </div>
        </div>`
        : "";

      const pageHtml = `<!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=Noto+Nastaliq+Urdu:wght@400;600;700&display=swap" />
        <style>
          body { margin: 0; padding: 0; background: #FDF6E9; font-family: 'Manrope', system-ui, sans-serif; }
          ${styles}
        </style>
      </head>
      <body>
        <div id="email-inbox-card" style="width:${LOGICAL_WIDTH}px; background:#FFFFFF; box-sizing:border-box;">
          <!-- Realistic Inbox Envelope Header -->
          <div style="background:#FAF5EC; border-bottom:1.5px solid #E8D9BE; padding:14px 20px;">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:10px;">
              <div>
                <span data-inbox-subject style="display:inline-block; font-size:13.5px; font-weight:700; color:#2E1F0F; line-height:1.35;">
                  ${spec.sent.subject}
                </span>
              </div>
              <span style="flex-shrink:0; font-size:10.5px; font-weight:700; color:#9F5405; background:#FDF6E9; border:1px solid #E8D9BE; border-radius:9999px; padding:3px 9px; white-space:nowrap;">
                ${spec.badgeLabel}
              </span>
            </div>
            <div style="display:flex; align-items:center; gap:10px; font-size:12px; color:#6B5842;">
              <div style="width:28px; height:28px; border-radius:9999px; background:#9F5405; color:#FFFFFF; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:13px; flex-shrink:0;">
                U
              </div>
              <div style="line-height:1.45;">
                <div><strong style="color:#2E1F0F;">From:</strong> Urdu Novel Bank &lt;urdunovelbankofficial@gmail.com&gt;</div>
                <div><strong style="color:#2E1F0F;">To:</strong> آمنہ احمد &lt;writer@example.com&gt;</div>
              </div>
            </div>
          </div>

          <!-- Actual Code.gs Email Template Body -->
          <div id="email-body-host">
            ${bodyInner}
          </div>

          ${attachmentHtml}
        </div>
      </body>
      </html>`;

      await emailPage.setViewportSize({ width: LOGICAL_WIDTH, height: 900 });
      await emailPage.setContent(pageHtml, { waitUntil: "networkidle" });
      await settlePage(emailPage, 250);

      // Tighten outer padding inside Code.gs wrapper so email fits cleanly at high print DPI
      await emailPage.evaluate(() => {
        const host = document.getElementById("email-body-host");
        const outer = host?.firstElementChild;
        if (outer && outer instanceof HTMLElement) {
          outer.style.padding = "18px 20px";
        }
      });
      await emailPage.waitForTimeout(80);

      const totalHeight = await emailPage.evaluate(() => {
        const card = document.getElementById("email-inbox-card");
        return Math.ceil(card.getBoundingClientRect().height);
      });
      await emailPage.setViewportSize({ width: LOGICAL_WIDTH, height: totalHeight });
      await emailPage.waitForTimeout(80);

      // Resolve callout bounding boxes cleanly inside rendered Code.gs DOM
      const resolvedCallouts = await emailPage.evaluate((calloutSpecs) => {
        const pick = (r) => ({
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        });
        const union = (a, b) => ({
          left: Math.min(a.left, b.left),
          top: Math.min(a.top, b.top),
          right: Math.max(a.right, b.right),
          bottom: Math.max(a.bottom, b.bottom),
          width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
          height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
        });

        const host = document.getElementById("email-body-host");
        const container = host.querySelector(".unb-container");
        const padded = container.querySelector(".unb-padded");
        const children = Array.from(padded.children);

        const resolveRect = (key) => {
          if (key === "subject") {
            return pick(document.querySelector("[data-inbox-subject]").getBoundingClientRect());
          }
          if (key === "attachment") {
            return pick(document.querySelector("[data-inbox-attachment]").getBoundingClientRect());
          }
          if (key === "cta") {
            return pick(padded.querySelector("a.unb-cta").getBoundingClientRect());
          }
          if (key === "submissionId") {
            const idDiv = padded.querySelector('div[style*="font-size:20px"]');
            return pick(idDiv.getBoundingClientRect());
          }
          if (key === "noteBox") {
            const box = padded.querySelector('div[style*="border-left"]');
            return pick(box.getBoundingClientRect());
          }
          if (key === "dua") {
            const dua = Array.from(padded.querySelectorAll('div[dir="rtl"]')).find((el) =>
              el.textContent?.includes("🤲"),
            );
            return pick(dua.getBoundingClientRect());
          }
          if (key === "duaAndCta") {
            const dua = Array.from(padded.querySelectorAll('div[dir="rtl"]')).find((el) =>
              el.textContent?.includes("🤲"),
            );
            const cta = padded.querySelector("a.unb-cta");
            return union(dua.getBoundingClientRect(), cta.getBoundingClientRect());
          }
          if (key === "headingAndBody") {
            const h1 = padded.querySelector("h1.unb-heading");
            const idx = children.indexOf(h1);
            // Include Urdu heading + English body + Urdu body right before Dua box
            const slice = [];
            for (let i = idx; i < children.length; i++) {
              const el = children[i];
              if (el.textContent?.includes("🤲") || el.querySelector("a.unb-cta")) break;
              slice.push(el.getBoundingClientRect());
            }
            return slice.reduce((acc, r) => union(acc, r));
          }
          if (key === "bodyGroup") {
            const h1 = padded.querySelector("h1.unb-heading");
            const idx = children.indexOf(h1);
            const slice = [];
            for (let i = idx; i < children.length; i++) {
              const el = children[i];
              if (el.textContent?.includes("🤲") || el.querySelector("a.unb-cta")) break;
              slice.push(el.getBoundingClientRect());
            }
            return slice.reduce((acc, r) => union(acc, r));
          }
          throw new Error("Unknown callout key: " + key);
        };

        return calloutSpecs.map((c) => ({
          number: c.number,
          rects: [resolveRect(c.key)],
          anchor: c.anchor,
          dx: c.dx,
          dy: c.dy,
          pad: c.pad ?? 5,
        }));
      }, spec.callouts);

      await injectAnnotations(emailPage, resolvedCallouts);
      const rawBuf = await emailPage.screenshot();
      await saveFramedScreenshot(
        framePage,
        rawBuf,
        path.join(OUT_DIR, spec.filename),
        LOGICAL_WIDTH,
        totalHeight,
      );
    }
  } finally {
    await emailContext.close();
  }
}

main().catch((err) => {
  console.error("[handbook] Error capturing screenshots:", err);
  process.exit(1);
});
