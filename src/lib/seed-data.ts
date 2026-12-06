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
    title: "SWOOZ-MAHAL (Main Base)",
    category: "HUB",
    dimension: "OVERWORLD",
    x: 915,
    y: 63,
    z: -295,
    notes:
      "4-story excavated cliffside SWOOZ-MAHAL, glass water-level entrance, cathedral circular window, and rooftop terrace.",
    ownerGamertag: "DOMSWOOZ",
  },
  {
    id: "pin-summit-overlook",
    title: "SWOOZ-MAHAL Rooftop Overlook & Elevator Top",
    category: "POI",
    dimension: "OVERWORLD",
    x: 913,
    y: 96,
    z: -291,
    notes:
      "Top landing of the SWOOZ-MAHAL glass water elevator overlooking the torch-lit highway to the horizon village.",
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
      "The landmark lava flow that inspired the SWOOZ-MAHAL site, paired with the oxidized copper door entrance and overhanging tree terrace.",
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
      "Carved directly into the twin mountain spires of SWOOZ-MAHAL overlooking the turquoise river lagoon and natural lava cascade.",
    album: "SWOOZ-MAHAL",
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
      "Looking down from the SWOOZ-MAHAL rooftop landing across the crop peninsula toward the lit village settlement.",
    album: "SWOOZ-MAHAL",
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
      "Flush gallery wall installation inside SWOOZ-MAHAL overlooking the 4x4 glass skylight and Deepslate rooftop terrace.",
    album: "SWOOZ-MAHAL",
    imageUrl: "/assets/base-vault-art.jpg",
    x: 915,
    y: 75,
    z: -295,
    authorGamertag: "DOMSWOOZ",
  },
];

