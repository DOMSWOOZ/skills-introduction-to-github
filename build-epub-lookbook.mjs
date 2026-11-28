/**
 * build-epub-lookbook.mjs
 *
 * Generates the 8-Page Interactive EPUB 3 Fixed Layout Lookbook
 * (SWOOZ_OreUI_Lookbook_Mobile.epub) with:
 *   - Exact 1080px × 1920px (9:16 portrait) XHTML5 pages & rendition:spread-landscape
 *   - All 12 @2x Retina PNG & SVG Stepped-Voxel Ore UI × SWOOZ assets embedded
 *   - 0px sharp geometry (#07090C Obsidian canvas, #283340 2px Gunmetal perimeter)
 *   - Native Interactive Multi-State Objects (MSOs) & CSS3 Keyframe Animations:
 *       * Page 1: Cover Fade-In + Upward Slide on 5/5 Crest + Spinning Rare Diamond Emblem
 *       * Page 2: Interactive "[ SIMULATE RARE UNLOCK ]" Toast Slide-Down + WebAudio Level-Up Chime
 *       * Page 3: Interactive MSO Toggle between 27-Slot Single (1,728) & 54-Slot Double Chest (3,456)
 *       * Page 4: Interactive "+1 STACK STEPPER" MSO (Signal 00 -> 05 -> 11 -> 15 Emerald Overdrive)
 *       * Page 5: Group C Hexagonal Tier Medallions I-III Tap-to-Inspect Spec Cards (+600G)
 *       * Page 6: Group C Hexagonal Tier Medallions IV-V Levitating Shulker & Hopper Pulse (+400G = 1000G)
 *       * Page 7: Group D Interactive Ration Oath MSO ("VERIFY 9,472 / 9,472 ITEMS" Locked <-> Broken Seal)
 *       * Page 8: Interactive 3-Tab Code Architecture Drawer + Playable 27-Slot / Comparator Live Widget
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = 'C:/Users/souls/.gemini/antigravity/scratch/chibi-realm-board';
const STAGE = path.join(ROOT, 'dist/epub_stage');
const PNG2X = path.join(ROOT, 'dist/web-png-2x');
const SVGS = path.join(ROOT, 'svgs');

async function buildEpub() {
  await fs.rm(STAGE, { recursive: true, force: true });
  await fs.mkdir(path.join(STAGE, 'META-INF'), { recursive: true });
  await fs.mkdir(path.join(STAGE, 'OEBPS/images'), { recursive: true });
  await fs.mkdir(path.join(STAGE, 'OEBPS/styles'), { recursive: true });

  // 1. mimetype file (must be plain ASCII, no trailing newline)
  await fs.writeFile(path.join(STAGE, 'mimetype'), 'application/epub+zip', 'utf8');

  // 2. META-INF/container.xml
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
  await fs.writeFile(path.join(STAGE, 'META-INF/container.xml'), containerXml, 'utf8');

  // 3.META-INF/com.apple.ibooks.display-options.xml (Apple Books Fixed Layout & Dual-Spread support)
  const ibooksXml = `<?xml version="1.0" encoding="UTF-8"?>
<display_options>
  <platform name="*">
    <option name="fixed-layout">true</option>
    <option name="open-to-spread">false</option>
    <option name="interactive">true</option>
  </platform>
</display_options>`;
  await fs.writeFile(path.join(STAGE, 'META-INF/com.apple.ibooks.display-options.xml'), ibooksXml, 'utf8');

  // 4. Copy all @2x PNGs and SVGs into OEBPS/images/
  const pngFiles = await fs.readdir(PNG2X);
  for (const f of pngFiles) {
    if (f.endsWith('.png')) {
      await fs.copyFile(path.join(PNG2X, f), path.join(STAGE, 'OEBPS/images', f));
    }
  }
  await fs.copyFile(
    path.join(SVGS, 'ach-diamond-emblem-unlock.svg'),
    path.join(STAGE, 'OEBPS/images/ach-diamond-emblem-unlock.svg')
  );

  // 5. Shared Fixed-Layout 1080x1920 CSS Stylesheet (0px Sharp Geometry)
  const css = `/* Stepped-Voxel Ore UI x Xbox Series X|S x SWOOZ Fixed-Layout 1080x1920 Stylesheet */
