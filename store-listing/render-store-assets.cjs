const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/home/box/.local/lib/node_modules/playwright-core');

const ROOT = '/workspace/quran-hifz-app';
const DIST = path.join(ROOT, 'dist');
const RAW_DIR = '/tmp/hifzloop-raw-captures';
const SHOTS_DIR = path.join(ROOT, 'store-listing', 'screenshots');
const FEATURE_OUT = path.join(ROOT, 'store-listing', 'google-play-feature-graphic.png');
const PREVIEW_OUT = path.join(ROOT, 'mockups', 'store-kit-preview.png');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(path.dirname(PREVIEW_OUT), { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/hifzloop') urlPath = '/';
      else if (urlPath.startsWith('/hifzloop/')) urlPath = urlPath.slice('/hifzloop'.length);
      const safePath = path.normalize(urlPath === '/' ? '/index.html' : urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
      const fullPath = path.join(DIST, safePath);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const ext = path.extname(fullPath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(fullPath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function toDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  return 'data:image/png;base64,' + buf.toString('base64');
}

function marketingFrameHtml({ badge, headlineHtml, subHtml, imgUri, theme, statusBg, statusDark }) {
  const isLight = theme === 'sand';
  const bg = isLight
    ? 'radial-gradient(circle at 84% 12%, rgba(232, 111, 81, 0.14), transparent 40%), radial-gradient(circle at 12% 28%, rgba(30, 134, 160, 0.14), transparent 44%), linear-gradient(180deg, #FBF7F0 0%, #F4EDE1 100%)'
    : 'radial-gradient(circle at 82% 14%, rgba(247, 178, 129, 0.34), transparent 44%), radial-gradient(circle at 15% 80%, rgba(10, 66, 80, 0.45), transparent 50%), linear-gradient(162deg, #1E86A0 0%, #146E84 48%, #0C4E5E 100%)';
  const titleColor = isLight ? '#0F5C6E' : '#FFFFFF';
  const subColor = isLight ? '#48666D' : 'rgba(255,255,255,0.90)';
  const badgeBg = isLight ? 'rgba(30, 134, 160, 0.12)' : 'rgba(255, 255, 255, 0.16)';
  const badgeBorder = isLight ? 'rgba(30, 134, 160, 0.25)' : 'rgba(255, 255, 255, 0.30)';
  const badgeColor = isLight ? '#0F5C6E' : '#FFFFFF';
  const waveFill = isLight ? 'rgba(30, 134, 160, 0.10)' : 'rgba(255, 255, 255, 0.08)';
  const waveFill2 = isLight ? 'rgba(232, 111, 81, 0.08)' : 'rgba(247, 178, 129, 0.10)';
  const statusFg = statusDark ? '#12333B' : '#FFFFFF';

  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1290px;
      height: 2796px;
      overflow: hidden;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      background: ${bg};
      position: relative;
      -webkit-font-smoothing: antialiased;
    }
    .waves { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
    .content {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 116px 84px 0;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      padding: 14px 30px;
      border-radius: 999px;
      background: ${badgeBg};
      border: 2px solid ${badgeBorder};
      color: ${badgeColor};
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.10em;
      text-transform: uppercase;
      margin-bottom: 34px;
    }
    .badge-dot { width: 14px; height: 14px; border-radius: 50%; background: #E86F51; }
    h1 {
      color: ${titleColor};
      font-size: 88px;
      font-weight: 800;
      line-height: 1.07;
      letter-spacing: -0.03em;
      text-align: center;
      max-width: 1080px;
      margin-bottom: 26px;
    }
    p.sub {
      color: ${subColor};
      font-size: 38px;
      font-weight: 500;
      line-height: 1.34;
      text-align: center;
      max-width: 1000px;
      margin-bottom: 58px;
    }
    .phone-wrap {
      position: relative;
      width: 960px;
      flex: 1;
      display: flex;
      justify-content: center;
      align-items: flex-start;
    }
    .phone {
      width: 940px;
      height: 2050px;
      border-radius: 108px;
      background: linear-gradient(145deg, #273439 0%, #11191C 100%);
      padding: 24px;
      box-shadow:
        0 48px 110px rgba(7, 34, 42, 0.42),
        0 14px 34px rgba(7, 34, 42, 0.24),
        inset 0 0 0 4px rgba(255, 255, 255, 0.18);
      position: relative;
    }
    .screen {
      width: 100%;
      height: 100%;
      border-radius: 86px;
      overflow: hidden;
      background: ${statusBg};
      display: flex;
      flex-direction: column;
    }
    .status-bar {
      height: 98px;
      flex: none;
      background: ${statusBg};
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 56px 0;
      color: ${statusFg};
      font-size: 30px;
      font-weight: 700;
      position: relative;
    }
    .island {
      position: absolute;
      top: 22px;
      left: 50%;
      transform: translateX(-50%);
      width: 240px;
      height: 60px;
      border-radius: 999px;
      background: #0B1114;
    }
    .status-icons {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .battery {
      width: 46px;
      height: 24px;
      border: 3px solid ${statusFg};
      border-radius: 7px;
      padding: 3px;
      display: flex;
      align-items: center;
    }
    .battery-fill {
      width: 82%;
      height: 100%;
      background: ${statusFg};
      border-radius: 3px;
    }
    .app-shot {
      flex: 1;
      width: 100%;
      overflow: hidden;
      background: #FBF7F0;
    }
    .app-shot img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top center;
      display: block;
    }
  </style>
</head>
<body>
  <svg class="waves" viewBox="0 0 1290 2796" preserveAspectRatio="none">
    <path d="M0,1920 C320,1800 660,2060 1010,1900 C1140,1840 1230,1860 1290,1890 L1290,2796 L0,2796 Z" fill="${waveFill}"/>
    <path d="M0,2260 C380,2130 780,2380 1290,2180 L1290,2796 L0,2796 Z" fill="${waveFill2}"/>
  </svg>
  <div class="content">
    <div class="badge"><span class="badge-dot"></span>${badge}</div>
    <h1>${headlineHtml}</h1>
    <p class="sub">${subHtml}</p>
    <div class="phone-wrap">
      <div class="phone">
        <div class="screen">
          <div class="status-bar">
            <span>9:41</span>
            <div class="island"></div>
            <div class="status-icons">
              <svg width="32" height="22" viewBox="0 0 32 22" fill="none">
                <rect x="1" y="13" width="5" height="8" rx="1.5" fill="${statusFg}"/>
                <rect x="9" y="9" width="5" height="12" rx="1.5" fill="${statusFg}"/>
                <rect x="17" y="5" width="5" height="16" rx="1.5" fill="${statusFg}"/>
                <rect x="25" y="1" width="5" height="20" rx="1.5" fill="${statusFg}"/>
              </svg>
              <div class="battery"><div class="battery-fill"></div></div>
            </div>
          </div>
          <div class="app-shot">
            <img src="${imgUri}" alt="">
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function featureGraphicHtml({ iconUri, playerUri }) {
  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1024px;
      height: 500px;
      overflow: hidden;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      background:
        radial-gradient(circle at 72% 16%, rgba(247, 178, 129, 0.42), transparent 46%),
        radial-gradient(circle at 18% 92%, rgba(9, 55, 67, 0.48), transparent 50%),
        linear-gradient(135deg, #1E86A0 0%, #156F85 52%, #0D5161 100%);
      position: relative;
      -webkit-font-smoothing: antialiased;
    }
    .waves { position: absolute; inset: 0; z-index: 1; }
    .layout {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 56px 0 64px;
    }
    .left { max-width: 540px; color: #fff; }
    .brand-row { display: flex; align-items: center; gap: 20px; margin-bottom: 22px; }
    .logo {
      width: 82px;
      height: 82px;
      border-radius: 22px;
      box-shadow: 0 12px 28px rgba(7, 36, 44, 0.34), 0 0 0 2px rgba(255,255,255,0.28);
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.28);
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: #fff;
    }
    .pill-dot { width: 8px; height: 8px; border-radius: 50%; background: #E86F51; }
    h1 { font-size: 74px; font-weight: 800; line-height: 1.02; letter-spacing: -0.03em; margin-bottom: 12px; }
    p.sub { font-size: 27px; font-weight: 500; color: rgba(255,255,255,0.92); line-height: 1.28; margin-bottom: 24px; }
    .tags { display: flex; gap: 10px; flex-wrap: wrap; }
    .tag {
      background: rgba(251, 247, 240, 0.15);
      border: 1px solid rgba(251, 247, 240, 0.26);
      color: #FBF7F0;
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
    }
    .tag.coral { background: #E86F51; border-color: #E86F51; color: #fff; }
    .right { position: relative; width: 320px; height: 500px; display: flex; align-items: flex-start; justify-content: center; }
    .phone {
      margin-top: 30px;
      width: 266px;
      height: 560px;
      border-radius: 38px;
      background: linear-gradient(145deg, #273439 0%, #10181B 100%);
      padding: 9px;
      transform: rotate(-5.5deg);
      box-shadow: -18px 26px 56px rgba(6, 30, 38, 0.46), inset 0 0 0 1.5px rgba(255,255,255,0.22);
    }
    .screen {
      width: 100%;
      height: 100%;
      border-radius: 30px;
      overflow: hidden;
      background: #1B8098;
      display: flex;
      flex-direction: column;
    }
    .mini-status {
      height: 24px;
      flex: none;
      background: #1B8098;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mini-island { width: 68px; height: 14px; border-radius: 999px; background: #0B1114; }
    .mini-shot { flex: 1; overflow: hidden; }
    .mini-shot img { width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block; }
  </style>
</head>
<body>
  <svg class="waves" viewBox="0 0 1024 500" preserveAspectRatio="none">
    <path d="M0,360 C220,310 420,430 680,365 C840,325 940,340 1024,355 L1024,500 L0,500 Z" fill="rgba(255,255,255,0.08)"/>
    <path d="M0,425 C280,375 560,470 1024,395 L1024,500 L0,500 Z" fill="rgba(247,178,129,0.12)"/>
  </svg>
  <div class="layout">
    <div class="left">
      <div class="brand-row">
        <img class="logo" src="${iconUri}" alt="HifzLoop logo">
        <div class="pill"><span class="pill-dot"></span>HANDS-FREE QURAN HIFZ</div>
      </div>
      <h1>HifzLoop</h1>
      <p class="sub">Hands-Free Quran Memorization</p>
      <div class="tags">
        <span class="tag coral">5-Stage Cue Fading</span>
        <span class="tag">Car Mode</span>
        <span class="tag">Offline Audio</span>
      </div>
    </div>
    <div class="right">
      <div class="phone">
        <div class="screen">
          <div class="mini-status"><div class="mini-island"></div></div>
          <div class="mini-shot"><img src="${playerUri}" alt="HifzLoop Player"></div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function previewBoardHtml({ shotUris, featureUri, iconUri }) {
  const labels = [
    ['01', 'Hands-Free Player', '1290 × 2796'],
    ['02', '5-Stage Science', '1290 × 2796'],
    ['03', 'Car Mode & CarPlay', '1290 × 2796'],
    ['04', 'Surah Tracker', '1290 × 2796'],
    ['05', 'Spaced Review', '1290 × 2796'],
  ];
  const cards = shotUris.map((uri, idx) => `
    <div class="shot-card">
      <div class="shot-frame"><img src="${uri}" alt=""></div>
      <div class="shot-meta">
        <span class="num">${labels[idx][0]}</span>
        <strong>${labels[idx][1]}</strong>
        <span class="dim">${labels[idx][2]}</span>
      </div>
    </div>
  `).join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1680px;
      background: #FBF7F0;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #12333B;
      padding: 36px 40px 44px;
      -webkit-font-smoothing: antialiased;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 28px;
      padding: 20px 26px;
      border-radius: 22px;
      background: linear-gradient(135deg, #1E86A0 0%, #0F5C6E 100%);
      color: #fff;
      box-shadow: 0 12px 30px rgba(15, 92, 110, 0.18);
    }
    .header-left { display: flex; align-items: center; gap: 16px; }
    .header-left img { width: 48px; height: 48px; border-radius: 13px; }
    .header h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; }
    .header p { font-size: 14px; color: rgba(255,255,255,0.86); margin-top: 2px; }
    .chips { display: flex; gap: 10px; }
    .chip {
      background: rgba(255,255,255,0.16);
      border: 1px solid rgba(255,255,255,0.28);
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
    }
    .chip.coral { background: #E86F51; border-color: #E86F51; }
    .section-label {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0F5C6E;
      margin: 0 0 14px 4px;
    }
    .shots-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 20px;
      margin-bottom: 34px;
    }
    .shot-card {
      background: #fff;
      border: 1px solid #E6DFD3;
      border-radius: 20px;
      padding: 12px;
      box-shadow: 0 8px 22px rgba(15, 92, 110, 0.07);
    }
    .shot-frame {
      width: 100%;
      aspect-ratio: 1290 / 2796;
      border-radius: 14px;
      overflow: hidden;
      background: #0F5C6E;
      border: 1px solid rgba(15,92,110,0.12);
    }
    .shot-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .shot-meta { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 13px; }
    .shot-meta .num { background: #E0F1F2; color: #0F5C6E; font-weight: 700; padding: 2px 8px; border-radius: 999px; font-size: 11px; }
    .shot-meta strong { flex: 1; font-size: 13px; color: #12333B; }
    .shot-meta .dim { color: #6E8589; font-size: 11px; font-weight: 600; }
    .bottom-row { display: grid; grid-template-columns: 1.55fr 1fr; gap: 24px; align-items: stretch; }
    .feature-card, .summary-card {
      background: #fff;
      border: 1px solid #E6DFD3;
      border-radius: 22px;
      padding: 18px 20px;
      box-shadow: 0 8px 22px rgba(15, 92, 110, 0.07);
    }
    .feature-img { width: 100%; aspect-ratio: 1024 / 500; border-radius: 14px; overflow: hidden; border: 1px solid rgba(15,92,110,0.12); }
    .feature-img img { width: 100%; height: 100%; display: block; object-fit: cover; }
    .summary-card { display: flex; flex-direction: column; justify-content: space-between; }
    .summary-card h2 { font-size: 20px; color: #0F5C6E; margin-bottom: 12px; }
    .check-list { list-style: none; display: flex; flex-direction: column; gap: 11px; font-size: 14px; color: #29464D; }
    .check-list li { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-radius: 12px; background: #FBF7F0; border: 1px solid #ECE5D8; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: #1E86A0; margin-top: 5px; flex: none; }
    .dot.coral { background: #E86F51; }
    .foot-note { margin-top: 14px; font-size: 12px; color: #6B8286; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <img src="${iconUri}" alt="">
      <div>
        <h1>HifzLoop — App Store &amp; Google Play Store Listing Kit</h1>
        <p>Tala Tide visual identity · Captured from live production build · Exact store pixel dimensions</p>
      </div>
    </div>
    <div class="chips">
      <span class="chip">5× iPhone 6.7" (1290×2796)</span>
      <span class="chip coral">Play Feature (1024×500)</span>
    </div>
  </div>

  <div class="section-label">Apple App Store Screenshots (iPhone 6.7" Display · 1290 × 2796 px)</div>
  <div class="shots-row">${cards}</div>

  <div class="bottom-row">
    <div class="feature-card">
      <div class="section-label" style="margin-bottom:10px;">Google Play Feature Graphic (1024 × 500 px)</div>
      <div class="feature-img"><img src="${featureUri}" alt=""></div>
    </div>
    <div class="summary-card">
      <div>
        <h2>Ready-to-Submit Package</h2>
        <ul class="check-list">
          <li><span class="dot"></span><div><strong>Live Legal &amp; Support URLs</strong><br>privacy.html, support.html &amp; terms.html hosted on GitHub Pages</div></li>
          <li><span class="dot coral"></span><div><strong>Store Metadata &amp; CarPlay Text</strong><br>App Store + Google Play copy, keywords, Data Safety &amp; CarPlay justification</div></li>
          <li><span class="dot"></span><div><strong>Supabase RLS Sync Schema</strong><br>001_hifzloop_schema.sql + aligned cloudSync.ts ready for accounts</div></li>
        </ul>
      </div>
      <div class="foot-note">Bundle ID: com.hifzloop.app · Theme: Tala Tide (#1E86A0 · #0F5C6E · #FBF7F0 · #E86F51)</div>
    </div>
  </div>
</body>
</html>`;
}

(async () => {
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/hifzloop/`;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 393, height: 810 },
      deviceScaleFactor: 3,
    });
    await context.addInitScript(() => {
      localStorage.setItem('hifz-onboarded', '1');
      localStorage.setItem('hifz-surah', '72');
      localStorage.setItem('hifz-reciter', '253');
      localStorage.setItem('hifz-chunk-size', 'short');
      localStorage.setItem('hifz-bridge-next', '0');
      document.documentElement.requestFullscreen = () => Promise.resolve();
    });

    const appPage = await context.newPage();
    await appPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await appPage.waitForSelector('.player-title h1', { timeout: 15000 });
    await appPage.evaluate(() => document.fonts.ready);
    await appPage.waitForTimeout(500);

    // 1. Player (top)
    const raw1 = path.join(RAW_DIR, 'raw-01-player.png');
    await appPage.screenshot({ path: raw1 });
    console.log('Captured raw-01-player.png');

    // 2. Science section ("Why HifzLoop Works") - scroll the actual scrollable container
    await appPage.evaluate(() => {
      const target = document.querySelector('.science') || document.querySelector('.science-list');
      if (target) {
        // Find nearest scrollable ancestor
        let el = target.parentElement;
        while (el && el !== document.body) {
          const style = getComputedStyle(el);
          if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
            const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16;
            el.scrollTo(0, top);
            return;
          }
          el = el.parentElement;
        }
        window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - 16);
      }
    });
    await appPage.waitForTimeout(350);
    const raw2 = path.join(RAW_DIR, 'raw-02-science.png');
    await appPage.screenshot({ path: raw2 });
    console.log('Captured raw-02-science.png');

    // Scroll back to top and toggle Car Mode
    await appPage.evaluate(() => {
      document.querySelectorAll('*').forEach((el) => {
        if (el.scrollTop > 0) el.scrollTop = 0;
      });
      window.scrollTo(0, 0);
    });
    await appPage.waitForTimeout(200);
    const carBtn = appPage.locator('.car-toggle').first();
    await carBtn.click();
    await appPage.waitForTimeout(350);
    const raw3 = path.join(RAW_DIR, 'raw-03-carmode.png');
    await appPage.screenshot({ path: raw3 });
    console.log('Captured raw-03-carmode.png');

    // Turn off Car Mode
    await carBtn.click();
    await appPage.waitForTimeout(250);

    // Seed real chunks by clicking "Lock In & Advance" 5 times so we get exact valid chunk IDs for Surah 72!
    const lockBtn = appPage.locator('button', { hasText: /Lock In/i }).first();
    for (let k = 0; k < 5; k++) {
      await lockBtn.click();
      await appPage.waitForTimeout(120);
    }
    // Adjust their timestamps & reps so we have mastered + due now + upcoming reviews
    await appPage.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('hifz-progress') || '{"chunks":{},"stages":{}}');
      const keys = Object.keys(p.chunks);
      const now = Date.now();
      const day = 86400000;
      const presets = [
        { status: 'mastered', intervalDays: 7, reps: 3, next: now - 3 * 3600000 },
        { status: 'review', intervalDays: 3, reps: 2, next: now - 1 * 3600000 },
        { status: 'mastered', intervalDays: 14, reps: 4, next: now + 2 * day },
        { status: 'review', intervalDays: 3, reps: 2, next: now + 1 * day },
        { status: 'learning', intervalDays: 1, reps: 1, next: now + 18 * 3600000 },
      ];
      keys.forEach((k, idx) => {
        const pr = presets[idx % presets.length];
        p.chunks[k] = {
          status: pr.status,
          ease: 2.5,
          intervalDays: pr.intervalDays,
          reps: pr.reps,
          lastReviewedAt: new Date(now - pr.intervalDays * day).toISOString(),
          nextReviewAt: new Date(pr.next).toISOString(),
        };
      });
      localStorage.setItem('hifz-progress', JSON.stringify(p));
    });

    // Reload so React hydrates the realistic review schedule & mastery counts cleanly
    await appPage.reload({ waitUntil: 'networkidle' });
    await appPage.waitForSelector('.player-title h1', { timeout: 15000 });
    await appPage.waitForTimeout(350);

    // 4. Library tab
    await appPage.locator('nav button', { hasText: 'Library' }).click();
    await appPage.waitForTimeout(350);
    await appPage.evaluate(() => {
      document.querySelectorAll('*').forEach((el) => { if (el.scrollTop > 0) el.scrollTop = 0; });
      window.scrollTo(0, 0);
    });
    await appPage.waitForTimeout(200);
    const raw4 = path.join(RAW_DIR, 'raw-04-library.png');
    await appPage.screenshot({ path: raw4 });
    console.log('Captured raw-04-library.png');

    // 5. Review tab
    await appPage.locator('nav button', { hasText: 'Review' }).click();
    await appPage.waitForTimeout(350);
    await appPage.evaluate(() => {
      document.querySelectorAll('*').forEach((el) => { if (el.scrollTop > 0) el.scrollTop = 0; });
      window.scrollTo(0, 0);
    });
    await appPage.waitForTimeout(200);
    const raw5 = path.join(RAW_DIR, 'raw-05-review.png');
    await appPage.screenshot({ path: raw5 });
    console.log('Captured raw-05-review.png');

    await context.close();

    // STEP 2: Render 5 exact 1290x2796 App Store marketing frames
    const frames = [
      {
        file: '01-hands-free-player.png',
        badge: 'Hands-Free Hifz',
        headlineHtml: 'Turn Listening<br>Into Real Hifz',
        subHtml: 'Hands-free ayah looping built<br>for your daily drive.',
        raw: raw1,
        theme: 'teal',
        statusBg: '#1C819A',
        statusDark: false,
      },
      {
        file: '02-five-stage-science.png',
        badge: 'Cue-Fading Science',
        headlineHtml: 'From Reciter to<br>Solo Recall',
        subHtml: '5 cue-fading stages with silence gaps<br>that wire verses into memory.',
        raw: raw2,
        theme: 'sand',
        statusBg: '#FBF7F0',
        statusDark: true,
      },
      {
        file: '03-car-mode-carplay.png',
        badge: 'Car Mode & CarPlay',
        headlineHtml: 'Eyes on<br>the Road',
        subHtml: 'Oversized Car Mode controls,<br>steering-wheel skips &amp; CarPlay.',
        raw: raw3,
        theme: 'teal',
        statusBg: '#1C819A',
        statusDark: false,
      },
      {
        file: '04-surah-tracker.png',
        badge: 'Quran Progress',
        headlineHtml: 'See Your Whole<br>Quran Journey',
        subHtml: 'Track surahs, pages, and verses with<br>customizable chunk lengths.',
        raw: raw4,
        theme: 'sand',
        statusBg: '#1C819A',
        statusDark: false,
      },
      {
        file: '05-spaced-review.png',
        badge: 'Spaced Repetition',
        headlineHtml: 'Keep Every<br>Surah Fresh',
        subHtml: 'Smart spaced repetition brings chunks<br>back right before they fade.',
        raw: raw5,
        theme: 'teal',
        statusBg: '#1C819A',
        statusDark: false,
      },
    ];

    const shotPage = await browser.newPage({
      viewport: { width: 1290, height: 2796 },
      deviceScaleFactor: 1,
    });

    const outPaths = [];
    for (const f of frames) {
      const html = marketingFrameHtml({
        badge: f.badge,
        headlineHtml: f.headlineHtml,
        subHtml: f.subHtml,
        imgUri: toDataUri(f.raw),
        theme: f.theme,
        statusBg: f.statusBg,
        statusDark: f.statusDark,
      });
      await shotPage.setContent(html, { waitUntil: 'networkidle' });
      await shotPage.evaluate(() => document.fonts.ready);
      await shotPage.waitForTimeout(200);
      const outPath = path.join(SHOTS_DIR, f.file);
      await shotPage.screenshot({ path: outPath });
      outPaths.push(outPath);
      console.log('Rendered', f.file);
    }
    await shotPage.close();

    // STEP 3: Render exact 1024x500 Google Play Feature Graphic
    const featPage = await browser.newPage({
      viewport: { width: 1024, height: 500 },
      deviceScaleFactor: 1,
    });
    const iconUri = toDataUri(path.join(ROOT, 'public', 'icon-512.png'));
    const featHtml = featureGraphicHtml({ iconUri, playerUri: toDataUri(raw1) });
    await featPage.setContent(featHtml, { waitUntil: 'networkidle' });
    await featPage.evaluate(() => document.fonts.ready);
    await featPage.waitForTimeout(200);
    await featPage.screenshot({ path: FEATURE_OUT });
    console.log('Rendered google-play-feature-graphic.png');
    await featPage.close();

    // STEP 4: Render Contact Sheet Preview
    const prevPage = await browser.newPage({
      viewport: { width: 1680, height: 1200 },
      deviceScaleFactor: 1,
    });
    const prevHtml = previewBoardHtml({
      shotUris: outPaths.map(toDataUri),
      featureUri: toDataUri(FEATURE_OUT),
      iconUri,
    });
    await prevPage.setContent(prevHtml, { waitUntil: 'networkidle' });
    await prevPage.evaluate(() => document.fonts.ready);
    await prevPage.waitForTimeout(200);
    await prevPage.screenshot({ path: PREVIEW_OUT, fullPage: true });
    console.log('Rendered store-kit-preview.png');
    await prevPage.close();
  } finally {
    await browser.close();
    server.close();
  }
})();
