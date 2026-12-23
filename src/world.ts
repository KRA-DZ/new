import Phaser from "phaser";
import {
  brushes,
  canvas,
  random,
  cityHouse,
  paintPlateau,
  paintRidge,
} from "./art";
export const halfW = 1600,
  halfH = 1300;
export const roomW = 640,
  roomH = 520;
export type Biome =
  | "pine"
  | "amber"
  | "river"
  | "ridge"
  | "ruins"
  | "camp"
  | "city";
const roomNames: [string, Biome][] = [
  ["Седой карниз", "ridge"],
  ["Каменоломня", "ridge"],
  ["Северный перевал", "ridge"],
  ["Пруд у сосен", "pine"],
  ["Грозовая гряда", "ridge"],
  ["Смоляная роща", "pine"],
  ["Бобровый плёс", "river"],
  ["Глухие сосны", "pine"],
  ["Тихий омут", "river"],
  ["Верхние руины", "ruins"],
  ["Старый тракт", "amber"],
  ["Терновый бор", "amber"],
  ["Угольный лагерь", "camp"],
  ["Пепельные руины", "ruins"],
  ["Каменный зуб", "ridge"],
  ["Лисья падь", "amber"],
  ["Янтарное озеро", "river"],
  ["Ивовые броды", "river"],
  ["Пригородная улица", "city"],
  ["Центральный перекрёсток", "city"],
  ["Заросший пруд", "river"],
  ["Медный уступ", "ridge"],
  ["Заливные луга", "amber"],
  ["Маркет и аптека", "city"],
  ["Гаражи и заправка", "city"],
];
const eastWestRoads = [-1030, -520, 15, 680, 1190];
export const locations = roomNames.map(([name, biome], id) => {
  const col = id % 5,
    row = Math.floor(id / 5),
    x = (col - 2) * roomW,
    y = (row - 2) * roomH;
  return {
    id,
    col,
    row,
    name,
    biome,
    x,
    y,
    left: x - roomW / 2,
    right: x + roomW / 2,
    top: y - roomH / 2,
    bottom: y + roomH / 2,
    roadY: eastWestRoads[row],
  };
});
export type Location = (typeof locations)[number];
export function locationAt(x: number, y: number) {
  const col = Math.max(0, Math.min(4, Math.floor((x + halfW) / roomW)));
  const row = Math.max(0, Math.min(4, Math.floor((y + halfH) / roomH)));
  return locations[row * 5 + col];
}
export function exitTo(room: Location, x: number, y: number) {
  if (x < room.left && room.col > 0 && Math.abs(y - room.roadY) < 24)
    return { room: locations[room.id - 1], entry: { x: room.left - 13, y } };
  if (x >= room.right && room.col < 4 && Math.abs(y - room.roadY) < 24)
    return { room: locations[room.id + 1], entry: { x: room.right + 13, y } };
  if (y < room.top && room.row > 0 && Math.abs(x - room.x) < 24)
    return { room: locations[room.id - 5], entry: { x, y: room.top - 13 } };
  if (y >= room.bottom && room.row < 4 && Math.abs(x - room.x) < 24)
    return { room: locations[room.id + 5], entry: { x, y: room.bottom + 13 } };
}
const atEdge = (x: number, y: number, room: Location) =>
  (Math.min(x - room.left, room.right - x) < 55 &&
    Math.abs(y - room.roadY) < 37) ||
  (Math.min(y - room.top, room.bottom - y) < 55 && Math.abs(x - room.x) < 37);
export const edgeSigns = locations.flatMap((room) => [
  ...(room.col > 0
    ? [{ x: room.left + 23, y: room.roadY - 28, key: "west" }]
    : []),
  ...(room.col < 4
    ? [{ x: room.right - 23, y: room.roadY - 28, key: "east" }]
    : []),
  ...(room.row > 0 ? [{ x: room.x + 30, y: room.top + 25, key: "north" }] : []),
  ...(room.row < 4
    ? [{ x: room.x + 30, y: room.bottom - 14, key: "south" }]
    : []),
]);
const ridgeClusters = locations
  .filter((l) => l.biome === "ridge")
  .flatMap((l) => [
    { x: l.x - 173, y: l.y - 107, w: 92, h: 61 },
    { x: l.x - 132, y: l.y - 50, w: 74, h: 38 },
    { x: l.x + 166, y: l.y + 97, w: 113, h: 60 },
    { x: l.x + 208, y: l.y + 103, w: 77, h: 42 },
  ]);
export const mines = ridgeClusters
  .filter((_, i) => i % 2 === 0)
  .map((r, i) => ({
    x: r.x,
    y: r.y + r.h + 21,
    key: i % 2 ? "ironOre" : "stoneOre",
  }));
export const river = (y: number) =>
  255 +
  Math.sin(y / 76) * 30 +
  Math.cos(y / 36) * 12 -
  Math.min(125, Math.max(0, y - 100) * 0.7);
