import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT_DIR = 'C:/Users/souls/.gemini/antigravity/scratch/chibi-realm-board';
const SRC_DIR = path.join(ROOT_DIR, 'assets');
const WEB_OUT = path.join(ROOT_DIR, 'dist/web-png-2x');
const MC_OUT = path.join(ROOT_DIR, 'resource_pack/chibi_ultimate_backpacker_rp/textures/ui/swooz');
const MC_ROOT_UI = path.join(ROOT_DIR, 'resource_pack/chibi_ultimate_backpacker_rp/textures/ui');
const CHROME_EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const ASSETS = [
  { file: 'ach-banner-xbox-rare-frame-v2-voxel.svg', alias: 'ach-banner-xbox-rare-frame.svg', out: 'ach_banner_xbox_rare_frame.png', w: 640, h: 128 },
  { file: 'ach-diamond-emblem-unlock.svg', out: 'ach_diamond_emblem_unlock.png', w: 72, h: 72 },
  { file: 'ach-grand-master-banner-5of5.svg', out: 'ach_grand_master_banner_5of5.png', w: 720, h: 160 },
  { file: 'ach-progressbar-frame-27slot.svg', out: 'ach_progressbar_frame_27slot.png', w: 580, h: 52 },
  { file: 'ach-progressbar-frame-54slot.svg', out: 'ach_progressbar_frame_54slot.png', w: 580, h: 76 },
  { file: 'ach-redstone-comparator-gauge.svg', out: 'ach_redstone_comparator_gauge.png', w: 580, h: 56 },
  { file: 'ach-medal-tier1-barrel.svg', out: 'ach_medal_tier1_barrel.png', w: 128, h: 128 },
  { file: 'ach-medal-tier2-doublechest.svg', out: 'ach_medal_tier2_doublechest.png', w: 128, h: 128 },
  { file: 'ach-medal-tier3-ender.svg', out: 'ach_medal_tier3_ender.png', w: 128, h: 128 },
  { file: 'ach-medal-tier4-shulker.svg', out: 'ach_medal_tier4_shulker.png', w: 128, h: 128 },
  { file: 'ach-medal-tier5-hopper.svg', out: 'ach_medal_tier5_hopper.png', w: 128, h: 128 },
  { file: 'ach-oath-wax-seal-locked.svg', out: 'ach_oath_wax_seal_locked.png', w: 160, h: 160 },
  { file: 'ach-oath-wax-seal-broken.svg', out: 'ach_oath_wax_seal_broken.png', w: 160, h: 160 },
  { file: 'chibi-zone-wordmark.svg', out: 'chibi_zone_wordmark.png', w: 380, h: 80 },
];

async function renderSvgWithChrome(svgMarkup, width, height, outPath) {
  const tmpHtml = path.join(WEB_OUT, `_tmp_${path.basename(outPath)}.html`);
  const html = `<!DOCTYPE html>
<html>
<head>
<style>
  @font-face {
    font-family: 'MinecraftTen';
    src: url('file:///${SRC_DIR.replace(/\\/g, '/')}/minecraft-ten.ttf') format('truetype');
  }
  @font-face {
    font-family: 'Mojangles';
    src: url('file:///${SRC_DIR.replace(/\\/g, '/')}/mojangles.ttf') format('truetype');
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: ${width}px; height: ${height}px; background: #0A0A0C; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  svg { width: ${width}px; height: ${height}px; display: block; image-rendering: pixelated; }
</style>
</head>
<body>${svgMarkup}</body>
</html>`;
  await fs.writeFile(tmpHtml, html, 'utf8');
  await execFileAsync(CHROME_EXE, [
    '--headless',
    '--disable-gpu',
    `--window-size=${width},${height}`,
    `--screenshot=${outPath}`,
    `file:///${tmpHtml.replace(/\\/g, '/')}`
  ]);
  await fs.unlink(tmpHtml).catch(() => {});
}

