// ============================================================================
// CHIBI~ZONE REALM // ULTIMATE BACKPACKER 5-LEVEL ACHIEVEMENT SYSTEM (v3.0)
// Designed by ChibiZANIMUS & DOMSWOOZ
// Mojang Ore UI / Xbox Achievement Grade In-Game HUD & Multi-Frame Animations
// Hybrid Bridge #1 (Local PC ContentLog Auto-Watcher) + Bridge #3 (Signed In-Game Claim Codes)
// Live 20-Tick Active Container Polling (No need to close & re-open containers!)
// ============================================================================
import { world, system } from "@minecraft/server";

// Official Realm Roster & Default Locked Ration Oaths
const DEFAULT_OATHS = {
  "DOMSWOOZ": "spider_eye",
  "ChibiZANIMUS": "dream_apple",
  "BruthaManD": "cooked_beef",
  "JacobParties": "golden_carrot",
  "SallyManDuur": "cooked_salmon",
  "GoodScroll6570": "baked_potato"
};

const TRACKED_FOOD_MAP = {
  "minecraft:spider_eye": { id: "spider_eye", label: "Spider Eyes", oathTitle: "Vampire Ration Oath" },
  "minecraft:sweet_berries": { id: "sweet_berries", label: "Sweet Berries", oathTitle: "Blood Briar Oath" },
  "minecraft:golden_carrot": { id: "golden_carrot", label: "Golden Carrots", oathTitle: "Alchemist Oath" },
  "minecraft:cooked_salmon": { id: "cooked_salmon", label: "Cooked Salmon", oathTitle: "Spear-Hunter Oath" },
  "minecraft:enchanted_golden_apple": { id: "dream_apple", label: "Enchanted Golden Apple", oathTitle: "Founder God-Apple Oath" },
  "minecraft:golden_apple": { id: "golden_apple", label: "Golden Apples", oathTitle: "Gilded Orchard Oath" },
  "minecraft:cooked_beef": { id: "cooked_beef", label: "Cooked Steak", oathTitle: "Iron Butcher Oath" },
  "minecraft:baked_potato": { id: "baked_potato", label: "Baked Potatoes", oathTitle: "Harvest Hearth Oath" },
  "minecraft:bread": { id: "baked_potato", label: "Artisan Bread", oathTitle: "Harvest Hearth Oath" },
  "minecraft:cooked_porkchop": { id: "cooked_beef", label: "Cooked Porkchop", oathTitle: "Iron Butcher Oath" },
  "minecraft:dried_kelp": { id: "cooked_salmon", label: "Dried Kelp", oathTitle: "Trench Diver Oath" }
};

const LEVEL_META = {
  1: { id: 1, tag: "LEVEL 1", name: "BARREL VAULT COMPLETE", subtitle: "27/27 Stacks Synced • +150G Earned", shortName: "Barrels", slots: 27, total: 1728, gamerscore: 150, sound: "random.levelup" },
  2: { id: 2, tag: "LEVEL 2", name: "DOUBLE CHEST DEPOT", subtitle: "54/54 Stacks Synced • +250G Earned", shortName: "Double Chest", slots: 54, total: 3456, gamerscore: 250, sound: "random.levelup" },
  3: { id: 3, tag: "LEVEL 3", name: "ENDER CHEST NEXUS", subtitle: "27/27 Void Stacks Synced • +200G Earned", shortName: "Ender Chest", slots: 27, total: 1728, gamerscore: 200, sound: "beacon.activate" },
  4: { id: 4, tag: "LEVEL 4", name: "SHULKER EXPEDITION", subtitle: "27/27 Shulker Stacks Synced • +200G Earned", shortName: "Shulker Box", slots: 27, total: 1728, gamerscore: 200, sound: "random.levelup" },
  5: { id: 5, tag: "LEVEL 5", name: "HOPPER PIPELINE ONLINE", subtitle: "13-Stack Pipeline Verified • +200G Earned", shortName: "Hopper Pipeline", slots: 13, total: 832, gamerscore: 200, sound: "random.anvil_use" }
};

// Track active actionbar animation loops per player so rapid clicks replace cleanly
const activeHudTimers = new Map();
// Track active block container inspections per player for live 20-tick polling while container UI is open
const activeInspections = new Map();

