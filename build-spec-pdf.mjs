/**
 * build-spec-pdf.mjs
 *
 * Generates the 8-Page 1080px × 1920px (9:16 Portrait) PDF Specification Manual:
 *   - CHIBI_SWOOZ_OreUI_System_Spec.pdf
 *   - Downloads/CHIBI_SWOOZ_OreUI_System_Spec.pdf
 * Includes all 12 @2x Retina PNG & SVG Stepped-Voxel Ore UI × SWOOZ assets,
 * 0px sharp geometry (#07090C Obsidian canvas, #2A3644 2px Gunmetal perimeter),
 * and full technical specs across all 8 pages.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = 'C:/Users/souls/.gemini/antigravity/scratch/chibi-realm-board';
const STAGE = path.join(ROOT, 'dist/pdf_stage');
const PNG2X = path.join(ROOT, 'dist/web-png-2x');
const SVGS = path.join(ROOT, 'assets');

async function toDataUri(filePath, mime) {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

async function buildPdf() {
  await fs.rm(STAGE, { recursive: true, force: true });
  await fs.mkdir(STAGE, { recursive: true });

  const assets = {
    grandMaster: await toDataUri(path.join(PNG2X, 'ach_grand_master_banner_5of5@2x.png'), 'image/png'),
    rareToast:   await toDataUri(path.join(PNG2X, 'ach_banner_xbox_rare_frame@2x.png'), 'image/png'),
    diamondSvg:  await toDataUri(path.join(SVGS,  'ach-diamond-emblem-unlock.svg'), 'image/svg+xml'),
    bar27:       await toDataUri(path.join(PNG2X, 'ach_progressbar_frame_27slot@2x.png'), 'image/png'),
    bar54:       await toDataUri(path.join(PNG2X, 'ach_progressbar_frame_54slot@2x.png'), 'image/png'),
    comparator:  await toDataUri(path.join(PNG2X, 'ach_redstone_comparator_gauge@2x.png'), 'image/png'),
    medal1:      await toDataUri(path.join(PNG2X, 'ach_medal_tier1_barrel@2x.png'), 'image/png'),
    medal2:      await toDataUri(path.join(PNG2X, 'ach_medal_tier2_doublechest@2x.png'), 'image/png'),
    medal3:      await toDataUri(path.join(PNG2X, 'ach_medal_tier3_ender@2x.png'), 'image/png'),
    medal4:      await toDataUri(path.join(PNG2X, 'ach_medal_tier4_shulker@2x.png'), 'image/png'),
    medal5:      await toDataUri(path.join(PNG2X, 'ach_medal_tier5_hopper@2x.png'), 'image/png'),
    sealLocked:  await toDataUri(path.join(PNG2X, 'ach_oath_wax_seal_locked@2x.png'), 'image/png'),
    sealBroken:  await toDataUri(path.join(PNG2X, 'ach_oath_wax_seal_broken@2x.png'), 'image/png'),
  };

  function pageSection(pageNum, bodyHtml) {
    return `
    <section class="pdf-page">
      <div class="gunmetal-frame">
        <header class="master-header">
          <span class="master-header-title">STEPPED-VOXEL ORE UI × XBOX SERIES X|S × SWOOZ // SYSTEM SPEC</span>
          <span class="master-header-tag">PAGE 0${pageNum} / 08</span>
        </header>
        <main class="page-body">
          ${bodyHtml}
        </main>
        <footer class="master-footer">
          <span>SEED: 915, 63, -295 // DAY 537 TELEMETRY // 0PX SHARP GEOMETRY</span>
          <span class="text-gold">CHiBi~ZONE // 1000G EDITION // PAGE 0${pageNum}</span>
        </footer>
      </div>
    </section>`;
  }

  // Lamp strip HTML helper for Page 4
  let lampStrip11Html = '';
  for (let i = 1; i <= 15; i++) {
    const lit = i <= 11;
    let bg = '#1C1014';
    let col = '#4A2C32';
    if (lit) {
      if (i <= 5) { bg = '#991B1B'; col = '#FCA5A5'; }
      else if (i <= 10) { bg = '#DC2626'; col = '#FFFFFF'; }
      else { bg = '#FF2A2A'; col = '#FFFFFF'; }
    }
    const num = i < 10 ? '0' + i : '' + i;
    lampStrip11Html += `<div style="background:${bg}; color:${col}; border:1px solid #09090A; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px;">${num}</div>`;
  }

  let lampStrip15Html = '';
  for (let i = 1; i <= 15; i++) {
    let bg = i === 15 ? '#2ECC71' : (i <= 5 ? '#991B1B' : (i <= 10 ? '#DC2626' : '#FF2A2A'));
    let col = i === 15 ? '#07090C' : '#FFFFFF';
    const num = i < 10 ? '0' + i : '' + i;
    lampStrip15Html += `<div style="background:${bg}; color:${col}; border:1px solid #09090A; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px;">${num}</div>`;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>CHIBI~Zone // Stepped-Voxel Ore UI × SWOOZ System Architecture PDF</title>
  <style>
    @page {
      size: 1080px 1920px;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      border-radius: 0px !important;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      width: 1080px;
      background-color: #07090C;
      color: #F3F4F6;
      font-family: 'Consolas', 'JetBrains Mono', 'Courier New', monospace;
    }
    .pdf-page {
      width: 1080px;
      height: 1920px;
      background-color: #07090C;
      padding: 32px;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
    }
    .pdf-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .gunmetal-frame {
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
    .ore-badge-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      height: 68px;
      background-color: #107C10;
      border: 2px solid #2ECC71;
      border-top: 4px solid #6BC349;
      border-bottom: 4px solid #0A4B0A;
      color: #FFFFFF;
      padding: 0 24px;
      font-size: 19px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .spec-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: 20px;
      line-height: 1.4;
    }
  </style>
</head>
<body>

  <!-- PAGE 01: COVER -->
  ${pageSection(1, `
    <div>
      <div class="kicker text-gold">FIRST-PARTY VISUAL &amp; TELEMETRY SPECIFICATION PDF</div>
      <h1 class="h1-hero" style="margin-top:8px;">ULTIMATE BACKPACKER<br/>SYSTEM ARCHITECTURE</h1>
      <p class="lead-copy" style="margin-top:12px;">Unified Mojang Ore UI, Xbox Series X|S Rare Achievement Toast Chassis, and SWOOZ 1000G Progression Pipeline across Web &amp; Minecraft Bedrock.</p>
    </div>

    <div class="asset-box border-gold" style="height:260px;">
      <img src="${assets.grandMaster}" alt="5/5 Grand Master Banner"/>
    </div>

    <div style="display:flex; gap:22px; height:290px;">
      <div class="asset-box border-emerald" style="width:290px; height:290px;">
        <img src="${assets.diamondSvg}" alt="Rare Diamond Emblem" style="width:210px; height:210px;"/>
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
        <span class="text-muted">ALL 12 STEPPED-VOXEL ORE UI × SWOOZ ASSETS EMBEDDED @ 2X RETINA</span>
        <strong class="text-gold" style="font-size:26px;">1,000G MAX</strong>
      </div>
    </div>
  `)}

  <!-- PAGE 02: GROUP A TOAST CHASSIS -->
  ${pageSection(2, `
    <div>
      <div class="kicker text-emerald">GROUP A // NOTIFICATION BANNERS &amp; TOAST CHASSIS</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #1 &amp; #2: RARE TOAST FRAME</h2>
    </div>

    <div class="asset-box border-emerald" style="height:240px;">
      <img src="${assets.rareToast}" alt="Rare Achievement Toast Frame"/>
    </div>

    <div class="ore-badge-bar">
      <span>BEDROCK HUD TOAST ANIMATION: FLY-IN FROM TOP (0.55S)</span>
      <span>SFX: RANDOM.LEVELUP</span>
    </div>

    <div style="display:flex; gap:22px; height:280px;">
      <div class="asset-box border-emerald" style="width:280px; height:280px;">
        <img src="${assets.diamondSvg}" alt="Diamond Socket Emblem" style="width:200px; height:200px;"/>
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
  `)}

  <!-- PAGE 03: GROUP B 27-SLOT & 54-SLOT METERS -->
  ${pageSection(3, `
    <div>
      <div class="kicker text-emerald">GROUP B // SEGMENTED CONTAINER QUOTA METERS</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #4 &amp; #5: 27 &amp; 54-SLOT BARS</h2>
    </div>

    <div class="panel-dark border-emerald" style="display:flex; flex-direction:column; gap:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="kicker text-emerald">ASSET #4 // 27-SLOT SINGLE CONTAINER METER (580 × 52 PX)</span>
        <span class="master-header-tag">1,728 ITEMS (27 × 64)</span>
      </div>
      <div class="asset-box" style="height:165px; background:#07090C;">
        <img src="${assets.bar27}" alt="27-Slot Progress Bar"/>
      </div>
      <div style="font-size:18px; color:#94A3B8;">
        Used for Level 1 Barrels, Level 3 Ender Chest, and Level 4 Shulker Boxes — 27 cells (#slot-01..#slot-27) @ 20px pitch.
      </div>
    </div>

    <div class="panel-dark border-gold" style="display:flex; flex-direction:column; gap:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="kicker text-gold">ASSET #5 // 54-SLOT DOUBLE CHEST DUAL-CHANNEL METER (580 × 76 PX)</span>
        <span class="master-header-tag">3,456 ITEMS (54 × 64)</span>
      </div>
      <div class="asset-box" style="height:215px; background:#07090C;">
        <img src="${assets.bar54}" alt="54-Slot Double Chest Progress Bar"/>
      </div>
      <div style="font-size:18px; color:#94A3B8;">
        Used for Level 2 Double Chests — Channel A (Slots 01–27 at Y=19) + Channel B (Slots 28–54 at Y=43) with center metallic rail.
      </div>
    </div>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:16px;">
      <div class="kicker text-emerald">1:1 STACK-TO-CELL HARDWARE MAPPING (580PX FLUSH CHASSIS)</div>
      <p class="lead-copy">
        • <strong class="text-white">ZERO HORIZONTAL JITTER:</strong> Both meters lock to the exact same 580px chassis width, 20px horizontal cell pitch at <code class="text-emerald">translate(21, 19)</code>, and right-side 1/4" gold knurled TRS guitar amplifier plug.
      </p>
      <p class="lead-copy">
        • <strong class="text-white">SUB-ROW INVENTORY TICKS:</strong> Benchmark ticks at <strong class="text-white">09 / 36</strong>, <strong class="text-white">18 / 45</strong>, and <strong class="text-white">27 / 54</strong> match Minecraft's 9-column inventory rows so players can verify progress row by row.
      </p>
    </div>
  `)}

  <!-- PAGE 04: GROUP B REDSTONE COMPARATOR GAUGE -->
  ${pageSection(4, `
    <div>
      <div class="kicker text-crimson">GROUP B // ANALOG SIGNAL TELEMETRY</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #6: REDSTONE COMPARATOR</h2>
    </div>

    <div class="asset-box border-crimson" style="height:190px;">
      <img src="${assets.comparator}" alt="Redstone Comparator 15-Lamp Gauge"/>
    </div>

    <div class="panel-dark border-crimson" style="padding:22px; display:flex; flex-direction:column; gap:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="kicker text-crimson">STATE A // SIGNAL 11 / 15 (19 OF 27 STACKS = 1,216 ITEMS)</span>
        <span class="master-header-tag">11 / 15 SIGNAL</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(15, 1fr); gap:6px; height:52px; background:#07090C; padding:6px; border:2px solid #2A3644;">
        ${lampStrip11Html}
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
        <span class="kicker text-emerald">STATE B // SIGNAL 15 / 15 (27 OF 27 STACKS = EMERALD OVERDRIVE!)</span>
        <span class="master-header-tag" style="color:#2ECC71;">15 / 15 OVERDRIVE</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(15, 1fr); gap:6px; height:52px; background:#07090C; padding:6px; border:2px solid #2ECC71;">
        ${lampStrip15Html}
      </div>
    </div>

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
        Inside the web companion's Container Inspector, the Redstone Comparator gauge sits flush beneath the 27/54-slot progress track on a matched 580px chassis width. As players deposit stacks in-game, <code class="text-white">@minecraft/server</code> updates the 15 signal lamps in real time.
      </p>
    </div>
  `)}

  <!-- PAGE 05: GROUP C MEDALLIONS I-III -->
  ${pageSection(5, `
    <div>
      <div class="kicker text-emerald">GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 1)</div>
      <h2 class="h2-title" style="margin-top:6px;">TIERS I – III: +600G SUBTOTAL</h2>
    </div>

    <div style="display:flex; gap:22px; height:320px;">
      <div class="asset-box border-gold" style="width:320px; height:320px;">
        <img src="${assets.medal1}" alt="Level 1 Barrel Medallion"/>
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

    <div style="display:flex; gap:22px; height:320px;">
      <div class="asset-box" style="width:320px; height:320px; border-color:#FFFFFF;">
        <img src="${assets.medal2}" alt="Level 2 Double Chest Medallion"/>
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

    <div style="display:flex; gap:22px; height:320px;">
      <div class="asset-box border-emerald" style="width:320px; height:320px;">
        <img src="${assets.medal3}" alt="Level 3 Ender Chest Medallion"/>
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

    <div class="panel-elevated border-emerald" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
      <div class="kicker text-emerald">UNIFIED 128 × 128 HEXAGONAL SILHOUETTE</div>
      <p class="lead-copy">
        All five tier medallions share identical outer polygon vertices (<code class="text-white">points="64,4 118,35 118,93 64,124 10,93 10,35"</code>) so Bedrock's UI engine can swap textures dynamically in the right-hand toast slot without layout shifts.
      </p>
    </div>
  `)}

  <!-- PAGE 06: GROUP C MEDALLIONS IV-V -->
  ${pageSection(6, `
    <div>
      <div class="kicker text-emerald">GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 2)</div>
      <h2 class="h2-title" style="margin-top:6px;">TIERS IV – V: +400G COMPLETION</h2>
    </div>

    <div style="display:flex; gap:22px; height:350px;">
      <div class="asset-box border-emerald" style="width:350px; height:350px;">
        <img src="${assets.medal4}" alt="Level 4 Shulker Medallion"/>
      </div>
      <div class="panel-dark" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
        <div class="kicker text-emerald">LEVEL 4 // SHULKER EXPEDITION (+200G)</div>
        <ul class="spec-list" style="font-size:19px;">
          <li>• <strong>CONTAINER:</strong> 27-Slot Portable Shulker Box (1,728 Items)</li>
          <li>• <strong>ARTWORK:</strong> Levitating Purpur Shell + Emerald Core</li>
          <li>• <strong>HUD COMMAND:</strong> SWOOZ_ACH|T4|SHULKER EXPEDITION</li>
          <li>• <strong>UNLOCK TRIGGER:</strong> Portable Expedition Box Full</li>
        </ul>
      </div>
    </div>

    <div style="display:flex; gap:22px; height:350px;">
      <div class="asset-box border-crimson" style="width:350px; height:350px;">
        <img src="${assets.medal5}" alt="Level 5 Hopper Medallion"/>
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
  `)}

  <!-- PAGE 07: GROUP D CHARACTER RATION OATH SEALS -->
  ${pageSection(7, `
    <div>
      <div class="kicker text-crimson">GROUP D // CHARACTER RATION OATH SECURITY</div>
      <h2 class="h2-title" style="margin-top:6px;">ASSET #10A &amp; #10B: OATH SEALS</h2>
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:22px; height:480px;">
      <div class="panel-dark border-crimson" style="display:flex; flex-direction:column; align-items:center; justify-content:space-between;">
        <div class="kicker text-crimson">#10A // BOUND OATH (LOCKED)</div>
        <div class="asset-box" style="width:340px; height:340px; background:#07090C;">
          <img src="${assets.sealLocked}" alt="Locked Oath Seal"/>
        </div>
        <span class="master-header-tag" style="color:#FF2A2A;">LOCKED UNTIL 5/5 (0–4 TIERS)</span>
      </div>
      <div class="panel-dark border-emerald" style="display:flex; flex-direction:column; align-items:center; justify-content:space-between;">
        <div class="kicker text-emerald">#10B // RATION UNLOCKED</div>
        <div class="asset-box" style="width:340px; height:340px; background:#07090C;">
          <img src="${assets.sealBroken}" alt="Broken Oath Seal"/>
        </div>
        <span class="master-header-tag" style="color:#2ECC71;">OATH BROKEN 5/5 (9,472 ITEMS)</span>
      </div>
    </div>

    <div class="panel-dark border-gold" style="padding:24px;">
      <div class="kicker text-gold">CHIBI~ZONE 6-MEMBER BOUND RATION ASSIGNMENTS</div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:16px; font-size:19px;">
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #2ECC71;"><strong>1. DOMSWOOZ:</strong> Spider Eyes (64x)</div>
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #F1C40F;"><strong>2. ChibiZANIMUS:</strong> Enchanted G-Apple</div>
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #2ECC71;"><strong>3. BruthaManD:</strong> Cooked Steak (64x)</div>
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #F1C40F;"><strong>4. JacobParties:</strong> Golden Carrots (64x)</div>
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #2ECC71;"><strong>5. SallyManDuur:</strong> Cooked Salmon (64x)</div>
        <div style="padding:12px 14px; background:#121820; border-left:5px solid #FF2A2A;"><strong>6. GoodScroll6570:</strong> Baked Potatoes (64x)</div>
      </div>
    </div>

    <div class="panel-elevated" style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:12px;">
      <div class="kicker text-emerald">OATH LOCK STATE MACHINE (160 × 160 OCTAGONAL CHASSIS)</div>
      <p class="lead-copy">
        While Tiers I–V remain incomplete (&lt; 5/5), the Character Ration Oath Seal renders in Crimson-Obsidian locked state with intact restraint chains. The moment the 5th tier unlocks (9,472 total items verified), the seal fractures into Emerald &amp; Championship Gold.
      </p>
    </div>
  `)}

  <!-- PAGE 08: FULL-STACK WEB APP & BEDROCK INTEGRATION -->
  ${pageSection(8, `
    <div>
      <div class="kicker text-gold">SYSTEM ARCHITECTURE // FULL-STACK PIPELINE</div>
      <h2 class="h2-title" style="margin-top:6px;">WEB APP × BEDROCK SYNC</h2>
    </div>

    <div class="panel-dark border-emerald" style="display:flex; flex-direction:column; gap:12px;">
      <div class="kicker text-emerald">1. WEB COMPANION (STEPPED-VOXEL ORE UI × SWOOZ)</div>
      <ul class="spec-list" style="font-size:19px;">
        <li>• <strong>Production URL:</strong> https://chibi-zone-realm-board.vercel.app</li>
        <li>• Renders live 27-slot &amp; 54-slot SVG hardware meters matching our 20px pitch.</li>
        <li>• Container Inventory Slots are strictly locked to read-only Minecraft telemetry.</li>
        <li>• Automatically swaps Asset #10A for #10B and awards the 5/5 Master Crest at 9,472 items.</li>
      </ul>
    </div>

    <div class="panel-dark border-gold" style="display:flex; flex-direction:column; gap:12px;">
      <div class="kicker text-gold">2. BEDROCK RESOURCE PACK (JSON UI + 8-FRAME FLIPBOOK)</div>
      <ul class="spec-list" style="font-size:19px;">
        <li>• <strong>ui/_ui_defs.json</strong> mounts <strong>ui/swooz_achievements.json</strong> onto <strong>ui/hud_screen.json</strong>.</li>
        <li>• Nine-slice metadata <strong>[120, 32, 16, 16]</strong> keeps the left 72×72 diamond socket distortion-free across mobile, console, and 4K displays.</li>
      </ul>
    </div>

    <div class="panel-dark border-crimson" style="display:flex; flex-direction:column; gap:12px;">
      <div class="kicker text-crimson">3. BEDROCK BEHAVIOR PACK (@MINECRAFT/SERVER v3.0)</div>
      <ul class="spec-list" style="font-size:19px;">
        <li>• Real-time container scanner audits Barrels, Double Chests, Ender Chests, Shulker Boxes, and Hoppers every 20 ticks while open.</li>
        <li>• Persists player progress via Dynamic Properties (<strong>cz_backpack_v5</strong>) plus a <strong>World-Level Realm Ledger (cz_world_ledger_v5)</strong> so solo Xbox/Mobile completions auto-sync when an Operator joins.</li>
      </ul>
    </div>

    <div class="asset-box border-gold" style="height:230px;">
      <img src="${assets.grandMaster}" alt="Grand Master 5/5 Crest"/>
    </div>

    <div class="panel-elevated border-emerald" style="flex:1; display:flex; flex-direction:column; justify-content:center;">
      <div style="font-size:20px; font-weight:800; color:#2ECC71;">
        END OF SPECIFICATION // ALL 12 CUSTOM ASSETS VERIFIED &amp; DEPLOYED.<br/>
        BUILT FOR CHiBi~ZONE REALMS COMMAND CENTER (DAY 537 EDITION).
      </div>
    </div>
  `)}

</body>
</html>`;

  const htmlPath = path.join(STAGE, 'spec.html');
  await fs.writeFile(htmlPath, html, 'utf8');

  const outPdfRoot = path.join(ROOT, 'CHIBI_SWOOZ_OreUI_System_Spec.pdf');
  const outPdfDl = path.join(ROOT, 'downloads/CHIBI_SWOOZ_OreUI_System_Spec.pdf');
  await fs.rm(outPdfRoot, { force: true });
  await fs.rm(outPdfDl, { force: true });

  const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

  execSync(
    `"${chromeExe}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${outPdfRoot}" "${fileUrl}"`
  );
  await fs.copyFile(outPdfRoot, outPdfDl);

  console.log('Successfully generated CHIBI_SWOOZ_OreUI_System_Spec.pdf!');
}

buildPdf().catch(err => {
  console.error(err);
  process.exit(1);
});
