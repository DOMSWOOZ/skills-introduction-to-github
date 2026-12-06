export interface DevBookChapter {
  number: number;
  title: string;
  tag: string;
  leftImage: string;
  rightImage: string;
}

export interface DevBookVolume {
  id: string;
  volumeNumber: number;
  volumeLabel: string;
  title: string;
  subtitle: string;
  issueDate: string;
  status: "PUBLISHED" | "COMING_SOON";
  coverFront: string;
  coverBack: string;
  pdfUrl?: string;
  finishNote?: string;
  chapters: DevBookChapter[];
}

export const DEV_BOOK_VOLUMES: DevBookVolume[] = [
  {
    id: "vol-01",
    volumeNumber: 1,
    volumeLabel: "VOL. 1",
    title: "Dev Picture Book — Vol. 1",
    subtitle: "From a To-Do List to Realm HQ",
    issueDate: "ISSUE 01 · SWOOZY WORLD ORDER",
    status: "PUBLISHED",
    coverFront: "/assets/books/vol-01/cover-front.webp",
    coverBack: "/assets/books/vol-01/cover-back.webp",
    pdfUrl: "/assets/books/vol-01/CHiBi_Zone_Realm_Dev_Picture_Book_Vol_1.pdf",
    finishNote:
      "Continue the story in Vol. 2 on the Chiseled Bookshelf above, spin the Loot Reel, or browse live Marketplace drops.",
    chapters: [
      {
        number: 1,
        title: "Once Upon a To-Do List",
        tag: "Origin Story",
        leftImage: "/assets/books/vol-01/p01-left.webp",
        rightImage: "/assets/books/vol-01/p01-right.webp",
      },
      {
        number: 2,
        title: "The Map That Paints Itself",
        tag: "Auto-Sync Daemon",
        leftImage: "/assets/books/vol-01/p02-left.webp",
        rightImage: "/assets/books/vol-01/p02-right.webp",
      },
      {
        number: 3,
        title: "You Name the World",
        tag: "Living Archive",
        leftImage: "/assets/books/vol-01/p03-left.webp",
        rightImage: "/assets/books/vol-01/p03-right.webp",
      },
      {
        number: 4,
        title: "The 24-Hour Emerald Machine",
        tag: "Rolling 24h Clock",
        leftImage: "/assets/books/vol-01/p04-left.webp",
        rightImage: "/assets/books/vol-01/p04-right.webp",
      },
      {
        number: 5,
        title: "The Watchdog & Fair-Play Shield",
        tag: "Overseer + Anti-Alt",
        leftImage: "/assets/books/vol-01/p05-left.webp",
        rightImage: "/assets/books/vol-01/p05-right.webp",
      },
      {
        number: 6,
        title: "Coffee, Loot & V2 Ahead",
        tag: "New Drops + V2",
        leftImage: "/assets/books/vol-01/p06-left.webp",
        rightImage: "/assets/books/vol-01/p06-right.webp",
      },
    ],
  },
  {
    id: "vol-02",
    volumeNumber: 2,
    volumeLabel: "VOL. 2",
    title: "Dev Picture Book — Vol. 2",
    subtitle: "I Can't Stop Iterating",
    issueDate: "ISSUE 02 · SWOOZY WORLD ORDER",
    status: "PUBLISHED",
    coverFront: "/assets/books/vol-02/cover-front.webp",
    coverBack: "/assets/books/vol-02/cover-back.webp",
    pdfUrl: "/assets/books/vol-02/CHiBi_Zone_Realm_Dev_Picture_Book_Vol_2.pdf",
    finishNote:
      "Click your 3D Corner Buddy to wave, grab the free Waymo crew code (DOMUWHUL) on /market, or spin the Loot Reel!",
    chapters: [
      {
        number: 1,
        title: "The Book Inside the Website",
        tag: "3D Flipbook Library",
        leftImage: "/assets/books/vol-02/p01-left.webp",
        rightImage: "/assets/books/vol-02/p01-right.webp",
      },
      {
        number: 2,
        title: "The 3D Banner That Listens",
        tag: "Smart 3D Carousel",
        leftImage: "/assets/books/vol-02/p02-left.webp",
        rightImage: "/assets/books/vol-02/p02-right.webp",
      },
      {
        number: 3,
        title: "Rides & Midnight Cravings",
        tag: "Real-World Perks",
        leftImage: "/assets/books/vol-02/p03-left.webp",
        rightImage: "/assets/books/vol-02/p03-right.webp",
      },
      {
        number: 4,
        title: "He's Watching Your Mouse!",
        tag: "3D Corner Buddy",
        leftImage: "/assets/books/vol-02/p04-left.webp",
        rightImage: "/assets/books/vol-02/p04-right.webp",
      },
      {
        number: 5,
        title: "Bigger Crest, Smarter Deck",
        tag: "Command Deck",
        leftImage: "/assets/books/vol-02/p05-left.webp",
        rightImage: "/assets/books/vol-02/p05-right.webp",
      },
      {
        number: 6,
        title: "Stepped-Voxel V2 & Vol. 3",
        tag: "Next Chapter",
        leftImage: "/assets/books/vol-02/p06-left.webp",
        rightImage: "/assets/books/vol-02/p06-right.webp",
      },
    ],
  },
  {
    id: "vol-03",
    volumeNumber: 3,
    volumeLabel: "VOL. 3",
    title: "Dev Picture Book — Vol. 3",
    subtitle: "Discord Auto-Roles, V2 Full Launch & Crew Spotlights",
    issueDate: "ISSUE 03 · COMING SOON",
    status: "COMING_SOON",
    coverFront: "/assets/books/vol-02/cover-back.webp",
    coverBack: "/assets/books/vol-02/cover-back.webp",
    chapters: [],
  },
];
