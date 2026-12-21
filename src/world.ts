import Phaser from "phaser";
import { brushes, canvas, random, paintPlateau } from "./art";
export const river = (y: number) =>
  235 + Math.sin(y / 76) * 30 + Math.cos(y / 36) * 12;
export const bridge = (y: number) =>
  Math.abs(y - 15) < 19 || Math.abs(y + 260) < 19 || Math.abs(y - 287) < 19;
export const wet = (x: number, y: number) =>
  Math.abs(x - river(y)) < 36 && !bridge(y);
export const isCity = (x: number, y: number) =>
  y > 180 + Math.sin(x / 55) * 9 && x > -235;
export const region = (x: number, y: number) =>
  onPlateau(x, y)
    ? "Скалистое плато"
    : isCity(x, y)
      ? "Разрушенный город"
      : x > 340
        ? "Пепельные руины"
        : x > 165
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
    Math.hypot(x * 0.52, (y + 4) * 0.83) - 46,
    Math.hypot(x + 104, y + 25) - 27,
    Math.hypot(x - 105, y + 25) - 27,
    Math.hypot(x - 106, y - 51) - 24,
  );
export function ground(scene: Phaser.Scene) {
  const r = random(193),
    c = canvas(1500, 1200),
    { box, line, oval } = brushes(c);
  c.translate(750, 600);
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
  for (let y = -600; y < 600; y += 2)
    for (let x = -750; x < 750; x += 2) {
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
  for (let i = 0; i < 68500; i++) {
    let x = r() * 1500 - 750,
      y = r() * 1200 - 600;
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
  for (let i = 0; i < 2400; i++) {
    let x = r() * 1500 - 750,
      y = r() * 1200 - 600;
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
  const pavement = scene.textures
    .get("pavement")
    .getSourceImage() as HTMLImageElement;
  for (let y = 176; y < 600; y += 16)
    for (let x = -232; x < 750; x += 16) {
      if (!isCity(x, y)) continue;
      const road =
        Math.abs(x + 12) < 34 ||
        Math.abs(y - 310) < 28 ||
        Math.abs(x - 365) < 24;
      const cell = road
        ? r() < 0.86
          ? [80, 128]
          : [80, 144]
        : [
            [0, 0],
            [0, 16],
            [104, 0],
            [0, 32],
          ][Math.floor(r() * 4)];
      box(x, y, 16, 16, road ? "#56515b" : "#685a51");
      c.drawImage(pavement, cell[0], cell[1], 16, 16, x, y, 16, 16);
      if (road && r() < 0.09) {
        line(x + 3, y + 1, x + 5, y + 5, "#37343a");
        line(x + 5, y + 5, x + 11, y + 8, "#37343a");
        line(x + 11, y + 8, x + 13, y + 15, "#37343a");
      }
    }
  for (let y = 218; y < 600; y += 28) box(-13, y, 2, 10, "#ad9c76");
  for (let x = -220; x < 730; x += 26) box(x, 309, 10, 2, "#ac9c76");
  for (let y = -600; y < 600; y++) {
    let x = river(y),
      width = 38 + 2 * Math.sin(y / 8) + r() * 2;
    for (let [n, color] of [
      "#ad954e",
      "#875137",
      "#553a32",
      "#55baa1",
      "#339a9f",
      "#2288a2",
    ].entries()) {
      let bankY = y,
        b = Math.round(width - [0, 1, 3, 5, 7, 10][n]);
      box(x - b, bankY, b * 2, 2, color);
    }
    if (r() < 0.8)
      box(
        x + r() * 56 - 28,
        y,
        (1 + r() * 10) | 0,
        1,
        r() < 0.5 ? "#5ad1c9" : "#207591",
      );
  }
  for (let y of [-260, 15, 287]) {
    let x = Math.round(river(y));
    for (let i = -54; i < 55; i += 6) {
      box(x + i, y - 18, 6, 38, "#5e3830");
      box(x + i, y - 17, 5, 34, "#af5c36");
      box(x + i, y - 17, 2, 34, "#d7894a");
      box(x + i, y - 9 + r() * 12, 1, 10, "#92543e");
    }
    for (let j of [-17, 17])
      for (let i = -51; i <= 51; i += 17) {
        box(x + i - 3, y + j - 6, 7, 10, "#4e302c");
        oval(x + i, y + j - 6, 3, 2, "#edb273");
      }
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
const plateaus = [lairs[0], lairs[2]];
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
        Math.abs(x) >= 650 ||
        Math.abs(y) >= 490 ||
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
  function put(x: number, y: number, k: string, w = 1) {
    s.add
      .image(x + 2, y - 2, "shade")
      .setScale(w, Math.min(1.7, w))
      .setDepth(-1500);
    return s.add.image(x, y, k).setOrigin(0.5, 1).setDepth(y);
  }
  put(0, -30, "pit");
  for (let i = 0; i < 4; i++)
    for (const side of [-1, 1])
      put(480 + side * 77, -144 + i * 40, "pillar", 0.7);
  put(480, 13, "rune", 2).setDepth(-1450);
  put(414, 11, "statue");
  put(548, 11, "statue");
  put(crypt.x, crypt.y, "hatch", 1.3);
  for (const y of [15, -260, 287]) {
    put(river(y) - 52, y - 16, "lamp", 0.45);
    put(river(y) + 52, y + 16, "lamp", 0.45);
  }
  const obstacles = [];
  for (const [x, y, key] of [
    [-105, 231, "wreck"],
    [78, 255, "rustcar"],
    [115, 333, "wreck"],
    [-139, 382, "rustcar"],
    [380, 330, "rustcar"],
    [455, 412, "wreck"],
    [304, 451, "rustcar"],
    [-155, 210, "rubble"],
    [-111, 210, "rubble"],
    [-68, 210, "rubble"],
    [55, 275, "rubble"],
    [97, 275, "rubble"],
    [136, 275, "rubble"],
    [-177, 365, "bricks"],
    [-75, 376, "bricks"],
    [427, 376, "rubble"],
    [474, 376, "rubble"],
    [324, 355, "bricks"],
    [310, 415, "rubble"],
    [345, 415, "rubble"],
    [-65, 307, "reinforced"],
    [43, 313, "reinforced"],
    [410, 316, "reinforced"],
    [-41, 228, "streetlamp"],
    [34, 334, "streetlamp"],
    [336, 297, "streetlamp"],
    [400, 402, "streetlamp"],
    [-154, 397, "barrelRust"],
    [-143, 392, "barrelRust"],
    [143, 340, "barrelRust"],
    [450, 395, "barrelRust"],
  ] as const) {
    const pic = put(x, y, key);
    if (key !== "streetlamp")
      obstacles.push({
        solid: true,
        x,
        y,
        half: pic.width * 0.44,
        depth: Math.min(12, pic.height * 0.54),
      });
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
  for (let i = 0; i < 2200; i++) {
    let x = Math.round(r() * 1440 - 720),
      y = Math.round(r() * 1120 - 560);
    if (
      isCity(x, y) ||
      plateaus.some(
        (p) => Math.abs(p.x - x) < 125 && Math.abs(p.y - y) < 169,
      ) ||
      dist({ x, y }, crypt) < 55 ||
      (Math.abs(x) < 178 && y > -120 && y < 175) ||
      path(x, y) < 7 ||
      Math.abs(x - river(y)) < 49 ||
      lairs.some((l) => dist(l, { x, y }) < 95) ||
      dist({ x, y }, { x: 0, y: 300 }) < 95 ||
      trees.some((t) => dist(t, { x, y }) < 32)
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
  for (let i = 0; i < 850; i++) {
    let x = Math.round(r() * 1400 - 700),
      y = Math.round(r() * 1080 - 540);
    if (
      isCity(x, y) ||
      plateaus.some(
        (p) => Math.abs(p.x - x) < 125 && Math.abs(p.y - y) < 169,
      ) ||
      dist({ x, y }, crypt) < 55 ||
      path(x, y) < 17 ||
      Math.abs(x - river(y)) < 47 ||
      (Math.abs(x) < 176 && Math.abs(y) < 128)
    )
      continue;
    put(x, y, "shrub" + (x < -230 ? 2 : 0), 0.9);
  }
  return { trees, put, obstacles };
}

export const crypt = { x: 434, y: -84 };
export const caches = [
  { x: -120, y: 253 },
  { x: 117, y: 351 },
  { x: 460, y: 393 },
];
export const rooms = {
  house: {
    x: 1060,
    name: "Главный дом",
    props: [
      { x: 1004, y: -13, key: "bed", action: "Отдохнуть до рассвета" },
      { x: 1058, y: -32, key: "chest", action: "Расширить заплечный мешок" },
      { x: 1114, y: -27, key: "rack", action: "Усилить топор и меч" },
      { x: 1060, y: 59, key: "mat", action: "Выйти во двор" },
    ],
  },
  crypt: {
    x: 1450,
    name: "Подземный бункер",
    props: [
      { x: 1450, y: -30, key: "loot", action: "Обыскать тайник" },
      { x: 1450, y: 59, key: "exitDoor", action: "Вернуться к руинам" },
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