export const SEED_MARKET_ITEMS: SeedMarketItem[] = [
  {
    id: "item-patreon-1mo-free",
    title: "1 Month Patreon Realm Supporter Pass (Free Claim)",
    description:
      "PROMO · OPEN TO FREE ACCOUNTS (3 SPOTS)! Trade 5,000 Emeralds ($5 value) for 1 full month of CHiBi ZONE Patreon Realm Supporter access — unlocking ALL real-world Marketplace prize redemptions (Starbucks, Waymo, plushies, books & collector gear) for 30 days. Fulfilled via Discord DM / COMP Supporter pass in /admin.",
    itemType: "DIGITAL",
    tier: 1,
    imageUrl: "/assets/market-patreon-1mo.png",
    galleryImages: ["/assets/market-patreon-1mo.png"],
    priceEm: 5000,
    stock: 3,
    variants: ["1 Month Free Realm Supporter ($5 Value)"],
    active: true,
  },
  {
    id: "item-realm-care-package",
    title: "Realm Survival Care Package (In-Game Delivery)",
    description:
      "Fast starter Tier I perk (~2–3 days of check-ins & spins): an in-game Shulker drop delivered straight to your base or spawn chest in SWOOZY WORLD ORDER. Pick your kit when redeeming!",
    itemType: "REALM_PERK",
    tier: 1,
    imageUrl: "/assets/market-care-package.png",
    galleryImages: ["/assets/market-care-package.png"],
    priceEm: 500,
    stock: 25,
    variants: [
      "Builder Kit (Scaffolding + Lanterns)",
      "Explorer Kit (Ender Pearls + Rockets)",
      "Farmer Kit (Golden Carrots + Bone Blocks)",
    ],
    active: true,
  },
  {
    id: "item-starbucks-5-egift",
    title: "$5 Starbucks Digital eGift Card",
    description:
      "Tier I real-world coffee run (~$5 instant digital eGift): redeem your Emeralds and receive an official $5 Starbucks eGift code via Discord DM once marked Fulfilled in /admin. Zero shipping wait!",
    itemType: "DIGITAL",
    tier: 1,
    imageUrl: "/assets/market-starbucks-5.png",
    galleryImages: ["/assets/market-starbucks-5.png"],
    priceEm: 5000,
    stock: 5,
    variants: ["$5 Starbucks eGift Code"],
    active: true,
  },
  {
    id: "item-waymo-10-egift",
    title: "$10 Waymo Ride Digital Gift Card",
    description:
      "Tier II official Waymo One digital gift card ($10 ride credit — never expires and works for both new & returning riders in Waymo cities like LA, SF, Phoenix & Austin). Purchased directly via Waymo Wallet and sent to your email once marked Fulfilled in /admin.",
    itemType: "DIGITAL",
    tier: 2,
    imageUrl: "/assets/market-waymo-10.png",
    galleryImages: ["/assets/market-waymo-10.png"],
    priceEm: 10000,
    stock: 3,
    variants: ["$10 Waymo Digital Gift Card"],
    active: true,
  },
  {
    id: "item-uber-egift",
    title: "Uber Digital eGift Card",
    description:
      "Official Uber digital gift code (works for Uber rides & Uber Eats) delivered straight to your Discord DM once marked Fulfilled in /admin. Toggle visibility, Emerald price, tier & stock anytime in /admin.",
    itemType: "DIGITAL",
    tier: 2,
    imageUrl: "/assets/market-uber-egift.png",
    galleryImages: ["/assets/market-uber-egift.png"],
    priceEm: 10000,
    stock: 3,
    variants: ["Uber Digital eGift Code"],
    active: false,
  },
  {
    id: "item-ubereats-egift",
    title: "Uber Eats Digital eGift Card",
    description:
      "Official Uber Eats food delivery digital gift code sent straight to your Discord DM once marked Fulfilled in /admin. Toggle visibility, Emerald price, tier & stock anytime in /admin.",
    itemType: "DIGITAL",
    tier: 2,
    imageUrl: "/assets/market-ubereats-egift.png",
    galleryImages: ["/assets/market-ubereats-egift.png"],
    priceEm: 10000,
    stock: 3,
    variants: ["Uber Eats Digital eGift Code"],
    active: false,
  },
  {
    id: "item-doordash-egift",
    title: "DoorDash Digital eGift Card",
    description:
      "Official DoorDash food & convenience delivery digital gift code sent straight to your Discord DM once marked Fulfilled in /admin. Toggle visibility, Emerald price, tier & stock anytime in /admin.",
    itemType: "DIGITAL",
    tier: 2,
    imageUrl: "/assets/market-doordash-egift.png",
    galleryImages: ["/assets/market-doordash-egift.png"],
    priceEm: 10000,
    stock: 3,
    variants: ["DoorDash Digital eGift Code"],
    active: false,
  },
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
    id: "item-mobspotter-box",
    title: "Minecraft: The Ultimate Mobspotter's Collection Gift Box",
    description:
      "Official Mojang / Farshore 2025 collector gift box (Brand New, ~$25 shipped value). Packed with 3 official mini-books, a double-sided poster/board game, and a buildable Zombie:\n• Mobspotter's Encyclopedia, How to Draw & Where's the Zombie? (3 mini-books)\n• Official Minecraft Poster with Mob-tastic Board Game & tokens on reverse\n• Cut-out & buildable 3D Zombie model\n• Box size: 10.6\" × 8.7\" × 1.7\"",
    itemType: "PHYSICAL",
    tier: 3,
    imageUrl: "/assets/market-mobspotter-box-1.jpg",
    galleryImages: [
      "/assets/market-mobspotter-box-1.jpg",
      "/assets/market-mobspotter-box-2.jpg",
      "/assets/market-mobspotter-box-3.jpg",
    ],
    priceEm: 25000,
    stock: 1,
    variants: ["Brand New Official Gift Box"],
    active: true,
  },
  {
    id: "item-handbook-box-set",
    title: "Mojang Minecraft: The Complete Handbook Collection Box Set",
    description:
      "Tier III official Mojang / Scholastic 4-book hardcover collector box set (~$28 value) in gold-foil slipcase. Includes all four classic handbooks:\n• Essential Handbook\n• Redstone Handbook\n• Construction Handbook\n• Combat Handbook",
    itemType: "PHYSICAL",
    tier: 3,
    imageUrl: "/assets/market-handbook-set-1.jpg",
    galleryImages: [
      "/assets/market-handbook-set-1.jpg",
      "/assets/market-handbook-set-2.jpg",
      "/assets/market-handbook-set-3.jpg",
      "/assets/market-handbook-set-4.jpg",
    ],
    priceEm: 28000,
    stock: 1,
    variants: ["4-Book Hardcover Slipcase Set"],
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
  {
    id: "item-storage-chair",
    title: "Official Minecraft Bedroom Storage Box with Folding Chair",
    description:
      'The Minecraft Storage Chair is essential for fans of the world\'s biggest video game. Perfect for those who appreciate comfort, convenience, and organization in their gaming setup, this chair offers it all. Flip up the backrest and settle in for a cozy gaming session in the world of Minecraft. When you\'re done for the day, simply flip it back down, lift the lid, and discover a dedicated, discreet storage space for all your gaming gear.\n\n• Designed and engineered by Numskull Designs — Officially licensed by Minecraft\n• Features Minecraft logo and Creeper design\n• Chair doubles as a hidden storage compartment for gaming items & personal belongings\n• Easy fold-out design — folds flat for compact storage when not in use\n• Durable heavy-duty construction built for everyday wear and tear\n• Dimensions (backrest up): 23" (59cm) × 14" (36cm) × 25" (64.5cm)\n• Dimensions (backrest down): 23" (59cm) × 14" (36cm) × 13" (33cm)\n• Max weight: <100Kg',
    itemType: "PHYSICAL",
    tier: 4,
    imageUrl: "/assets/market-storage-chair-1.png",
    galleryImages: [
      "/assets/market-storage-chair-1.png",
      "/assets/market-storage-chair-2.png",
      "/assets/market-storage-chair-3.jpg",
      "/assets/market-storage-chair-4.jpg",
      "/assets/market-storage-chair-5.jpg",
      "/assets/market-storage-chair-7.jpg",
    ],
    priceEm: 60000,
    stock: 1,
    variants: ["Official Numskull Creeper Edition"],
    active: true,
  },
];