const branches = [
  (x: number) => -686 + Math.sin(x / 135) * 85 + Math.cos(x / 62) * 17,
  (x: number) => 594 + Math.sin(x / 145) * 60 + Math.sin(x / 48) * 22,
];
export const ponds = [
  [-905, -309, 97, 62],
  [-570, 350, 112, 74],
  [-1180, 945, 158, 103],
  [823, -414, 120, 63],
  [1120, -905, 100, 86],
  [-517, -1050, 128, 56],
];
const crossings = [...new Set([...eastWestRoads, -260, 287, 802, 1110])];
const fordX = [-1280, -640, 0];
export const bridges = [
  ...crossings.map((y) => ({ x: river(y), y, vertical: false })),
  ...branches.flatMap((f) =>
    fordX.map((x) => ({ x, y: f(x), vertical: true })),
  ),
];
function water(x: number, y: number, pad: number) {
  return (
    Math.abs(x - river(y)) < 35 + pad ||
    (x < 315 &&
      branches.some(
        (f) => x <= river(f(x)) && Math.abs(y - f(x)) < 26 + pad,
      )) ||
    ponds.some(
      ([u, v, w, h]) =>
        ((x - u) / (w + pad)) ** 2 + ((y - v) / (h + pad)) ** 2 < 1,
    )
  );
}
export const wet = (x: number, y: number) =>
  water(x, y, 0) &&
  !bridges.some(
    (b) =>
      Math.abs(x - b.x) < (b.vertical ? 17 : 60) &&
      Math.abs(y - b.y) < (b.vertical ? 60 : 17),
  );
export const isCity = (x: number, y: number) =>
  locationAt(x, y).biome === "city" &&
  x >= 320 &&
  x < halfW &&
  y >= 260 &&
  y < halfH;
export const blocks = [
  { x: 485, y: 563, title: "Дом № 7", inset: 12 },
  { x: 805, y: 584, title: "Дом № 9", inset: 8 },
  { x: 1120, y: 550, title: "Мэрия", inset: 0 },
  { x: 485, y: 1040, title: "Маркет", inset: 0 },
  { x: 805, y: 1066, title: "Аптека", inset: 16 },
  { x: 1120, y: 1045, title: "Гараж", inset: 4 },
  { x: 1450, y: 1015, title: "Заправка", inset: 12 },
];
export const indoors = (p: Spot) =>
  blocks.find(
    (b) => Math.abs(b.x - p.x) < 108 - b.inset && p.y < b.y && p.y > b.y - 144,
  );
export const region = (x: number, y: number) => locationAt(x, y).name;
const path = (x: number, y: number, room = locationAt(x, y)) =>
  Math.min(
    Math.abs(
      y -
        room.roadY -
        17 *
          Math.sin((x - room.x) / 70) *
          Math.cos(((x - room.x) * Math.PI) / roomW),
    ) - 13,
    Math.abs(
      x -
        room.x -
        22 *
          Math.sin((y - room.y) / 67) *
          Math.cos(((y - room.y) * Math.PI) / roomH),
    ) - 12,
    Math.abs(y - 11 - 8 * Math.sin(x / 35)) - 13,
    Math.abs(x - 15 * Math.sin(y / 35)) - 11,
    Math.abs(y - 287 - 7 * Math.sin(x / 47)) - 13,
    Math.abs(y + 260 - 10 * Math.sin(x / 52)) - 11,
    Math.abs(y + 1030 - 34 * Math.sin((x - 240) / 138)) - 10,
    Math.abs(y - 802 - 54 * Math.sin((x - 100) / 185)) - 10,
    Math.abs(y - 1110 - 38 * Math.sin((x - 150) / 160)) - 10,
    Math.abs(x + 655 - 12 * Math.sin(y / 45)) - 11,
    Math.abs(x + 1270 - 24 * Math.sin((y - 590) / 199)) - 11,
    Math.abs(x - 725 - 72 * Math.sin(y / 160)) - 11,
    Math.abs(x - 1350 - 94 * Math.sin(y / 190)) - 11,
    Math.hypot(x * 0.52, (y + 4) * 0.83) - 46,
    Math.hypot(x + 104, y + 25) - 27,
    Math.hypot(x - 105, y + 25) - 27,
    Math.hypot(x - 106, y - 51) - 24,
  );