@page {
  margin: 0;
  size: 1080px 1920px;
}
* {
  box-sizing: border-box;
  border-radius: 0px !important;
  margin: 0;
  padding: 0;
}
html, body {
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  background-color: #07090C;
  color: #F3F4F6;
  font-family: 'Consolas', 'JetBrains Mono', 'Courier New', monospace;
  -webkit-font-smoothing: antialiased;
  user-select: none;
}
.page-chassis {
  position: relative;
  width: 1080px;
  height: 1920px;
  background-color: #07090C;
  padding: 32px;
}
.gunmetal-frame {
  position: relative;
  width: 1016px;
  height: 1856px;
  border: 2px solid #2A3644;
  background-color: #07090C;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.master-header {
  height: 60px;
  background-color: #121820;
  border-bottom: 2px solid #2A3644;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  border-left: 8px solid #2ECC71;
}
.master-header-title {
  font-size: 17px;
  font-weight: 700;
  color: #2ECC71;
  letter-spacing: 0.08em;
}
.master-header-tag {
  font-size: 15px;
  font-weight: 700;
  color: #F1C40F;
  background: #0C1016;
  border: 1px solid #2A3644;
  padding: 6px 14px;
}
.page-body {
  flex: 1;
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  overflow: hidden;
}
.master-footer {
  height: 54px;
  background-color: #121820;
  border-top: 2px solid #2A3644;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  font-size: 15px;
  color: #94A3B8;
}
.kicker {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.h1-hero {
  font-size: 52px;
  font-weight: 900;
  line-height: 1.08;
  color: #FFFFFF;
  letter-spacing: -0.01em;
  text-transform: uppercase;
}
.h2-title {
  font-size: 42px;
  font-weight: 900;
  line-height: 1.1;
  color: #FFFFFF;
  text-transform: uppercase;
}
.lead-copy {
  font-size: 21px;
  line-height: 1.45;
  color: #94A3B8;
}
.panel-dark {
  background-color: #0C1016;
  border: 2px solid #2A3644;
  padding: 24px;
}
.panel-elevated {
  background-color: #121820;
  border: 2px solid #2A3644;
  padding: 24px;
}
.border-emerald { border-color: #2ECC71 !important; }
.border-gold { border-color: #F1C40F !important; }
.border-crimson { border-color: #FF2A2A !important; }
.text-emerald { color: #2ECC71; }
.text-gold { color: #F1C40F; }
.text-crimson { color: #FF2A2A; }
.text-white { color: #FFFFFF; }
.text-muted { color: #94A3B8; }
.asset-box {
  background-color: #0C1016;
  border: 2px solid #2A3644;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.asset-box img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}
.ore-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 78px;
  background-color: #107C10;
  border: 2px solid #2ECC71;
  border-top: 4px solid #6BC349;
  border-bottom: 4px solid #0A4B0A;
  color: #FFFFFF;
  font-family: inherit;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  text-decoration: none;
}
.ore-btn:active {
  transform: translateY(2px);
}
.ore-btn-crimson {
  background-color: #7F1D1D;
  border: 2px solid #FF2A2A;
  border-top: 4px solid #F87171;
  border-bottom: 4px solid #450A0A;
}
.ore-btn-gold {
  background-color: #78350F;
  border: 2px solid #F1C40F;
  border-top: 4px solid #FDE047;
  border-bottom: 4px solid #451A03;
}
/* EPUB 3 Fixed Layout Keyframe Animations */
@keyframes crestFadeUp {
  0% { opacity: 0; transform: translateY(28px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes diamondSpinPulse {
  0% { transform: scale(1) rotate(0deg); }
  50% { transform: scale(1.06) rotate(180deg); }
  100% { transform: scale(1) rotate(360deg); }
}
@keyframes shulkerFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
}
@keyframes toastFlyTop {
  0% { opacity: 0; transform: translateY(-90px); }
  100% { opacity: 1; transform: translateY(0); }
}
.anim-crest-entry {
  animation: crestFadeUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.anim-diamond-loop {
  animation: diamondSpinPulse 6s steps(8) infinite;
}
.anim-shulker-float {
  animation: shulkerFloat 1.8s ease-in-out infinite;
}
.anim-toast-fly {
  animation: toastFlyTop 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.spec-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 20px;
  line-height: 1.4;
}
`;
  await fs.writeFile(path.join(STAGE, 'OEBPS/styles/lookbook.css'), css, 'utf8');

  function wrapPage(pageNum, title, bodyHtml, scriptJs = '') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=1080, height=1920"/>
  <title>${title}</title>
  <link rel="stylesheet" type="text/css" href="styles/lookbook.css"/>
</head>
<body>
  <div class="page-chassis">
    <div class="gunmetal-frame">
      <header class="master-header">
        <span class="master-header-title">MOJANG ORE-UI × XBOX SERIES X|S × SWOOZ // RELEASE SPEC</span>
        <span class="master-header-tag">PAGE 0${pageNum} / 08</span>
      </header>
      <main class="page-body">
        ${bodyHtml}
      </main>
      <footer class="master-footer">
        <span>SEED: 915, 63, -295 // DAY 537 TELEMETRY // 0PX SHARP GEOMETRY</span>
        <span class="text-gold">CHiBi~ZONE // 1000G EDITION // FOLIO 0${pageNum}</span>
      </footer>
    </div>
  </div>
  ${scriptJs ? `<script type="text/javascript">\n//<![CDATA[\n${scriptJs}\n//]]>\n</script>` : ''}
</body>
</html>`;
  }

  // PAGE 01: COVER
  const p1Html = wrapPage(
    1,
    'Page 01 // Cover: Ultimate Backpacker System Architecture',
    `
    <div>
      <div class="kicker text-gold">FIRST-PARTY VISUAL &amp; TELEMETRY LOOKBOOK</div>
      <h1 class="h1-hero" style="margin-top:8px;">ULTIMATE BACKPACKER<br/>SYSTEM ARCHITECTURE</h1>
      <p class="lead-copy" style="margin-top:12px;">Unified Mojang Ore UI, Xbox Series X|S Rare Achievement Toast Chassis, and SWOOZ 1000G Progression Pipeline across Web &amp; Minecraft Bedrock.</p>
    </div>

    <div class="asset-box border-gold anim-crest-entry" style="height:260px;">
      <img src="images/ach_grand_master_banner_5of5@2x.png" alt="5/5 Grand Master Banner"/>
    </div>

    <div style="display:flex; gap:22px; height:290px;">
      <div class="asset-box border-emerald" style="width:290px; height:290px;">
        <img src="images/ach-diamond-emblem-unlock.svg" alt="Rare Diamond Emblem" class="anim-diamond-loop" style="width:210px; height:210px;"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
        <div class="kicker text-emerald">PRODUCTION SPEC MATRIX</div>
        <ul class="spec-list">
          <li>• <strong>TOTAL QUOTA:</strong> 9,472 ITEMS (148 STACKS × 64)</li>
          <li>• <strong>GAMERSCORE POOL:</strong> 1,000G ACROSS 5 TIERS</li>
          <li>• <strong>UI GEOMETRY:</strong> 0PX SHARP BEVELS / PIXEL GRID</li>
          <li>• <strong>DUAL TARGET:</strong> WEB APP + BEDROCK JSON UI</li>
        </ul>
      </div>
    </div>

    <div class="panel-elevated border-emerald" style="flex:1; display:flex; flex-direction:column; justify-content:space-between;">
      <div>
        <div class="kicker text-gold">5-TIER GAMERSCORE &amp; CONTAINER QUOTA MATRIX</div>
        <div style="display:flex; flex-direction:column; gap:12px; margin-top:18px; font-size:19px;">
          <div style="display:flex; justify-content:space-between; padding:12px 16px; background:#0C1016; border-left:6px solid #2ECC71;">
            <span><strong>LEVEL 1:</strong> BARRELS (27 × 64)</span>
            <span>1,728 ITEMS &nbsp;|&nbsp; <strong class="text-emerald">+150G</strong></span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 16px; background:#0C1016; border-left:6px solid #F1C40F;">
            <span><strong>LEVEL 2:</strong> DOUBLE CHESTS (54 × 64)</span>
            <span>3,456 ITEMS &nbsp;|&nbsp; <strong class="text-gold">+250G</strong></span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 16px; background:#0C1016; border-left:6px solid #2ECC71;">
            <span><strong>LEVEL 3:</strong> ENDER CHEST (27 × 64)</span>
            <span>1,728 ITEMS &nbsp;|&nbsp; <strong class="text-emerald">+200G</strong></span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 16px; background:#0C1016; border-left:6px solid #2ECC71;">
            <span><strong>LEVEL 4:</strong> SHULKER BOXES (27 × 64)</span>
            <span>1,728 ITEMS &nbsp;|&nbsp; <strong class="text-emerald">+200G</strong></span>
          </div>
          <div style="display:flex; justify-content:space-between; padding:12px 16px; background:#0C1016; border-left:6px solid #FF2A2A;">
            <span><strong>LEVEL 5:</strong> HOPPER PIPELINE (13 × 64)</span>
            <span>832 ITEMS &nbsp;&nbsp;&nbsp;|&nbsp; <strong class="text-crimson">+200G</strong></span>
          </div>
        </div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; padding-top:14px; border-top:2px solid #2A3644; font-size:20px;">
        <span class="text-muted">INTERACTIVE EPUB 3 FIXED LAYOUT // TAP BUTTONS ON PAGES 2–8</span>
        <strong class="text-gold" style="font-size:26px;">1,000G MAX</strong>
      </div>
    </div>
    `
  );

  // PAGE 02: GROUP A TOAST CHASSIS
  const p2Html = wrapPage(
    2,
    'Page 02 // Group A: Xbox Rare Achievement Toast & Diamond Socket',
    `
    <div>
      <div class="kicker text-emerald">GROUP A // NOTIFICATION BANNERS &amp; TOAST CHASSIS</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #1 &amp; #2: RARE TOAST FRAME</h2>
    </div>

    <div id="toastSimBox" class="asset-box border-emerald anim-toast-fly" style="height:230px; position:relative;">
      <img src="images/ach_banner_xbox_rare_frame@2x.png" alt="Rare Achievement Toast Frame"/>
    </div>

    <button type="button" id="simToastBtn" class="ore-btn" onclick="simulateRareToast()">
      [ ▶ SIMULATE RARE UNLOCK: FLY-IN FROM TOP + LEVELUP CHIME ]
    </button>

    <div style="display:flex; gap:22px; height:280px;">
      <div class="asset-box border-emerald" style="width:280px; height:280px;">
        <img src="images/ach-diamond-emblem-unlock.svg" alt="Diamond Socket Emblem" id="p2Diamond" class="anim-diamond-loop" style="width:200px; height:200px;"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
        <div class="kicker text-gold">SOCKET &amp; NINE-SLICE TELEMETRY</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>FRAME VIEWBOX:</strong> 640 × 128 PX (NINE-SLICE [120,32,16,16])</li>
          <li>• <strong>SOCKET CENTER:</strong> X=64, Y=75 (72 × 72 CLEARANCE)</li>
          <li>• <strong>FLIPBOOK STRIP:</strong> 8 FRAMES @ 45° ROTATION (12 FPS)</li>
          <li>• <strong>HUD INTERCEPT:</strong> SWOOZ_ACH| PREFIX IN HUD_SCREEN.JSON</li>
        </ul>
      </div>
    </div>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:space-between;">
      <div>
        <div class="kicker text-emerald">BEDROCK JSON UI INTERCEPT &amp; NINE-SLICE ARCHITECTURE</div>
        <p class="lead-copy" style="margin-top:14px;">
          Replaces generic CSS boxes and vanilla Minecraft title text with a dual-beveled dark obsidian (#0B0E11) and Xbox Emerald (#107C10 / #2ECC71) hardware frame.
        </p>
        <p class="lead-copy" style="margin-top:14px;">
          In Minecraft Bedrock, <strong class="text-white">ui/swooz_achievements.json</strong> listens to <strong class="text-emerald">#hud_title_text_string</strong>. Whenever the Behavior Pack script fires <strong class="text-gold">SWOOZ_ACH|T1|BARREL VAULT COMPLETE</strong>, raw vanilla text is hidden and this custom toast slides onto the HUD with the spinning diamond emblem locked into the left socket.
        </p>
      </div>
      <div class="panel-dark" style="font-size:18px; color:#2ECC71;">
        title @a subtitle 27/27 Stacks Synced • +150G Earned<br/>
        title @a title SWOOZ_ACH|T1|BARREL VAULT COMPLETE<br/>
        playsound random.levelup @a ~ ~ ~ 1 1.2
      </div>
    </div>
    `,
    `
    function simulateRareToast() {
      var box = document.getElementById('toastSimBox');
      box.classList.remove('anim-toast-fly');
      void box.offsetWidth;
      box.classList.add('anim-toast-fly');
      try {
        var ctx = new (window.AudioContext || window.webkitAudioContext)();
        var notes = [523.25, 659.25, 783.99, 1046.50];
        for (var i = 0; i < notes.length; i++) {
          var osc = ctx.createOscillator();
          var gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[i], ctx.currentTime + i * 0.09);
          gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + i * 0.09);
          osc.stop(ctx.currentTime + i * 0.09 + 0.25);
        }
      } catch (e) {}
    }
    `
  );

  // PAGE 03: GROUP B 27-SLOT & 54-SLOT MSO METERS
  const p3Html = wrapPage(
    3,
    'Page 03 // Group B: Segmented Ore-UI Progress Bars (27 vs 54 Slots)',
    `
    <div>
      <div class="kicker text-emerald">GROUP B // SEGMENTED CONTAINER QUOTA METERS</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #4 &amp; #5: 27 &amp; 54-SLOT BARS</h2>
    </div>

    <div class="asset-box border-emerald" style="height:155px;">
      <img src="images/ach_progressbar_frame_27slot@2x.png" alt="27-Slot Progress Bar"/>
    </div>

    <div class="asset-box border-gold" style="height:210px;">
      <img src="images/ach_progressbar_frame_54slot@2x.png" alt="54-Slot Double Chest Progress Bar"/>
    </div>

    <!-- Interactive Multi-State Object (MSO) Container -->
    <div id="p3MsoContainer" class="panel-dark border-emerald" style="height:290px; display:flex; flex-direction:column; justify-content:space-between;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span id="p3MsoStateTitle" class="kicker text-emerald">MSO STATE 1 // 27-SLOT SINGLE CONTAINER (1,728 ITEMS)</span>
        <span id="p3MsoBadge" class="master-header-tag">19 / 27 SLOTS</span>
      </div>
      <div class="asset-box" style="height:150px; border:none; background:#07090C;">
        <img id="p3MsoImg" src="images/ach_progressbar_frame_27slot@2x.png" alt="Active MSO Meter"/>
      </div>
      <div id="p3MsoDesc" style="font-size:18px; color:#94A3B8;">
        Active Container: Barrels (T1), Ender Chest (T3), Shulker Boxes (T4) — 27 cells @ 20px pitch.
      </div>
    </div>

    <button type="button" class="ore-btn" onclick="toggleP3Mso()">
      [ TAP TO TOGGLE MSO: 27-SLOT SINGLE ↔ 54-SLOT DOUBLE CHEST ]
    </button>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:16px;">
      <div class="kicker text-gold">1:1 STACK-TO-CELL HARDWARE MAPPING (580PX FLUSH CHASSIS)</div>
      <p class="lead-copy">
        • <strong class="text-white">27-SLOT METER (580 × 52 PX):</strong> Engineered on an exact 20px horizontal pitch at <code class="text-emerald">translate(21, 19)</code>. Every lit emerald cell corresponds 1:1 with one 64x stack (1,728 total items).
      </p>
      <p class="lead-copy">
        • <strong class="text-white">54-SLOT DUAL-CHANNEL METER (580 × 76 PX):</strong> Splits Level 2 Double Chests (3,456 items) into Channel A (Slots 01–27, Upper Chest) and Channel B (Slots 28–54, Lower Chest) with aligned ticks at 09/36, 18/45, and 27/54.
      </p>
    </div>
    `,
    `
    var p3Mode = 27;
    function toggleP3Mso() {
      p3Mode = (p3Mode === 27) ? 54 : 27;
      var box = document.getElementById('p3MsoContainer');
      var title = document.getElementById('p3MsoStateTitle');
      var badge = document.getElementById('p3MsoBadge');
      var img = document.getElementById('p3MsoImg');
      var desc = document.getElementById('p3MsoDesc');
      if (p3Mode === 54) {
        box.className = 'panel-dark border-gold';
        title.className = 'kicker text-gold';
        title.textContent = 'MSO STATE 2 // 54-SLOT DOUBLE CHEST (3,456 ITEMS)';
        badge.textContent = '41 / 54 SLOTS';
        img.src = 'images/ach_progressbar_frame_54slot@2x.png';
        desc.textContent = 'Active Container: Double Chest Depot (T2) — Dual-Channel 2x27 Matrix (3,456 food items).';
      } else {
        box.className = 'panel-dark border-emerald';
        title.className = 'kicker text-emerald';
        title.textContent = 'MSO STATE 1 // 27-SLOT SINGLE CONTAINER (1,728 ITEMS)';
        badge.textContent = '19 / 27 SLOTS';
        img.src = 'images/ach_progressbar_frame_27slot@2x.png';
        desc.textContent = 'Active Container: Barrels (T1), Ender Chest (T3), Shulker Boxes (T4) — 27 cells @ 20px pitch.';
      }
    }
    `
  );

  // PAGE 04: GROUP B REDSTONE COMPARATOR GAUGE
  const p4Html = wrapPage(
    4,
    'Page 04 // Group B: Live Redstone Comparator Gauge (00 / 15)',
    `
    <div>
      <div class="kicker text-crimson">GROUP B // ANALOG SIGNAL TELEMETRY</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #6: REDSTONE COMPARATOR</h2>
    </div>

    <div class="asset-box border-crimson" style="height:185px;">
      <img src="images/ach_redstone_comparator_gauge@2x.png" alt="Redstone Comparator 15-Lamp Gauge"/>
    </div>

    <!-- Interactive 4-State Comparator Signal MSO Stepper -->
    <div id="p4CompMso" class="panel-dark border-crimson" style="padding:24px; display:flex; flex-direction:column; gap:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span id="p4StateTitle" class="kicker text-crimson">MSO STATE 3/4 // SIGNAL 11 / 15 (19 OF 27 STACKS)</span>
        <span id="p4StateReadout" class="master-header-tag" style="font-size:20px;">11 / 15 SIGNAL</span>
      </div>
      <div id="p4LampStrip" style="display:grid; grid-template-columns:repeat(15, 1fr); gap:6px; height:58px; background:#07090C; padding:8px; border:2px solid #2A3644;"></div>
      <div id="p4StateFormula" style="font-size:19px; color:#F3F4F6;">
        Formula: 1 + floor((1,216 / 1,728) × 14) = <strong>Signal 11 / 15</strong> (High Redstone Current #FF2A2A)
      </div>
    </div>

    <button type="button" class="ore-btn ore-btn-crimson" onclick="stepComparatorMso()">
      [ ⚡ +1 STACK STEPPER: CYCLE SIGNAL 00 → 05 → 11 → 15 EMERALD OVERDRIVE ]
    </button>

    <div class="panel-dark border-gold" style="padding:22px;">
      <div class="kicker text-gold">BEDROCK &amp; JAVA ANALOG SIGNAL FORMULA</div>
      <div style="font-size:21px; color:#FFFFFF; margin-top:12px; padding:12px 16px; background:#121820; border-left:6px solid #FF2A2A;">
        Signal = (items == 0) ? 0 : 1 + floor((items / maxItems) * 14)
      </div>
      <ul class="spec-list" style="margin-top:14px; font-size:19px;">
        <li>• <strong>POWER 00:</strong> Container completely empty (all 15 lamps dark #1C1014).</li>
        <li>• <strong>POWER 01–14:</strong> Stepped Crimson Redstone intensity ramp (#991B1B → #FF2A2A).</li>
        <li>• <strong>POWER 15:</strong> Peak Emerald Overdrive (#6BC349) at 100% container saturation.</li>
      </ul>
    </div>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
      <div class="kicker text-emerald">CONTAINER INSPECTOR INTEGRATION</div>
      <p class="lead-copy">
        Inside the web companion's Container Inspector, the Redstone Comparator gauge sits directly beneath the 27/54-slot progress track on a matched 580px chassis width. As players deposit stacks in-game, <code class="text-white">@minecraft/server</code> updates the 15 signal lamps in real time.
      </p>
    </div>
    `,
    `
    var compSteps = [
      { sig: 0, slots: 0, items: 0, label: 'MSO STATE 1/4 // SIGNAL 00 / 15 (CONTAINER EMPTY)', desc: '0 / 27 Stacks (0 Items) — All 15 Redstone Lamps Unlit (#1C1014)', overdrive: false },
      { sig: 5, slots: 9, items: 576, label: 'MSO STATE 2/4 // SIGNAL 05 / 15 (LOW CURRENT)', desc: '9 / 27 Stacks (576 Items) — Formula: 1 + floor((576 / 1728) * 14) = Signal 05', overdrive: false },
      { sig: 11, slots: 19, items: 1216, label: 'MSO STATE 3/4 // SIGNAL 11 / 15 (HIGH CURRENT)', desc: '19 / 27 Stacks (1,216 Items) — Formula: 1 + floor((1216 / 1728) * 14) = Signal 11', overdrive: false },
      { sig: 15, slots: 27, items: 1728, label: 'MSO STATE 4/4 // SIGNAL 15 / 15 (EMERALD OVERDRIVE!)', desc: '27 / 27 Stacks (1,728 Items) — 100% Saturation! Lamp 15 Overdrives to Mojang Emerald (#6BC349)', overdrive: true }
    ];
    var compIdx = 2;
    function renderCompStrip() {
      var st = compSteps[compIdx];
      document.getElementById('p4StateTitle').textContent = st.label;
      document.getElementById('p4StateTitle').className = st.overdrive ? 'kicker text-emerald' : 'kicker text-crimson';
      document.getElementById('p4CompMso').className = st.overdrive ? 'panel-dark border-emerald' : 'panel-dark border-crimson';
      document.getElementById('p4StateReadout').textContent = (st.sig < 10 ? '0' + st.sig : st.sig) + ' / 15 SIGNAL';
      document.getElementById('p4StateFormula').textContent = st.desc;
      var strip = document.getElementById('p4LampStrip');
      var html = '';
      for (var i = 1; i <= 15; i++) {
        var lit = i <= st.sig;
        var bg = '#1C1014';
        var col = '#4A2C32';
        if (lit) {
          if (i === 15) { bg = '#2ECC71'; col = '#07090C'; }
          else if (i <= 5) { bg = '#991B1B'; col = '#FCA5A5'; }
          else if (i <= 10) { bg = '#DC2626'; col = '#FFFFFF'; }
          else { bg = '#FF2A2A'; col = '#FFFFFF'; }
        }
        var num = i < 10 ? '0' + i : '' + i;
        html += '<div style="background:' + bg + '; color:' + col + '; border:1px solid #09090A; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px;">' + num + '</div>';
      }
      strip.innerHTML = html;
    }
    function stepComparatorMso() {
      compIdx = (compIdx + 1) % compSteps.length;
      renderCompStrip();
    }
    window.addEventListener('DOMContentLoaded', renderCompStrip);
    `
  );

  // PAGE 05: GROUP C MEDALLIONS I-III
  const p5Html = wrapPage(
    5,
    'Page 05 // Group C: Hexagonal Tier Medallions I–III (+600G)',
    `
    <div>
      <div class="kicker text-emerald">GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 1)</div>
      <h2 class="h2-title" style="margin-top:6px;">TIERS I – III: +600G SUBTOTAL</h2>
    </div>

    <!-- Tier I Card -->
    <div style="display:flex; gap:22px; height:320px;" onclick="inspectMedal(1)">
      <div class="asset-box border-gold" style="width:320px; height:320px;">
        <img src="images/ach_medal_tier1_barrel@2x.png" alt="Level 1 Barrel Medallion"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:10px;">
        <div class="kicker text-gold">LEVEL 1 // BARREL VAULT (+150G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 27-Slot Oak Barrel (1,728 Items)</li>
          <li>• <strong>TRIM:</strong> Bronze-Copper &amp; Xbox Emerald Hex Frame</li>
          <li>• <strong>HUD COMMAND:</strong> SWOOZ_ACH|T1|BARREL VAULT COMPLETE</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> 27/27 Full 64x Stacks Verified</li>
        </ul>
      </div>
    </div>

    <!-- Tier II Card -->
    <div style="display:flex; gap:22px; height:320px;" onclick="inspectMedal(2)">
      <div class="asset-box" style="width:320px; height:320px; border-color:#FFFFFF;">
        <img src="images/ach_medal_tier2_doublechest@2x.png" alt="Level 2 Double Chest Medallion"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:10px;">
        <div class="kicker text-white">LEVEL 2 // DOUBLE CHEST DEPOT (+250G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 54-Slot Double Chest (3,456 Items)</li>
          <li>• <strong>TRIM:</strong> Brushed Platinum-Silver Hex Frame</li>
          <li>• <strong>HUD COMMAND:</strong> SWOOZ_ACH|T2|DOUBLE CHEST DEPOT</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> 54/54 Dual-Channel Quota Synced</li>
        </ul>
      </div>
    </div>

    <!-- Tier III Card -->
    <div style="display:flex; gap:22px; height:320px;" onclick="inspectMedal(3)">
      <div class="asset-box border-emerald" style="width:320px; height:320px;">
        <img src="images/ach_medal_tier3_ender@2x.png" alt="Level 3 Ender Chest Medallion"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:10px;">
        <div class="kicker text-emerald">LEVEL 3 // ENDER CHEST NEXUS (+200G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 27-Slot Void Ender Chest (1,728 Items)</li>
          <li>• <strong>TRIM:</strong> Arcane Ender-Teal &amp; Obsidian Hex Frame</li>
          <li>• <strong>HUD COMMAND:</strong> SWOOZ_ACH|T3|ENDER CHEST NEXUS</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> Cross-Dimension Cloud Inventory Full</li>
        </ul>
      </div>
    </div>

    <div id="p5InspectorDrawer" class="panel-elevated border-emerald" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
      <div class="kicker text-emerald" id="p5DrawerTitle">UNIFIED 128 × 128 HEXAGONAL SILHOUETTE (TAP ANY MEDALLION ABOVE TO INSPECT)</div>
      <p class="lead-copy" id="p5DrawerText">
        All five tier medallions share identical outer polygon vertices (<code class="text-white">points="64,4 118,35 118,93 64,124 10,93 10,35"</code>) so Bedrock's UI engine can swap textures dynamically in the right-hand toast slot without layout shifts.
      </p>
    </div>
    `,
    `
    function inspectMedal(id) {
      var t = document.getElementById('p5DrawerTitle');
      var d = document.getElementById('p5DrawerText');
      if (id === 1) {
        t.textContent = 'INSPECTING LEVEL 1: BARREL VAULT // +150G (1,728 FOOD ITEMS)';
        d.textContent = 'Isometric 27-slot spruce barrel with dark iron bands, recessed fish-barrel lid latch, and UMI-0099 bone-cream +150G keycap. Opens even under solid blocks.';
      } else if (id === 2) {
        t.textContent = 'INSPECTING LEVEL 2: DOUBLE CHEST DEPOT // +250G (3,456 FOOD ITEMS)';
        d.textContent = 'Highest single-container quota in the protocol (54 stacks x 64 = 3,456 items). Features a dual-latch oak/copper chest with emerald seam illumination.';
      } else {
        t.textContent = 'INSPECTING LEVEL 3: ENDER CHEST NEXUS // +200G (1,728 FOOD ITEMS)';
        d.textContent = 'Verified via player.getComponent("minecraft:ender_inventory") so personal void storage is audited accurately across Overworld, Nether, and End.';
      }
    }
    `
  );

  // PAGE 06: GROUP C MEDALLIONS IV-V
  const p6Html = wrapPage(
    6,
    'Page 06 // Group C: Hexagonal Tier Medallions IV–V (+400G = 1000G)',
    `
    <div>
      <div class="kicker text-emerald">GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 2)</div>
      <h2 class="h2-title" style="margin-top:6px;">TIERS IV – V: +400G COMPLETION</h2>
    </div>

    <!-- Tier IV Card (With Levitating Shulker Animation) -->
    <div style="display:flex; gap:22px; height:350px;">
      <div class="asset-box border-emerald" style="width:350px; height:350px;">
        <img src="images/ach_medal_tier4_shulker@2x.png" alt="Level 4 Shulker Medallion" class="anim-shulker-float"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
        <div class="kicker text-emerald">LEVEL 4 // SHULKER EXPEDITION (+200G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 27-Slot Portable Shulker Box (1,728 Items)</li>
          <li>• <strong>ARTWORK:</strong> Levitating Purpur Shell + Emerald Core</li>
          <li>• <strong>MOTION:</strong> 1.8s Vertical Float Loop (CSS3 Keyframe)</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> Portable Expedition Box Full</li>
        </ul>
      </div>
    </div>

    <!-- Tier V Card -->
    <div style="display:flex; gap:22px; height:350px;">
      <div class="asset-box border-crimson" style="width:350px; height:350px;">
        <img src="images/ach_medal_tier5_hopper@2x.png" alt="Level 5 Hopper Medallion"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
        <div class="kicker text-crimson">LEVEL 5 // HOPPER LOGISTICS PIPELINE (+200G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 13-Stack Hopper Pipeline (832 Items)</li>
          <li>• <strong>ARTWORK:</strong> Dark-Iron Funnel + Redstone Bus Pulses</li>
          <li>• <strong>FINALE CHAIN:</strong> Auto-Fires 5OF5 Ultimate Backpacker</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> Final Automation Tier Verified</li>
        </ul>
      </div>
    </div>

    <!-- 1,000G Cumulative Gamerscore Breakdown -->
    <div class="panel-elevated border-gold" style="flex:1; display:flex; flex-direction:column; justify-content:space-between;">
      <div class="kicker text-gold">1,000G CUMULATIVE GAMERSCORE BREAKDOWN</div>
      <div style="font-size:21px; line-height:1.75; color:#F1C40F; font-weight:700;">
        • LEVEL 1 (BARREL VAULT): &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;1,728 ITEMS &nbsp;→ &nbsp;+150G<br/>
        • LEVEL 2 (DOUBLE CHEST): &nbsp;&nbsp;&nbsp;&nbsp;3,456 ITEMS &nbsp;→ &nbsp;+250G<br/>
        • LEVEL 3 (ENDER CHEST): &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;1,728 ITEMS &nbsp;→ &nbsp;+200G<br/>
        • LEVEL 4 (SHULKER BOX): &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;1,728 ITEMS &nbsp;→ &nbsp;+200G<br/>
        • LEVEL 5 (HOPPER PIPELINE): &nbsp;&nbsp;&nbsp;832 ITEMS &nbsp;→ &nbsp;+200G<br/>
        ──────────────────────────────────────────────────<br/>
        <span class="text-white">TOTAL MASTER QUOTA: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;9,472 ITEMS &nbsp;= &nbsp;1,000G MAX</span>
      </div>
    </div>
    `
  );

  // PAGE 07: GROUP D CHARACTER RATION OATH SEAL (LOCKED vs BROKEN MSO)
  const p7Html = wrapPage(
    7,
    'Page 07 // Group D: Character Ration Oath Seal (Locked vs Broken)',
    `
    <div>
      <div class="kicker text-crimson">GROUP D // CHARACTER RATION OATH SECURITY</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #10: OATH LOCK &amp; UNSEAL</h2>
    </div>

    <!-- Side-by-Side Comparison -->
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px; height:340px;">
      <div class="asset-box border-crimson" style="flex-direction:column; gap:10px;">
        <img src="images/ach_oath_wax_seal_locked@2x.png" alt="Locked Oath Seal" style="height:260px;"/>
        <span style="font-size:16px; color:#FF2A2A; font-weight:700;">#10A: BOUND OATH (LOCKED &lt; 5/5)</span>
      </div>
      <div class="asset-box border-emerald" style="flex-direction:column; gap:10px;">
        <img src="images/ach_oath_wax_seal_broken@2x.png" alt="Broken Oath Seal" style="height:260px;"/>
        <span style="font-size:16px; color:#2ECC71; font-weight:700;">#10B: OATH BROKEN (5/5 UNLOCKED)</span>
      </div>
    </div>

    <!-- Interactive Character Ration Oath MSO -->
    <div id="p7OathMso" class="panel-dark border-crimson" style="height:440px; display:flex; align-items:center; gap:28px; padding:28px;">
      <div class="asset-box" style="width:360px; height:360px; background:#07090C;">
        <img id="p7MsoImg" src="images/ach_oath_wax_seal_locked@2x.png" alt="Interactive Oath MSO"/>
      </div>
      <div style="flex:1; display:flex; flex-direction:column; gap:14px;">
        <div id="p7MsoKicker" class="kicker text-crimson">ACTIVE MSO STATE // BOUND OATH</div>
        <div id="p7MsoHeadline" style="font-size:32px; font-weight:900; color:#FFFFFF;">LOCKED UNTIL 5/5</div>
        <p id="p7MsoCopy" class="lead-copy" style="font-size:19px;">
          Your chosen 64x food ration (e.g., Spider Eyes or Golden Carrots) is bound to your character. Switching rations is locked until all 9,472 items are verified.
        </p>
        <div id="p7MsoCounter" class="master-header-tag" style="align-self:flex-start; font-size:18px;">
          PROGRESS: 0 / 9,472 ITEMS (SEALED)
        </div>
      </div>
    </div>

    <button type="button" id="p7OathBtn" class="ore-btn" onclick="toggleOathMso()">
      [ ✔ TAP TO VERIFY 9,472 / 9,472 ITEMS: SHATTER RATION OATH SEAL ]
    </button>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
      <div class="kicker text-gold">OATH LOCK STATE MACHINE (160 × 160 OCTAGONAL CHASSIS)</div>
      <p class="lead-copy">
        Both seals share the octagonal outer perimeter (<code class="text-white">points="52,8 108,8 152,52 152,108 108,152 52,152 8,108 8,52"</code>). When the 5th tier unlocks, the crimson padlock shatters into Emerald &amp; Championship Gold with clean clearance between the widened top trapezoid and open gold shackle.
      </p>
    </div>
    `,
    `
    var oathBroken = false;
    function toggleOathMso() {
      oathBroken = !oathBroken;
      var box = document.getElementById('p7OathMso');
      var img = document.getElementById('p7MsoImg');
      var kicker = document.getElementById('p7MsoKicker');
      var headline = document.getElementById('p7MsoHeadline');
      var copy = document.getElementById('p7MsoCopy');
      var counter = document.getElementById('p7MsoCounter');
      var btn = document.getElementById('p7OathBtn');
      if (oathBroken) {
        box.className = 'panel-dark border-gold';
        img.src = 'images/ach_oath_wax_seal_broken@2x.png';
        kicker.className = 'kicker text-emerald';
        kicker.textContent = 'ACTIVE MSO STATE // RATION UNLOCKED';
        headline.textContent = 'OATH BROKEN [5/5]';
        copy.textContent = 'All 5 storage tiers (148 full 64x stacks = 9,472 food items) verified! The crimson restraint chains shatter and the Ultimate Backpacker title is awarded.';
        counter.textContent = 'VERIFIED: 9,472 / 9,472 ITEMS (+1000G)';
        btn.textContent = '[ 🔒 TAP TO RESET MSO BACK TO BOUND OATH LOCKED STATE ]';
      } else {
        box.className = 'panel-dark border-crimson';
        img.src = 'images/ach_oath_wax_seal_locked@2x.png';
        kicker.className = 'kicker text-crimson';
        kicker.textContent = 'ACTIVE MSO STATE // BOUND OATH';
        headline.textContent = 'LOCKED UNTIL 5/5';
        copy.textContent = 'Your chosen 64x food ration (e.g., Spider Eyes or Golden Carrots) is bound to your character. Switching rations is locked until all 9,472 items are verified.';
        counter.textContent = 'PROGRESS: 0 / 9,472 ITEMS (SEALED)';
        btn.textContent = '[ ✔ TAP TO VERIFY 9,472 / 9,472 ITEMS: SHATTER RATION OATH SEAL ]';
      }
    }
    `
  );

  // PAGE 08: FULL-STACK ARCHITECTURE & PLAYABLE 27-SLOT + COMPARATOR WIDGET
  const p8Html = wrapPage(
    8,
    'Page 08 // System Architecture: Web App × Bedrock Sync & Live Widget',
    `
    <div>
      <div class="kicker text-gold">SYSTEM ARCHITECTURE // FULL-STACK PIPELINE</div>
      <h2 class="h2-title" style="margin-top:6px;">WEB APP × BEDROCK SYNC</h2>
    </div>

    <!-- Interactive 3-Tab Code Drawer MSO -->
    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:12px;">
      <button type="button" id="tabBtn1" class="ore-btn" style="height:64px; font-size:17px;" onclick="selectCodeTab(1)">1. WEB APP DOM</button>
      <button type="button" id="tabBtn2" class="ore-btn ore-btn-gold" style="height:64px; font-size:17px; opacity:0.75;" onclick="selectCodeTab(2)">2. HUD_SCREEN.JSON</button>
      <button type="button" id="tabBtn3" class="ore-btn ore-btn-crimson" style="height:64px; font-size:17px; opacity:0.75;" onclick="selectCodeTab(3)">3. SCRIPT API v3.0</button>
    </div>

    <div id="p8CodeMso" class="panel-dark border-emerald" style="height:370px; display:flex; flex-direction:column; justify-content:space-between;">
      <div id="p8CodeTitle" class="kicker text-emerald">TAB 1 // WEB COMPANION (STEPPED-VOXEL ORE UI × SWOOZ)</div>
      <pre id="p8CodeBody" style="font-family:inherit; font-size:17px; line-height:1.45; color:#F3F4F6; background:#07090C; padding:18px; border:1px solid #2A3644; white-space:pre-wrap;">// Live 27-Slot &amp; 15-Lamp Comparator Hardware Binding (index.html)
const comparatorSignal = filledSlots === 0
  ? 0
  : Math.floor(1 + (filledSlots / activeLvl.slots) * 14);
bar27QuotaText.textContent = \`\${filledSlots} / 27 SLOTS\`;
compQuotaText.textContent  = \`\${comparatorSignal} / 15 SIGNAL\`;
// Inventory slot grid is locked to read-only Minecraft telemetry.</pre>
      <div id="p8CodeFooter" style="font-size:16px; color:#94A3B8;">
        Production App: https://chibi-zone-realm-board.vercel.app (No-Cache Instant Sync)
      </div>
    </div>

    <!-- Playable EPUB 3 HTML5/JS Live 27-Slot & Redstone Comparator Widget -->
    <div class="panel-elevated border-gold" style="padding:22px; display:flex; flex-direction:column; gap:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="kicker text-gold">PLAYABLE EBOOK WIDGET // TAP ANY SLOT (1–27) TO TEST</span>
        <span id="w8Readout" class="master-header-tag">19/27 SLOTS • SIGNAL 11/15</span>
      </div>
      <div id="w8SlotsGrid" style="display:grid; grid-template-columns:repeat(27, 1fr); gap:4px; height:44px; background:#07090C; padding:6px; border:2px solid #2A3644;"></div>
      <div id="w8LampsGrid" style="display:grid; grid-template-columns:repeat(15, 1fr); gap:5px; height:42px; background:#07090C; padding:6px; border:2px solid #2A3644;"></div>
    </div>

    <div class="asset-box border-gold" style="height:220px;">
      <img src="images/ach_grand_master_banner_5of5@2x.png" alt="Grand Master 5/5 Crest"/>
    </div>

    <a href="https://chibi-zone-realm-board.vercel.app" class="ore-btn" style="height:74px;">
      [ 🚀 LAUNCH LIVE CHiBi~ZONE REALMS COMMAND CENTER WEB APP ]
    </a>
    `,
    `
    var codeTabs = {
      1: {
        border: 'panel-dark border-emerald',
        kickerClass: 'kicker text-emerald',
        title: 'TAB 1 // WEB COMPANION (STEPPED-VOXEL ORE UI × SWOOZ)',
        code: '// Live 27-Slot & 15-Lamp Comparator Hardware Binding (index.html)\\nconst comparatorSignal = filledSlots === 0\\n  ? 0\\n  : Math.floor(1 + (filledSlots / activeLvl.slots) * 14);\\nbar27QuotaText.textContent = filledSlots + " / 27 SLOTS";\\ncompQuotaText.textContent  = comparatorSignal + " / 15 SIGNAL";\\n// Inventory slot grid is locked to read-only Minecraft telemetry.',
        foot: 'Production App: https://chibi-zone-realm-board.vercel.app (No-Cache Instant Sync)'
      },
      2: {
        border: 'panel-dark border-gold',
        kickerClass: 'kicker text-gold',
        title: 'TAB 2 // BEDROCK RESOURCE PACK (ui/swooz_achievements.json)',
        code: '{\\n  "namespace": "swooz_ach",\\n  "diamond_emblem_uv_anim": { "anim_type": "uv", "fps": 12, "frame_count": 8, "frame_step": 72 },\\n  "ach_banner_xbox_rare_frame": {\\n    "nineslice_size": [120, 32, 16, 16],\\n    "base_size": [640, 128]\\n  }\\n}',
        foot: 'Nine-slice lock [120, 32, 16, 16] keeps the 72x72 diamond socket distortion-free.'
      },
      3: {
        border: 'panel-dark border-crimson',
        kickerClass: 'kicker text-crimson',
        title: 'TAB 3 // BEDROCK BEHAVIOR PACK (@minecraft/server v3.0)',
        code: '// Real-Time 20-Tick Container Scanner + Offline World Realm Ledger\\nfunction savePlayerState(player, state) {\\n  player.setDynamicProperty("cz_backpack_v5", JSON.stringify(state));\\n  saveToWorldRealmLedger(player.name, state);\\n}\\nplayer.onScreenDisplay.setTitle("SWOOZ_ACH|T1|BARREL VAULT COMPLETE");',
        foot: 'Persists offline solo member completions on the Realm world and auto-syncs on Operator join.'
      }
    };
    function selectCodeTab(idx) {
      var t = codeTabs[idx];
      document.getElementById('p8CodeMso').className = t.border;
      document.getElementById('p8CodeTitle').className = t.kickerClass;
      document.getElementById('p8CodeTitle').textContent = t.title;
      document.getElementById('p8CodeBody').textContent = t.code;
      document.getElementById('p8CodeFooter').textContent = t.foot;
      document.getElementById('tabBtn1').style.opacity = idx === 1 ? '1' : '0.7';
      document.getElementById('tabBtn2').style.opacity = idx === 2 ? '1' : '0.7';
      document.getElementById('tabBtn3').style.opacity = idx === 3 ? '1' : '0.7';
    }

    var w8Filled = 19;
    function setW8Slots(n) {
      w8Filled = (w8Filled === n) ? n - 1 : n;
      renderW8Widget();
    }
    function renderW8Widget() {
      var sig = w8Filled === 0 ? 0 : Math.floor(1 + (w8Filled / 27) * 14);
      document.getElementById('w8Readout').textContent = w8Filled + '/27 SLOTS (' + (w8Filled * 64) + ' ITEMS) • SIGNAL ' + (sig < 10 ? '0' + sig : sig) + '/15';
      var sHtml = '';
      for (var s = 1; s <= 27; s++) {
        var lit = s <= w8Filled;
        var bg = lit ? (s === w8Filled && w8Filled < 27 ? '#A3E4B7' : '#2ECC71') : '#141820';
        sHtml += '<div onclick="setW8Slots(' + s + ')" style="background:' + bg + '; cursor:pointer; border:1px solid #07090C;" title="Slot ' + s + '"></div>';
      }
      document.getElementById('w8SlotsGrid').innerHTML = sHtml;
      var lHtml = '';
      for (var l = 1; l <= 15; l++) {
        var lLit = l <= sig;
        var lBg = '#1C1014';
        if (lLit) {
          lBg = (l === 15) ? '#2ECC71' : (l <= 5 ? '#991B1B' : (l <= 10 ? '#DC2626' : '#FF2A2A'));
        }
        lHtml += '<div style="background:' + lBg + '; border:1px solid #07090C; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:800; color:#FFF;">' + (l < 10 ? '0' + l : l) + '</div>';
      }
      document.getElementById('w8LampsGrid').innerHTML = lHtml;
    }
    window.addEventListener('DOMContentLoaded', renderW8Widget);
    `
  );

  const pages = [p1Html, p2Html, p3Html, p4Html, p5Html, p6Html, p7Html, p8Html];
  for (let i = 0; i < pages.length; i++) {
    await fs.writeFile(path.join(STAGE, `OEBPS/page0${i + 1}.xhtml`), pages[i], 'utf8');
  }

  // 6. Navigation Document (nav.xhtml)
  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>Table of Contents</title>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>CHIBI~Zone // Stepped-Voxel Ore UI × SWOOZ Lookbook</h1>
    <ol>
      <li><a href="page01.xhtml">01 // Cover: First-Party Spec (1000G)</a></li>
      <li><a href="page02.xhtml">02 // Group A: Xbox Rare Toast Chassis</a></li>
      <li><a href="page03.xhtml">03 // Group B: 27-Slot &amp; 54-Slot Meters (MSO)</a></li>
      <li><a href="page04.xhtml">04 // Group B: Redstone Comparator Gauge (MSO)</a></li>
      <li><a href="page05.xhtml">05 // Group C: Tier Medallions I–III (+600G)</a></li>
      <li><a href="page06.xhtml">06 // Group C: Tier Medallions IV–V (+400G)</a></li>
      <li><a href="page07.xhtml">07 // Group D: Character Ration Oath Seal (MSO)</a></li>
      <li><a href="page08.xhtml">08 // System Architecture &amp; Playable Widget</a></li>
    </ol>
  </nav>
</body>
</html>`;
  await fs.writeFile(path.join(STAGE, 'OEBPS/nav.xhtml'), navXhtml, 'utf8');

  // 7. Package Document (OEBPS/content.opf) with Fixed-Layout rendition metadata
  const imageManifestItems = pngFiles
    .filter(f => f.endsWith('.png'))
    .map((f, idx) => `    <item id="img_${idx}" href="images/${f}" media-type="image/png"/>`)
    .join('\n');

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId" prefix="rendition: http://www.idpf.org/vocab/rendition/# ibooks: http://vocabulary.itunes.apple.com/rdf/ibooks/vocabulary-extensions-1.0/">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">urn:uuid:8f4b2c1a-7d3e-4a9b-9c1e-5f6a7b8c9d0e</dc:identifier>
    <dc:title>CHIBI~Zone // Stepped-Voxel Ore UI × SWOOZ Interactive System Lookbook</dc:title>
    <dc:creator>DOMSWOOZ &amp; ChibiZANIMUS</dc:creator>
    <dc:publisher>SWOOZ // CHIBI~Zone Realms Command Center</dc:publisher>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-11-28T23:15:00Z</meta>
    <meta property="rendition:layout">pre-paginated</meta>
    <meta property="rendition:orientation">auto</meta>
    <meta property="rendition:spread">landscape</meta>
    <meta property="rendition:viewport">width=1080, height=1920</meta>
    <meta property="ibooks:specified-fonts">true</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="styles/lookbook.css" media-type="text/css"/>
    <item id="p1" href="page01.xhtml" media-type="application/xhtml+xml" properties="scripted svg"/>
    <item id="p2" href="page02.xhtml" media-type="application/xhtml+xml" properties="scripted svg"/>
    <item id="p3" href="page03.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="p4" href="page04.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="p5" href="page05.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="p6" href="page06.xhtml" media-type="application/xhtml+xml"/>
    <item id="p7" href="page07.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="p8" href="page08.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="svg_diamond" href="images/ach-diamond-emblem-unlock.svg" media-type="image/svg+xml"/>
    <item id="cover-image" href="images/ach_grand_master_banner_5of5@2x.png" media-type="image/png" properties="cover-image"/>
${imageManifestItems}
  </manifest>
  <spine>
    <itemref idref="p1" properties="rendition:page-spread-right"/>
    <itemref idref="p2" properties="page-spread-left"/>
    <itemref idref="p3" properties="page-spread-right"/>
    <itemref idref="p4" properties="page-spread-left"/>
    <itemref idref="p5" properties="page-spread-right"/>
    <itemref idref="p6" properties="page-spread-left"/>
    <itemref idref="p7" properties="page-spread-right"/>
    <itemref idref="p8" properties="page-spread-left"/>
  </spine>
</package>`;
  await fs.writeFile(path.join(STAGE, 'OEBPS/content.opf'), contentOpf, 'utf8');

  // 8. Package into valid EPUB 3 archive (SWOOZ_OreUI_Lookbook_Mobile.epub)
  const outEpubRoot = path.join(ROOT, 'SWOOZ_OreUI_Lookbook_Mobile.epub');
  const outEpubDl = path.join(ROOT, 'downloads/SWOOZ_OreUI_Lookbook_Mobile.epub');
  const outZipTemp = path.join(ROOT, 'downloads/SWOOZ_OreUI_Lookbook_Mobile.zip');

  await fs.rm(outEpubRoot, { force: true });
  await fs.rm(outEpubDl, { force: true });
  await fs.rm(outZipTemp, { force: true });

  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${STAGE}\\mimetype','${STAGE}\\META-INF','${STAGE}\\OEBPS' -DestinationPath '${outZipTemp}' -Force"`
  );
  await fs.copyFile(outZipTemp, outEpubRoot);
  await fs.rename(outZipTemp, outEpubDl);

  console.log('Successfully generated SWOOZ_OreUI_Lookbook_Mobile.epub!');
}

buildEpub().catch(err => {
  console.error(err);
  process.exit(1);
});
