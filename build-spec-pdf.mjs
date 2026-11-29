/**
 * build-spec-pdf.mjs
 *
 * Generates a clean, organized, easy-to-read 6-Page PDF Guide:
 *   CHIBI_SWOOZ_OreUI_System_Spec.pdf
 *
 * Written in plain English with clear visual hierarchy, clean tables,
 * and all 12 custom Stepped-Voxel Ore UI × SWOOZ achievement & HUD assets.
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
    avatarDom:   await toDataUri(path.join(SVGS,  'avatar-domswooz.png'), 'image/png'),
    avatarChibi: await toDataUri(path.join(SVGS,  'avatar-chibi.png'), 'image/png'),
    avatarBruth: await toDataUri(path.join(SVGS,  'avatar-bruthamand.png'), 'image/png'),
    avatarJacob: await toDataUri(path.join(SVGS,  'avatar-jacobparties.png'), 'image/png'),
    avatarSally: await toDataUri(path.join(SVGS,  'avatar-sallymanduur.png'), 'image/png'),
    avatarGood:  await toDataUri(path.join(SVGS,  'avatar-goodscroll6570.png'), 'image/png'),
  };

  function pageWrap(pageNum, totalPages, sectionLabel, bodyHtml) {
    return `
    <section class="page" id="guide-page-${pageNum}" data-page="${pageNum}">
      <div class="frame">
        <header class="top-bar">
          <div class="top-bar-left">
            <span class="brand-pill">CHiBi~ZONE REALM</span>
            <span class="section-label">${sectionLabel}</span>
          </div>
          <span class="page-pill">PAGE ${pageNum} OF ${totalPages}</span>
        </header>
        <main class="content">
          ${bodyHtml}
        </main>
        <footer class="bottom-bar">
          <span>CHiBi~Zone Realms Command Center · Lakeside Citadel (Seed: 915, 63, -295)</span>
          <span class="accent-gold">ULTIMATE BACKPACKER GUIDE · 1,000G</span>
        </footer>
      </div>
    </section>`;
  }

  const TOTAL_PAGES = 6;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <title>CHIBI~Zone Ultimate Backpacker — Official Player &amp; System Guide</title>
  <style>
    @page {
      size: 8.5in 11in;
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
      width: 8.5in;
      background: #0A0A0C;
      color: #F3F4F6;
      font-family: 'Segoe UI', 'Inter', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    }
    .page {
      width: 8.5in;
      height: 11in;
      padding: 0.32in;
      background: #0A0A0C;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
    }
    .page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .frame {
      width: 100%;
      height: 100%;
      background: #0E0F12;
      border: 2px solid #262830;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top-bar {
      height: 46px;
      background: #14161B;
      border-bottom: 2px solid #262830;
      border-left: 6px solid #3C8527;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 18px;
    }
    .top-bar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-pill {
      background: #107C10;
      border: 1px solid #6BC349;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 4px 10px;
      text-transform: uppercase;
    }
    .section-label {
      font-size: 12px;
      font-weight: 700;
      color: #9CA3AF;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .page-pill {
      font-family: 'Consolas', monospace;
      font-size: 12px;
      font-weight: 700;
      color: #F3F4F6;
      background: #0A0A0C;
      border: 1px solid #2E323C;
      padding: 4px 12px;
    }
    .content {
      flex: 1;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      overflow: hidden;
    }
    .bottom-bar {
      height: 38px;
      background: #14161B;
      border-top: 2px solid #262830;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 18px;
      font-size: 11px;
      color: #9CA3AF;
    }
    .kicker {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #6BC349;
    }
    .title-xl {
      font-size: 28px;
      font-weight: 900;
      color: #FFFFFF;
      letter-spacing: -0.01em;
      line-height: 1.15;
      margin-top: 4px;
    }
    .title-lg {
      font-size: 22px;
      font-weight: 800;
      color: #FFFFFF;
      line-height: 1.2;
      margin-top: 3px;
    }
    .subtitle {
      font-size: 13.5px;
      line-height: 1.5;
      color: #D1D5DB;
      margin-top: 6px;
    }
    .card {
      background: #14161B;
      border: 1.5px solid #262830;
      padding: 15px 18px;
    }
    .card-dark {
      background: #0A0B0E;
      border: 1.5px solid #262830;
      padding: 14px 16px;
    }
    .accent-green-left { border-left: 5px solid #6BC349 !important; }
    .accent-gold-left  { border-left: 5px solid #F59E0B !important; }
    .accent-red-left   { border-left: 5px solid #EF4444 !important; }
    .accent-green { color: #6BC349; }
    .accent-gold  { color: #FBBF24; }
    .accent-red   { color: #F87171; }
    .mono { font-family: 'Consolas', 'JetBrains Mono', monospace; }
    .asset-showcase {
      background: #090A0D;
      border: 1.5px solid #282C37;
      padding: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .asset-showcase img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      image-rendering: pixelated;
    }
    table.clean-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    table.clean-table th {
      background: #181B22;
      color: #9CA3AF;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      text-align: left;
      padding: 7px 11px;
      border: 1px solid #262830;
    }
    table.clean-table td {
      background: #101217;
      color: #F3F4F6;
      padding: 7.5px 11px;
      border: 1px solid #22252E;
      vertical-align: middle;
    }
    .step-badge {
      display: inline-block;
      background: #107C10;
      border: 1px solid #6BC349;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      padding: 2px 8px;
      margin-right: 6px;
    }
    /* Screen-Only Horizontal Left-to-Right Book Deck Mode */
    .deck-controls {
      display: none;
    }
    @media screen {
      html, body {
        width: 100vw;
        height: 100vh;
        overflow: hidden;
        background: #060709;
        display: flex;
        flex-direction: column;
      }
      .deck-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 54px;
        padding: 0 24px;
        background: #121419;
        border-bottom: 2px solid #262830;
        flex-shrink: 0;
        z-index: 50;
      }
      .deck-btn {
        background: #1B1E26;
        border: 1.5px solid #2E323C;
        color: #F3F4F6;
        font-family: 'Consolas', monospace;
        font-size: 12px;
        font-weight: 700;
        padding: 7px 14px;
        cursor: pointer;
        text-decoration: none;
        text-transform: uppercase;
      }
      .deck-btn:hover {
        border-color: #6BC349;
        color: #6BC349;
      }
      .deck-btn-primary {
        background: #107C10;
        border-color: #6BC349;
        color: #FFFFFF;
      }
      .deck-btn-primary:hover {
        background: #159415;
        color: #FFFFFF;
      }
      .deck-track {
        flex: 1;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 32px;
        padding: 20px calc(50vw - 4.25in);
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
      }
      .page {
        flex: 0 0 8.5in;
        scroll-snap-align: center;
        transform-origin: center center;
        border: 1px solid #262830;
      }
      @media (max-height: 1080px) {
        .page {
          transform: scale(0.84);
          margin: 0 -0.65in;
        }
      }
      @media (max-height: 920px) {
        .page {
          transform: scale(0.74);
          margin: 0 -1.05in;
        }
      }
    }
    @media print {
      .deck-controls {
        display: none !important;
      }
      .deck-track {
        display: block !important;
      }
    }
  </style>
