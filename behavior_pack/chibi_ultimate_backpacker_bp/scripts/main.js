// ============================================================================
// CHIBI~ZONE REALM // ULTIMATE BACKPACKER 5-LEVEL ACHIEVEMENT SYSTEM (v2.0)
// Designed by ChibiZANIMUS & DOMSWOOZ
// Mojang Ore UI / Xbox Achievement Grade In-Game HUD & Multi-Frame Animations
// Hybrid Bridge #1 (Local PC ContentLog Auto-Watcher) + Bridge #3 (Signed In-Game Claim Codes)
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
  1: { id: 1, tag: "TIER I", name: "BARREL VAULT", shortName: "Barrels", slots: 27, total: 1728, gamerscore: 150 },
  2: { id: 2, tag: "TIER II", name: "DOUBLE CHEST DEPOT", shortName: "Double Chest", slots: 54, total: 3456, gamerscore: 250 },
  3: { id: 3, tag: "TIER III", name: "ENDER CHEST NEXUS", shortName: "Ender Chest", slots: 27, total: 1728, gamerscore: 200 },
  4: { id: 4, tag: "TIER IV", name: "SHULKER EXPEDITION", shortName: "Shulker Box", slots: 27, total: 1728, gamerscore: 200 },
  5: { id: 5, tag: "TIER V", name: "HOPPER LOGISTICS", shortName: "Hopper Pipeline", slots: 13, total: 832, gamerscore: 200 }
};

// Track active actionbar animation loops per player so rapid clicks replace cleanly
const activeHudTimers = new Map();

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

function savePlayerState(player, state) {
  player.setDynamicProperty("cz_backpack_v5", JSON.stringify(state));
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
      // Leading edge shimmers between bright Xbox lime (§a) and white (§f)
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
    // Ease-out cubic interpolation for crisp Xbox UI motion
    const eased = 1 - Math.pow(1 - progress, 3);
    const currentAnimSlots = Math.round(startSlots + (targetSlots - startSlots) * eased);
    const pct = Math.round((currentAnimSlots / meta.slots) * 100);
    const stackedCount = currentAnimSlots * 64;
    const bar = buildOreProgressBar(currentAnimSlots, meta.slots, 22, frame);
    const statusIcon = currentAnimSlots >= meta.slots ? "§a✔ VERIFIED" : `§e${pct}%`;

    // Play subtle mechanical UI click as the bar fills up
    if (currentAnimSlots > lastTickSlot) {
      lastTickSlot = currentAnimSlots;
      try {
        player.playSound("random.click", { pitch: 1.15 + (currentAnimSlots / meta.slots) * 0.45, volume: 0.35 });
      } catch {}
    }

    // Two-line Mojang Ore UI HUD Telemetry Card above hotbar
    const line1 = `§8[§2§lCZ§8] §f§l${meta.tag}: §a${meta.name} §8│ §7${foodLabel} §8│ ${pips}`;
    const line2 = `§8[ ${bar} §8] §f§l${currentAnimSlots}§7/${meta.slots} §8(§7${stackedCount.toLocaleString()} items§8) ${statusIcon}`;
    player.onScreenDisplay.setActionBar(`${line1}\n${line2}`);

    if (frame >= totalFrames) {
      system.clearRun(runId);
      activeHudTimers.delete(player.id);
    }
  }, 2);

  activeHudTimers.set(player.id, runId);
}

// Multi-stage Xbox Rare Achievement / Mojang Ore UI Title Banner Sequence (NO literal quote marks!)
function playXboxAchievementCelebration(player, state, meta, foodLabel, claimCode, doneCount) {
  const isAllComplete = doneCount >= 5;

  // Stage 1 (t = 0): Authentic Xbox Rare Achievement / Challenge Toast Sound + Pre-Header Flash
  try {
    player.playSound("random.levelup", { pitch: 1.0, volume: 0.9 });
    player.runCommandAsync(`particle minecraft:totem_particle ~ ~1.2 ~`);
  } catch {}

  player.onScreenDisplay.setTitle(
    isAllComplete ? `§6§l★ ULTIMATE BACKPACKER ★` : `§a§l✔ ${meta.tag} UNLOCKED`,
    {
      subtitle: isAllComplete
        ? `§e1000G §8│ §fAll 5 Food Self-Sufficiency Tiers Complete §8(§a${foodLabel}§8)`
        : `§a+${meta.gamerscore}G §8│ §f${meta.name} §7• §a${meta.slots}/${meta.slots} Stacks §8(§f${meta.total.toLocaleString()} ${foodLabel}§8)`,
      fadeInDuration: 4,
      stayDuration: 75,
      fadeOutDuration: 16
    }
  );

  // Stage 2 (t = 12 ticks / 0.6s): Secondary Chime + Emerald Sparkle Burst
  system.runTimeout(() => {
    try {
      player.playSound(isAllComplete ? "ui.toast.challenge_complete" : "note.chime", { pitch: 1.35, volume: 1.0 });
      player.runCommandAsync(`particle minecraft:villager_happy ~ ~1.5 ~`);
    } catch {}
  }, 12);

  // Clean, Compact 3-Line Mojang / Xbox Fluent Chat Receipt (Zero wrapping `===` spam!)
  const pips = getFivePipBadge(state);
  player.sendMessage(
    `\n§2§l▌ §a§lCHIBI~ZONE ACHIEVEMENT §8│ §f§l${meta.tag}: ${meta.name} §a+${meta.gamerscore}G\n` +
    `§2§l▌ §7Ration Oath: §f${foodLabel} §8(§a${meta.slots}/${meta.slots} @ 64x §7= §f${meta.total.toLocaleString()}§8) §8│ §7Tiers: ${pips}\n` +
    `§2§l▌ §7Web Sync: §a● LIVE AUTO-SYNCED §8│ §7Claim Key: §b${claimCode}\n`
  );
}

