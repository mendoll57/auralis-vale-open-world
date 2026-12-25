// config.js — the valley on paper: world size, landmarks, roads, the
// quest chain with its rewards, the villagers and their daily rounds.
// Rendering and systems read this data; nothing here draws or mutates.

export const WORLD_W = 3400;
export const WORLD_H = 2400;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Six named landmarks anchor exploration, the maps and the compass.
export const LANDMARKS = [
  { id: "village", name: "Sunpetal Village", icon: "🏡", x: 1700, y: 1520, r: 430,
    blurb: "Lanterns, market stalls and the smell of warm bread." },
  { id: "forest", name: "Whisperpine Forest", icon: "🌲", x: 640, y: 830, r: 470,
    blurb: "Pines that repeat what the wind told them." },
  { id: "lake", name: "Mirrorlake", icon: "🪞", x: 2520, y: 760, r: 360,
    blurb: "Still water that keeps a second sky." },
  { id: "peak", name: "Dawnspire Peak", icon: "⛰️", x: 760, y: 330, r: 400,
    blurb: "First light in the vale lands here." },
  { id: "ruins", name: "Ruins of Ondrel", icon: "🏛️", x: 2720, y: 330, r: 380,
    blurb: "Broken arches where sun-crystals sleep." },
  { id: "harbor", name: "Gullsong Harbor", icon: "⚓", x: 2780, y: 1920, r: 420,
    blurb: "Gulls, nets, and a lighthouse that never blinks." },
];

export function landmarkById(id) { return LANDMARKS.find((l) => l.id === id); }

// Roads are polylines the renderer strokes as packed-dirt routes and the
// maps redraw at small scale, so the map always matches the world.
export const ROADS = [
  [[1700, 1520], [1380, 1330], [1080, 1120], [820, 940], [640, 830]],      // village -> forest
  [[820, 940], [790, 640], [760, 430]],                                   // forest -> peak
  [[1700, 1520], [1980, 1280], [2240, 1060], [2420, 900]],                // village -> lake shore
  [[2420, 900], [2560, 640], [2640, 470], [2720, 380]],                   // lake -> ruins
  [[1700, 1520], [2050, 1640], [2380, 1780], [2660, 1880], [2780, 1920]], // village -> harbor
  [[1700, 1520], [1700, 1180], [1760, 900], [1980, 720], [2280, 640]],    // north meadow road
];

// The river runs from Mirrorlake's south shore down to the harbor bay.
export const RIVER = [[2520, 940], [2600, 1180], [2500, 1420], [2560, 1660], [2720, 1880]];
export const LAKE = { x: 2520, y: 760, rx: 300, ry: 205 };
export const BAY = { x: 2960, y: 2070, rx: 430, ry: 300 };
export const WATERFALL = { x: 1010, y: 470, poolX: 1040, poolY: 620 };
export const SHRINE = { x: 760, y: 300 };
export const LIGHTHOUSE = { x: 3010, y: 1830 };
export const FISHING_DOCK = { x: 2680, y: 1960 };
export const MARKET_STALL = { x: 1785, y: 1445 };
export const HORSE_HOME = { x: 1520, y: 1640 };
// Tall landmark structures that pull the eye across the valley and
// silhouette on the horizon: Sunpetal's clock tower, the windmill over
// the east fields, and the lantern-hung elder tree of Whisperpine.
export const CLOCK_TOWER = { x: 1600, y: 1385 };
export const WINDMILL = { x: 2080, y: 1410 };
export const ELDER_TREE = { x: 620, y: 800 };

// Six quest stages; each names its objective marker and its reward so the
// quest panel can always show task + reward together.
export const QUESTS = [
  { title: "The Vale Awakens", text: "Speak with Elder Mira in Sunpetal Village.",
    reward: "Reward: 🪙 10 coins · ⭐ 20 XP", target: { x: 1660, y: 1460 } },
  { title: "Moon-Herbs for Mira", text: "Gather 3 moon-herbs glowing in Whisperpine Forest (🌿 0/3).",
    reward: "Reward: 🪙 15 coins · 🍲 soup recipe", target: { x: 640, y: 830 } },
  { title: "The Fisher's Blessing", text: "Catch a fish from the Gullsong Harbor dock.",
    reward: "Reward: 🪙 12 coins · ⭐ 30 XP", target: { x: 2680, y: 1960 } },
  { title: "Crystals of Ondrel", text: "Recover 3 sun-crystals from the slime-guarded Ruins of Ondrel (💎 0/3).",
    reward: "Reward: 🪙 25 coins · ⭐ 50 XP", target: { x: 2720, y: 330 } },
  { title: "Relight the Dawn", text: "Carry the sun-crystals to the Dawn Shrine on Dawnspire Peak.",
    reward: "Reward: 🏆 Dawnbearer · the vale glows", target: { x: 760, y: 300 } },
  { title: "Home by Lanternlight", text: "Return to Elder Mira in Sunpetal Village.",
    reward: "Reward: 🪙 40 coins · ⭐ 100 XP · 🏆 Vale Legend", target: { x: 1660, y: 1460 } },
];