</head>
<body>
  <div class="deck-controls">
    <div style="display:flex; align-items:center; gap:12px;">
      <a href="/" class="deck-btn">← Back to Command Center</a>
      <span class="mono" style="font-size:12px; color:#9CA3AF;">SWIPE OR USE ◀ / ▶ ARROW KEYS TO SCROLL LEFT &amp; RIGHT</span>
    </div>
    <div style="display:flex; align-items:center; gap:8px;">
      <button type="button" class="deck-btn" onclick="goGuidePage(-1)">◀ PREV PAGE</button>
      <span id="deckPageIndicator" class="mono" style="font-size:12px; font-weight:800; color:#6BC349; padding:0 10px;">PAGE 1 / 6</span>
      <button type="button" class="deck-btn" onclick="goGuidePage(1)">NEXT PAGE ▶</button>
      <a href="/downloads/CHIBI_SWOOZ_OreUI_System_Spec.pdf#view=Fit&amp;pagemode=none" download="CHIBI_SWOOZ_OreUI_System_Spec.pdf" class="deck-btn deck-btn-primary">⬇ DOWNLOAD PDF</a>
    </div>
  </div>
  <div class="deck-track" id="guideDeckTrack">

  <!-- =====================================================================
       PAGE 1: OVERVIEW — WHAT IS THE ULTIMATE BACKPACKER CHALLENGE?
       ===================================================================== -->
  ${pageWrap(1, TOTAL_PAGES, 'OVERVIEW & CHALLENGE RULES', `
    <div>
      <div class="kicker">DESIGNED BY CHIBIZANIMUS · BUILT FOR THE CHiBi~ZONE REALM</div>
      <h1 class="title-xl">THE ULTIMATE BACKPACKER CHALLENGE</h1>
      <p class="subtitle">
        A 5-Level Minecraft survival challenge for all 6 members of the CHiBi~Zone Realm. Pick one food item, lock in your <strong>Character Ration Oath</strong>, and fill 5 different storage containers with full stacks of 64 to earn <strong>1,000 Gamerscore (1000G)</strong> and the <strong>ULTIMATE BACKPACKER</strong> title!
      </p>
    </div>

    <div class="asset-showcase" style="height: 150px; border-color: #F59E0B;">
      <img src="${assets.grandMaster}" alt="Ultimate Backpacker 5/5 Banner"/>
    </div>

    <!-- 3 Simple Rules -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
      <div class="card accent-green-left">
        <div class="kicker">RULE 1 · PICK YOUR FOOD</div>
        <div style="font-size: 15px; font-weight: 800; color: #FFF; margin-top: 4px;">1 Ration Oath Per Player</div>
        <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 6px;">
          Choose one tracked food ration (like Spider Eyes, Golden Carrots, or Cooked Steak). Once you start filling containers, your food choice is locked until you finish all 5 levels.
        </p>
      </div>
      <div class="card accent-gold-left">
        <div class="kicker accent-gold">RULE 2 · FULL 64x STACKS</div>
        <div style="font-size: 15px; font-weight: 800; color: #FFF; margin-top: 4px;">Every Slot Must Hit 64</div>
        <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 6px;">
          A slot only counts when it holds a full stack of <strong>64</strong> of your bound food item. Across all 5 levels, you will store <strong>148 full stacks (9,472 total items)</strong>.
        </p>
      </div>
      <div class="card accent-green-left">
        <div class="kicker">RULE 3 · AUTOMATIC SYNC</div>
        <div style="font-size: 15px; font-weight: 800; color: #FFF; margin-top: 4px;">Verified In Minecraft</div>
        <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 6px;">
          The website slots are read-only so nobody can click to fake progress. Simply open your container in Minecraft and the Realm Add-On verifies your stacks automatically!
        </p>
      </div>
    </div>

    <!-- Summary Table of the 5 Levels -->
    <div class="card" style="padding: 14px 16px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <span class="kicker">THE 5 STORAGE LEVELS AT A GLANCE</span>
        <span class="mono" style="font-size: 12px; color: #FBBF24; font-weight: 700;">148 STACKS · 9,472 ITEMS · 1,000G</span>
      </div>
      <table class="clean-table">
        <thead>
          <tr>
            <th>Level</th>
            <th>Container Type</th>
            <th>Required Full Stacks</th>
            <th>Total Food Items</th>
            <th>Gamerscore</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong class="accent-green">Level 1</strong></td>
            <td><strong>Barrel</strong> (Compact Wall Storage)</td>
            <td class="mono">27 Slots × 64</td>
            <td class="mono">1,728 Items</td>
            <td class="mono accent-green" style="font-weight:800;">+150G</td>
          </tr>
          <tr>
            <td><strong class="accent-gold">Level 2</strong></td>
            <td><strong>Double Chest</strong> (Bulk Depot)</td>
            <td class="mono">54 Slots × 64</td>
            <td class="mono">3,456 Items</td>
            <td class="mono accent-gold" style="font-weight:800;">+250G</td>
          </tr>
          <tr>
            <td><strong class="accent-green">Level 3</strong></td>
            <td><strong>Ender Chest</strong> (Cross-Dimensional Vault)</td>
            <td class="mono">27 Slots × 64</td>
            <td class="mono">1,728 Items</td>
            <td class="mono accent-green" style="font-weight:800;">+200G</td>
          </tr>
          <tr>
            <td><strong class="accent-green">Level 4</strong></td>
            <td><strong>Shulker Box</strong> (Portable End Storage)</td>
            <td class="mono">27 Slots × 64</td>
            <td class="mono">1,728 Items</td>
            <td class="mono accent-green" style="font-weight:800;">+200G</td>
          </tr>
          <tr>
            <td><strong class="accent-red">Level 5</strong></td>
            <td><strong>Hopper Pipeline</strong> (Automated Flow)</td>
            <td class="mono">13 Stacks / Items</td>
            <td class="mono">832 Items</td>
            <td class="mono accent-red" style="font-weight:800;">+200G</td>
          </tr>
          <tr>
            <td colspan="2" style="background:#181B22;"><strong class="accent-gold">GRAND MASTER TOTAL (5 OF 5)</strong></td>
            <td class="mono" style="background:#181B22; font-weight:800;">148 Full Stacks</td>
            <td class="mono" style="background:#181B22; font-weight:800;">9,472 Food Items</td>
            <td class="mono accent-gold" style="background:#181B22; font-weight:900; font-size:14px;">1,000G</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Official 6-Player Roster Strip -->
    <div class="card-dark" style="display:flex; align-items:center; justify-content:space-between; padding: 12px 16px;">
      <div>
        <div class="kicker">OFFICIAL CHiBi~ZONE REALM ROSTER (6 PLAYERS)</div>
        <div style="font-size: 12.5px; color: #D1D5DB; margin-top: 3px;">
          <strong>Operators:</strong> DOMSWOOZ &amp; ChibiZANIMUS &nbsp;·&nbsp; <strong>Members:</strong> BruthaManD, JacobParties, SallyManDuur, GoodScroll6570
        </div>
      </div>
      <span class="mono accent-green" style="font-size:12px; font-weight:800;">LIVE AT: chibi-zone-realm-board.vercel.app</span>
    </div>
  `)}

  <!-- =====================================================================
       PAGE 2: CHARACTER RATION OATH & THE 6 REALM MEMBERS
       ===================================================================== -->
  ${pageWrap(2, TOTAL_PAGES, 'STEP 1 · CHARACTER RATION OATH', `
    <div>
      <div class="kicker">ENDURANCE OATH PROTOCOL · LOCKED UNTIL 5/5 COMPLETION</div>
      <h2 class="title-lg">CHARACTER RATION OATH &amp; WAX SEALS</h2>
      <p class="subtitle">
        Before starting Level 1, each player binds themselves to a signature food ration. While you are working through Levels 1–5, your oath is sealed with a crimson padlock. Once all 9,472 items are verified, the wax seal shatters!
      </p>
    </div>

    <!-- Side by Side Wax Seals -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
      <div class="card accent-red-left" style="display:flex; align-items:center; gap: 16px;">
        <div class="asset-showcase" style="width: 145px; height: 145px; flex-shrink:0;">
          <img src="${assets.sealLocked}" alt="Bound Oath Locked Seal"/>
        </div>
        <div>
          <div class="kicker accent-red">STATE A · BOUND OATH</div>
          <div style="font-size: 17px; font-weight: 800; color: #FFF; margin-top: 3px;">Locked Until 5/5</div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 6px;">
            Active while you have 0 to 4 levels done. The heavy iron padlock and crimson wax seal prevent switching to an easier food item mid-challenge.
          </p>
        </div>
      </div>

      <div class="card accent-green-left" style="display:flex; align-items:center; gap: 16px;">
        <div class="asset-showcase" style="width: 145px; height: 145px; flex-shrink:0;">
          <img src="${assets.sealBroken}" alt="Ration Unlocked Broken Seal"/>
        </div>
        <div>
          <div class="kicker">STATE B · RATION UNLOCKED</div>
          <div style="font-size: 17px; font-weight: 800; color: #FFF; margin-top: 3px;">Oath Broken (5/5)</div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 6px;">
            Unlocks automatically when all 5 levels (9,472 food items) are complete. The gold shackle pops open and the crimson seal shatters into emerald &amp; gold.
          </p>
        </div>
      </div>
    </div>

    <!-- 6 Realm Member Rations Table -->
    <div class="card">
      <div class="kicker" style="margin-bottom: 10px;">CHiBi~ZONE REALM MEMBERS &amp; SIGNATURE RATION OATHS</div>
      <table class="clean-table">
        <thead>
          <tr>
            <th>Player</th>
            <th>Realm Role</th>
            <th>Bound Ration Oath</th>
            <th>Minecraft Item ID</th>
            <th>5-Level Quota</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarDom}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>DOMSWOOZ</strong>
              </div>
            </td>
            <td><span class="accent-green" style="font-weight:700;">Founder Operator</span></td>
            <td><strong>Spider Eyes</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:spider_eye</td>
            <td class="mono">9,472 Items</td>
          </tr>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarChibi}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>ChibiZANIMUS</strong>
              </div>
            </td>
            <td><span class="accent-green" style="font-weight:700;">Founder Operator</span></td>
            <td><strong>Enchanted G-Apple</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:enchanted_golden_apple</td>
            <td class="mono">9,472 Items</td>
          </tr>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarBruth}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>BruthaManD</strong>
              </div>
            </td>
            <td>Realm Member</td>
            <td><strong>Cooked Steak</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:cooked_beef</td>
            <td class="mono">9,472 Items</td>
          </tr>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarJacob}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>JacobParties</strong>
              </div>
            </td>
            <td>Realm Member</td>
            <td><strong>Golden Carrots</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:golden_carrot</td>
            <td class="mono">9,472 Items</td>
          </tr>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarSally}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>SallyManDuur</strong>
              </div>
            </td>
            <td>Realm Member</td>
            <td><strong>Cooked Salmon</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:cooked_salmon</td>
            <td class="mono">9,472 Items</td>
          </tr>
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:8px;">
                <img src="${assets.avatarGood}" style="width:22px; height:22px; image-rendering:pixelated;"/>
                <strong>GoodScroll6570</strong>
              </div>
            </td>
            <td>Realm Member</td>
            <td><strong>Baked Potatoes</strong></td>
            <td class="mono" style="color:#9CA3AF;">minecraft:baked_potato</td>
            <td class="mono">9,472 Items</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card-dark accent-gold-left">
      <div class="kicker accent-gold">HOW THE ADD-ON DETECTS YOUR FOOD</div>
      <p style="font-size: 12.5px; color: #D1D5DB; line-height: 1.5; margin-top: 4px;">
        All 8 supported foods (Spider Eyes, Sweet Berries, Golden Carrots, Cooked Salmon, Enchanted Golden Apples, Golden Apples, Cooked Steak, and Baked Potatoes) are pre-registered in the Behavior Pack. The moment you inspect a container holding your food, it counts only the slots filled to <strong>64</strong> of your bound ration.
      </p>
    </div>
  `)}

  <!-- =====================================================================
       PAGE 3: THE 5 STORAGE TIER MEDALLIONS (1,000G BREAKDOWN)
       ===================================================================== -->
  ${pageWrap(3, TOTAL_PAGES, 'STEP 2 · THE 5 STORAGE TIER MEDALLIONS', `
    <div>
      <div class="kicker">HEXAGONAL LEVEL MEDALLIONS · 1,000 GAMERSCORE TOTAL</div>
      <h2 class="title-lg">LEVELS 1 THROUGH 5 — CONTAINER BREAKDOWN</h2>
      <p class="subtitle">
        Each storage tier awards its own custom hexagonal medallion both on the web leaderboard and inside the right-hand socket of the in-game Minecraft achievement popup banner.
      </p>
    </div>

    <!-- 5 Medallion Rows -->
    <div style="display: flex; flex-direction: column; gap: 11px;">

      <div class="card accent-green-left" style="display:flex; align-items:center; gap: 16px; padding: 11px 16px;">
        <div class="asset-showcase" style="width: 102px; height: 102px; flex-shrink:0;">
          <img src="${assets.medal1}" alt="Level 1 Barrel Medallion"/>
        </div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size: 16px; font-weight: 800; color: #FFF;">LEVEL 1: BARRELS</span>
            <span class="mono accent-green" style="font-size: 14px; font-weight: 900;">27 SLOTS · 1,728 ITEMS · +150G</span>
          </div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 4px;">
            <strong>How to Complete:</strong> Fill all 27 slots of any single Barrel with 64x stacks of your oath food and open the Barrel. Barrels open even with a solid block directly above them, making them ideal for compact wall vaults.
          </p>
        </div>
      </div>

      <div class="card accent-gold-left" style="display:flex; align-items:center; gap: 16px; padding: 11px 16px;">
        <div class="asset-showcase" style="width: 102px; height: 102px; flex-shrink:0;">
          <img src="${assets.medal2}" alt="Level 2 Double Chest Medallion"/>
        </div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size: 16px; font-weight: 800; color: #FFF;">LEVEL 2: DOUBLE CHESTS</span>
            <span class="mono accent-gold" style="font-size: 14px; font-weight: 900;">54 SLOTS · 3,456 ITEMS · +250G</span>
          </div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 4px;">
            <strong>How to Complete:</strong> Place two chests side-by-side to form a 54-slot Double Chest, fill all 54 slots with full 64x stacks (3,456 total food items), and open it. Worth the largest single Gamerscore reward (+250G).
          </p>
        </div>
      </div>

      <div class="card accent-green-left" style="display:flex; align-items:center; gap: 16px; padding: 11px 16px;">
        <div class="asset-showcase" style="width: 102px; height: 102px; flex-shrink:0;">
          <img src="${assets.medal3}" alt="Level 3 Ender Chest Medallion"/>
        </div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size: 16px; font-weight: 800; color: #FFF;">LEVEL 3: ENDER CHEST</span>
            <span class="mono accent-green" style="font-size: 14px; font-weight: 900;">27 SLOTS · 1,728 ITEMS · +200G</span>
          </div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 4px;">
            <strong>How to Complete:</strong> Fill all 27 slots of your personal Ender Chest with 64x stacks of your oath food and right-click/interact with any Ender Chest block. The Behavior Pack reads your personal cross-dimensional Ender inventory directly.
          </p>
        </div>
      </div>

      <div class="card accent-green-left" style="display:flex; align-items:center; gap: 16px; padding: 11px 16px;">
        <div class="asset-showcase" style="width: 102px; height: 102px; flex-shrink:0;">
          <img src="${assets.medal4}" alt="Level 4 Shulker Box Medallion"/>
        </div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size: 16px; font-weight: 800; color: #FFF;">LEVEL 4: SHULKER BOXES</span>
            <span class="mono accent-green" style="font-size: 14px; font-weight: 900;">27 SLOTS · 1,728 ITEMS · +200G</span>
          </div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 4px;">
            <strong>How to Complete:</strong> Place a Shulker Box (any color), fill all 27 slots with full 64x stacks of your oath food (1,728 items), and open it. Shulker Boxes keep their items when broken so you can carry all 1,728 rations in one slot!
          </p>
        </div>
      </div>

      <div class="card accent-red-left" style="display:flex; align-items:center; gap: 16px; padding: 11px 16px;">
        <div class="asset-showcase" style="width: 102px; height: 102px; flex-shrink:0;">
          <img src="${assets.medal5}" alt="Level 5 Hopper Medallion"/>
        </div>
        <div style="flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size: 16px; font-weight: 800; color: #FFF;">LEVEL 5: HOPPERS &amp; DROPPERS</span>
            <span class="mono accent-red" style="font-size: 14px; font-weight: 900;">13 STACKS · 832 ITEMS · +200G</span>
          </div>
          <p style="font-size: 12px; color: #D1D5DB; line-height: 1.45; margin-top: 4px;">
            <strong>How to Complete:</strong> Move your oath food through an automated Hopper or Dropper pipeline and inspect the Hopper while items flow through. Completing Level 5 after Levels 1–4 triggers the <strong>ULTIMATE BACKPACKER (5/5)</strong> finale!
          </p>
        </div>
      </div>

    </div>
  `)}

  <!-- =====================================================================
       PAGE 4: READING THE PROGRESS BARS & REDSTONE COMPARATOR GAUGE
       ===================================================================== -->
  ${pageWrap(4, TOTAL_PAGES, 'STEP 3 · HARDWARE METERS & REDSTONE GAUGE', `
    <div>
      <div class="kicker">580PX FLUSH HARDWARE TELEMETRY STACK</div>
      <h2 class="title-lg">HOW TO READ THE PROGRESS BARS &amp; COMPARATOR GAUGE</h2>
      <p class="subtitle">
        On the website's <strong>BACKPACKER</strong> tab, three custom hardware meters sit stacked above the 9-column inventory grid. Each meter updates automatically from your in-game container inspections.
      </p>
    </div>

    <!-- Meter 1: 27-Slot -->
    <div class="card accent-green-left" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:15px; font-weight:800; color:#FFF;">1. 27-SLOT CONTAINER PROGRESS BAR (BARRELS, ENDER CHEST, SHULKER BOX)</span>
        <span class="mono accent-green" style="font-size:12px; font-weight:700;">1 CELL = 1 FULL 64x STACK</span>
      </div>
      <div class="asset-showcase" style="height: 92px;">
        <img src="${assets.bar27}" alt="27-Slot Progress Bar"/>
      </div>
      <p style="font-size:12px; color:#D1D5DB; line-height:1.45;">
        Contains <strong>27 individual cells</strong> matching the 27 slots of a Barrel, Ender Chest, or Shulker Box. The white-capped cell marks your newest synced stack, while tick marks at <strong>09</strong>, <strong>18</strong>, and <strong>27</strong> mark each completed 9-slot row.
      </p>
    </div>

    <!-- Meter 2: 54-Slot -->
    <div class="card accent-gold-left" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:15px; font-weight:800; color:#FFF;">2. 54-SLOT DOUBLE CHEST PROGRESS BAR (2 × 27 DUAL-CHANNEL MATRIX)</span>
        <span class="mono accent-gold" style="font-size:12px; font-weight:700;">54 CELLS = 3,456 ITEMS</span>
      </div>
      <div class="asset-showcase" style="height: 125px;">
        <img src="${assets.bar54}" alt="54-Slot Double Chest Progress Bar"/>
      </div>
      <p style="font-size:12px; color:#D1D5DB; line-height:1.45;">
        Appears automatically when you select <strong>Level 2: Double Chests</strong>. The top track (<strong>CH-A</strong>) tracks slots 1–27 (upper chest) and the bottom track (<strong>CH-B</strong>) tracks slots 28–54 (lower chest) with benchmark ticks at <strong>36</strong>, <strong>45</strong>, and <strong>54</strong>.
      </p>
    </div>

    <!-- Meter 3: Redstone Comparator Gauge -->
    <div class="card accent-red-left" style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:15px; font-weight:800; color:#FFF;">3. 15-LAMP REDSTONE COMPARATOR SIGNAL GAUGE (00 TO 15 OVERDRIVE)</span>
        <span class="mono accent-red" style="font-size:12px; font-weight:700;">MINECRAFT REDSTONE MATH</span>
      </div>
      <div class="asset-showcase" style="height: 98px;">
        <img src="${assets.comparator}" alt="Redstone Comparator Signal Gauge"/>
      </div>
      <p style="font-size:12px; color:#D1D5DB; line-height:1.45;">
        Mirrors how a real Minecraft Redstone Comparator measures a container's fullness from <strong>0 to 15</strong>:
        <code class="mono" style="color:#FBBF24;">Signal = 1 + floor((FilledSlots / TotalSlots) × 14)</code>.
        Lamps <strong>01–14</strong> glow crimson redstone, and Lamp <strong>15</strong> turns <strong>Mojang Emerald Green</strong> when the container is 100% full!
      </p>
    </div>
  `)}

  <!-- =====================================================================
       PAGE 5: IN-GAME POPUP BANNERS & HOW SOLO / OFFLINE SYNC WORKS
       ===================================================================== -->
  ${pageWrap(5, TOTAL_PAGES, 'STEP 4 · IN-GAME POPUPS & AUTOMATIC SYNC', `
    <div>
      <div class="kicker">REAL-TIME BEDROCK HUD POPUPS &amp; 24/7 REALM SYNC</div>
      <h2 class="title-lg">WHAT HAPPENS IN MINECRAFT WHEN YOU FILL A CONTAINER</h2>
      <p class="subtitle">
        Because the Behavior Pack and Resource Pack are attached directly to the CHiBi~Zone Realm, every player on PC, Xbox, PlayStation, Switch, or Mobile gets custom achievement popups 24/7—even when the Realm Owner is offline.
      </p>
    </div>

    <!-- Rare Toast Banner Showcase -->
    <div class="card accent-green-left" style="display:flex; flex-direction:column; gap:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:15px; font-weight:800; color:#FFF;">IN-GAME RARE ACHIEVEMENT TOAST BANNER + SPINNING DIAMOND EMBLEM</span>
        <span class="mono accent-green" style="font-size:12px; font-weight:700;">640×128 HUD OVERLAY</span>
      </div>
      <div style="display:flex; gap:14px; align-items:center;">
        <div class="asset-showcase" style="flex:1; height: 130px;">
          <img src="${assets.rareToast}" alt="Rare Achievement Toast Frame"/>
        </div>
        <div class="asset-showcase" style="width: 130px; height: 130px; flex-shrink:0;">
          <img src="${assets.diamondSvg}" alt="Spinning Diamond Emblem" style="width:96px; height:96px;"/>
        </div>
      </div>
      <p style="font-size:12px; color:#D1D5DB; line-height:1.45;">
        When you complete any tier in-game, this banner drops down from the top of your Minecraft screen with the spinning 8-frame diamond emblem in the left socket, the matching Level 1–5 hexagonal medallion on the right, and a level-up chime.
      </p>
    </div>

    <!-- What Prints in Your Chat Box -->
    <div class="card-dark accent-green-left">
      <div class="kicker">WHAT PRINTS IN YOUR IN-GAME MINECRAFT CHAT WINDOW (WHERE YOU TYPE /)</div>
      <div class="mono" style="background:#060709; border:1px solid #262830; padding:12px 14px; margin-top:8px; font-size:12.5px; line-height:1.6;">
        <div style="color:#6BC349; font-weight:700;">▌ ULTIMATE BACKPACKER  ✔ TIER I COMPLETE (+150G)</div>
        <div style="color:#F3F4F6;">▌ Level 1: Barrels: 27/27 stacks (1,728 / 1,728 Spider Eyes)</div>
        <div style="color:#FBBF24;">▌ Web Sync Code: <span style="color:#FFFFFF; font-weight:700;">BP1-DOMSWOOZ-27-spider_eye-8F3K9A</span></div>
      </div>
    </div>

    <!-- How Your Progress Reaches the Website (Even When DOMSWOOZ is Offline!) -->
    <div class="card">
      <div class="kicker" style="margin-bottom:10px;">HOW YOUR IN-GAME PROGRESS REACHES THE WEBSITE (3 AUTOMATIC &amp; SOLO BRIDGES)</div>
      <div style="display:flex; flex-direction:column; gap:10px; font-size:12.5px; line-height:1.45;">
        <div style="padding:10px 12px; background:#0E1015; border-left:4px solid #6BC349;">
          <span class="step-badge">1. LIVE PC AUTO-SYNC</span>
          <strong>When an Operator is online on PC:</strong> Your container inspection syncs to the website automatically within 2 seconds—no codes needed.
        </div>
        <div style="padding:10px 12px; background:#0E1015; border-left:4px solid #F59E0B;">
          <span class="step-badge" style="background:#B45309; border-color:#FBBF24;">2. WORLD LEDGER CATCH-UP</span>
          <strong>When a member plays solo while Operators are offline:</strong> The Behavior Pack saves every member's completions into the Realm World's permanent ledger (<code class="mono">cz_world_ledger_v5</code>). The next time an Operator logs into the Realm, everyone's overnight progress automatically syncs to the website!
        </div>
        <div style="padding:10px 12px; background:#0E1015; border-left:4px solid #6BC349;">
          <span class="step-badge">3. INSTANT CHAT CODE</span>
          <strong>Want instant credit while playing solo on Xbox/Mobile?</strong> Open your Minecraft chat window (where you type <code class="mono">/</code>) and type the <code class="mono" style="color:#6BC349;">BP1-...</code> code from line 3 into the <strong>In-Game Achievement Sync</strong> box on the website.
        </div>
      </div>
    </div>
  `)}

  <!-- =====================================================================
       PAGE 6: QUICK-START SETUP & OPERATOR CHECKLIST
       ===================================================================== -->
  ${pageWrap(6, TOTAL_PAGES, 'STEP 5 · QUICK-START & OPERATOR GUIDE', `
    <div>
      <div class="kicker">HOST-ONLY INSTALL · ZERO DOWNLOADS REQUIRED FOR CONSOLE/MOBILE MEMBERS</div>
      <h2 class="title-lg">QUICK-START SETUP &amp; REALM OPERATOR GUIDE</h2>
      <p class="subtitle">
        Only the Realm Owner needs to attach the Add-On to the CHiBi~Zone Realm world. Everyone else who joins from Xbox, PlayStation, Switch, Mobile, or PC gets the full system automatically upon joining.
      </p>
    </div>

    <!-- 2-Column Checklist: For Players vs For Realm Operators -->
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 14px;">
      <div class="card accent-green-left" style="display:flex; flex-direction:column; gap:8px; padding:12px 15px;">
        <div class="kicker">FOR ALL 6 REALM PLAYERS</div>
        <div style="font-size:15px; font-weight:800; color:#FFF;">How to Play &amp; Track Progress</div>
        <ol style="padding-left:18px; font-size:12px; color:#D1D5DB; line-height:1.5; display:flex; flex-direction:column; gap:4px;">
          <li>Open <strong>chibi-zone-realm-board.vercel.app</strong> and select your Gamertag.</li>
          <li>Go to the <strong>BACKPACKER</strong> tab to view your bound food ration and current 0/5 tier progress.</li>
          <li>In Minecraft on the Realm, fill a <strong>Barrel (27)</strong>, <strong>Double Chest (54)</strong>, <strong>Ender Chest (27)</strong>, <strong>Shulker Box (27)</strong>, or <strong>Hopper (13)</strong> with full 64x stacks of your oath food.</li>
          <li>Open/interact with that container in-game to trigger the achievement banner and sync your slots!</li>
        </ol>
      </div>

      <div class="card accent-gold-left" style="display:flex; flex-direction:column; gap:8px; padding:12px 15px;">
        <div class="kicker accent-gold">FOR REALM OPERATORS (DOMSWOOZ &amp; CHIBI)</div>
        <div style="font-size:15px; font-weight:800; color:#FFF;">Attaching the Add-On to the Realm</div>
        <ol style="padding-left:18px; font-size:12px; color:#D1D5DB; line-height:1.5; display:flex; flex-direction:column; gap:4px;">
          <li>Sign in as <strong>DOMSWOOZ</strong> or <strong>ChibiZANIMUS</strong> on the website to unlock the hidden <strong>OPs ONLY</strong> tab.</li>
          <li>Click <strong>Download .MCADDON Suite (BP + RP)</strong> and double-click the file to import both packs into Minecraft Bedrock.</li>
          <li>In Minecraft → <strong>CHiBi~Zone Realm Settings (Pencil Icon) → Edit World</strong>: activate <strong>CHIBI~Zone: Ultimate Backpacker</strong> under both <strong>Behavior Packs</strong> and <strong>Resource Packs</strong>.</li>
        </ol>
      </div>
    </div>

    <!-- Testing Commands Reference -->
    <div class="card" style="padding:12px 15px;">
      <div class="kicker" style="margin-bottom:5px;">IN-GAME OPERATOR TEST COMMANDS (PREVIEW ANY POPUP BANNER INSTANTLY)</div>
      <p style="font-size:11.5px; color:#D1D5DB; margin-bottom:8px;">
        Want to preview the custom HUD achievement banners in Minecraft without waiting to fill a chest? Type any of these standard <code class="mono">/title</code> commands in chat as an Operator:
      </p>
      <table class="clean-table">
        <thead>
          <tr>
            <th style="padding:7px 10px;">Banner to Preview</th>
            <th style="padding:7px 10px;">Minecraft Chat Command (<code class="mono">/title</code>)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:7px 10px;"><strong>Level 1: Barrel (+150G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#6BC349;">/title @s title SWOOZ_ACH|T1|BARREL VAULT COMPLETE</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;"><strong>Level 2: Double Chest (+250G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#FBBF24;">/title @s title SWOOZ_ACH|T2|DOUBLE CHEST DEPOT</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;"><strong>Level 3: Ender Chest (+200G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#6BC349;">/title @s title SWOOZ_ACH|T3|ENDER CHEST NEXUS</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;"><strong>Level 4: Shulker Box (+200G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#6BC349;">/title @s title SWOOZ_ACH|T4|SHULKER EXPEDITION</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;"><strong>Level 5: Hopper (+200G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#F87171;">/title @s title SWOOZ_ACH|T5|HOPPER PIPELINE ONLINE</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;"><strong>5/5 Grand Master (1000G)</strong></td>
            <td class="mono" style="padding:7px 10px; font-size:11.5px; color:#FBBF24;">/title @s title SWOOZ_ACH|5OF5|ULTIMATE BACKPACKER</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Final Grand Master Banner Footer -->
    <div class="asset-showcase" style="height: 156px; border-color: #6BC349; padding: 10px;">
      <img src="${assets.grandMaster}" alt="Ultimate Backpacker 5/5 Grand Master Banner"/>
    </div>
  `)}
  </div>
  <script>
    (function() {
      var track = document.getElementById('guideDeckTrack');
      var indicator = document.getElementById('deckPageIndicator');
      var pages = document.querySelectorAll('.page');
      var currentIdx = 0;

      window.goGuidePage = function(delta) {
        currentIdx = Math.max(0, Math.min(pages.length - 1, currentIdx + delta));
        pages[currentIdx].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        if (indicator) indicator.textContent = 'PAGE ' + (currentIdx + 1) + ' / ' + pages.length;
      };

      if (track) {
        // Convert vertical mouse-wheel scrolling into horizontal left/right scrolling!
        track.addEventListener('wheel', function(e) {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            e.preventDefault();
            track.scrollBy({ left: e.deltaY * 1.35, behavior: 'auto' });
          }
        }, { passive: false });

        track.addEventListener('scroll', function() {
          var center = track.scrollLeft + track.clientWidth / 2;
          var best = 0;
          var bestDist = Infinity;
          for (var i = 0; i < pages.length; i++) {
            var pCenter = pages[i].offsetLeft + pages[i].offsetWidth / 2;
            var d = Math.abs(center - pCenter);
            if (d < bestDist) { bestDist = d; best = i; }
          }
          currentIdx = best;
          if (indicator) indicator.textContent = 'PAGE ' + (currentIdx + 1) + ' / ' + pages.length;
        });
      }

      window.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); window.goGuidePage(1); }
        if (e.key === 'ArrowLeft'  || e.key === 'PageUp')   { e.preventDefault(); window.goGuidePage(-1); }
      });
    })();
  </script>