// Deterministic 32-bit FNV-1a signature matching the CHIBI~Zone Web Command Center
function computeChibiClaimSignature(player, levelId, filledSlots, foodId) {
  const payload = `CHIBI_BP_V4::${String(player).toUpperCase()}::L${levelId}::S${filledSlots}::${String(foodId).toLowerCase()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
}

function generateInGameClaimCode(player, levelId, filledSlots, foodId) {
  const sig = computeChibiClaimSignature(player, levelId, filledSlots, foodId);
  return `BP${levelId}-${player}-${filledSlots}-${foodId}-${sig}`;
}

function getPlayerState(player) {
  let raw = player.getDynamicProperty("cz_backpack_v5");
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {}
  }
  return {
    foodId: DEFAULT_OATHS[player.name] || "spider_eye",
    foodLocked: true,
    levels: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  };
}

// World-Level Realm Ledger: Stores all 6 members' progress on the Realm World itself so that even if a member completes tiers at 3 AM while DOMSWOOZ is offline, the moment any Operator joins the Realm later, the world automatically broadcasts every member's offline progress to Bridge #1!
function getWorldRealmLedger() {
  const raw = world.getDynamicProperty("cz_world_ledger_v5");
  if (raw && typeof raw === "string") {
    try { return JSON.parse(raw); } catch {}
  }
  return {};
}

function saveToWorldRealmLedger(playerName, state) {
  try {
    const ledger = getWorldRealmLedger();
    ledger[playerName] = {
      foodId: state.foodId,
      foodLocked: state.foodLocked,
      levels: state.levels,
      updatedAt: Date.now()
    };
    world.setDynamicProperty("cz_world_ledger_v5", JSON.stringify(ledger));
  } catch {}
}

function broadcastFullWorldLedgerToBridge() {
  try {
    const ledger = getWorldRealmLedger();
    for (const [playerName, entry] of Object.entries(ledger)) {
      if (!entry || !entry.levels) continue;
      for (const lvl of [1, 2, 3, 4, 5]) {
        const filledSlots = entry.levels[lvl] || 0;
        if (filledSlots > 0) {
          const claimCode = generateInGameClaimCode(playerName, lvl, filledSlots, entry.foodId || "spider_eye");
          const syncPacket = {
            player: playerName,
            levelId: lvl,
            filledSlots,
            foodId: entry.foodId || "spider_eye",
            claimCode,
            timestamp: entry.updatedAt || Date.now()
          };
          console.warn(`[CHIBI_BACKPACK_SYNC] ${JSON.stringify(syncPacket)}`);
        }
      }
    }
  } catch {}
}

function savePlayerState(player, state) {
  player.setDynamicProperty("cz_backpack_v5", JSON.stringify(state));
  saveToWorldRealmLedger(player.name, state);
}

function getCompletedTierCount(state) {
  let done = 0;
  for (const k of [1, 2, 3, 4, 5]) {
    if ((state.levels[k] || 0) >= LEVEL_META[k].slots) done++;
  }
  return done;
}

function getFivePipBadge(state) {
  let pips = "";
  for (const k of [1, 2, 3, 4, 5]) {
    const done = (state.levels[k] || 0) >= LEVEL_META[k].slots;
    pips += done ? "§a■" : "§8□";
  }
  return pips;
}

function computeComparatorSignal(filledSlots, maxSlots) {
  if (filledSlots <= 0) return 0;
  if (filledSlots >= maxSlots) return 15;
  return 1 + Math.floor((filledSlots / maxSlots) * 14);
}

function updatePlayerHudAndScoreboard(player, state) {
  const doneCount = getCompletedTierCount(state);
  const pips = getFivePipBadge(state);

  // Polished Mojang/Xbox Overhead Nameplate Tag
  if (doneCount >= 5) {
    player.nameTag = `§2§l[§a✔ BACKPACKER V§2§l]§r §f${player.name}`;
  } else if (doneCount > 0) {
    player.nameTag = `§8[${pips}§8] §f${player.name}`;
  }

  // Clean up any legacy right-side scoreboard sidebar from v1.0 so the HUD stays 100% clean!
  try {
    const oldObj = world.scoreboard.getObjective("cz_backpack");
    if (oldObj) {
      world.scoreboard.removeObjective("cz_backpack");
    }
  } catch {}
}

// Builds a precision 24-segment Ore UI progress bar with leading-edge pulse highlight
function buildOreProgressBar(currentSlots, maxSlots, totalSegments = 24, pulsePhase = 0) {
  const ratio = Math.min(1, Math.max(0, currentSlots / maxSlots));
  const filled = Math.round(ratio * totalSegments);
  let bar = "";
  for (let i = 0; i < totalSegments; i++) {
    if (i < filled - 1) {
      bar += "§2█";
    } else if (i === filled - 1) {
      bar += (pulsePhase % 2 === 0) ? "§a█" : "§f█";
    } else {
      bar += "§8▒";
    }
  }
  return bar;
}

// Smooth multi-tick Xbox / Ore UI Actionbar Progress Animation with audio ticks
function playAnimatedOreActionbar(player, state, meta, prevSlots, targetSlots, foodLabel) {
  const prevTimer = activeHudTimers.get(player.id);
  if (prevTimer) {
    system.clearRun(prevTimer);
    activeHudTimers.delete(player.id);
  }

  const startSlots = Math.min(prevSlots, targetSlots);
  const totalFrames = 18;
  let frame = 0;
  let lastTickSlot = startSlots;
  const pips = getFivePipBadge(state);

  const runId = system.runInterval(() => {
    frame++;
    const progress = Math.min(1, frame / 12);
    const eased = 1 - Math.pow(1 - progress, 3);
    const currentAnimSlots = Math.round(startSlots + (targetSlots - startSlots) * eased);
    const pct = Math.round((currentAnimSlots / meta.slots) * 100);
    const stackedCount = currentAnimSlots * 64;
    const compSig = computeComparatorSignal(currentAnimSlots, meta.slots);
    const bar = buildOreProgressBar(currentAnimSlots, meta.slots, 22, frame);
    const statusIcon = currentAnimSlots >= meta.slots ? "§a✔ VERIFIED" : `§c⚡${compSig}/15 §8│ §e${pct}%`;

    if (currentAnimSlots > lastTickSlot) {
      lastTickSlot = currentAnimSlots;
      try {
        player.playSound("random.click", { pitch: 1.15 + (currentAnimSlots / meta.slots) * 0.45, volume: 0.35 });
      } catch {}
    }

    const line1 = `§8[§2§lCZ§8] §f§l${meta.tag}: §a${meta.name} §8│ §7${foodLabel} §8│ ${pips}`;
    const line2 = `§8[ ${bar} §8] §f§l${currentAnimSlots}§7/${meta.slots} §8(§7${stackedCount.toLocaleString()}§8) ${statusIcon}`;
    player.onScreenDisplay.setActionBar(`${line1}\n${line2}`);

    if (frame >= totalFrames) {
      system.clearRun(runId);
      activeHudTimers.delete(player.id);
    }
  }, 2);

  activeHudTimers.set(player.id, runId);
}

// Multi-stage Xbox Rare Achievement / Mojang Ore UI Title Banner Sequence
function playXboxAchievementCelebration(player, state, meta, foodLabel, claimCode, doneCount) {
  const isAllComplete = doneCount >= 5;

  // Stage 1 (t = 0): Fire the specific Tier Toast (`SWOOZ_ACH|T1..T5|...`) and tier sound
  try {
    player.playSound(meta.sound || "random.levelup", { pitch: 1.15, volume: 1.0 });
    player.runCommandAsync(`particle minecraft:totem_particle ~ ~1.2 ~`);
  } catch {}

  player.onScreenDisplay.setTitle(
    `SWOOZ_ACH|T${meta.id}|${meta.name}`,
    {
      subtitle: meta.subtitle,
      fadeInDuration: 5,
      stayDuration: 70,
      fadeOutDuration: 10
    }
  );

  // Secondary Chime + Emerald Sparkle Burst at t = 12 ticks
  system.runTimeout(() => {
    try {
      player.playSound("note.chime", { pitch: 1.35, volume: 1.0 });
      player.runCommandAsync(`particle minecraft:villager_happy ~ ~1.5 ~`);
    } catch {}
  }, 12);

  // Clean 3-Line Mojang / Xbox Fluent Chat Receipt
  const pips = getFivePipBadge(state);
  player.sendMessage(
    `\n§2§l▌ §a§lCHIBI~ZONE ACHIEVEMENT §8│ §f§l${meta.tag}: ${meta.name} §a+${meta.gamerscore}G\n` +
    `§2§l▌ §7Ration Oath: §f${foodLabel} §8(§a${meta.slots}/${meta.slots} @ 64x §7= §f${meta.total.toLocaleString()}§8) §8│ §7Levels: ${pips}\n` +
    `§2§l▌ §7Web Sync: §a● LIVE AUTO-SYNCED §8│ §7Claim Key: §b${claimCode}\n`
  );

  // Stage 2 (t = 85 ticks): If all 5/5 levels are now complete, fire the Grand Master 5/5 Banner (`SWOOZ_ACH|5OF5|ULTIMATE BACKPACKER`)!
  if (isAllComplete) {
    system.runTimeout(() => {
      try {
        player.playSound("ui.toast.challenge_complete", { volume: 1.0, pitch: 1.0 });
        player.runCommandAsync(`particle minecraft:totem_particle ~ ~1.5 ~`);
      } catch {}
      player.onScreenDisplay.setTitle(
        `SWOOZ_ACH|5OF5|ULTIMATE BACKPACKER`,
        {
          subtitle: `ALL 9,472 ITEMS VERIFIED • OATH BROKEN [1000G]`,
          fadeInDuration: 10,
          stayDuration: 100,
          fadeOutDuration: 15
        }
      );
    }, 85);
  }
}

function emitBridgeSyncAndCelebrate(player, state, levelId, prevSlots, newSlots, foodLabel, forceCelebration = false) {
  const meta = LEVEL_META[levelId];
  const claimCode = generateInGameClaimCode(player.name, levelId, newSlots, state.foodId);
  const doneCount = getCompletedTierCount(state);
  const comparatorSignal = computeComparatorSignal(newSlots, meta.slots);

  // BRIDGE #1: Emit structured JSON packet to Minecraft ContentLog for automatic PC -> Web App sync!
  const syncPacket = {
    type: "CHIBI_BACKPACK_SYNC",
    player: player.name,
    levelId,
    filledSlots: newSlots,
    maxSlots: meta.slots,
    comparatorSignal,
    foodId: state.foodId,
    claimCode,
    completedTiers: doneCount,
    timestamp: Date.now()
  };
  console.warn("[CHIBI_BACKPACK_SYNC]" + JSON.stringify(syncPacket));

  // Play the smooth 2-line Ore UI animated progress bar above the hotbar
  playAnimatedOreActionbar(player, state, meta, prevSlots, newSlots, foodLabel);

  // Trigger full Xbox Achievement Celebration whenever a tier hits 100% (or when clicking an already-complete container)
  if (newSlots >= meta.slots && (prevSlots < meta.slots || forceCelebration)) {
    playXboxAchievementCelebration(player, state, meta, foodLabel, claimCode, doneCount);
  }
}

function evaluatePlayerEnderChest(player, isDirectInteraction = false) {
  const state = getPlayerState(player);
  let maxedOathSlots = 0;
  let detectedFoodLabel = TRACKED_FOOD_MAP[`minecraft:${state.foodId}`]?.label || state.foodId;

  // Check native `minecraft:ender_chest` component if exposed by engine, plus carried 36-slot inventory fallback
  const enderComp = player.getComponent("minecraft:ender_chest")?.container;
  const playerInv = player.getComponent("minecraft:inventory")?.container;
  const containersToCheck = [enderComp, playerInv].filter(Boolean);

  for (const c of containersToCheck) {
    let slotsInThisContainer = 0;
    for (let i = 0; i < c.size; i++) {
      const item = c.getItem(i);
      if (!item) continue;
      const mapped = TRACKED_FOOD_MAP[item.typeId];
      if (!mapped) continue;
      if (!state.foodLocked) {
        state.foodId = mapped.id;
        state.foodLocked = true;
      }
      if (mapped.id === state.foodId) {
        detectedFoodLabel = mapped.label;
        if (item.amount >= 64) slotsInThisContainer++;
      }
    }
    if (slotsInThisContainer > maxedOathSlots) {
      maxedOathSlots = slotsInThisContainer;
    }
  }

  const reportedFilled = Math.min(27, maxedOathSlots);
  const prev = state.levels[3] || 0;
  const updated = prev >= 27 ? 27 : reportedFilled;

  if (updated !== prev || (isDirectInteraction && (updated > 0 || prev > 0))) {
    state.levels[3] = updated;
    savePlayerState(player, state);
    updatePlayerHudAndScoreboard(player, state);
    emitBridgeSyncAndCelebrate(player, state, 3, prev, updated, detectedFoodLabel, isDirectInteraction && prev >= 27);
  }
}

function evaluateWorldBlockContainer(player, block, isDirectInteraction = false) {
  if (!block || !player) return;
  const typeId = block.typeId || "";
  const state = getPlayerState(player);

  if (getCompletedTierCount(state) === 0 && player.nameTag !== player.name) {
    player.nameTag = player.name;
  }

  if (typeId.includes("ender_chest")) {
    evaluatePlayerEnderChest(player, isDirectInteraction);
    return;
  }

  const invComp = block.getComponent("minecraft:inventory");
  const container = invComp?.container;
  if (!container) return;

  const totalSlots = container.size;
  let maxedOathSlots = 0;
  let totalOathItems = 0;
  let detectedFoodLabel = TRACKED_FOOD_MAP[`minecraft:${state.foodId}`]?.label || state.foodId;

  for (let i = 0; i < totalSlots; i++) {
    const item = container.getItem(i);
    if (!item) continue;
    const mapped = TRACKED_FOOD_MAP[item.typeId];
    if (!mapped) continue;

    if (!state.foodLocked) {
      state.foodId = mapped.id;
      state.foodLocked = true;
    }

    if (mapped.id === state.foodId) {
      detectedFoodLabel = mapped.label;
      totalOathItems += item.amount;
      if (item.amount >= 64) {
        maxedOathSlots++;
      }
    }
  }

  let levelId = null;
  let reportedFilled = 0;

  if (typeId.includes("barrel") && totalSlots === 27) {
    levelId = 1;
    reportedFilled = maxedOathSlots;
  } else if (typeId.includes("chest") && totalSlots === 54) {
    levelId = 2;
    reportedFilled = maxedOathSlots;
  } else if (typeId.includes("shulker_box") && totalSlots === 27) {
    levelId = 4;
    reportedFilled = maxedOathSlots;
  } else if (typeId.includes("hopper") || typeId.includes("dropper")) {
    levelId = 5;
    const prevHopper = state.levels[5] || 0;
    // Support either 5 full 64x stacks (320 items) OR 13+ food items moving through the Hopper pipeline
    reportedFilled = (totalOathItems >= 320 || totalOathItems >= 13)
      ? 13
      : Math.min(13, Math.max(prevHopper, totalOathItems));
  }

  if (levelId !== null) {
    const prev = state.levels[levelId] || 0;
    const maxSlotsForTier = LEVEL_META[levelId].slots;
    const updated = prev >= maxSlotsForTier ? maxSlotsForTier : reportedFilled;

    // Emit sync whenever slot count changes OR when player directly clicks a container with items
    if (updated !== prev || (isDirectInteraction && (updated > 0 || prev > 0))) {
      state.levels[levelId] = updated;
      savePlayerState(player, state);
      updatePlayerHudAndScoreboard(player, state);
      emitBridgeSyncAndCelebrate(player, state, levelId, prev, updated, detectedFoodLabel, isDirectInteraction && prev >= maxSlotsForTier);
    }
  }
}

world.afterEvents.worldInitialize.subscribe(() => {
  try {
    const oldObj = world.scoreboard.getObjective("cz_backpack");
    if (oldObj) world.scoreboard.removeObjective("cz_backpack");
  } catch {}
});

// Auto-Sync Offline Member Progress Whenever Any Player/Operator Joins the Realm
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || !player) return;
  system.runTimeout(() => {
    try {
      const state = getPlayerState(player);
      saveToWorldRealmLedger(player.name, state);
      updatePlayerHudAndScoreboard(player, state);
      broadcastFullWorldLedgerToBridge();
      broadcastLiveCrewGps(true);
    } catch {}
  }, 40);
});

// 1. Immediate container check on interaction + register block for 20-tick live polling while open
world.afterEvents.playerInteractWithBlock.subscribe(({ player, block }) => {
  if (!block || !player) return;
  const typeId = block.typeId || "";
  const trackable =
    typeId.includes("barrel") ||
    typeId.includes("chest") ||
    typeId.includes("ender_chest") ||
    typeId.includes("hopper") ||
    typeId.includes("dropper") ||
    typeId.includes("shulker_box");

  if (trackable) {
    activeInspections.set(player.id, {
      dimensionId: block.dimension.id,
      location: { x: block.location.x, y: block.location.y, z: block.location.z },
      typeId,
      startedAt: Date.now()
    });
  }

  system.runTimeout(() => {
    evaluateWorldBlockContainer(player, block, true);
  }, 4);
});

// 2. Periodic 20-tick (1-second) live audit for active containers so placing/removing stacks while the chest UI is open updates the web app & triggers popups immediately!
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const record = activeInspections.get(player.id);
    if (!record) continue;

    // Stop polling a container after 3 minutes of inactivity
    if (Date.now() - record.startedAt > 180000) {
      activeInspections.delete(player.id);
      continue;
    }

    try {
      const dim = world.getDimension(record.dimensionId);
      const block = dim.getBlock(record.location);
      if (block) {
        evaluateWorldBlockContainer(player, block, false);
      }
    } catch {
      activeInspections.delete(player.id);
    }
  }
}, 20);

// ============================================================================
// LIVE CREW GPS RADAR BROADCASTER (3-Second / 60-Tick Loop)
// Emits compact [CHIBI_GPS_SYNC] ContentLog packets with X/Y/Z/Dimension/Yaw
// ============================================================================
const lastGpsStateByPlayer = new Map();
let lastGpsBroadcastAt = 0;
let lastGpsPersistAt = 0;

function normalizeDimensionName(dimId) {
  const id = String(dimId || "minecraft:overworld").toLowerCase();
  if (id.includes("nether")) return "Nether";
  if (id.includes("end")) return "End";
  return "Overworld";
}

function getYawDeltaDeg(a, b) {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

function broadcastLiveCrewGps(force = false) {
  try {
    const allPlayers = world.getAllPlayers();
    const now = Date.now();
    const players = [];
    let shouldEmit = Boolean(force) || (now - lastGpsBroadcastAt >= 20000 && allPlayers.length > 0);
    const activeNames = new Set();

    for (const p of allPlayers) {
      if (!p || !p.name) continue;
      const loc = p.location;
      if (!loc) continue;
      let rotY = 0;
      try {
        rotY = Math.round(p.getRotation?.().y || 0);
      } catch {}

      const entry = {
        name: p.name,
        x: Math.round(loc.x),
        y: Math.round(loc.y),
        z: Math.round(loc.z),
        dim: normalizeDimensionName(p.dimension?.id),
        rotY
      };
      players.push(entry);
      activeNames.add(p.name);

      const prev = lastGpsStateByPlayer.get(p.name);
      if (!prev) {
        shouldEmit = true;
      } else {
        const distMoved = Math.hypot(entry.x - prev.x, entry.z - prev.z);
        const vertMoved = Math.abs(entry.y - prev.y);
        if (
          distMoved >= 2 ||
          vertMoved >= 2 ||
          entry.dim !== prev.dim ||
          getYawDeltaDeg(entry.rotY, prev.rotY) >= 25
        ) {
          shouldEmit = true;
        }
      }
    }

    // Emit when any tracked player disconnects so web marks them offline immediately
    for (const prevName of lastGpsStateByPlayer.keys()) {
      if (!activeNames.has(prevName)) {
        shouldEmit = true;
        break;
      }
    }

    if (!shouldEmit) return;

    lastGpsStateByPlayer.clear();
    for (const entry of players) {
      lastGpsStateByPlayer.set(entry.name, entry);
    }
    lastGpsBroadcastAt = now;

    if (players.length > 0 || activeNames.size === 0) {
      const packet = {
        type: "CHIBI_GPS_SYNC",
        players,
        online: players.map((p) => p.name),
        timestamp: now
      };
      console.warn("[CHIBI_GPS_SYNC]" + JSON.stringify(packet));
    }

    if (now - lastGpsPersistAt >= 15000) {
      lastGpsPersistAt = now;
      try {
        let savedMap = {};
        const raw = world.getDynamicProperty("cz_last_gps_v1");
        if (typeof raw === "string") {
          try { savedMap = JSON.parse(raw) || {}; } catch {}
        }
        for (const entry of players) {
          savedMap[entry.name] = { ...entry, updatedAt: now };
        }
        world.setDynamicProperty("cz_last_gps_v1", JSON.stringify(savedMap));
      } catch {}
    }
  } catch {}
}

system.runInterval(() => broadcastLiveCrewGps(false), 60);
