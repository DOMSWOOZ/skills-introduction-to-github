import type { MarketTierNumber } from "./marketplace-tiers";

export interface SeedPin {
  id: string;
  title: string;
  category: "BASE" | "FARM" | "PORTAL" | "HUB" | "POI";
  dimension: "OVERWORLD" | "NETHER" | "END";
  x: number;
  y: number;
  z: number;
  notes: string;
  ownerGamertag: string;
}

export interface SeedMemory {
  id: string;
  title: string;
  caption: string;
  album: string;
  imageUrl: string;
  x: number;
  y: number;
  z: number;
  authorGamertag: string;
}

export interface SeedMarketItem {
  id: string;
  title: string;
  description: string;
  itemType: "PHYSICAL" | "DIGITAL" | "REALM_PERK";
  tier: MarketTierNumber;
  imageUrl: string;
  galleryImages: string[];
  priceEm: number;
  stock: number;
  variants: string[];
  active: boolean;
}

export const SEED_ATLAS_PINS: SeedPin[] = [
  {
    id: "pin-lakeside-fortress",
    title: "Lakeside Lava-Spire Fortress (Main Base)",
    category: "HUB",
    dimension: "OVERWORLD",
    x: 915,
    y: 63,
    z: -295,
    notes:
      "4-story excavated cliff citadel, glass water-level entrance, cathedral circular window, and rooftop summit terrace.",
    ownerGamertag: "DOMSWOOZ",
  },
  {
    id: "pin-summit-overlook",
    title: "Fortress Summit Overlook & Elevator Top",
    category: "POI",
    dimension: "OVERWORLD",
    x: 913,
    y: 96,
    z: -291,
    notes:
      "Top landing of the Y=63 to Y=96 glass water elevator overlooking the torch-lit highway to the horizon village.",
    ownerGamertag: "DOMSWOOZ",
  },
  {
    id: "pin-twin-beehives",
    title: "Twin Natural Beehives & Campfire Apiary",
    category: "FARM",
    dimension: "OVERWORLD",
    x: 902,
    y: 67,
    z: -342,
    notes:
      "Campfire smoke grates under both natural bee nests with rose bushes out front — shear when dripping gold.",
    ownerGamertag: "DOMSWOOZ",
  },
  {
    id: "pin-panama-canal",
    title: "Panama Canal Boat Tunnel Entrance",
    category: "HUB",
    dimension: "OVERWORLD",
    x: 945,
    y: 61,
    z: -298,
    notes: "Direct excavated canal tunnel connecting the North Lagoon straight through the cliffside.",
    ownerGamertag: "ChibiZANIMUS",
  },
  {
    id: "pin-south-mine",
    title: "South Excavated Outpost & Deep Staircase Mine",
    category: "BASE",
    dimension: "OVERWORLD",
    x: 934,
    y: 55,
    z: 232,
    notes: "Original starter outpost and deep deepslate staircase mine south of the main lake.",
    ownerGamertag: "GoodScroll6570",
  },
];

export const SEED_ARCHIVE_MEMORIES: SeedMemory[] = [
  {
    id: "mem-chibi-sign",
    title: '"tried to save most of it -chib"',
    caption:
      "When DOMSWOOZ fell near the North Lagoon approach, ChibiZANIMUS sprinted out, buried an emergency salvage chest in the turf so dropped gear wouldn't despawn, and left this oak sign.",
    album: "NORTH LAGOON",
    imageUrl: "/assets/archive-chibi-sign.jpg",
    x: 855,
    y: 67,
    z: -340,
    authorGamertag: "ChibiZANIMUS",
  },
  {
    id: "mem-night-lava",
    title: "Natural Lava Cascade & 4-Tier Water Entrance",
    caption:
      "The landmark lava flow that inspired the citadel site, paired with the oxidized copper door entrance and overhanging tree terrace.",
    album: "NORTH LAGOON",
    imageUrl: "/assets/base-night-lava.jpg",
    x: 915,
    y: 63,
    z: -318,
    authorGamertag: "DOMSWOOZ",
  },
  {
    id: "mem-rob-zombie-iv",
    title: 'Rescue & Anvil-Christening of "Rob Zombie IV"',
    caption:
      'Took out the hostile rider without harming the mount, built a shaded oak-roof paddock before sunrise, and officially named him "Rob Zombie IV" with an anvil Name Tag.',
    album: "PADDOCK & RESCUES",
    imageUrl: "/assets/archive-rob-zombie-iv.jpg",
    x: 900,
    y: 69,
    z: -297,
    authorGamertag: "ChibiZANIMUS",
  },
  {
    id: "mem-twin-zombie-horses",
    title: "Second Zombie Horse Captured — Twin Undead Stable",
    caption:
      "DOMSWOOZ caught a second rare Zombie Horse and brought it right into the shaded oak-roof paddock outside the cathedral window to join Rob Zombie IV.",
    album: "PADDOCK & RESCUES",
    imageUrl: "/assets/archive-twin-zombie-horses.webp",
    x: 892,
    y: 63,
    z: -318,
    authorGamertag: "DOMSWOOZ",
  },
  {
    id: "mem-rose-window",
    title: "Recessed Cathedral Circular Window & Stepped Gable Peak",
    caption:
      "Carved directly into the twin mountain spires overlooking the turquoise river lagoon and natural lava cascade.",
    album: "CITADEL",
    imageUrl: "/assets/base-day.jpg",
    x: 895,
    y: 63,
    z: -312,
    authorGamertag: "DOMSWOOZ",
  },
  {
    id: "mem-summit-night",
    title: "Torch-Lit Highway to the Horizon Village",
    caption:
      "Looking down from the Stone Brick Y=96 summit landing across the crop peninsula toward the lit village settlement.",
    album: "Y=96 SUMMIT",
    imageUrl: "/assets/base-summit-night.jpg",
    x: 913,
    y: 96,
    z: -291,
    authorGamertag: "DOMSWOOZ",
  },
  {
    id: "mem-vault-art",
    title: "4x2 Classical Ruins Canvas with Gallery Torches",
    caption:
      "Flush gallery wall installation on the Y=75 observation floor overlooking the 4x4 glass skylight and Deepslate rooftop terrace.",
    album: "Y=96 SUMMIT",
    imageUrl: "/assets/base-vault-art.jpg",
    x: 915,
    y: 75,
    z: -295,
    authorGamertag: "DOMSWOOZ",
  },
];

