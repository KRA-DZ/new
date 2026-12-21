import Phaser from "phaser";
import { brushes, canvas, random, cityHouse, paintPlateau } from "./art";
export const halfW = 1600,
  halfH = 1300;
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
  [865, -515, 138, 76],
  [1120, -905, 100, 86],
  [-517, -1050, 128, 56],
];
const crossings = [-1030, -260, 15, 287, 802, 1110];
const fordX = [-1270, -655, 0];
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
  x >= 288 && x < 1504 && y >= 224 && y < 1232;
export const blocks = [
  { x: 500, y: 528, title: "Маркет" },
  { x: 900, y: 528, title: "Гараж" },
  { x: 1300, y: 528, title: "Дом № 7" },
  { x: 500, y: 1008, title: "Аптека" },
  { x: 900, y: 1008, title: "Станция" },
  { x: 1300, y: 1008, title: "Дом № 9" },
];
export const indoors = (p: Spot) =>
  blocks.find((b) => Math.abs(b.x - p.x) < 108 && p.y < b.y && p.y > b.y - 144);
export const region = (x: number, y: number) =>
  onPlateau(x, y)
    ? "Скалистое плато"
    : isCity(x, y)
      ? "Разрушенный город"
      : x > 340
        ? "Пепельные руины"
        : x > 165 || water(x, y, 40)
          ? "Ивовая река"
          : y < -170
            ? "Глухие сосны"
            : x < -195
              ? "Янтарный лес"
              : "Угольный лагерь";