function emitBridgeSyncAndCelebrate(player, state, levelId, prevSlots, newSlots, foodLabel) {
  const meta = LEVEL_META[levelId];
  const claimCode = generateInGameClaimCode(player.name, levelId, newSlots, state.foodId);
  const doneCount = getCompletedTierCount(state);

  // BRIDGE #1: Emit structured JSON packet to Minecraft ContentLog for automatic PC -> Web App sync!
  const syncPacket = {
    type: "CHIBI_BACKPACK_SYNC",
    player: player.name,
    levelId,
    filledSlots: newSlots,
    maxSlots: meta.slots,
    foodId: state.foodId,
    claimCode,
    completedTiers: doneCount,
    timestamp: Date.now()
  };
  console.warn("[CHIBI_BACKPACK_SYNC]" + JSON.stringify(syncPacket));

  // Always play the smooth 2-line Ore UI animated progress bar above the hotbar
  playAnimatedOreActionbar(player, state, meta, prevSlots, newSlots, foodLabel);

  // Trigger full Xbox Achievement Celebration whenever a tier hits 100% (or when testing a full container)
  if (newSlots >= meta.slots && (prevSlots < meta.slots || prevSlots === newSlots)) {
    playXboxAchievementCelebration(player, state, meta, foodLabel, claimCode, doneCount);
  }
}

// Inspect any Barrel, Chest, Double Chest, Shulker Box, Hopper, or Dropper on interaction
world.afterEvents.worldInitialize.subscribe(() => {
  try {
    const oldObj = world.scoreboard.getObjective("cz_backpack");
    if (oldObj) world.scoreboard.removeObjective("cz_backpack");
  } catch {}
});

world.afterEvents.playerInteractWithBlock.subscribe(({ player, block }) => {
  system.runTimeout(() => {
    if (!block || !player) return;
    const typeId = block.typeId || "";
    const state = getPlayerState(player);

    // Clear legacy v1.0 nameTag if player has 0 completed tiers
    if (getCompletedTierCount(state) === 0 && player.nameTag !== player.name) {
      player.nameTag = player.name;
    }

    // Special Case 1: Level 3 Ender Chest (`minecraft:ender_chest`)
    // Bedrock's Script API does not expose a block inventory component on ender_chest because it is per-player.
    // Instead, when a player interacts with an Ender Chest, we scan their carried 36-slot inventory for 64x stacks
    // of their Ration Oath food (up to 27 stacks = 1,728 items) to verify Level 3: Ender Chest Nexus!
    if (typeId.includes("ender_chest")) {
      const playerInv = player.getComponent("minecraft:inventory")?.container;
      if (!playerInv) return;
      let maxedOathSlots = 0;
      let detectedFoodLabel = TRACKED_FOOD_MAP[`minecraft:${state.foodId}`]?.label || state.foodId;
      for (let i = 0; i < playerInv.size; i++) {
        const item = playerInv.getItem(i);
        if (!item) continue;
        const mapped = TRACKED_FOOD_MAP[item.typeId];
        if (!mapped) continue;
        if (!state.foodLocked) {
          state.foodId = mapped.id;
          state.foodLocked = true;
        }
        if (mapped.id === state.foodId) {
          detectedFoodLabel = mapped.label;
          if (item.amount >= 64) maxedOathSlots++;
        }
      }
      const reportedFilled = Math.min(27, maxedOathSlots);
      if (reportedFilled > 0) {
        const prev = state.levels[3] || 0;
        const updated = Math.max(prev, reportedFilled);
        state.levels[3] = updated;
        savePlayerState(player, state);
        updatePlayerHudAndScoreboard(player, state);
        emitBridgeSyncAndCelebrate(player, state, 3, prev, reportedFilled, detectedFoodLabel);
      }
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
      // Level 5 rule: Move 13 food items/stacks through Hoppers & Droppers (accumulate across checks up to 13)
      const prevHopper = state.levels[5] || 0;
      reportedFilled = totalOathItems >= 13 ? 13 : Math.min(13, Math.max(prevHopper, totalOathItems));
    }

    if (levelId !== null && reportedFilled > 0) {
      const prev = state.levels[levelId] || 0;
      const updated = Math.max(prev, reportedFilled);
      state.levels[levelId] = updated;
      savePlayerState(player, state);
      updatePlayerHudAndScoreboard(player, state);
      emitBridgeSyncAndCelebrate(player, state, levelId, prev, reportedFilled, detectedFoodLabel);
    }
  }, 5);
});
