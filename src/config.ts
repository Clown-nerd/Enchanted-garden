/**
 * CENTRAL CONFIGURATION — SIX MONTHS, KYLAH (THE ENCHANTED WINTER GARDEN)
 * =========================================================================
 * Edit personal copy, memories, photo URLs, optional 3D GLB model overrides,
 * soundtrack file path, and interaction sensitivity here without rewriting
 * application components. See CONTENT_EDITING_GUIDE.md for step-by-step help.
 */

export type FlowerSpecies =
  | 'rose'
  | 'peony'
  | 'tulip'
  | 'lily'
  | 'ranunculus'
  | 'dahlia';

export interface ChapterConfig {
  id: string;
  month: string;
  date: string;
  title: string;
  flowerName: string;
  species: FlowerSpecies;
  /** Primary & secondary petal colors harmonized with the archway & garden palette */
  petalColor: string;
  petalHighlight: string;
  centerColor: string;
  /** Personal handwritten-style paragraphs */
  message: string[];
  /** Optional photo URL (e.g., '/photos/july.jpg'). Leave empty for instant upload / keepsake frame */
  photoUrl: string;
  photoAlt: string;
  photoCaption: string;
  /** Optional custom GLB/GLTF 3D flower model path (e.g., '/models/rose.glb') */
  flowerModelUrl: string;
  /** Optional custom petal texture path */
  flowerTextureUrl: string;
  /** 3D position in the winter garden clearing */
  gardenPosition: [number, number, number];
  /** Individual floating motion personality */
  floatConfig: {
    bobAmplitude: number;
    bobSpeed: number;
    tiltAmount: number;
    spinSpeed: number;
    phaseOffset: number;
  };
  /** Scroll progress range [start, peak, end] within the full 0..1 journey */
  bloomScrollWindow: [number, number];
}