const path = (x: number, y: number) =>
  Math.min(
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
export function ground(scene: Phaser.Scene) {
  const r = random(193),
    c = canvas(halfW * 2, halfH * 2),
    { box, line, oval } = brushes(c);
  c.translate(halfW, halfH);
  function noise(x: number, y: number) {
    return (
      Math.sin(x / 23 + y / 14) +
      Math.sin(y / 23 - x / 16) +
      0.6 * Math.sin(x / 6 + y / 7)
    );
  }
  const grass = ["#50894b", "#639a45", "#72aa48", "#82b849", "#91c44c"],
    amber = ["#98703f", "#ae833e", "#bc943f", "#cfa445", "#dcb148"],
    cold = ["#316c59", "#44835b", "#50915b", "#60a562", "#74b666"],
    pale = ["#65785a", "#778862", "#889961", "#91a766", "#9fb468"];
  for (let y = -halfH; y < halfH; y += 2)
    for (let x = -halfW; x < halfW; x += 2) {
      let n = noise(x, y) + r() * 0.85,
        d = path(x, y) + n * 2 + r() * 3,
        index = Math.max(0, Math.min(4, Math.floor(2 + n * 0.86)));
      let a =
        x > 359 + n * 8
          ? pale
          : y < -186 + n * 8
            ? cold
            : x < -220 + n * 12
              ? amber
              : grass;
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
  for (let i = 0; i < 254000; i++) {
    let x = (2 * r() - 1) * halfW,
      y = (2 * r() - 1) * halfH;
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
  for (let i = 0; i < 8600; i++) {
    let x = (2 * r() - 1) * halfW,
      y = (2 * r() - 1) * halfH;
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
  for (let i = 0; i < 560; i++) {
    const y = 14 + r() * 70;
    const x = 150 - Math.max(0, y - 74) * 4 + r() * 16 - 8;
    oval(x, y, 3, 2, r() < 0.25 ? "#dea35d" : "#edb96b");
  }
  const img = (k: string) =>
    scene.textures.get(k).getSourceImage() as HTMLImageElement;
  const pavement = img("pavement");
  for (let y = 224; y < 1232; y += 16)
    for (let x = 288; x < 1504; x += 16) {
      const dx = Math.abs(((x + 8 - 304 + 400) % 400) - 200);
      const dy = Math.abs(((y + 8 - 288 + 432) % 432) - 216);
      const street = dx >= 160 || dy >= 176,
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
        if (dy === 184) box(x, y + (y % 432 < 288 ? 1 : 14), 16, 1, "#d1c1ae");
        if (dx === 152) box(x + 4, y, 7, 10, "#c1b4a4");
      }
      if (dy < 176 && dx >= 160) {
        if (x % 400 === 304 && y % 32 === 0) box(x, y, 2, 13, "#c0ae85");
        if (dx === 168) box(x + (x % 400 < 304 ? 1 : 14), y, 1, 16, "#d1c1ae");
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
    stream(-halfW, end, f, 30);
  }
  c.restore();
  stream(-halfH, halfH, river, 39);
  for (const f of branches) {
    let x = 0;
    while (x < river(f(x))) x++;
    oval(x - 31, f(x), 20, 20, banks[5]);
  }
  for (const [x, y, w, h] of ponds) {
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
  for (const plateau of plateaus) paintPlateau(c, plateau.x, plateau.y);
  scene.textures.addCanvas("land", c.canvas);
  scene.add.image(0, 0, "land").setDepth(-3000);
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
  { x: 0, y: -355, key: "dead", title: "Пустая оболочка" },
];
const plateaus = [
  lairs[0],
  lairs[2],
  ...[
    [-1020, -945],
    [-1100, 375],
    [850, -790],
    [-710, 1095],
  ].flatMap(([x, y]) => [
    { x, y },
    { x, y: y - 156 },
  ]),
];
const onPlateau = (x: number, y: number) =>
  plateaus.some((p) => Math.abs(p.x - x) < 106 && y > p.y - 73 && y < p.y + 95);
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
export function unstick(actor: Spot, rects: Collider[]) {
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
      if (
        d >= best ||
        wet(x, y) ||
        Math.abs(x) >= halfW - 8 ||
        Math.abs(y) >= halfH - 8 ||
        nearby.some((a) => overlaps(a, x, y))
      )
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
export function fenceLayout() {
  const panels: { x: number; y: number; side: boolean }[] = [],
    posts: Spot[] = [],
    walls: Collider[] = [];
  for (const dir of [-1, 1]) {
    const y = dir === 1 ? 122 : -101;
    for (const sign of [-1, 1]) {
      const x = sign * 164;
      for (let i = 0; i < 9; i++)
        panels.push({ x: sign * (28 + i * 16), y, side: false });
      walls.push(collider(sign * 93, y, 74, 9, false));
      posts.push({ x: sign * 20, y });
      const start = dir === 1 ? 42 : -101;
      for (let j = start; j <= start + 88; j += 16)
        panels.push({ x, y: j, side: true });
      walls.push(collider(x, start + 86, 6, 104, false));
      posts.push({ x, y: dir === 1 ? 42 : -14 });
    }
  }
  return { panels, posts, walls };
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
  const obstacles: Collider[] = [],
    roofs: Phaser.GameObjects.Image[] = [];
  function prop(x: number, y: number, k: string) {
    const pic = put(x, y, k);
    obstacles.push(
      collider(x, y, pic.width / 2 + 1, Math.min(16, pic.height * 0.6)),
    );
  }
  for (const [i, { x, y, title }] of blocks.entries()) {
    cityHouse(s, i, title);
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
      collider(x, y - 121, 112, 23),
      collider(x - 32, y - 90, 6, 54),
      collider(x - 32, y - 5, 6, 51),
    );
    for (const d of [-1, 1]) {
      obstacles.push(
        collider(x + d * 108, y, 6, 144),
        collider(x + d * 63, y, 51, 9),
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
    ][i];
    prop(x - 86, y - 96, items[0]);
    prop(x + 48, y - 68, items[1]);
    prop(x + 86, y - 101, items[2]);
    prop(x + 12, y - 102, "shelf");
    prop(x - 77, y - 20, "bench");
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
  return { trees, put, obstacles, roofs, scenery };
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
export const rooms = {
  house: {
    x: 3060,
    name: "Главный дом",
    props: [
      { x: 3004, y: -13, key: "bed", action: "Отдохнуть до рассвета" },
      { x: 3058, y: -32, key: "chest", action: "Расширить заплечный мешок" },
      { x: 3114, y: -27, key: "rack", action: "Усилить топор и меч" },
      { x: 3060, y: 59, key: "mat", action: "Выйти во двор" },
    ],
  },
  crypt: {
    x: 4450,
    name: "Подземный бункер",
    props: [
      { x: 4450, y: -30, key: "loot", action: "Обыскать тайник" },
      { x: 4450, y: 59, key: "exitDoor", action: "Вернуться к руинам" },
    ],
  },
};
export type Room = keyof typeof rooms;
export function interiors(scene: Phaser.Scene) {
  for (const [key, room] of Object.entries(rooms)) {
    const c = canvas(180, 130),
      { box, line } = brushes(c);
    const wooden = key === "house",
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
    scene.textures.addCanvas("room-" + key, c.canvas);
    scene.add.image(room.x, 0, "room-" + key).setDepth(-3000);
    for (const prop of room.props) {
      scene.add
        .image(prop.x, prop.y, prop.key)
        .setOrigin(0.5, 1)
        .setDepth(prop.y);
    }
    for (const x of [room.x - 76, room.x + 76]) {
      scene.add.image(x, -40, "lamp").setOrigin(0.5, 1).setDepth(-40);
      scene.add.image(x, -61, "glow").setScale(0.53).setDepth(-30);
    }
  }
}