async function build() {
  await fs.mkdir(WEB_OUT, { recursive: true });
  await fs.mkdir(MC_OUT, { recursive: true });
  await fs.mkdir(MC_ROOT_UI, { recursive: true });

  // Ensure ach-banner-xbox-rare-frame.svg alias always matches v2-voxel
  await fs.copyFile(
    path.join(SRC_DIR, 'ach-banner-xbox-rare-frame-v2-voxel.svg'),
    path.join(SRC_DIR, 'ach-banner-xbox-rare-frame.svg')
  );

  // 1. Rasterize Standard Assets (1x Bedrock in textures/ui/swooz/ + 2x Web Retina in dist/web-png-2x/)
  for (const asset of ASSETS) {
    const svgRaw = await fs.readFile(path.join(SRC_DIR, asset.file), 'utf8');
    const mcPath = path.join(MC_OUT, asset.out);
    const mcRootPath = path.join(MC_ROOT_UI, asset.out);
    const web2xPath = path.join(WEB_OUT, asset.out.replace('.png', '@2x.png'));

    await renderSvgWithChrome(svgRaw, asset.w, asset.h, mcPath);
    await fs.copyFile(mcPath, mcRootPath);
    await renderSvgWithChrome(svgRaw, asset.w * 2, asset.h * 2, web2xPath);
  }

  // 2. Build 8-Frame Spinning Flipbook Strip for Asset #2 (72x576)
  const emblemRaw = await fs.readFile(path.join(SRC_DIR, 'ach-diamond-emblem-unlock.svg'), 'utf8');
  const frameBlocks = [];
  for (let i = 0; i < 8; i++) {
    const angle = i * 45;
    const frameSvg = emblemRaw
      .replace(/<style>[\s\S]*?<\/style>/, '')
      .replace(/transform="rotate\([^"]*\)"/, `transform="rotate(${angle} 36 36)"`);
    frameBlocks.push(`<div style="width:72px;height:72px;overflow:hidden">${frameSvg}</div>`);
  }

  const flipbookHtml = path.join(WEB_OUT, '_tmp_flipbook.html');
  await fs.writeFile(flipbookHtml, `<!DOCTYPE html>
<html>
<head>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: 72px; height: 576px; background: transparent; display: flex; flex-direction: column; overflow: hidden; }
  svg { width: 72px; height: 72px; display: block; }
</style>
</head>
<body>${frameBlocks.join('')}</body>
</html>`, 'utf8');

  const flipbookMcPath = path.join(MC_OUT, 'ach_diamond_emblem_flipbook.png');
  await execFileAsync(CHROME_EXE, [
    '--headless',
    '--disable-gpu',
    '--default-background-color=00000000',
    '--window-size=72,576',
    `--screenshot=${flipbookMcPath}`,
    `file:///${flipbookHtml.replace(/\\/g, '/')}`
  ]);
  await fs.unlink(flipbookHtml).catch(() => {});
  await fs.copyFile(flipbookMcPath, path.join(MC_ROOT_UI, 'ach_diamond_emblem_flipbook.png'));
  await fs.copyFile(flipbookMcPath, path.join(SRC_DIR, 'ach-diamond-emblem-flipbook-8frame.png'));

  // 3. Write Bedrock Nine-Slice Metadata Sidecar for Rare Toast Frame ([120, 32, 16, 16] on [640, 128])
  const nineSliceMeta = {
    nineslice_size: [120, 32, 16, 16],
    base_size: [640, 128],
  };
  await fs.writeFile(
    path.join(MC_OUT, 'ach_banner_xbox_rare_frame.json'),
    JSON.stringify(nineSliceMeta, null, 2)
  );
  await fs.writeFile(
    path.join(MC_ROOT_UI, 'ach_banner_xbox_rare_frame.json'),
    JSON.stringify(nineSliceMeta, null, 2)
  );

  console.log('All 12 assets (1x Bedrock + 2x Web Retina), 8-frame 72x576 flipbook, and nine-slice JSON built.');
}

build();
