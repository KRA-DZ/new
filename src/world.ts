import Phaser from "phaser";
import { brushes, canvas, random } from "./art";
export const river = (y: number) =>
  235 + Math.sin(y / 76) * 30 + Math.cos(y / 36) * 12;
export const bridge = (y: number) =>
  Math.abs(y - 15) < 19 || Math.abs(y + 260) < 19 || Math.abs(y - 287) < 19;
export const wet = (x: number, y: number) =>
  Math.abs(x - river(y)) < 36 && !bridge(y);
export const region = (x: number, y: number) =>
  x > 340
    ? "Ashen Ruins"
    : x > 165
      ? "Willow River"
      : y < -170
        ? "Hollow Pines"
        : x < -195
          ? "Amber Wilds"
          : y > 163
            ? "Briar Outpost"
            : "Ember Camp";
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
];
export const lairs = [
  { x: -455, y: 26, key: "orc", title: "Briar King" },
  { x: 480, y: -25, key: "bones", title: "Stone Warden" },
  { x: 0, y: -355, key: "dead", title: "The Husk" },
];
export type Tree = Spot & {
  pic: Phaser.GameObjects.Image;
  hp: number;
  kind: number;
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
  for (const { x, y, key } of stations)
    put(x, y, key, key === "pit" ? 1 : key === "shop" ? 1.7 : 2.35);
  for (let i = -3; i <= 3; i++)
    for (let j of [-1, 1]) {
      if (i > 0) put(480 + j * 77, -144 + i * 40, "pillar", 0.7);
      if (i !== 0) put(i * 32, 325 + j * 22, "wall", 0.48);
    }
  put(480, 13, "rune", 2).setDepth(-1450);
  put(414, 11, "statue");
  put(548, 11, "statue");
  for (let x of [-58, 58]) {
    put(x, 306, "lamp");
    put(x, 297, "crate", 0.5);
  }
  put(0, 305, "house", 2);
  for (let y of [15, -260, 287]) {
    put(river(y) - 52, y - 16, "lamp", 0.45);
    put(river(y) + 52, y + 16, "lamp", 0.45);
  }
  for (let [x, y] of [
    [-164, -32],
    [-144, -27],
    [55, -28],
    [141, 74],
    [-122, 56],
    [-142, 58],
    [67, 67],
  ])
    put(x, y, "crate", 0.51);
  put(-65, 58, "sign", 0.6);
  for (let [x, y] of [
    [-76, -21],
    [152, -25],
    [73, 77],
    [-130, 64],
  ]) {
    put(x, y, "lamp", 0.4);
    s.add
      .image(x + 3, y - 21, "glow")
      .setScale(0.42)
      .setDepth(y + 0.5);
  }
  for (let i = 0; i < 3; i++) {
    put(142, -23 - i * 6, "log", 0.48);
    put(-144, 64 - i * 5, "log", 0.45);
  }
  const addTree = (x: number, y: number, kind: number) => {
    let pic = put(x, y, "tree" + kind, 1.12);
    trees.push({ x, y, pic, hp: 3, kind, respawn: 0 });
  };
  for (let [x, y, k] of [
    [-98, 73, 4],
    [-173, 10, 1],
    [-179, 73, 0],
    [-157, 94, 5],
    [171, 34, 0],
    [195, -7, 4],
    [181, 99, 5],
    [-45, -82, 4],
    [44, -81, 1],
    [-12, -115, 6],
    [23, -125, 4],
    [-61, 147, 0],
    [66, 163, 1],
    [147, 154, 4],
    [-120, 171, 2],
  ])
    addTree(x, y, k);
  for (let i = 0; i < 2200; i++) {
    let x = Math.round(r() * 1440 - 720),
      y = Math.round(r() * 1120 - 560);
    if (
      (Math.abs(x) < 160 && y > -105 && y < 145) ||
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
      path(x, y) < 17 ||
      Math.abs(x - river(y)) < 47 ||
      (Math.abs(x) < 161 && Math.abs(y) < 90)
    )
      continue;
    put(x, y, "shrub" + (x < -230 ? 2 : 0), 0.9);
  }
  return { trees, put };
}