const palettes: Record<Biome, string[]> = {
  pine: ["#316354", "#3e7557", "#4d875c", "#629a62", "#73a66c"],
  amber: ["#88633d", "#a17d40", "#b9924a", "#c8a651", "#d7b85b"],
  river: ["#3f704a", "#53864f", "#689d55", "#82b459", "#a1bc64"],
  ridge: ["#514d50", "#655e54", "#7c745e", "#928667", "#a4987b"],
  ruins: ["#4c635b", "#597261", "#6e8264", "#85936d", "#969e77"],
  camp: ["#50894b", "#639a45", "#72aa48", "#82b849", "#91c44c"],
  city: ["#5e5557", "#6d6360", "#80716a", "#97857a", "#a49385"],
};
export function ground(scene: Phaser.Scene) {
  return locations.map((room) => {
    const floor = paintGround(scene, room);
    const key = "land-" + room.id;
    scene.textures.addCanvas(key, floor);
    return new Phaser.GameObjects.Image(scene, room.x, room.y, key).setDepth(
      -3000,
    );
  });
}
function paintGround(scene: Phaser.Scene, room: Location) {
  const r = random(193 + room.id * 187),
    c = canvas(roomW, roomH),
    { box, line, oval } = brushes(c);
  c.translate(-room.left, -room.top);
  const close = (x: number, y: number, pad: number) =>
    Math.abs(x - room.x) < roomW / 2 + pad &&
    Math.abs(y - room.y) < roomH / 2 + pad;
  function noise(x: number, y: number) {
    return (
      Math.sin(x / 23 + y / 14) +
      Math.sin(y / 23 - x / 16) +
      0.6 * Math.sin(x / 6 + y / 7)
    );
  }
  for (let y = room.top; y < room.bottom; y += 2)
    for (let x = room.left; x < room.right; x += 2) {
      let n = noise(x, y) + r() * 0.85,
        d = path(x, y, room) + n * 2 + r() * 3,
        index = Math.max(0, Math.min(4, Math.floor(2 + n * 0.86)));
      const a = palettes[room.biome];
      box(
        x,
        y,
        2,
        2,
        d < 0
          ? d > -4
            ? "#bb8c48"
            : n < -0.65
              ? "#d69854"
              : n > 1.3
                ? "#edb96b"
                : "#e4ad62"
          : a[index],
      );
    }
  for (let i = 0; i < 10160; i++) {
    let x = room.left + r() * roomW,
      y = room.top + r() * roomH;
    if (path(x, y) < -3) {
      if (r() < 0.45) {
        let w = 1 + ((r() * 5) | 0);
        box(x, y, w, 2, "#ac743d66");
        box(x, y, w - 1, 1, "#ffe19a99");
      }
      continue;
    }
    let color = r() < 0.45 ? "#33633355" : "#edff8055";
    box(x, y, (r() * 4 + 1) | 0, 1, color);
    if (r() < 0.32) {
      line(x - 1, y - 2, x, y, color);
      line(x + 2, y - 3, x + 1, y, color);
    }
  }
  for (let i = 0; i < 344; i++) {
    let x = room.left + r() * roomW,
      y = room.top + r() * roomH;
    if (path(x, y) < 5) continue;
    let a = ["#fff2b0", "#ffb816", "#fffef6", "#fa7152", "#bfb0ff"][
      (r() * 5) | 0
    ];
    for (let j = 0; j < 5; j++) {
      let u = x + r() * 15 - 7,
        v = y + r() * 9;
      box(u, v, 1, 3, "#467635");
      box(u - 1, v + 2, 4, 1, "#578239");
      box(u - 1, v - 1, 3, 2, a);
      box(u, v, 1, 1, "#ee9219");
    }
  }
  if (room.id === 12)
    for (let i = 0; i < 560; i++) {
      const y = 14 + r() * 70;
      const x = 150 - Math.max(0, y - 74) * 4 + r() * 16 - 8;
      oval(x, y, 3, 2, r() < 0.25 ? "#dea35d" : "#edb96b");
    }
  const img = (k: string) =>
    scene.textures.get(k).getSourceImage() as HTMLImageElement;
  const pavement = img("pavement");
  if (room.biome === "city")
    for (let y = room.top; y < room.bottom; y += 16)
      for (let x = room.left; x < room.right; x += 16) {
        const dx = Math.abs(((x + 8 - 304 + 400) % 400) - 200);
        const dy = Math.abs(((y + 8 - 288 + 432) % 432) - 216);
        const district = locationAt(x, y);
        const street =
            Math.abs(x - district.x) < 26 ||
            Math.abs(y - district.roadY) < 25 ||
            dx >= 170 ||
            dy >= 184,
          walkway = dx >= 144 || dy >= 160;
        const cell = street
          ? [80, r() < 0.92 ? 128 : 144]
          : walkway
            ? [112, 16]
            : r() < 0.18
              ? [16, 0]
              : [0, 0];
        box(x, y, 16, 16, street ? "#54505b" : "#756464");
        c.drawImage(pavement, cell[0], cell[1], 16, 16, x, y, 16, 16);
        if (walkway && !street) {
          box(x, y, 16, 16, "#b2a39988");
          box(x, y, 16, 1, "#e3c9b566");
          box(x, y, 1, 16, "#56445899");
        }
        if (dx < 160 && dy >= 176) {
          if (y % 432 === 288 && x % 32 === 0) box(x, y, 13, 2, "#c0ae85");
          if (dy === 184)
            box(x, y + (y % 432 < 288 ? 1 : 14), 16, 1, "#d1c1ae");
          if (dx === 152) box(x + 4, y, 7, 10, "#c1b4a4");
        }
        if (dy < 176 && dx >= 160) {
          if (x % 400 === 304 && y % 32 === 0) box(x, y, 2, 13, "#c0ae85");
          if (dx === 168)
            box(x + (x % 400 < 304 ? 1 : 14), y, 1, 16, "#d1c1ae");
          if (dy === 168) box(x, y + 4, 10, 7, "#c1b4a4");
        }
        if (street && r() < 0.13) {
          line(x + 3, y, x + 6, y + 6, "#393342");
          line(x + 6, y + 6, x + 13, y + 10, "#393342");
          line(x + 7, y + 6, x + 5, y + 14, "#393342");
        }
        if (r() < 0.015) c.drawImage(img("litter"), x, y);
      }
  for (const { x, y } of blocks) {
    if (!close(x, y, 145)) continue;
    for (let i = 0; i < 8; i++) {
      box(x - 16, y + i * 12, 32, 11, "#927875");
      box(x - 16, y + i * 12, 32, 2, "#b49d89");
    }
    for (let i = -1; i <= 1; i++) {
      box(x + 65 + 34 * i, y + 55, 2, 54, "#b39a7a");
      box(x + 65 + 34 * i, y + 54, 34, 2, "#b39a7a");
    }
  }
  const banks = [
    "#af974e",
    "#754537",
    "#523337",
    "#74c3a3",
    "#359faf",
    "#2288a2",
  ];
  function stream(
    from: number,
    to: number,
    curve: (n: number) => number,
    width: number,
  ) {
    for (let n = from; n < to; n++) {
      const centre = curve(n),
        span = width + Math.sin(n / 8) * 1.6 + r();
      for (const [i, tint] of banks.entries()) {
        const w = Math.round(span - [0, 1, 3, 5, 7, 10][i]);
        box(centre - w, n, w * 2, 1, tint);
      }
      if (r() < 0.72)
        box(
          centre + (r() - 0.5) * (width * 2 - 16),
          n,
          Math.floor(r() * 9) + 1,
          1,
          r() < 0.4 ? "#5ad1c9" : "#207591",
        );
    }
  }
  c.save();
  c.transform(0, 1, 1, 0, 0, 0);
  for (const f of branches) {
    let end = 0;
    while (end < river(f(end))) end++;
    stream(room.left, Math.min(end, room.right), f, 30);
  }
  c.restore();
  if (room.col === 2 || room.col === 3)
    stream(room.top, room.bottom, river, 39);
  for (const f of branches) {
    let x = 0;
    while (x < river(f(x))) x++;
    oval(x - 31, f(x), 20, 20, banks[5]);
  }
  for (const [x, y, w, h] of ponds) {
    if (!close(x, y, 165)) continue;
    banks.forEach((tint, i) => oval(x, y, w + 4 - i * 2, h + 4 - i * 2, tint));
    for (let i = 0; i < 115; i++) {
      const a = r() * Math.PI * 2,
        u = x + w * Math.cos(a),
        v = y + h * Math.sin(a);
      if (i % 3 === 0) {
        oval(u, v, 6, 3, "#58494a");
        oval(u, v - 2, 5, 3, "#928877");
        box(u - 2, v - 5, 4, 1, "#ddc492");
      } else
        for (let j = -2; j < 3; j++)
          line(
            u,
            v,
            u + j * 2,
            v - 3 - r() * 10,
            j % 2 ? "#4c7337" : "#99b84b",
          );
      box(
        x + (u - x) * r() * 0.87,
        y + (v - y) * r() * 0.82,
        3 + Math.floor(r() * 7),
        1,
        "#5ad1c9",
      );
    }
  }
  for (const b of bridges) {
    if (!close(b.x, b.y, 70)) continue;
    c.save();
    c.translate(Math.round(b.x), Math.round(b.y));
    if (b.vertical) c.rotate(Math.PI / 2);
    for (let i = -60; i < 60; i += 6) {
      box(i, -18, 6, 38, "#5e3830");
      box(i, -17, 5, 34, "#af5c36");
      box(i, -17, 2, 34, "#d7894a");
      box(i, -9 + r() * 12, 1, 10, "#92543e");
    }
    for (const j of [-17, 17])
      for (let i = -56; i <= 56; i += 16) {
        box(i - 3, j - 6, 7, 10, "#4e302c");
        oval(i, j - 6, 3, 2, "#edb273");
      }
    c.restore();
  }
  for (const plateau of plateaus)
    if (close(plateau.x, plateau.y, 160)) paintPlateau(c, plateau.x, plateau.y);
  for (const ridge of ridgeClusters)
    if (close(ridge.x, ridge.y, 120)) paintRidge(c, ridge);
  return c.canvas;
}
export type Spot = { x: number; y: number };
export const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const stations = [
  { x: -106, y: -33, key: "house" },
  { x: 104, y: -33, key: "mill" },
  { x: 0, y: -30, key: "pit" },
  { x: 109, y: 72, key: "shop" },
  { x: 4, y: 90, key: "walls" },
  { x: -103, y: 72, key: "hut" },
];
export const lairs = [
  { x: -455, y: 26, key: "orc", title: "Терновый король" },
  { x: 480, y: -25, key: "bones", title: "Каменный страж" },
  { x: -146, y: -462, key: "dead", title: "Пустая оболочка" },
];
const plateaus = [lairs[0], lairs[2]];
export type Collider = Spot & { half: number; depth: number; solid: boolean };
export function collider(
  x: number,
  y: number,
  half: number,
  depth: number,
  solid = true,
): Collider {
  return { x, y, half, depth, solid };
}
export function overlaps(rect: Collider, x: number, y: number) {
  return (
    rect.solid &&
    Math.abs(rect.x - x) < rect.half &&
    y < rect.y &&
    y > rect.y - rect.depth
  );
}
export function fixture(a: (typeof stations)[number]) {
  const half = a.key === "pit" ? 15 : a.key === "shop" ? 32 : 43;
  return collider(a.x, a.y, half, a.key === "pit" ? 12 : 32, a.key === "pit");
}
// Project onto exposed faces. At overlapping corners the closest point can be
// the intersection of one horizontal and one vertical edge.
export function unstick(
  actor: Spot,
  rects: Collider[],
  legal = (x: number, y: number) =>
    !wet(x, y) && Math.abs(x) < halfW - 8 && Math.abs(y) < halfH - 8,
) {
  if (!rects.some((a) => overlaps(a, actor.x, actor.y))) return;
  const nearby = rects.filter(
    (a) =>
      a.solid &&
      Math.abs(actor.x - a.x) < a.half + 96 &&
      actor.y > a.y - a.depth - 96 &&
      actor.y < a.y + 96,
  );
  const xs = [actor.x],
    ys = [actor.y];
  for (const a of nearby) {
    xs.push(a.x - a.half, a.x + a.half);
    ys.push(a.y - a.depth, a.y);
  }
  let best = Infinity,
    escape: Spot | undefined;
  for (const x of xs)
    for (const y of ys) {
      const d = (actor.x - x) ** 2 + (actor.y - y) ** 2;
      if (d >= best || !legal(x, y) || nearby.some((a) => overlaps(a, x, y)))
        continue;
      best = d;
      escape = { x, y };
    }
  if (escape) {
    actor.x = escape.x;
    actor.y = escape.y;
  }
}
// Four openings line up with the paths out of camp.
export type FenceSection = Spot & {
  wall: Collider;
  panels: Spot[];
  side: boolean;
  gate: boolean;
  open: boolean;
  hp: number;
  max: number;
};
export function fenceLayout() {
  const sections: FenceSection[] = [];
  const posts: Spot[] = [];
  const add = (
    x: number,
    y: number,
    side: boolean,
    gate: boolean,
    from: number,
    to: number,
  ) => {
    const wall = side
      ? collider(x, to + 0.4, 5, to - from + 0.8, false)
      : collider((from + to) / 2, y, (to - from) / 2 + 0.4, 8, false);
    const panels: Spot[] = [];
    const count = gate ? 1 : Math.ceil((to - from) / 16);
    for (let i = 0; i < count; i++) {
      const point = from + ((to - from) * (i + 0.5)) / count;
      panels.push(side ? { x, y: point + 5 } : { x: point, y });
    }
    sections.push({
      x,
      y,
      wall,
      panels,
      side,
      gate,
      open: false,
      hp: 0,
      max: 0,
    });
    if (gate)
      posts.push(
        ...(side
          ? [
              { x, y: from },
              { x, y: to },
            ]
          : [
              { x: from, y },
              { x: to, y },
            ]),
      );
  };
  for (const y of [-101, 122]) {
    add(-93, y, false, false, -169, -18);
    add(0, y, false, true, -18, 18);
    add(93, y, false, false, 18, 169);
  }
  for (const x of [-164, 164]) {
    add(x, -48, true, false, -107, -5);
    add(x, 14, true, true, -5, 33);
    add(x, 78, true, false, 33, 121);
  }
  return { sections, posts, walls: sections.map((s) => s.wall) };
}
export function cliffWalls() {
  const walls: Collider[] = [];
  for (const { x, y } of plateaus) {
    if (!plateaus.some((p) => p.x === x && p.y === y - 156))
      walls.push(collider(x - 2, y - 64, 102, 9));
    for (const sign of [-1, 1]) {
      walls.push(collider(x - 2 + sign * 99, y + 95, 6, 168));
      walls.push(collider(x + sign * 61, y + 95, 44, 47));
    }
  }
  for (const ridge of ridgeClusters) {
    for (let offset = -ridge.h + 12; offset < ridge.h - 10; offset += 12) {
      const half = ridge.w * Math.sqrt(1 - (offset / ridge.h) ** 2) * 0.86;
      walls.push(collider(ridge.x, ridge.y + offset + 12, half, 13));
    }
  }
  return walls;
}
// Jobs change rarely. Search the camp grid only on assignment or when new walls go up.
export function campRoute(
  start: Spot,
  target: Spot,
  rects: Collider[],
): Spot[] {
  const local = rects.filter(
    (a) => a.solid && Math.abs(a.x) < 300 && Math.abs(a.y) < 255,
  );
  const blocked = (x: number, y: number) =>
    wet(x, y) || local.some((a) => overlaps(a, x, y));
  type Node = Spot & { parent?: Node };
  const queue: Node[] = [{ x: start.x, y: start.y }];
  const visited = new Set<number>();
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (dist(current, target) < 6) {
      const route = [target];
      let node: Node | undefined = current;
      while (node.parent) {
        route.push(node);
        node = node.parent;
      }
      return route.reverse();
    }
    for (const [dx, dy] of [
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8],
    ]) {
      const x = current.x + dx,
        y = current.y + dy;
      const id = Math.round(x) + 1024 * Math.round(y);
      if (visited.has(id) || Math.abs(x) > 284 || Math.abs(y) > 245) continue;
      visited.add(id);
      if (!blocked(x, y)) queue.push({ x, y, parent: current });
    }
  }
  return [];
}
export type Tree = Spot & {
  pic: Phaser.GameObjects.Image;
  hp: number;
  kind: number;
  trunk: Collider;
  respawn: number;
};
export function populate(s: Phaser.Scene) {
  let trees: Tree[] = [],
    r = random(235);
  // Keep the thousands of static sprites off Phaser's display list until their sector is visible.
  const scenery: Phaser.GameObjects.Image[] = [];
  function put(x: number, y: number, k: string, w = 1) {
    const shadow = new Phaser.GameObjects.Image(s, x + 2, y - 2, "shade")
      .setScale(w, Math.min(1.7, w))
      .setDepth(-1500);
    const pic = new Phaser.GameObjects.Image(s, x, y, k)
      .setOrigin(0.5, 1)
      .setDepth(y);
    scenery.push(shadow, pic);
    return pic;
  }
  put(0, -30, "pit");
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 1])
      put(480 + side * 77, -144 + i * 40, "pillar", 0.7);
  put(480, 13, "rune", 2).setDepth(-1450);
  put(414, 11, "statue");
  put(548, 11, "statue");
  put(crypt.x, crypt.y, "hatch", 1.3);
  for (const { x, y, vertical } of bridges)
    for (const d of [-1, 1])
      put(
        Math.round(x + d * (vertical ? 19 : 54)),
        Math.round(y + d * (vertical ? 54 : 19)),
        "lamp",
        0.45,
      );
  for (const sign of edgeSigns) put(sign.x, sign.y, "exit-" + sign.key);
  const ore = mines.map((m) => ({ ...m, pic: put(m.x, m.y, m.key), hp: 3 }));
  const obstacles: Collider[] = [],
    roofs: Phaser.GameObjects.Image[] = [];
  function prop(x: number, y: number, k: string) {
    const pic = put(x, y, k);
    obstacles.push(
      collider(x, y, pic.width / 2 + 1, Math.min(16, pic.height * 0.6)),
    );
  }
  for (const [i, { x, y, title, inset }] of blocks.entries()) {
    put(x + 52, y - 100, "stairs");
    cityHouse(s, i, title, inset);
    s.add
      .image(x, y, "floor" + i)
      .setOrigin(0.5, 1)
      .setDepth(-2000);
    roofs.push(
      s.add
        .image(x, y, "roof" + i)
        .setOrigin(0.5, 1)
        .setDepth(y - 0.1),
    );
    obstacles.push(
      collider(x, y - 121, 112 - inset, 23),
      collider(x - 32, y - 90, 6, 54),
      collider(x - 32, y - 5, 6, 51),
    );
    for (const d of [-1, 1]) {
      obstacles.push(
        collider(x + d * (108 - inset), y, 6, 144),
        collider(x + d * (63 - inset / 2), y, 51 - inset / 2, 9),
      );
      put(x + d * 140, y + 20, "streetlamp");
      put(x + d * 133, y - 165, "tires");
      for (let j = 0; j < 3; j++) prop(x + d * (38 + 32 * j), y - 177, "wire");
      for (let j = 0; j < 4; j++) put(x + d * (50 + 16 * j), y - 155, "rubble");
      put(x + d * 141, y + 114, d === 1 ? "hydrant" : "stopSign");
      put(x + d * 43, y + 13, "bricks");
      put(x + d * 80, y + 8, "barrelRust");
    }
    const items = [
      ["fridge", "cart", "vending"],
      ["barrelRust", "tires", "generator"],
      ["bed", "bench", "fridge"],
      ["shelf", "shelf", "fridge"],
      ["vending", "bench", "generator"],
      ["fridge", "bed", "bench"],
    ][i % 6];
    prop(x - 86 + inset, y - 96, items[0]);
    prop(x + 48, y - 68, items[1]);
    prop(x + 86 - inset, y - 101, items[2]);
    prop(x + 12, y - 102, "shelf");
    prop(x - 77 + inset, y - 20, "bench");
    for (let j = 0; j < 4; j++) prop(x - 122 + j * 16, y + 70, "reinforced");
    prop(x - 78, y + 58, "barrelRust");
    prop(x - 134, y + 88, "cart");
    prop(x + 180, y + 20, i % 2 ? "rustcar" : "wreck");
    for (let j = 0; j < 5; j++)
      put(
        x + Math.floor(r() * 250) - 125,
        y + Math.floor(r() * 74) + 24,
        ["litter", "tires", "trash", "traffic", "debris"][j],
        0.45,
      );
    obstacles.push(collider(x + 82, y + 89, 14, 31));
  }
  for (const [x, y, key] of [
    [1060, 622, "hydrant"],
    [1460, 644, "wreck"],
    [1355, 589, "stopSign"],
    [1390, 929, "generator"],
    [1383, 929, "barrelRust"],
    [1472, 1054, "traffic"],
    [842, 1100, "cart"],
    [548, 1088, "bench"],
    [420, 1108, "vending"],
    [554, 616, "tires"],
    [863, 640, "bench"],
    [464, 600, "streetlamp"],
  ] as const)
    prop(x, y, key);
  for (const [x, y] of [
    [-1020, -1099],
    [-1100, 220],
    [850, -940],
    [1220, -225],
    [-710, 945],
  ]) {
    put(x, y, "rune", 2).setDepth(-1450);
    for (const d of [-1, 1]) {
      put(x + d * 44, y - 23, "pillar");
      put(x + d * 58, y + 32, "statue");
    }
  }
  for (const [x, y] of [
    [-219, 42],
    [-97, 212],
    [75, 255],
    [323, 46],
    [60, -179],
    [-780, 65],
    [-826, 267],
  ]) {
    for (let i = 0; i < 3; i++) put(x + i * 16, y, "wall");
    put(x - 11, y, "lamp", 0.45);
    put(x + 40, y + 6, "berries", 0.5);
  }
  const addTree = (x: number, y: number, kind: number) => {
    let pic = put(x, y, "tree" + kind, 1.12);
    trees.push({
      x,
      y,
      pic,
      hp: 3,
      kind,
      respawn: 0,
      trunk: collider(x, y + 5, 7, 10),
    });
  };
  for (let [x, y, k] of [
    [-53, 61, 4],
    [-194, -29, 1],
    [-179, 73, 0],
    [-188, 106, 5],
    [195, 43, 0],
    [195, -7, 4],
    [181, 99, 5],
    [-41, -80, 4],
    [44, -81, 1],
    [-68, -138, 6],
    [47, -140, 4],
    [-83, 171, 0],
    [84, 183, 1],
    [153, 182, 4],
    [-148, 181, 2],
  ])
    addTree(x, y, k);
  for (let i = 0; i < 12500; i++) {
    let x = Math.round((r() * 2 - 1) * (halfW - 20)),
      y = Math.round((r() * 2 - 1) * (halfH - 20));
    if (
      isCity(x, y) ||
      atEdge(x, y, locationAt(x, y)) ||
      ridgeClusters.some(
        (r) => Math.abs(x - r.x) < r.w + 20 && Math.abs(y - r.y) < r.h + 40,
      ) ||
      plateaus.some(
        (p) => Math.abs(p.x - x) < 125 && Math.abs(p.y - y) < 169,
      ) ||
      dist({ x, y }, crypt) < 55 ||
      (Math.abs(x) < 178 && y > -120 && y < 175) ||
      path(x, y) < 7 ||
      water(x, y, 16) ||
      lairs.some((l) => dist(l, { x, y }) < 95) ||
      dist({ x, y }, { x: 0, y: 300 }) < 95 ||
      trees.some(
        (t) => Math.abs(t.x - x) < 32 && (t.x - x) ** 2 + (t.y - y) ** 2 < 1024,
      )
    )
      continue;
    let k =
      x < -200
        ? r() < 0.6
          ? 2
          : 1
        : y < -130
          ? r() < 0.5
            ? 4
            : 5
          : r() < 0.46
            ? 0
            : r() < 0.35
              ? 1
              : r() < 0.55
                ? 4
                : 6;
    addTree(x, y, k);
  }
  for (let i = 0; i < 5200; i++) {
    let x = Math.round((r() * 2 - 1) * (halfW - 20)),
      y = Math.round((r() * 2 - 1) * (halfH - 20));
    if (
      isCity(x, y) ||
      atEdge(x, y, locationAt(x, y)) ||
      ridgeClusters.some(
        (r) => Math.abs(x - r.x) < r.w + 20 && Math.abs(y - r.y) < r.h + 40,
      ) ||
      plateaus.some(
        (p) => Math.abs(p.x - x) < 125 && Math.abs(p.y - y) < 169,
      ) ||
      dist({ x, y }, crypt) < 55 ||
      path(x, y) < 17 ||
      water(x, y, 10) ||
      (Math.abs(x) < 176 && Math.abs(y) < 128)
    )
      continue;
    put(
      x,
      y,
      i % 4 === 0
        ? "berries"
        : i % 4 === 1
          ? "mushroom"
          : "shrub" + (x < -230 ? 2 : 0),
      i % 4 < 2 ? 0.4 : 0.9,
    );
  }
  return { trees, put, obstacles, roofs, scenery, ore };
}