export const SEED_MARKET_ITEMS: SeedMarketItem[] = [
  {
    id: "item-sticker-pack",
    title: "CHiBi~ZONE Die-Cut Sticker Pack",
    description:
      "Starter Tier I real-world drop (~$3 value) — replace or edit price, tier, stock, and photos anytime in /admin.",
    itemType: "PHYSICAL",
    tier: 1,
    imageUrl: "/assets/casino-kit/loot-emerald.svg",
    galleryImages: [],
    priceEm: 3000,
    stock: 10,
    variants: ["Matte Pack", "Holo Pack"],
    active: true,
  },
  {
    id: "item-xbox-gift-card",
    title: "$10 Xbox / Minecoins Digital Code",
    description:
      "Tier II real $10 digital code delivered via Discord DM once your redemption is marked Fulfilled in /admin.",
    itemType: "DIGITAL",
    tier: 2,
    imageUrl: "/assets/casino-kit/loot-diamond.svg",
    galleryImages: [],
    priceEm: 10000,
    stock: 5,
    variants: ["Xbox Gift Card", "Minecoins Pack"],
    active: true,
  },
  {
    id: "item-creeper-plush-9in",
    title: 'Minecraft Creeper Green Plush 9" Official Mattel Mojang',
    description:
      'Tier II official collectible (~$16 shipped): Brand new with tags (NWT) 9" Minecraft Green Creeper plush by Mattel / Mojang.',
    itemType: "PHYSICAL",
    tier: 2,
    imageUrl: "/assets/market-creeper-plush-9in.png",
    galleryImages: ["/assets/market-creeper-plush-9in.png"],
    priceEm: 16000,
    stock: 1,
    variants: ['9" Official Mattel (New NWT)'],
    active: true,
  },
  {
    id: "item-handbook-boxset",
    title: "Mojang Minecraft: The Complete Handbook Collection Box Set",
    description:
      "Tier III collector 4-book hardcover slipcase (~$26 landed): Gold-foil Essential, Redstone, Construction & Combat Handbooks in the official Mojang black & gold display case.",
    itemType: "PHYSICAL",
    tier: 3,
    imageUrl: "/assets/market-handbook-boxset-1.jpg",
    galleryImages: [
      "/assets/market-handbook-boxset-1.jpg",
      "/assets/market-handbook-boxset-2.jpg",
      "/assets/market-handbook-boxset-3.jpg",
      "/assets/market-handbook-boxset-4.jpg",
    ],
    priceEm: 26000,
    stock: 1,
    variants: ["4-Book Hardcover Slipcase"],
    active: true,
  },
  {
    id: "item-minecraft-magazine",
    title: "Minecraft Official Magazine Issue 15 + Glitter Gold Axe",
    description:
      "Tier IV UK-import collector bundle (~$35 landed): factory-sealed Minecraft Official Magazine Issue 15 (posters, Lexicon & 2 Fun Postcards) + Glitter Gold Pixel Axe weapon accessory.",
    itemType: "PHYSICAL",
    tier: 4,
    imageUrl: "/assets/market-minecraft-magazine.jpg",
    galleryImages: [
      "/assets/market-minecraft-magazine.jpg",
      "/assets/market-minecraft-magazine-back.jpg",
      "/assets/market-minecraft-magazine-inside.jpg",
    ],
    priceEm: 35000,
    stock: 1,
    variants: ["Sealed Issue 15 + Gold Axe"],
    active: true,
  },
];