export const GARDEN_CONFIG = {
  general: {
    recipientName: 'Kylah',
    senderName: 'Nick',
    experienceTitle: 'Six Months, Kylah',
    worldName: 'The Enchanted Winter Garden',
    introHeadingWords: ['Six', 'months,', 'Kylah.'],
    introSubtitle: 'One little universe.',
    introButtonLabel: 'Step into our little garden',
    introScrollHint: 'Scroll gently to wander through',
    footerText: 'Made with love, by Nick',
  },

  /**
   * Color palette sourced directly from the Snowy Rose Archway reference image
   * (misty winter slate, warm champagne fairy lights, porcelain blush roses)
   * blended into the expansive midnight winter garden beyond.
   */
  palette: {
    midnightEvergreen: '#172B25',
    forestGreen: '#315640',
    champagneGold: '#D9B66F',
    antiqueGold: '#AA8145',
    warmIvory: '#F5EBDD',
    snowCream: '#FFF9EF',
    blushRose: '#DDA5A3',
    apricot: '#E9B28D',
    archwayMist: '#243831',
    midnightNavy: '#172B25',
    deepWinterBlue: '#1F382F',
    twilightBlue: '#2C4A3E',
    frozenBlueGrey: '#B8C5BE',
    snowWhite: '#FFF9EF',
    frostMist: '#F5EBDD',
    fairyGold: '#FFD996',
    softCandlelight: '#FFEACC',
    amberGlow: '#AA8145',
    dustyRose: '#C28892',
    deepRose: '#A63A48',
    softLavender: '#B39BC8',
    violet: '#7A5C8E',
    winterTeal: '#53BCAD',
    mutedEvergreen: '#172B25',
  },

  environment: {
    archwayModelUrl: '',
    auroraTextureUrl: '',
    snowTextureUrl: '',
    supportingFlowerCount: 420,
    pineTreeCount: 64,
    snowCounts: {
      far: 520,
      mid: 380,
      near: 160,
    },
    goldenParticleCount: 180,
    fairyLightCount: 74,
  },

  interactions: {
    motionPromptTitle: 'Let the garden move with you.',
    motionPromptDescription:
      'Tilting your phone gently shifts the snowy branches, petals, and winter path.',
    deviceMotionSensitivity: 0.45,
    desktopParallaxSensitivity: 0.35,
    snowClearing: {
      introLine1: "There's one more little thing I saved for you...",
      introLine2: 'Blow gently towards your phone to uncover it.',
      micExplanation:
        'Your microphone will only listen for a gentle puff of air to clear the snow. Nothing is recorded or uploaded.',
      swipeFallbackLabel: 'Or gently brush the snow away.',
      micSensitivity: 1.0,
      swipeStrength: 1.0,
      readyLine1: "Something's waiting inside...",
      readyLine2: 'Tap to open.',
    },
  },

  soundtrack: {
    title: 'Rewrite the Stars (Piano Instrumental)',
    /** Place your licensed MP3 at public/audio/rewrite-the-stars-piano.mp3 */
    audioUrl: '/audio/ Rewrite the Stars - Piano Instrumental .mp3',
    initialVolume: 0.25,
    loop: true,
    fadeInDurationMs: 2000,
    silentUntilFilePresent: true,
  },

  chest: {
    modelUrl: '',
    woodColor: '#3f291c',
    brassColor: '#cfa252',
    leafColors: ['#8c4f2b', '#a86934', '#c99746', '#6b3a22'],
  },

  chapters: [
    {
      id: 'july',
      month: 'JULY',
      date: '17 JULY',
      title: 'WHERE IT ALL BEGAN',
      flowerName: 'Rose',
      species: 'rose',
      petalColor: '#f5cfd2',
      petalHighlight: '#ffeae8',
      centerColor: '#e8a2ad',
      message: [
        'Every beautiful story has a beginning, and ours began here.',
        "I didn't know exactly what this little chapter would become, or how much space you would eventually occupy in my life. All I knew was that something about you made me want to know more.",
        "Looking back now, July feels like the first page of a story I didn't know I'd become so attached to.",
        "And if I could go back, knowing everything I know now, I'd still want to turn that first page.",
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/july.jpg`,
      photoAlt: 'July memory keepsake frame for Kylah and Nick',
      photoCaption: '17 July · First page',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [-3.4, 0, -24],
      floatConfig: {
        bobAmplitude: 0.14,
        bobSpeed: 0.85,
        tiltAmount: 0.07,
        spinSpeed: 0.14,
        phaseOffset: 0.0,
      },
      bloomScrollWindow: [0.14, 0.23],
    },
    {
      id: 'august',
      month: 'AUGUST',
      date: '17 AUGUST',
      title: 'GETTING TO KNOW YOU',
      flowerName: 'Peony',
      species: 'peony',
      petalColor: '#e4a7b3',
      petalHighlight: '#f9dde1',
      centerColor: '#f4c878',
      message: [
        'Somewhere between our conversations, the laughter, the little updates about our days and those random moments, you slowly became someone I looked forward to hearing from.',
        "It wasn't necessarily one grand moment. It was the little things accumulating into something meaningful.",
        'I started learning the little details about you, the things that make you smile, the things that make you you.',
        'And without even noticing exactly when it happened, talking to you became one of my favourite parts of the day.',
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/august.jpg`,
      photoAlt: 'August memory keepsake frame for Kylah and Nick',
      photoCaption: '17 August · Little details',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [3.6, 0, -34],
      floatConfig: {
        bobAmplitude: 0.16,
        bobSpeed: 0.72,
        tiltAmount: 0.06,
        spinSpeed: -0.12,
        phaseOffset: 1.1,
      },
      bloomScrollWindow: [0.24, 0.34],
    },
    {
      id: 'september',
      month: 'SEPTEMBER',
      date: '17 SEPTEMBER',
      title: 'A LITTLE MORE OF US',
      flowerName: 'Tulip',
      species: 'tulip',
      petalColor: '#c84b62',
      petalHighlight: '#f0a6b3',
      centerColor: '#ffd996',
      message: [
        "By now, you weren't just someone I was getting to know. You were becoming someone I wanted to share my world with.",
        'The ordinary things started feeling a little less ordinary when I could share them with you.',
        'The pictures, the conversations, the random updates, the moments when we got to be together.',
        "I think there's something special about finding someone with whom even doing absolutely nothing can feel like doing something worthwhile.",
        "And I'm glad I got to discover that with you.",
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/september.jpg`,
      photoAlt: 'September memory keepsake frame for Kylah and Nick',
      photoCaption: '17 September · Sharing worlds',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [-3.8, 0, -45],
      floatConfig: {
        bobAmplitude: 0.13,
        bobSpeed: 0.92,
        tiltAmount: 0.08,
        spinSpeed: 0.11,
        phaseOffset: 2.3,
      },
      bloomScrollWindow: [0.35, 0.45],
    },
    {
      id: 'october',
      month: 'OCTOBER',
      date: '17 OCTOBER',
      title: 'GROWING CLOSER',
      flowerName: 'Lily',
      species: 'lily',
      petalColor: '#f6ecef',
      petalHighlight: '#ffd996',
      centerColor: '#d9964a',
      message: [
        'Somewhere along the way, this became more than just two people getting to know each other.',
        "We were creating memories, learning each other's ways, discovering what makes us happy and figuring out how to share our little worlds.",
        "Of course, no two people are exactly alike. But I think there's something beautiful about choosing to understand someone, even when you don't always see things the same way.",
        'And with every little moment, I found more reasons to appreciate having you in my life.',
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/october.jpg`,
      photoAlt: 'October memory keepsake frame for Kylah and Nick',
      photoCaption: '17 October · Growing closer',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [3.4, 0, -56],
      floatConfig: {
        bobAmplitude: 0.15,
        bobSpeed: 0.78,
        tiltAmount: 0.065,
        spinSpeed: -0.15,
        phaseOffset: 3.4,
      },
      bloomScrollWindow: [0.46, 0.56],
    },
    {
      id: 'november',
      month: 'NOVEMBER',
      date: '17 NOVEMBER',
      title: 'THROUGH EVERY LITTLE SEASON',
      flowerName: 'Ranunculus',
      species: 'ranunculus',
      petalColor: '#b79acb',
      petalHighlight: '#e8dcf2',
      centerColor: '#5d4078',
      message: [
        'Not every chapter of a story is made of sunshine.',
        "There are moments when we misunderstand each other, moments when our differences show, and moments when things aren't quite as easy.",
        'But those moments are part of our story too.',
        "What matters to me is that there's still so much worth appreciating, so much worth understanding, and so many more memories I'd love for us to create.",
        "I don't expect us to be perfect. I just hope we keep learning each other, growing together and finding our way through the different seasons.",
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/november.jpg`,
      photoAlt: 'November memory keepsake frame for Kylah and Nick',
      photoCaption: '17 November · Through every season',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [-3.2, 0, -67],
      floatConfig: {
        bobAmplitude: 0.14,
        bobSpeed: 0.88,
        tiltAmount: 0.07,
        spinSpeed: 0.13,
        phaseOffset: 4.5,
      },
      bloomScrollWindow: [0.57, 0.67],
    },
    {
      id: 'december',
      month: 'DECEMBER',
      date: '17 DECEMBER',
      title: 'STILL BLOOMING',
      flowerName: 'Dahlia',
      species: 'dahlia',
      petalColor: '#d995a6',
      petalHighlight: '#ffd996',
      centerColor: '#f4c878',
      message: [
        'Six chapters. Six little milestones. And somehow, here we are.',
        "When I look back at everything, I don't just see photographs or dates on a calendar. I see two people who have shared pieces of their lives with each other.",
        'I see the laughter, the conversations, the closeness, the little traditions and all those moments that might seem ordinary to anyone else but mean something to us.',
        "And if there's one thing I want you to take from this little garden, it's that I don't take those moments for granted.",
        "This isn't the end of our story. It's simply another beautiful page.",
        "And I'd really love to see what we write next.",
      ],
      photoUrl: `${import.meta.env.BASE_URL}photos/december.jpg`,
      photoAlt: 'December memory keepsake frame for Kylah and Nick',
      photoCaption: '17 December · Still blooming',
      flowerModelUrl: '',
      flowerTextureUrl: '',
      gardenPosition: [2.8, 0, -78],
      floatConfig: {
        bobAmplitude: 0.16,
        bobSpeed: 0.81,
        tiltAmount: 0.06,
        spinSpeed: -0.11,
        phaseOffset: 5.6,
      },
      bloomScrollWindow: [0.68, 0.78],
    },
  ] as ChapterConfig[],

  bouquet: {
    heading: 'Six flowers, one little universe.',
    subtext: 'Every month gathered together in the snow.',
    centerPosition: [0, 2.35, -88] as [number, number, number],
  },

  anniversaryLetter: {
    salutation: 'My love,',
    paragraphs: [
      'I wanted to do something a little different for our anniversary.',
      "I know flowers are beautiful, but they eventually fade. And although I would have loved to surprise you with a bouquet, I thought I'd make you something that could stay with you a little longer.",
      'So I made you this little garden.',
      'Every flower represents a month, every photograph holds a memory, and every little message is a piece of what these past six months have meant to me.',
      "I wish I could put into words every single thing I appreciate about you, but I think we'd need a much bigger website for that.",
      "Thank you for being part of my days, for sharing your little world with me, for the laughter, the conversations, the affection and the moments we've gotten to share.",
      "I know we're two different people, still learning, still figuring things out, and still discovering new things about each other. I don't expect every day to be perfect. I just hope we continue giving each other reasons to smile, reasons to understand one another and reasons to choose this little thing we're building.",
      "If I could give you one thing for this anniversary, it would be the ability to see yourself through my eyes, even for just a moment. Maybe then you'd understand just how special you've become to me.",
      'Happy anniversary, my love.',
      'Six months down, and hopefully a whole garden of memories still waiting for us.',
    ],
    closing: 'I love you. ❤️',
    signature: '— Nick',
  },

  finale: {
    title: 'Merry Christmas',
    subtitle: "And here's to all the chapters still waiting for us.",
    footer: 'Made with love, by Nick',
  },
} as const;