</body>
</html>`;

  const htmlPath = path.join(STAGE, 'spec.html');
  await fs.writeFile(htmlPath, html, 'utf8');
  await fs.copyFile(htmlPath, path.join(ROOT, 'downloads/CHIBI_SWOOZ_OreUI_System_Guide.html'));

  const outPdfRoot = path.join(ROOT, 'CHIBI_SWOOZ_OreUI_System_Spec.pdf');
  const outPdfDl = path.join(ROOT, 'downloads/CHIBI_SWOOZ_OreUI_System_Spec.pdf');
  await fs.rm(outPdfRoot, { force: true });
  await fs.rm(outPdfDl, { force: true });

  const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

  execSync(
    `"${chromeExe}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${outPdfRoot}" "${fileUrl}"`
  );

  // Inject /PageLayout /SinglePage into the PDF Catalog dictionary so PDF readers use page-by-page (left/right) navigation instead of continuous vertical scrolling
  const rawPdf = await fs.readFile(outPdfRoot, 'latin1');
  const patchedPdf = rawPdf.replace('/Type /Catalog', '/Type /Catalog /PageLayout /SinglePage');
  await fs.writeFile(outPdfRoot, patchedPdf, 'latin1');
  await fs.copyFile(outPdfRoot, outPdfDl);

  console.log('Successfully generated horizontal-scroll HTML Guide & SinglePage-layout CHIBI_SWOOZ_OreUI_System_Spec.pdf!');
}

buildPdf().catch(err => {
  console.error(err);
  process.exit(1);
});
