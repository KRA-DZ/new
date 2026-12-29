import { blocks, partitions, ferry } from "./district";
import { treeKinds } from "./expedition";
export { blocks } from "./district";
import Phaser from "phaser";
import {
  brushes,
  ink,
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
export const ridgeClusters = locations
  .filter((l) => l.biome === "ridge")
  .flatMap((l) => [
    {
      x: l.x - 173,
      y: l.y - 107 + 9 * (l.id % 3),
      w: 82 + (l.id % 4) * 9,
      h: 61,
    },
    { x: l.x - 132 - (l.id % 3) * 49, y: l.y - 50, w: 66, h: 35 },
    { x: l.x + 166, y: l.y + 97, w: 90 + 9 * (l.id % 3), h: 60 },
    { x: l.x + 208, y: l.y + (l.id % 2 ? 141 : 60), w: 77, h: 42 },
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
export const indoors = (p: Spot) =>
  blocks.find(
    (b) =>
      Math.abs(b.x - p.x) < b.width / 2 - 4 && p.y < b.y && p.y > b.y - b.depth,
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
  if (room.id === 24) {
    // Canal basin behind the old industrial loading dock.
    for (const [w, color] of [
      [100, "#524553"],
      [96, "#b89774"],
      [89, "#3d6268"],
      [81, "#317e87"],
    ] as const) {
      box(1054, 1135, w, 32, color);
    }
    for (let i = 0; i < 34; i++)
      box(1057 + r() * 70, 1137 + r() * 28, 4, 1, "#63a9a7");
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
  for (const [i, block] of blocks.entries()) {
    const { x, y, width, depth, style, furnishings: items } = block;
    const half = width / 2;
    put(x + 52, y - 100, "stairs").setDepth(-1450);
    cityHouse(s, i, block);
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
      collider(x, y - depth + 18, half, 18),
      ...partitions(block).map((w) =>
        collider(x + w.x, y + w.y, w.half, w.depth),
      ),
    );
    for (const d of [-1, 1]) {
      obstacles.push(
        collider(x + d * (half - 4), y, 6, depth),
        collider(x + (d * (half + 12)) / 2, y, (half - 12) / 2, 9),
      );
      put(x + d * (half + 11), y + 18, "streetlamp");
      for (let j = 0; j < (i % 3) + 1; j++)
        put(x + d * (40 + 18 * j), y - depth - 7, "rubble");
      if (style === "garage" || style === "fuel") {
        for (let j = 0; j < 3; j++)
          prop(x + d * (44 + 28 * j), y - depth - 28, "wire");
        prop(x + d * 48, y + 44, "barrelRust");
        put(x + d * 54, y + 54, "traffic");
      } else if (style === "villa" || style === "flats") {
        put(x + d * 42, y + 17, "berries");
        put(x + d * 69, y + 18, "shrub0");
      } else if (style === "civic") {
        put(x + d * 61, y + 19, "statue");
        put(x + d * 97, y + 21, "pillar");
      } else {
        put(x + d * 41, y + 14, i % 2 ? "cart" : "bench");
        put(x + d * 87, y + 29, "bricks");
      }
    }
    prop(x - half + 18, y - depth + 44, items[0]);
    prop(x + 47, y - 55, items[1]);
    prop(x + half - 14, y - depth + 40, items[2]);
    prop(x - 65, y - 16, items[3]);
    if (depth > 150)
      prop(x + 6, y - depth + 38, style === "garage" ? "tires" : "shelf");
    if (style === "market")
      for (const q of [-130, -97]) prop(x - 64, y + q, "shelf");
    if (style === "tower" || style === "flats") prop(x - 67, y - 110, "bed");
    for (let j = 0; j < 2 + (i % 4); j++)
      prop(x - 121 + j * 16, y + 70, "reinforced");
    if (style === "garage") put(x - 38, y + 34, "wreck");
    if (i % 2 === 0) prop(x - 80, y + 53, "barrelRust");
    if (i === 2 || i === 5) prop(x + 155, y + 32, "rustcar");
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
    [1390, 1069, "generator"],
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
  for (const [i, site] of ferry.entries()) {
    put(site.x, site.y + 9, "plot").setDepth(-1400);
    put(site.x - 25, site.y - 4, "lamp", 0.5);
    put(site.x - 25, site.y - 14, "sign", 0.6);
    if (i === 0)
      for (let j = 0; j < 4; j++)
        put(site.x + 12 + j * 9, site.y + 23, "berries", 0.5);
  }
  // Waymarks of the old timber route, watch posts and ruined shrines.
  for (const cell of locations) {
    if (cell.biome === "camp" || cell.biome === "city") continue;
    const x = cell.x + (cell.id % 2 ? 78 : -92),
      y = cell.roadY - 27;
    const decor = {
      river: ["bench", "barrelRust", "berries", "lamp"],
      ridge: ["cart", "rubble", "stoneOre", "tires"],
      amber: ["wall", "bench", "mushroom", "lamp"],
      pine: ["lumber", "berries", "wall", "sign"],
      ruins: ["statue", "rune", "pillar", "rubble"],
    }[cell.biome];
    for (const [j, key] of decor.entries()) {
      const a = x + j * 19,
        b = y + Math.round(9 * Math.sin(cell.id + j * 3));
      if (
        !water(a, b, 6) &&
        !plateaus.some((p) => dist(p, { x: a, y: b }) < 120)
      )
        put(a, b, key, 0.7);
    }
  }
  const addTree = (x: number, y: number, kind: number) => {
    let pic = put(x, y, "tree" + kind, 1.12);
    trees.push({
      x,
      y,
      pic,
      hp: treeKinds[kind].hits,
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
      dist(ferry[0], { x, y }) < 60 ||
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
      dist(ferry[0], { x, y }) < 60 ||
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
    scrap: i === 5 ? 7 : i === 4 ? 0 : 2,
    tools: i === 1 ? 4 : i === 4 ? 3 : 2,
    parts: 0,
  },
  {
    x: x + 76,
    y: y - 42,
    texture: "locker",
    name: "шкафчик",
    scrap: 1,
    tools: 1,
    parts: i === 2 || i === 7 ? 4 : i === 4 ? 0 : 2,
  },
  {
    x: x + 82,
    y: y + 92,
    texture: i % 2 ? "wreck" : "rustcar",
    name: "багажник",
    scrap: i === 6 ? 7 : 4,
    tools: 0,
    parts: 1,
  },
]);
type InteriorProp = Spot & {
  key: string;
  action: string;
  target?: Room;
  decor?: boolean;
};
type Interior = {
  x: number;
  name: string;
  props: InteriorProp[];
  walls?: Collider[];
  enemy?: Spot;
  half?: number;
  accent?: string;
  block?: number;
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
function floor(id: Room, x: number, name: string, index?: number, level = 2) {
  const block = index === undefined ? undefined : blocks[index];
  const basement = id === "vault" || block?.style === "fuel";
  const variant = ((index ?? 0) + level) % 4;
  const half = block ? Math.round(block.width / 2) + 12 : 90;
  const d = variant % 2 === 0 ? 1 : -1;
  const partition = x + (variant === 2 ? 12 : 22) * d;
  const gap = [-11, 4, 9, -18][variant];
  const far = x + (half - 37) * d;
  const props: InteriorProp[] = [
    {
      x: x - 49 * d,
      y: 42,
      key: "stairs",
      action: basement ? "Подняться" : "Спуститься",
    },
    {
      x: partition,
      y: gap + 7,
      key: "reinforced",
      action: "Разобрать баррикаду",
    },
    {
      x: far,
      y: -24,
      key: id === "attic" ? "shelf" : "locker",
      action: "Обыскать тайник",
    },
  ];
  const walls = [
    collider(partition, gap - 11, 5, gap + 46),
    collider(partition, 59, 5, 48 - gap),
    collider(partition, gap + 11, 5, 22),
  ];
  if (block) {
    if (level < block.floors)
      props.push({
        x: far,
        y: 42,
        key: "stairs",
        action: "Подняться на " + (level + 1) + "-й этаж",
        target: "city-" + index + "-" + (level + 1),
      });
    const divider = x - (half - 27) * d;
    walls.push(collider(divider, 9, 27, 6));
    if (variant > 1) walls.push(collider(x + (half - 16) * d, 12, 16, 6));
    for (const [n, [u, v]] of [
      [x - d * (half - 25), -17],
      [x - d * 24, -28],
      [x - d * (half - 20), 48],
    ].entries()) {
      if (n === 2 && half < 117) continue;
      props.push({
        x: u,
        y: v,
        key: block.furnishings[(n + level) % 4],
        action: "",
        decor: true,
      });
      walls.push(collider(u, v, 11, 10));
    }
  }
  rooms[id] = {
    x,
    name,
    props,
    walls,
    half,
    block: index,
    accent: block?.accent,
    enemy: id === "attic" ? undefined : { x: far, y: 1 },
  };
}
floor("attic", 3600, "Главный дом · 2-й этаж");
floor("vault", 5000, "Усыпальница · подвал");
let nextFloor = 5560;
for (const [i, entry] of floorEntries.entries()) {
  for (let level = 2; level <= Math.max(2, blocks[i].floors); level++) {
    floor(
      entry.target + (level === 2 ? "" : "-" + level),
      nextFloor,
      entry.title + (entry.basement ? " · подвал" : " · " + level + "-й этаж"),
      i,
      level,
    );
    nextFloor += 600;
  }
}
export function interiors(scene: Phaser.Scene) {
  const gates = new Map<Room, Phaser.GameObjects.Image>();
  for (const [key, room] of Object.entries(rooms)) {
    const half = room.half ?? 90;
    const c = canvas(half * 2, 130),
      { box, line } = brushes(c);
    const district = room.block === undefined ? undefined : blocks[room.block];
    const style = district?.style;
    const residential =
      style === "villa" || style === "flats" || style === "tower";
    const industrial = style === "fuel" || style === "garage";
    const wooden = key === "house" || key === "attic",
      r = random(room.x);
    box(0, 0, half * 2, 130, "#211c27");
    box(3, 3, half * 2 - 6, 124, wooden ? "#624033" : "#494851");
    for (let y = 26; y < 123; y += 8)
      for (let x = 6; x < half * 2 - 6; x += wooden || residential ? 28 : 12) {
        const w = Math.min(wooden || residential ? 27 : 11, half * 2 - x - 6);
        box(
          x,
          y,
          w,
          7,
          residential
            ? r() < 0.5
              ? "#8b6555"
              : "#875947"
            : style === "clinic"
              ? ((x / 12 + y / 8) | 0) % 2
                ? "#9aaba0"
                : "#7d9392"
              : wooden
                ? r() < 0.5
                  ? "#986740"
                  : "#a47549"
                : r() < 0.5
                  ? "#63616b"
                  : "#716c72",
        );
        line(x, y, x + w - 1, y, wooden || residential ? "#c38b53" : "#8a8589");
      }
    for (let x = 8; x < half * 2 - 3; x += 12)
      box(x, 5, 10, 17, wooden ? "#9f633c" : "#717279");
    box(
      6,
      23,
      half * 2 - 12,
      4,
      wooden ? "#db9e60" : (room.accent ?? "#afa5a0"),
    );
    if (district) {
      for (let x = 28; x < half * 2 - 30; x += 38) {
        box(x - 1, 4, 26, 18, ink);
        box(x + 1, 5, 22, 14, "#2f3445");
        box(x + 1, 6, 22, 6, "#638194");
        box(x + 6, 10, 3, 7, "#4f6070");
        box(x + 10, 5, 2, 15, "#39354a");
        box(x, 20, 24, 2, "#cfac84");
        if (industrial || r() < 0.45) line(x, 18, x + 21, 6, "#926549", 3);
      }
      if (industrial) {
        for (const x of [half - 35, half + 30])
          for (let n = 0; n < 11; n++)
            line(
              x,
              33 + n * 8,
              x + 4,
              29 + n * 8,
              n % 2 ? "#db9d42" : "#373444",
              3,
            );
        for (let j = 0; j < 20; j++)
          box(
            30 + r() * (half * 2 - 62),
            50 + r() * 66,
            2 + r() * 6,
            2,
            "#322d3b88",
          );
      } else {
        const m = residential
          ? half + Math.sign(room.props[0].x - room.x) * 40
          : half;
        box(m - 23, 49, 46, 54, ink);
        box(m - 22, 50, 44, 52, district.accent);
        box(m - 19, 53, 38, 46, "#5a3941");
        for (const y of [51, 100])
          for (let i = -17; i < 18; i += 5) box(m + i, y, 3, 1, "#e8be79");
        if (style === "clinic") {
          box(m - 4, 61, 8, 31, "#dbf7e5");
          box(m - 15, 72, 30, 8, "#dbf7e5");
        } else
          for (let i = 0; i < 4; i++) {
            const dx = [0, 12, 0, -12, 0],
              dy = [-14, 0, 14, 0, -14];
            line(
              m + dx[i],
              76 + dy[i],
              m + dx[i + 1],
              76 + dy[i + 1],
              "#d49467",
              2,
            );
          }
      }
      for (let j = 0; j < 6; j++) {
        const x = 8 + r() * (half * 2 - 22),
          y = 32 + r() * 81;
        line(x, y, x + 6, y + 3, "#433c4b");
        line(x + 6, y + 3, x + 4, y + 7, "#433c4b");
      }
    } else {
      box(half - 20, 49, 40, 59, wooden ? "#773e45" : "#555356");
      box(half - 16, 54, 32, 49, wooden ? "#a25948" : "#726269");
    }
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
      for (const [i, wall] of room.walls.entries()) {
        if (i === 2 || wall.half === 11) continue;
        const x = wall.x - room.x + half,
          y = wall.y + 65 - wall.depth;
        if (wall.half > 5) {
          box(x - wall.half, y, wall.half * 2, wall.depth, ink);
          box(x - wall.half, y + 1, wall.half * 2, 2, room.accent ?? "#947378");
          continue;
        }
        box(x - 5, y, 10, wall.depth, "#332936");
        box(x - 3, y, 6, wall.depth, wooden ? "#ac7756" : "#826969");
        for (let i = 0; i < wall.depth; i += 7)
          box(x - 2, y + i, 7, 1, "#d1a283");
      }
      const shelf = scene.textures
        .get("shelf")
        .getSourceImage() as HTMLCanvasElement;
      const locker = room.props[2];
      if (!district) c.drawImage(shelf, locker.x - room.x + half - 16, 22);
      else {
        const side = Math.sign(locker.x - room.x);
        c.drawImage(shelf, locker.x - room.x + half - 16 - side * 29, 23);
        const boxX = locker.x - room.x + half;
        box(boxX - 8, 43, 16, 2, "#ffcf6d");
        if (district.style === "garage")
          c.drawImage(
            scene.textures.get("module").getSourceImage() as HTMLCanvasElement,
            boxX - 34,
            26,
          );
      }
    }
    scene.textures.addCanvas("room-" + key, c.canvas);
    scene.add.image(room.x, 0, "room-" + key).setDepth(-3000);
    for (const prop of room.props) {
      const image = scene.add
        .image(prop.x, prop.y, prop.key)
        .setOrigin(0.5, 1)
        .setDepth(prop.key === "stairs" || prop.key === "mat" ? -1450 : prop.y);
      if (prop.key === "reinforced") gates.set(key, image);
    }
    for (const x of [room.x - half + 14, room.x + half - 14]) {
      scene.add.image(x, -40, "lamp").setOrigin(0.5, 1).setDepth(-40);
      scene.add.image(x, -61, "glow").setScale(0.53).setDepth(-30);
    }
  }
  return gates;
}