export const crypt = { x: 434, y: -84 };
export const caches = blocks.flatMap(({ x, y }, i) => [
  {
    x: x - 72,
    y: y - 68,
    texture: "loot",
    name: "ящик",
    scrap: 2,
    tools: 2,
    parts: 0,
  },
  {
    x: x + 76,
    y: y - 42,
    texture: "locker",
    name: "шкафчик",
    scrap: 1,
    tools: 1,
    parts: 2,
  },
  {
    x: x + 82,
    y: y + 92,
    texture: i % 2 ? "wreck" : "rustcar",
    name: "багажник",
    scrap: 4,
    tools: 0,
    parts: 1,
  },
]);
type InteriorProp = Spot & { key: string; action: string; target?: Room };
type Interior = {
  x: number;
  name: string;
  props: InteriorProp[];
  walls?: Collider[];
  enemy?: Spot;
};
export type Room = string;
export const floorEntries = blocks.map((b, i) => ({
  x: b.x + 52,
  y: b.y - 100,
  target: "city-" + i,
  title: b.title,
  basement: i === 6,
}));
export const rooms: Record<Room, Interior> = {
  house: {
    x: 3060,
    name: "Главный дом",
    props: [
      { x: 3004, y: -13, key: "bed", action: "Отдохнуть до рассвета" },
      { x: 3058, y: -32, key: "chest", action: "Расширить заплечный мешок" },
      { x: 3114, y: -27, key: "rack", action: "Улучшить топор" },
      { x: 3005, y: 33, key: "lamp", action: "Улучшить фонарь" },
      {
        x: 3116,
        y: 24,
        key: "stairs",
        action: "Подняться на 2-й этаж",
        target: "attic",
      },
      { x: 3060, y: 59, key: "mat", action: "Выйти во двор" },
    ],
  },
  crypt: {
    x: 4450,
    name: "Подземный бункер",
    props: [
      { x: 4450, y: -30, key: "loot", action: "Обыскать тайник" },
      {
        x: 4504,
        y: -15,
        key: "stairs",
        action: "Спуститься в подвал",
        target: "vault",
      },
      { x: 4450, y: 59, key: "exitDoor", action: "Вернуться к руинам" },
    ],
  },
};
for (const [id, title, x, returnTo, hostile] of [
  ["attic", "Главный дом · 2-й этаж", 3600, "house", false],
  ["vault", "Усыпальница · подвал", 5000, "crypt", true],
  ...floorEntries.map(
    (b, i) =>
      [
        b.target,
        b.title + (b.basement ? " · подвал" : " · 2-й этаж"),
        5560 + i * 500,
        undefined,
        true,
      ] as const,
  ),
] as const) {
  const mirrored = Math.floor(x / 500) % 2 === 0 ? 1 : -1;
  const partition = x + 18 * mirrored;
  rooms[id] = {
    x,
    name: title,
    props: [
      {
        x: x - 49 * mirrored,
        y: 42,
        key: "stairs",
        action:
          returnTo === "crypt" || id === "city-6" ? "Подняться" : "Спуститься",
        target: returnTo,
      },
      { x: partition, y: 9, key: "reinforced", action: "Разобрать баррикаду" },
      {
        x: x + 52 * mirrored,
        y: -26,
        key: id === "attic" ? "shelf" : "locker",
        action: "Обыскать тайник",
      },
    ],
    walls: [
      collider(partition, -5, 5, 50),
      collider(partition, 59, 5, 46),
      collider(partition, 13, 5, 18),
    ],
    enemy: hostile ? { x: x + 52 * mirrored, y: -5 } : undefined,
  };
}
export function interiors(scene: Phaser.Scene) {
  const gates = new Map<Room, Phaser.GameObjects.Image>();
  for (const [key, room] of Object.entries(rooms)) {
    const c = canvas(180, 130),
      { box, line } = brushes(c);
    const wooden = key === "house" || key === "attic",
      r = random(71);
    box(0, 0, 180, 130, "#211c27");
    box(3, 3, 174, 124, wooden ? "#624033" : "#494851");
    for (let y = 26; y < 123; y += 8)
      for (let x = 6; x < 174; x += 28) {
        box(
          x,
          y,
          27,
          7,
          wooden
            ? r() < 0.5
              ? "#986740"
              : "#a47549"
            : r() < 0.5
              ? "#63616b"
              : "#716c72",
        );
        line(x, y, x + 26, y, wooden ? "#c38b53" : "#8a8589");
      }
    for (let x = 8; x < 177; x += 12)
      box(x, 5, 10, 17, wooden ? "#9f633c" : "#717279");
    box(6, 23, 168, 4, wooden ? "#db9e60" : "#afa5a0");
    box(70, 49, 40, 59, wooden ? "#773e45" : "#555356");
    box(74, 54, 32, 49, wooden ? "#a25948" : "#726269");
    if (wooden) {
      for (const x of [18, 142]) {
        box(x, 7, 19, 15, "#39273a");
        box(x + 2, 9, 15, 11, "#ef9b4a");
        box(x + 3, 10, 13, 9, "#ffe394");
        box(x + 9, 8, 2, 13, "#604132");
        box(x + 1, 14, 17, 2, "#604132");
      }
      for (const y of [55, 98])
        for (let x = 78; x < 105; x += 6) box(x, y, 3, 2, "#e8b664");
      for (const x of [14, 154]) {
        box(x, 96, 12, 10, "#653c2d");
        box(x - 1, 95, 14, 3, "#bf693b");
        for (let i = 0; i < 6; i++)
          line(
            x + 6,
            94,
            x + r() * 14,
            83 + r() * 8,
            i % 2 ? "#7a9c46" : "#426443",
            3,
          );
      }
    }
    if (room.walls) {
      for (const wall of room.walls.slice(0, 2)) {
        const x = wall.x - room.x + 90,
          y = wall.y + 65 - wall.depth;
        box(x - 5, y, 10, wall.depth, "#332936");
        box(x - 3, y, 6, wall.depth, wooden ? "#ac7756" : "#826969");
        for (let i = 0; i < wall.depth; i += 7)
          box(x - 2, y + i, 7, 1, "#d1a283");
      }
      const shelf = scene.textures
        .get("shelf")
        .getSourceImage() as HTMLCanvasElement;
      const locker = room.props[2];
      c.drawImage(shelf, locker.x - room.x + 90 - 16, 22);
      box(14, 101, 31, 9, "#533b44");
    }
    scene.textures.addCanvas("room-" + key, c.canvas);
    scene.add.image(room.x, 0, "room-" + key).setDepth(-3000);
    for (const prop of room.props) {
      const image = scene.add
        .image(prop.x, prop.y, prop.key)
        .setOrigin(0.5, 1)
        .setDepth(prop.y);
      if (prop.key === "reinforced") gates.set(key, image);
    }
    for (const x of [room.x - 76, room.x + 76]) {
      scene.add.image(x, -40, "lamp").setOrigin(0.5, 1).setDepth(-40);
      scene.add.image(x, -61, "glow").setScale(0.53).setDepth(-30);
    }
  }
  return gates;
}