// Villagers keep a daily round: home at night, work by day, shelter in rain.
// spots are [hour, x, y] waypoints; dialogue lines rotate per quest stage.
export const NPC_DEFS = [
  { name: "Elder Mira", role: "elder", color: "#8e6cc8", home: [1660, 1460],
    spots: [[6, 1660, 1460], [9, 1700, 1500], [17, 1740, 1470], [21, 1660, 1460]],
    lines: ["The dawn shrine has gone dark, Wren. The vale is forgetting its mornings.",
            "Moon-herbs glow silver-blue under the pines. Three will do.",
            "A fisher's blessing first — the harbor keeps old courtesies.",
            "Ondrel's slimes guard what the old builders left. Mind your swing.",
            "To the peak with you. Light the shrine before the mist settles.",
            "You did it. Look — every lantern in the vale is answering."] },
  { name: "Tomas the Baker", role: "shop", color: "#c8734a", home: [1785, 1445],
    spots: [[6, 1785, 1445], [20, 1785, 1445], [22, 1830, 1560]],
    lines: ["Warm bread, berries, soup — step up, wanderer!"] },
  { name: "Pip", role: "kid", color: "#4a9ec8", home: [1600, 1580],
    spots: [[7, 1600, 1580], [10, 1860, 1620], [14, 1500, 1400], [19, 1600, 1580]],
    lines: ["I raced Bramble yesterday. The horse won. Again.",
            "Did you see the lighthouse beam? It sweeps the whole bay!"] },
  { name: "Sella the Fisher", role: "fisher", color: "#3f8f7a", home: [2700, 1900],
    spots: [[5, 2680, 1960], [12, 2740, 1880], [18, 2680, 1960], [22, 2700, 1900]],
    lines: ["Cast from the dock, strike when the needle's in the green.",
            "Mirrorlake fish jump at dawn. Harbor fish jump at compliments."] },
  { name: "Old Bram", role: "hermit", color: "#7a7f8a", home: [700, 760],
    spots: [[6, 700, 760], [11, 560, 900], [18, 700, 760]],
    lines: ["Pines whisper, mushrooms glow, herbs hum. Forest keeps its own choir."] },
  { name: "Warden Ilya", role: "warden", color: "#b04a5a", home: [2620, 420],
    spots: [[6, 2620, 420], [12, 2720, 360], [19, 2620, 420]],
    lines: ["Slimes nest in Ondrel. Bonk them kindly; they drop coins and pride."] },
  { name: "Nix the Cartographer", role: "mapper", color: "#4a6cc8", home: [1900, 1360],
    spots: [[7, 1900, 1360], [13, 2100, 1150], [19, 1900, 1360]],
    lines: ["Press Tab — my map marks every road, or click a landmark to travel.",
            "Six landmarks, one valley. Discover them all and I'll be jealous."] },
  { name: "Mother Fen", role: "cook", color: "#c8a24a", home: [1560, 1470],
    spots: [[6, 1560, 1470], [12, 1640, 1560], [20, 1560, 1470]],
    lines: ["Berry plus moon-herb at a campfire makes soup that mends anything.",
            "Eat with Q when the road bites back, dear."] },
];

// Shop stock: price, blurb and the effect systems.js applies on purchase.
export const SHOP_ITEMS = [
  { id: "berry", label: "🫐 Berry", price: 3, blurb: "for soup & snacking" },
  { id: "bread", label: "🍞 Warm bread", price: 5, blurb: "+40 HP, still steaming" },
  { id: "soup", label: "🍲 Berry-herb soup", price: 12, blurb: "full restore, carry it with Q" },
  { id: "lantern", label: "🏮 Travel lantern", price: 20, blurb: "a wider light at night" },
  { id: "boots", label: "🥾 Swift boots", price: 30, blurb: "+18% walk & sprint speed" },
];

export const ACHIEVEMENTS = [
  { id: "first-steps", label: "First Steps", hint: "Leave Sunpetal Village" },
  { id: "rider", label: "Vale Rider", hint: "Ride Bramble the horse" },
  { id: "angler", label: "Harbor Angler", hint: "Catch your first fish" },
  { id: "chef", label: "Campfire Chef", hint: "Cook a berry-herb soup" },
  { id: "slime", label: "Slime Bonker", hint: "Bonk 5 slimes" },
  { id: "rich", label: "Coin Collector", hint: "Hold 25 coins" },
  { id: "explorer", label: "Vale Explorer", hint: "Discover all 6 landmarks" },
  { id: "dawn", label: "Dawnbearer", hint: "Relight the Dawn Shrine" },
];
