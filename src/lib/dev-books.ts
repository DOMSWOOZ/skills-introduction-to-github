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
      "Jump into the Loot Reel or check out the latest real-world Marketplace drops.",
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
    subtitle: "The Stepped-Voxel V2 Launch & New Realm Milestones",
    issueDate: "ISSUE 02 · COMING SOON",
    status: "COMING_SOON",
    coverFront: "/assets/books/vol-01/cover-back.webp",
    coverBack: "/assets/books/vol-01/cover-back.webp",
    chapters: [],
  },
];
