import { partitions, type Block } from "./district";
import Phaser from "phaser";
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const pc = "Pixel Crawler/Environment/",
  ss = "Sunnyside/Sunnyside_World_ASSET_PACK_V2.1/Sunnyside_World_Assets/",
  post = "PostApocalypse/";
const villagers = ["Peasant_A", "Tavern_A", "Tavern_B"];
export function load(s: Phaser.Scene) {
  const png = (name: string, path: string) =>
    s.load.image(name, "/assets/" + path + ".png");
  const city = {
    brickSheet: "Tiles/Brick-Wall_TileSet",
    roofSheet: "Tiles/Roof_TileSet",
    wireSheet: "Tiles/Wire-Fence/Wire-Fence_TileSet",
    broken: "Objects/Windows/Window_7_broken_gray",
    ajar: "Objects/Buildings/Door_2_Ajar_Beige",
    vent: "Objects/Buildings/HVAC",
    hole: "Objects/Buildings/Roof-hole_1_Gray",
    fridge: "Objects/Refrigerator",
    cart: "Objects/Shopping-cart",
    vending: "Objects/Vending-machine_Blue",
    bench: "Objects/Bench_1_down",
    tires: "Objects/2-Tires_Grass_Bleak-Yellow",
    hydrant: "Objects/Hydrant_1_red",
    stopSign: "Objects/Stop-sign_Down_1",
    trash: "Objects/Trash-bag_1",
    traffic: "Objects/Traffic-cone",
    debris: "Objects/Cardboard_1",
    litter: "Objects/Gray-brick_Debris",
    pavement: "Tiles/Background_Bleak-Yellow_TileSet",
    rubble: "Objects/Buildings/Destroyed-wall_not-corner",
    bricks: "Objects/Buildings/Brick-wall_1_Lying",
    rustcar: "Objects/Vehicles/Rust/Car_1_Rust/Car_1_Rust_Blue",
    wreck: "Objects/Vehicles/Rust/Car_1_Rust/Car_1_Rust_Red",
    barrelRust: "Objects/Barrel_rust_red_1",
    streetlamp: "Objects/Street-Light_1_Side",
    loot: "Objects/Pickable/Ammo-crate_Green",
    hatch: "Objects/Buildings/Hatch_1_Closed",
    exitDoor: "Objects/Buildings/Door_5_Rusty_Metal",
  };
  Object.entries(city).forEach(([key, path]) => png(key, post + path));
  png("fungi", ss + "Elements/Plants/spr_deco_mushroom_red_01_strip4");
  png("oak", pc + "Props/Static/Trees/Model_01/Size_03");
  png("pine", pc + "Props/Static/Trees/Model_02/Size_03");
  png("bush", pc + "Props/Static/Vegetation");
  png("station", pc + "Structures/Stations/Sawmill/Base");
  png("fire", pc + "Structures/Stations/Bonfire/Fire_01-Sheet");
  png("stone", "Pixel Art Top Down/Texture/TX Props");
  png("wall", post + "Objects/Buildable/Wooden/Wooden-wall_Horizontal");
  png(
    "reinforced",
    post + "Objects/Buildable/Reinforced/Reinforced_wooden-wall_Horizontal",
  );
  png("dead", post + "Enemies/Zombie_Big/Zombie_Big_Side_Walk-Sheet8");
  png("orc", "Pixel Crawler/Entities/Mobs/Orc Crew/Orc - Shaman/Run/Run-Sheet");
  png(
    "bones",
    "Pixel Crawler/Entities/Mobs/Skeleton Crew/Skeleton - Warrior/Run/Run-Sheet",
  );
  png("sunny", ss + "Tileset/spr_tileset_sunnysideworld_16px");
  villagers.forEach((v, i) => {
    for (const pose of ["Idle", "Walk"]) {
      png(
        "citizen" + i + pose,
        "Pixel Crawler/Entities/Npc's/Citizen_F/" +
          v +
          "/" +
          pose +
          "/" +
          pose +
          (i ? "_Side" : "") +
          "-Sheet",
      );
    }
  });
}
export function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  return c;
}
export const ink = "#291a29";
export function brushes(c: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      let dx = Math.round(w * Math.sqrt(1 - (i * i) / (h + 0.35) ** 2));
      box(x - dx, y + i, dx * 2 + 1, 1, color);
    }
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string,
    size = 1,
  ) {
    let l = Math.max(1, Math.abs(X - x), Math.abs(Y - y));
    for (let i = 0; i <= l; i++)
      box(x + ((X - x) * i) / l, y + ((Y - y) * i) / l, size, size, color);
  }
  return { box, oval, line };
}
export function paint(s: Phaser.Scene) {
  let r = random(586);
  const src = (k: string) =>
    s.textures.get(k).getSourceImage() as HTMLImageElement;
  function art(
    k: string,
    w: number,
    h: number,
    fn: (b: ReturnType<typeof brushes>, c: CanvasRenderingContext2D) => void,
  ) {
    const c = canvas(w, h);
    fn(brushes(c), c);
    s.textures.addCanvas(k, c.canvas);
  }
  function cut(
    k: string,
    sheet: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    art(k, w, h, (_, c) => c.drawImage(src(sheet), x, y, w, h, 0, 0, w, h));
  }
  for (let i = 0; i < 4; i++) {
    cut("tree" + i, "oak", (i % 2) * 48, Math.floor(i / 2) * 96, 48, 96);
    cut("tree" + (i + 4), "pine", (i % 2) * 48, Math.floor(i / 2) * 80, 48, 80);
    cut("flame" + i, "fire", i * 32, 0, 32, 48);
    cut("shrub" + i, "bush", 48 * i, 64, 48, 32);
  }
  cut("mushroom", "fungi", 0, 0, 16, 16);
  art("module", 22, 19, ({ box, line }) => {
    box(0, 2, 22, 17, ink);
    box(4, 0, 14, 2, ink);
    box(2, 4, 18, 13, "#526076");
    for (const x of [3, 16]) {
      box(x, 2, 3, 14, "#d98233");
      box(x, 3, 2, 9, "#ffe08b");
    }
    box(7, 5, 8, 9, "#282a3a");
    line(12, 5, 8, 10, "#89ffff", 2);
    line(13, 9, 10, 13, "#89ffff", 2);
  });
  art("landing", 76, 44, ({ box, line, oval }) => {
    oval(36, 31, 34, 10, "#22433c80");
    for (let i = 0; i < 7; i++) {
      box(2 + i * 7, 12, 7, 28, ink);
      box(2 + i * 7, 13, 6, 25, "#a56539");
      box(2 + i * 7, 14, 2, 22, "#d09a57");
    }
    for (const x of [4, 43])
      for (const y of [10, 34]) {
        box(x, y, 5, 9, "#553132");
        oval(x + 2, y, 3, 2, "#f1bc72");
      }
    for (const [w, color] of [
      [11, ink],
      [9, "#b96238"],
      [6, "#633232"],
    ] as const)
      oval(62, 23, w, w + 9, color);
    for (const y of [15, 25]) box(55, y, 16, 3, "#df9851");
    line(53, 8, 72, 37, "#f4cc83", 2);
  });
  art("snare", 32, 14, ({ box, line }) => {
    box(1, 8, 30, 4, "#5a3727");
    for (let i = 0; i < 5; i++) {
      line(4 + i * 6, 10, 1 + i * 6, 1, "#4f2e32", 3);
      line(4 + i * 6, 8, 2 + i * 6, 1, "#fed083", 2);
    }
  });
  art("berries", 22, 14, ({ box, oval }) => {
    for (const x of [6, 11, 16]) {
      oval(x, 8, 5, 5, "#294236");
      oval(x, 6, 5, 4, "#527d39");
      oval(x, 4, 4, 2, "#92ac43");
      for (const y of [5, 9]) {
        box(x + (y % 3) - 2, y, 3, 3, "#a42d4a");
        box(x + (y % 3) - 2, y, 2, 1, "#ff7862");
      }
    }
  });
  art("wire", 32, 23, ({ line }, c) => {
    c.drawImage(src("wireSheet"), 0, 0, 32, 16, 0, 7, 32, 16);
    for (let i = 0; i < 32; i += 6) {
      line(i, 0, i + 5, 7, "#362b39");
      line(i, 6, i + 5, 1, "#928686");
    }
    line(0, 4, 31, 4, ink);
  });
  art("locker", 15, 26, ({ box }) => {
    box(0, 0, 15, 26, ink);
    box(1, 1, 13, 23, "#494652");
    box(2, 2, 11, 20, "#859084");
    for (let y = 4; y < 10; y += 2) box(4, y, 7, 1, "#3d4044");
    box(3, 13, 2, 3, ink);
    box(2, 21, 4, 2, "#975640");
  });
  art("shelf", 34, 25, ({ box }) => {
    box(0, 0, 34, 25, ink);
    for (let y = 0; y < 25; y += 8) {
      box(1, y, 32, 2, "#bc8b62");
      if (y < 20)
        for (let x = 2; x < 30; x += 5)
          if (r() < 0.7) {
            box(x, y + 3, 4, 5, r() < 0.5 ? "#71888a" : "#b95844");
            box(x, y + 5, 4, 1, "#e3cf92");
          }
    }
  });
  art("stairs", 27, 28, ({ box }) => {
    box(0, 0, 27, 28, ink);
    for (let i = 0; i < 7; i++) {
      box(3, i * 4, 21, 3, i % 2 ? "#896e61" : "#a88e79");
      box(4, i * 4, 19, 1, "#e1c4a0");
    }
    box(1, 1, 2, 26, "#53414a");
    box(24, 1, 2, 26, "#53414a");
  });
  for (const [name, dx, dy] of [
    ["east", 1, 0],
    ["west", -1, 0],
    ["north", 0, -1],
    ["south", 0, 1],
  ] as const) {
    art("exit-" + name, 22, 18, ({ box, line }) => {
      box(2, 2, 18, 13, ink);
      box(3, 3, 16, 11, "#705143");
      box(4, 4, 14, 1, "#b48761");
      const x = 11 + dx * 4,
        y = 8 + dy * 4;
      line(11 - dx * 5, 8 - dy * 5, x, y, "#ffe3a2", 2);
      line(x, y, x - dx * 4 + dy * 4, y - dy * 4 + dx * 4, "#ffe3a2");
      line(x, y, x - dx * 4 - dy * 4, y - dy * 4 - dx * 4, "#ffe3a2");
    });
  }
  for (const key of ["stoneOre", "ironOre"]) {
    art(key, 26, 21, ({ box, oval, line }) => {
      oval(13, 14, 12, 6, ink);
      oval(13, 12, 11, 7, "#655865");
      oval(12, 9, 8, 6, "#9d8b7c");
      for (const [x, y] of [
        [6, 13],
        [10, 7],
        [20, 12],
      ]) {
        box(x, y, 4, 4, key === "ironOre" ? "#a64f3d" : "#cdbcaa");
        line(x, y, x + 2, y - 2, key === "ironOre" ? "#ebaf7c" : "#fff0c8", 2);
      }
    });
  }
  art("glint", 9, 9, ({ box }) => {
    box(3, 0, 3, 9, ink);
    box(0, 3, 9, 3, ink);
    box(4, 1, 1, 7, "#ffdd77");
    box(1, 4, 7, 1, "#ffdd77");
    box(3, 3, 3, 3, "#ffffda");
  });
  art("scrap", 16, 16, ({ box, line }) => {
    for (const y of [9, 5, 1]) {
      box(y / 2, y, 11, 6, ink);
      box(y / 2 + 1, y + 1, 9, 4, "#968798");
      line(y / 2 + 1, y + 1, y / 2 + 9, y + 1, "#e8cabb");
    }
  });
  art("parts", 16, 16, ({ box }) => {
    for (let i = 2; i < 15; i += 3) {
      box(i, 1, 1, 14, "#edb75f");
      box(1, i, 14, 1, "#edb75f");
    }
    box(2, 2, 12, 12, ink);
    box(3, 3, 10, 10, "#369b91");
    box(5, 5, 6, 6, "#183453");
    box(6, 6, 4, 2, "#a3eece");
  });
  art("generator", 26, 22, ({ box }) => {
    box(0, 4, 26, 18, ink);
    box(1, 5, 24, 14, "#bb793b");
    box(2, 7, 22, 10, "#4d4957");
    box(4, 0, 4, 6, ink);
    for (let i = 0; i < 4; i++) box(4 + 3 * i, 9, 2, 6, ink);
    box(18, 9, 4, 3, "#82f0c3");
  });
  art("turret", 22, 30, ({ box, oval }) => {
    box(5, 11, 12, 19, ink);
    box(7, 11, 8, 18, "#686272");
    oval(11, 10, 10, 7, ink);
    oval(11, 8, 8, 5, "#847b78");
    box(9, 8, 5, 12, ink);
    box(10, 9, 2, 9, "#b6b0a7");
    box(5, 8, 3, 2, "#ff6149");
  });
  art("flood", 20, 42, ({ box }) => {
    box(8, 10, 5, 32, ink);
    box(9, 12, 2, 28, "#827683");
    box(0, 0, 20, 13, ink);
    for (const x of [2, 11]) {
      box(x, 2, 7, 8, "#e39e60");
      box(x, 2, 7, 6, "#fff4be");
    }
  });
  cut("stump", "pine", 112, 144, 16, 16);
  cut("statue", "stone", 444, 18, 44, 76);
  cut("pillar", "stone", 350, 171, 36, 82);
  cut("rune", "stone", 352, 268, 96, 76);
  cut("crate", "sunny", 600, 144, 16, 16);
  cut("sign", "stone", 98, 158, 30, 36);
  cut("barrel", "sunny", 648, 256, 16, 16);
  for (const name of ["orc", "bones", "dead"])
    for (let i = 0; i < (name === "dead" ? 8 : 6); i++) {
      const w = name === "dead" ? 16 : 64;
      cut(name + i, name, w * i, 0, w, name === "dead" ? 24 : 64);
    }
  villagers.forEach((_, i) => {
    for (const pose of ["Idle", "Walk"]) {
      const base = "citizen" + i + pose;
      for (let f = 0; f < (pose === "Idle" ? 4 : 6); f++)
        cut(base + f, base, 64 * f + 16, 12, 32, 36);
    }
  });
  art("mat", 40, 13, ({ box, line }) => {
    box(0, 0, 40, 13, ink);
    box(1, 1, 38, 11, "#773438");
    box(3, 2, 34, 9, "#d9834c");
    box(5, 3, 30, 7, "#984535");
    for (let i = 0; i < 2; i++) {
      line(15, 4 + i, 20, 7 + i, "#ffe59c");
      line(20, 7 + i, 25, 4 + i, "#ffe59c");
    }
  });
  art("gatePost", 10, 29, ({ box }) => {
    box(0, 3, 10, 26, ink);
    box(2, 4, 6, 24, "#804638");
    box(3, 4, 2, 23, "#d59251");
    for (const y of [6, 21]) box(1, y, 8, 3, "#485068");
    box(1, 0, 8, 5, ink);
    box(2, 1, 6, 3, "#edb75f");
  });
  for (const side of [false, true]) {
    art(
      side ? "gateSide" : "gate",
      side ? 12 : 38,
      side ? 53 : 27,
      ({ box, line }) => {
        const w = side ? 12 : 38,
          h = side ? 53 : 27;
        box(0, 0, w, h, ink);
        for (let x = 2; x < w - 1; x += 5) {
          box(x, 2, 4, h - 4, "#9d6243");
          box(x, 2, 1, h - 4, "#d98d58");
        }
        box(1, 6, w - 2, 3, "#584047");
        box(1, h - 10, w - 2, 3, "#584047");
        line(3, h - 6, w - 5, 4, "#d5a171", 2);
        box(w - 8, Math.floor(h / 2), 5, 4, "#dac182");
      },
    );
  }
  art("fenceSide", 11, 26, ({ box }) => {
    box(0, 0, 11, 26, ink);
    box(1, 1, 9, 24, "#673733");
    for (const y of [0, 8, 16]) {
      box(1, y, 9, 7, "#965239");
      box(1, y, 9, 2, "#f1ae61");
      box(2, y + 2, 2, 5, "#c67841");
    }
  });
  art("order", 25, 24, ({ box, line }) => {
    box(1, 0, 23, 20, ink);
    box(0, 1, 25, 18, ink);
    box(2, 2, 21, 16, "#ffebba");
    for (let i = 0; i < 5; i++) line(8 + i, 19 + i, 16 - i, 19 + i, ink);
    for (let i = 0; i < 4; i++) line(9 + i, 18 + i, 15 - i, 18 + i, "#ffebba");
  });
  for (const pose of ["idle", "step", "windup", "retreat"]) {
    art("stalker-" + pose, 64, 77, ({ box, line, oval }) => {
      const windup = pose === "windup",
        recoil = pose === "retreat",
        step = pose === "step";
      const dark = "#191925",
        bark = "#302738",
        edge = "#514158",
        bone = "#a38d8a";
      // Crooked branches above a split mask and a trailing, uneven coat.
      for (const side of [-1, 1]) {
        const x = 32 + side * 7;
        line(x, 22, x + side * 9, 13, dark, 5);
        line(x + side * 9, 13, x + side * 14, 4, bark, 3);
        line(x + side * 8, 15, x + side * 20, 13, edge, 2);
        line(x + side * 13, 8, x + side * 18, 6, bone);
      }
      oval(32, 39, 14, 18, dark);
      oval(32, 34, 11, 13, bark);
      for (let y = 35; y < 68; y++) {
        const spread = 9 + Math.floor((y - 35) / 5);
        box(32 - spread, y, spread * 2, 1, dark);
        box(25 + Math.floor((y - 35) / 7), y, 6 + (y % 4), 1, bark);
      }
      for (const side of [-1, 1]) {
        const offset = side * (step ? 3 : 0);
        line(32 + side * 6, 59, 32 + side * 9 + offset, 73, dark, 6);
        box(28 + side * 9 + offset, 72, 8, 4, edge);
        const wrist = windup ? 23 : recoil ? 32 : 55 + offset;
        line(32 + side * 10, 34, 32 + side * 19, wrist, dark, 7);
        line(32 + side * 10, 34, 32 + side * 19, wrist, edge, 2);
        for (let i = 0; i < 3; i++)
          line(
            32 + side * 18 + i,
            wrist,
            32 + side * 21 + i,
            wrist + (windup ? -5 : 5),
            bone,
          );
      }
      oval(32, 23, 10, 10, dark);
      oval(32, 23, 8, 8, edge);
      box(31, 16, 2, 14, bone);
      box(28, 31, 8, 7, bark);
      for (const x of [25, 35]) {
        box(x, 22, 5, 4, windup ? "#ff7848" : recoil ? "#b69a75" : "#e6a650");
        box(x + 1, 22, 3, 1, "#fff0bb");
      }
    });
  }
  art("plot", 74, 34, ({ box, line }) => {
    box(2, 4, 70, 28, "#654537");
    for (let x = 4; x < 70; x += 8) {
      box(x, 6, 7, 24, "#a9784b");
      box(x, 6, 1, 24, "#d29e63");
    }
    for (const x of [2, 66])
      for (const y of [2, 23]) {
        box(x, y, 6, 10, "#432c2e");
        box(x + 1, y + 1, 4, 7, "#e1b06b");
      }
    for (let x = 6; x < 69; x += 8) {
      box(x, 9, 2, 1, "#61382c");
      box(x, 25, 2, 1, "#61382c");
      box(x + 2, 12 + (x % 5), 1, 6, "#885232");
      box(x + 3, 17 + (x % 4), 1, 4, "#ba8250");
    }
    for (const y of [6, 28]) {
      box(8, y, 58, 2, "#693c31");
      box(9, y, 56, 1, "#efb96c");
    }
    line(30, 17, 44, 17, "#61382c", 2);
    line(38, 11, 38, 23, "#61382c", 2);
    line(31, 16, 43, 16, "#ffda84", 2);
    line(37, 10, 37, 22, "#ffda84", 2);
  });
  art("scaffold", 74, 45, ({ box, line }, c) => {
    const plot = s.textures.get("plot").getSourceImage() as HTMLCanvasElement;
    c.drawImage(plot, 0, 11);
    for (const x of [6, 41, 64]) {
      box(x, 4, 5, 39, ink);
      box(x + 1, 5, 3, 36, "#aa7047");
      box(x + 1, 6, 1, 32, "#dea95e");
    }
    box(6, 5, 62, 5, "#94654b");
    box(6, 5, 62, 1, "#e9b377");
    line(9, 34, 41, 9, "#b88252", 3);
    line(42, 34, 65, 10, "#b88252", 3);
  });
  art("trim2", 28, 24, ({ box }) => {
    box(1, 1, 26, 21, "#422b32");
    box(2, 2, 24, 18, "#966332");
    box(4, 4, 20, 14, "#d69d42");
    box(8, 7, 12, 8, "#3d3c48");
    for (const x of [4, 22])
      for (const y of [4, 16]) box(x, y, 2, 2, "#ffe7a4");
  });
  art("trim3", 28, 30, ({ box, line }) => {
    box(2, 2, 24, 26, "#302630");
    box(4, 4, 20, 22, "#8d8278");
    box(6, 6, 16, 18, "#bf9e68");
    box(9, 8, 10, 12, "#41636a");
    line(10, 17, 17, 10, "#ffdf89", 2);
    line(10, 10, 17, 17, "#ffdf89", 2);
    for (const x of [5, 21])
      for (const y of [5, 23]) box(x, y, 2, 2, "#f7d793");
  });
  art("bed", 36, 54, ({ box }) => {
    box(0, 0, 36, 54, "#322730");
    box(2, 2, 32, 49, "#a16a42");
    box(4, 8, 28, 37, "#e5bf88");
    box(7, 10, 22, 10, "#fce5b5");
    box(4, 23, 28, 24, "#a44144");
    box(4, 23, 28, 4, "#e39160");
    box(6, 43, 24, 2, "#d87254");
    box(2, 49, 32, 3, "#d29053");
  });
  art("chest", 38, 27, ({ box }) => {
    box(0, 0, 38, 27, "#312330");
    box(2, 2, 34, 23, "#85513a");
    box(3, 3, 32, 8, "#c28b56");
    box(2, 12, 34, 2, "#33262d");
    box(16, 10, 6, 10, "#e9b65c");
    box(18, 13, 2, 4, "#47313a");
  });
  art("rack", 54, 43, ({ box, line }) => {
    box(0, 0, 54, 43, "#30252a");
    box(3, 3, 48, 36, "#80563d");
    for (let x = 6; x < 50; x += 10) box(x, 4, 1, 31, "#ae7646");
    for (const x of [9, 30]) {
      line(x, 31, x + 13, 9, "#c8d5db", 3);
      line(x + 3, 19, x + 11, 25, "#edc16a", 2);
    }
  });
  art("shade", 48, 14, ({ oval }) => {
    oval(24, 7, 23, 6, "#16263d42");
    oval(24, 8, 17, 4, "#13223348");
  });
  art("glow", 128, 128, (_, c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#ffb631dc");
    g.addColorStop(0.4, "#ff93174d");
    g.addColorStop(1, "#ff6e0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const wood = ["#663337", "#854337", "#ad5d39", "#d68949", "#ffc66b"];
  function log(b: ReturnType<typeof brushes>, x: number, y: number, len = 17) {
    b.box(x, y, len, 7, ink);
    b.box(x, y + 1, len, 5, wood[1]);
    b.box(x, y + 1, len, 1, wood[3]);
    b.box(x + 3, y + 3, 6, 1, wood[2]);
    for (let i = 0; i < 3; i++)
      b.oval(x + len - 1, y + 3, 3 - i, 3 - i, [ink, wood[4], wood[2]][i]);
  }
  art("log", 22, 7, (b) => log(b, 1, 0));
  art("lumber", 26, 19, (b) => {
    log(b, 0, 12);
    log(b, 5, 6);
    log(b, 2, 0);
  });
  art("plank", 24, 18, ({ box }) => {
    for (let i = 0; i < 3; i++) {
      let x = (i % 2) * 3,
        y = 12 - i * 6;
      box(x, y, 21, 6, ink);
      box(x + 1, y + 1, 19, 4, wood[2]);
      box(x + 1, y + 1, 18, 2, wood[4]);
      box(x + 17, y + 2, 1, 3, wood[0]);
    }
  });
  art("coin", 18, 18, ({ oval, box }) => {
    [ink, "#b35924", "#ffed82", "#f5981c", "#ffca26"].forEach((a, i) =>
      oval(9, 9, 8 - i, 8 - i, a),
    );
    box(8, 5, 3, 8, "#ce6c16");
    box(7, 5, 2, 7, "#fff6a2");
    box(4, 3, 3, 2, "white");
  });
  art("heart", 15, 14, ({ box }) => {
    [
      "..####...####..",
      ".#####a.a#####.",
      "##rrrp###prrr##",
      "#rwwrrrprrrrrp#",
      "#rwrrrrrrrrrrp#",
      "#rrrrrrrrrrrra#",
      "#prrrrrrrrrrpa#",
      ".aprrrrrrrrpa#.",
      "..aprrrrrrpa#..",
      "...aprrrrpa#...",
      "....aprppa#....",
      ".....apa##.....",
      "......###......",
    ].forEach((row, y) =>
      [...row].forEach((k, x) => {
        if (k !== ".")
          box(
            x,
            y,
            1,
            1,
            (
              {
                a: "#8b243c",
                p: "#d0363b",
                r: "#ff554b",
                w: "#fff5cc",
                "#": ink,
              } as Record<string, string>
            )[k],
          );
      }),
    );
  });
  for (let name of ["hero", "partner"])
    for (let f = 0; f < 3; f++)
      art(name + f, 24, 28, ({ box }) => {
        const pal: Record<string, string> = {
          k: "#211929",
          s: "#56303a",
          b: "#8e4129",
          a: "#c4622e",
          o: "#f99138",
          h: "#ffcb63",
          w: "#fff3ae",
          p: "#ffcc83",
          t: "#d78051",
          r: "#c92436",
          R: "#ff4b32",
          d: "#253050",
          u: "#38618a",
          l: "#57a6ad",
          e: "#965233",
        };
        if (name === "partner")
          Object.assign(pal, {
            o: "#70bfe8",
            h: "#a4f5ff",
            a: "#438ab4",
            b: "#41547c",
            r: "#3c8b7c",
            R: "#95da66",
          });
        const rows = [
          "         kk  kk",
          "       kkookkakkk",
          "      kaohhooooaak",
          "     kaohoooooooaakk",
          "   kkbooooaoooaaabbk",
          "    kaooaaooaaaoaas",
          "   kaaaaboaaabababsk",
          "   kbabbbbaabttbbsk",
          "    kbsbbtttppppptk",
          "    ksptppkpppppkpk",
          "    ksttppkpppppkpk",
          "     kbttpppppppptk",
          "  kkkkrrttpppppptk",
          " krRRRkRRRRRRRRrk",
          "krrrkkrRRRRRRrrrk",
          "kkrk kddrrrkkuluk",
          " kk kuluurkuueuulk",
          "    kuukkukueuuudk",
          "   kdddkuueeuukdddk",
          "   kpppkbbbhhbkpptk",
          "   kttkdeeehheekttk",
          "    kkddduududdkkk",
          "      kdddkdddk",
          "      kdddkdddk",
          "     keebskbeebk",
          "     kbbsskbbssk",
          "     kkkkkkkkkkk",
        ];
        rows.forEach((row, y) =>
          [...row].forEach((k, x) => {
            if (pal[k])
              box(
                x,
                y + (y >= 22 && f && x < 11 === (f === 1) ? -2 : 0),
                1,
                1,
                pal[k],
              );
          }),
        );
      });
  for (const key of [
    "axe",
    "sword",
    "torch",
    "hammer",
    "map",
    "sun",
    "moon",
    "pointer",
  ])
    art(key, 26, 26, (b) => {
      let { line, box, oval } = b;
      if (key === "pointer") {
        for (let i = 0; i < 7; i++) {
          box(5 + i, 8 + i, 16 - i * 2, 2, ink);
          box(7 + i, 8 + i, 12 - i * 2, 1, "#ffd342");
        }
        return;
      }
      if (key === "sun" || key === "moon") {
        if (key === "sun")
          for (let i = 0; i < 8; i++) {
            let x = Math.sin((i * Math.PI) / 4),
              y = Math.cos((i * Math.PI) / 4);
            line(
              12 + 9 * x,
              12 + 9 * y,
              12 + 11 * x,
              12 + 11 * y,
              "#ffbe36",
              2,
            );
          }
        oval(13, 13, 7, 7, "#f78621");
        oval(13, 12, 6, 6, key === "sun" ? "#ffde45" : "#ceeafb");
        if (key === "moon") oval(17, 9, 6, 6, "#302333");
        return;
      }
      if (key === "map") {
        for (let i = 0; i < 20; i++) {
          let y = 4 + Math.floor(Math.abs(6 - (i % 12)) / 2);
          box(i + 3, y, 1, 16, ink);
          box(i + 3, y + 1, 1, 14, i < 6 || i >= 12 ? "#ffe9ac" : "#dfaa62");
        }
        line(14, 11, 18, 15, "#bf3931", 2);
        line(18, 11, 14, 15, "#bf3931", 2);
        for (let i = 0; i < 4; i++)
          box(5 + 2 * i, 14 + (i % 2) * 2, 2, 2, "#9b6239");
        return;
      }
      line(3, 19, 18, 4, ink, 5);
      line(4, 20, 19, 5, "#994731", 3);
      line(4, 20, 19, 5, "#ffc171", 1);
      if (key === "torch") {
        for (let i = 0; i < 3; i++)
          oval(
            17,
            10 + i,
            7 - 2 * i,
            8 - 2 * i,
            ["#ed4325", "#ff9815", "#fff287"][i],
          );
        line(10, 11, 15, 16, ink, 3);
        line(10, 11, 15, 16, "#e1c39a", 1);
      } else if (key === "sword") {
        line(9, 12, 19, 2, ink, 6);
        line(10, 13, 20, 3, "#87a8c5", 4);
        line(10, 13, 20, 3, "#fff", 2);
        line(6, 11, 12, 17, ink, 4);
        line(7, 12, 13, 18, "#ffcb36", 2);
      } else {
        const shape =
          key === "axe"
            ? [
                "   ####",
                "  #wwaa#",
                " #waaabb#",
                "#waaabbbb#",
                " #aabbbbba#",
                "  #bbbbbaaa#",
                "   #bbbaaaaa#",
                "    #baaaaaaw#",
                "     #aaaaaaww#",
                "    #aaaaaaww#",
                "   #baaaaaww#",
                "  #bbaaaaww#",
                "  #baaaaww#",
                "   #aaww##",
                "    ####",
              ]
            : [
                "    ###",
                "   #aww#",
                "  #aawwa#",
                " #aabaaaa#",
                "#aabbaabaa#",
                "#abbaabbaa#",
                " #baabbaab#",
                "  #aabbaab#",
                "   #aabba#",
                "    #aab#",
                "     #a#",
                "      #",
              ];
        shape.forEach((row, j) =>
          [...row].forEach((a, i) => {
            if (a !== " ")
              box(
                i + 10,
                j + 1,
                1,
                1,
                a === "w"
                  ? "#f2ffff"
                  : a === "a"
                    ? "#99b6d2"
                    : a === "b"
                      ? "#4b587b"
                      : ink,
              );
          }),
        );
        line(13, 6, 16, 9, ink, 3);
        line(14, 7, 17, 10, "#feac38", 1);
      }
    });
  art("blade", 20, 20, ({ box, oval }) => {
    for (let i = 0; i < 10; i++) {
      let a = (i * Math.PI) / 5;
      box(9 + Math.cos(a) * 8, 9 + Math.sin(a) * 8, 3, 3, "#c7dfdc");
    }
    oval(10, 10, 8, 8, ink);
    oval(10, 10, 7, 7, "#86a2ad");
    oval(10, 10, 5, 5, "#627687");
    oval(10, 10, 3, 3, ink);
    oval(10, 10, 2, 2, "#dca047");
    box(7, 4, 4, 1, "#fffae9");
    box(6, 5, 2, 1, "#fffae9");
  });
  art("pit", 42, 19, (b) => {
    b.oval(21, 10, 19, 7, ink);
    for (let i = 0; i < 13; i++) {
      let x = 21 + 17 * Math.sin(i * 0.484),
        y = 10 + 6 * Math.cos(i * 0.484);
      b.oval(x, y, 4, 3, ink);
      b.oval(x, y, 3, 2, "#75616a");
      b.oval(x, y - 1, 2, 1, "#c39778");
    }
    log(b, 11, 6);
  });
  art("lamp", 16, 38, ({ box }) => {
    box(1, 0, 4, 38, ink);
    box(2, 1, 2, 35, wood[2]);
    box(0, 3, 15, 4, ink);
    box(1, 4, 13, 1, wood[3]);
    box(10, 6, 1, 6, ink);
    box(6, 10, 9, 12, ink);
    box(7, 13, 7, 7, "#e97c2e");
    box(8, 13, 5, 5, "#fff78c");
    box(8, 9, 5, 1, ink);
  });
  // The lodge and mill share a timber frame, with individually shaded courses of shingles.
  for (let v = 0; v < 3; v++)
    art(["house", "mill", "hut"][v], 104, 88, (b, c) => {
      let { box, line, oval } = b;
      function beam(x: number, y: number, w: number, h: number) {
        box(x, y, w, h, ink);
        box(x + 1, y + 1, w - 2, h - 2, wood[1]);
        box(x + 1, y + 1, w - 3, 1, wood[3]);
        box(x + 1, y + 1, 1, h - 2, wood[2]);
      }
      for (let i = 0; i < 9; i++) {
        box(11, 41 + i * 5, 82, 5, wood[0]);
        box(11, 41 + i * 5, 82, 4, wood[2]);
        box(11, 41 + i * 5, 82, 1, wood[3]);
      }
      for (let i of [9, 87, 34, 64]) beam(i, 39, 7, 47);
      beam(8, 80, 87, 6);
      for (let x of [18, 70]) {
        beam(x - 2, 55, 18, 21);
        box(x, 58, 14, 14, "#ff8b23");
        box(x, 60, 14, 11, "#ffdc62");
        box(x + 1, 61, 11, 2, "#fff591");
        box(x + 6, 57, 2, 16, wood[0]);
        box(x, 64, 14, 2, wood[0]);
        beam(x - 3, 72, 20, 4);
      }
      beam(38, 51, 28, 35);
      box(42, 54, 20, 30, ink);
      for (let i = 0; i < 4; i++) {
        box(43 + i * 4, 55, 3, 28, wood[1]);
        box(43 + i * 4, 56, 1, 26, wood[2]);
      }
      box(56, 70, 3, 3, "#ffbc38");
      beam(37, 84, 29, 4);
      box(73, 5, 12, 27, ink);
      for (let i = 0; i < 5; i++) {
        box(74, 6 + i * 5, 10, 4, "#886068");
        box(74, 6 + i * 5, 4 + (i % 2) * 4, 3, "#ca9080");
      }
      beam(71, 4, 16, 5);
      const colors =
        v === 2
          ? ["#313635", "#49623a", "#62853f", "#82a949", "#b2ce5a"]
          : v
            ? ["#20324b", "#31506a", "#347387", "#499696", "#71c6a9"]
            : ["#6d2937", "#a5342e", "#d44525", "#f26526", "#ff9c3d"];
      function roof(x: number, y: number, w: number, n: number) {
        for (let j = 0; j < n; j++) {
          let l = x - 2 * j,
            d = y + j * 5,
            a = w + j * 4;
          box(l - 2, d - 2, a + 4, 10, ink);
          for (let i = 0; i < a; ) {
            let t = Math.min(
              a - i,
              i === 0 && j % 2 ? 4 : 7 + Math.floor(r() * 3),
            );
            let f = r() < 0.45 ? 1 : 0;
            box(l + i, d, t, 7, colors[0]);
            box(l + i, d, t - 1, 5, colors[1 + f]);
            box(l + i, d, t - 1, 3, colors[2 + f]);
            box(l + i, d, t - 1, 1, colors[3 + f]);
            i += t;
          }
        }
        beam(x - n * 2, y + 5 * n + 1, w + 4 * n, 5);
      }
      roof(18, 14, 68, 8);
      for (let i = 0; i < 68; i++) {
        let x = 19 + r() * 65,
          y = 16 + r() * 33;
        box(x, y, (r() * 3 + 1) | 0, 1, r() < 0.5 ? "#2d112133" : "#ffffa638");
      }
      for (let x of [6, 88, 16, 76]) {
        let y = 56;
        for (let i = 0; i < 13; i++) {
          let X = x + r() * 8,
            Y = y + r() * 7;
          oval(X, Y, 2, 2, "#483430");
          oval(X, Y - 1, 2, 1, i % 2 ? "#789428" : "#516522");
          box(X - 1, Y - 2, 2, 1, "#a4bf39");
        }
      }
      if (v === 2) {
        beam(34, 38, 36, 16);
        for (const x of [44, 52, 60]) {
          oval(x, 44, 3, 3, "#ffd579");
          box(x - 3, 48, 7, 3, "#fbac4c");
        }
        for (const x of [11, 84]) {
          beam(x, 63, 8, 23);
          box(x + 1, 65, 6, 6, "#ffca50");
        }
      } else if (!v) {
        for (let i = 0; i < 23; i++) {
          box(51 - i, 30 + i, 2 * i, 1, wood[i % 4 === 0 ? 0 : 2]);
        }
        for (let k of [-1, 1]) {
          line(50, 27, 25 * k + 50, 49, ink, 6);
          line(51, 28, 25 * k + 51, 50, wood[3], 4);
          line(51, 29, 25 * k + 51, 51, wood[1], 3);
        }
        oval(52, 43, 6, 6, ink);
        oval(52, 43, 4, 4, "#ffce60");
        box(51, 39, 2, 9, wood[0]);
        box(48, 42, 9, 2, wood[0]);
        for (let i = 0; i < 4; i++) log(b, 3 + (i % 2) * 3, 80 - i * 6);
      } else {
        box(13, 52, 77, 32, ink);
        for (let i = 0; i < 6; i++) {
          box(14, 54 + i * 5, 75, 4, "#512b30");
          box(14, 54 + i * 5, 74, 1, "#6e3732");
        }
        beam(18, 51, 6, 36);
        beam(78, 51, 6, 36);
        c.drawImage(src("station"), 49, 23, 79, 34, 12, 47, 79, 34);
        beam(12, 75, 80, 7);
        for (let i = 0; i < 10; i++) {
          oval(17 + i * 7, 78, 2, 2, ink);
          oval(17 + i * 7, 78, 1, 1, "#b38969");
        }
        for (let i = 0; i < 3; i++) log(b, 76, 80 - 6 * i);
      }
    });
  art("shop", 72, 57, (b) => {
    let { box } = b;
    for (let x of [6, 61]) {
      box(x, 1, 5, 55, ink);
      box(x + 1, 1, 2, 55, wood[3]);
    }
    box(6, 38, 60, 18, ink);
    for (let i = 0; i < 7; i++) {
      let x = 8 + i * 8;
      box(x, 40, 7, 14, wood[2]);
      box(x, 40, 1, 14, wood[3]);
      for (let j = 0; j < 4; j++)
        b.oval(
          x + 3 + r() * 5,
          36 - r() * 4,
          2,
          2,
          ["#ff5833", "#ffe33f", "#92c62a"][i % 3],
        );
    }
    box(3, 37, 66, 4, ink);
    box(4, 38, 64, 2, wood[3]);
    box(6, 4, 60, 18, "#b24730");
    for (let j = 0; j < 10; j++)
      for (let i = 0; i < 8; i++)
        box(
          8 + i * 7 - j * 0.6 + i * j * 0.16,
          3 + j * 2,
          (8 + j * 0.16) | 0,
          3,
          i % 2 ? "#ffdf95" : "#cf3435",
        );
    for (let i = 0; i < 8; i++) {
      let x = 4 + i * 8;
      b.oval(x + 4, 23, 4, 4, ink);
      b.oval(x + 4, 23, 3, 3, i % 2 ? "#f7bc70" : "#98243a");
      box(x, 20, 8, 3, i % 2 ? "#fff5b9" : "#ff5338");
    }
  });
}

// Render the vertical rock face and stairs from the same footprint used by movement.
export function paintPlateau(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
) {
  const { box, line, oval } = brushes(c),
    r = random(x + 91);
  const left = x - 106,
    top = y - 73;
  box(left - 4, top + 9, 220, 170, "#352c3970");
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 13; col++) {
      const u = left + col * 16,
        v = top + row * 14;
      const shade = ["#68505a", "#78616a", "#715762", "#574653"][
        Math.floor(r() * 4)
      ];
      box(u, v, 17, 15, "#393342");
      box(u + 1, v + 1, 15, 12, shade);
      box(u + 2, v + 1, 13, 3, "#ab8b76");
      box(u + 2, v + 4, 3, 6, "#927475");
      line(u + 9, v + 6, u + 13, v + 5, "#4c3b48");
    }
  }
  for (let i = 0; i < 34; i++) {
    const u = left + 5 + r() * 193,
      v = y + 92 + r() * 6;
    oval(u, v, 4, 2, "#544241");
    oval(u, v - 1, 3, 2, "#84706a");
    line(u - 2, v - 2, u, v - 2, "#c39d7f");
  }
  box(left + 3, top + 2, 202, 129, "#493c48");
  box(left + 5, top + 4, 198, 120, "#85825b");
  box(left + 9, top + 8, 190, 113, "#9f9b6a");
  for (let i = 0; i < 310; i++) {
    const u = x - 91 + r() * 178,
      v = y - 64 + r() * 110;
    box(u, v, 1 + Math.floor(r() * 6), 2, r() < 0.5 ? "#b6ad74" : "#807b56");
    if (i % 18 === 0) {
      oval(u, v, 5, 3, "#6b6259");
      oval(u, v - 1, 4, 2, "#c8af84");
    }
  }
  for (let i = 0; i < 28; i++) {
    const u = x - 91 + r() * 182,
      v = y - 66 + r() * 110;
    if (Math.abs(x - u) < 24) continue;
    oval(u, v, 7, 3, "#6e784d");
    oval(u - 2, v - 1, 5, 3, "#8e9b55");
    box(u - 4, v - 3, 3, 1, "#d1c26d");
  }
  for (let i = 0; i < 14; i++) {
    const u = left + 2 + i * 14;
    box(u, y + 47, 14, 4, "#65574c");
    box(u, y + 46, 13, 3, "#cab685");
    box(u + 3, y + 50, 4, Math.round(r() * 8), "#747746");
  }
  for (let j = 0; j < 10; j++) {
    const v = y + 45 + j * 5;
    box(x - 20, v, 40, 6, "#3a2730");
    box(x - 18, v, 36, 4, "#955034");
    box(x - 18, v, 36, 1, "#eab16d");
    box(x - 8 + r() * 10, v + 2, 8, 1, "#6d4031");
  }
  for (const u of [x - 22, x + 17]) {
    box(u, y + 38, 5, 57, ink);
    box(u + 1, y + 39, 3, 55, "#e59750");
    for (const v of [y + 37, y + 61, y + 85]) {
      box(u - 1, v, 7, 13, ink);
      box(u, v + 1, 5, 10, "#804537");
      box(u, v + 1, 5, 3, "#f3c076");
    }
  }
}

// Five-bit rows keep the small Cyrillic signs legible at native pixel resolution.
const letters: Record<string, number[]> = {
  А: [14, 17, 17, 31, 17, 17, 17],
  Б: [31, 16, 16, 30, 17, 17, 30],
  В: [30, 17, 17, 30, 17, 17, 30],
  Г: [31, 16, 16, 16, 16, 16, 16],
  Д: [7, 9, 9, 9, 9, 31, 17],
  Е: [31, 16, 16, 30, 16, 16, 31],
  З: [14, 17, 1, 6, 1, 17, 14],
  И: [17, 17, 19, 21, 25, 17, 17],
  Й: [10, 4, 17, 19, 21, 25, 17],
  К: [17, 18, 20, 24, 20, 18, 17],
  Л: [15, 9, 9, 9, 9, 9, 17],
  М: [17, 27, 21, 21, 17, 17, 17],
  Н: [17, 17, 17, 31, 17, 17, 17],
  О: [14, 17, 17, 17, 17, 17, 14],
  П: [31, 17, 17, 17, 17, 17, 17],
  Р: [30, 17, 17, 30, 16, 16, 16],
  С: [15, 16, 16, 16, 16, 16, 15],
  Т: [31, 4, 4, 4, 4, 4, 4],
  Х: [17, 17, 10, 4, 10, 17, 17],
  Ч: [17, 17, 17, 15, 1, 1, 1],
  Ы: [17, 17, 17, 29, 21, 21, 29],
  Я: [15, 17, 17, 15, 5, 9, 17],
};
export function plotSign(scene: Phaser.Scene, name: string) {
  const key = "sign-" + name;
  const w = name.length * 6 + 9;
  const c = canvas(w, 15);
  const { box } = brushes(c);
  box(1, 0, w - 2, 15, ink);
  box(0, 1, w, 13, ink);
  box(1, 1, w - 2, 12, "#4d302a");
  box(2, 1, w - 4, 1, "#ce8b48");
  box(2, 12, w - 4, 1, "#995038");
  for (const x of [2, w - 4]) box(x, 6, 2, 2, "#c88543");
  Array.from(name.toUpperCase()).forEach((letter, i) => {
    letters[letter]?.forEach((row, y) => {
      for (let x = 0; x < 5; x++)
        if (row & (16 >> x)) box(5 + i * 6 + x, y + 4, 1, 1, "#ffecb7");
    });
  });
  scene.textures.addCanvas(key, c.canvas);
  return key;
}

// The same floor plan drives both wall art and walkable doorways.
export function cityHouse(s: Phaser.Scene, index: number, block: Block) {
  const { width: w, depth: h, style, title, accent, floors } = block;
  const img = (k: string) =>
    s.textures.get(k).getSourceImage() as HTMLImageElement;
  const r = random(700 + index),
    mid = w / 2;
  const home = style === "villa" || style === "flats" || style === "tower",
    industry = style === "garage" || style === "fuel";
  const floor = canvas(w, h),
    { box, line } = brushes(floor);
  const tiles = home
    ? ["#94634f", "#aa7b5b"]
    : style === "clinic"
      ? ["#9fae9c", "#789291"]
      : industry
        ? ["#595660", "#63616a"]
        : ["#877680", "#787380"];
  box(0, 0, w, h, ink);
  for (let y = 16; y < h - 5; y += 8)
    for (let x = 4; x < w - 5; x += home ? 20 : 10)
      box(
        x,
        y,
        home ? 19 : 9,
        7,
        tiles[home ? Number(r() > 0.55) : ((x / 10 + y / 8) | 0) % 2],
      );
  for (let x = 0; x < w; x += 16)
    floor.drawImage(img("brickSheet"), 48, 32, 16, 16, x, 1, 16, 16);
  for (const x of [0, w - 6]) {
    box(x, 0, 6, h, ink);
    line(x + 2, 1, x + 2, h - 1, "#976659", 2);
  }
  for (const x of [0, mid + 13]) {
    box(x, h - 9, mid - 13, 9, ink);
    box(x + 1, h - 8, mid - 15, 3, "#ac7761");
  }
  for (const wall of partitions(block)) {
    const x = mid + wall.x - wall.half,
      y = h + wall.y - wall.depth;
    box(x, y, wall.half * 2, wall.depth, ink);
    box(x + 1, y + 1, wall.half * 2 - 2, wall.depth - 2, accent);
    box(x + 1, y + 1, wall.half * 2 - 2, 1, "#eeb78a");
  }
  if (home) {
    box(mid - 17, h - 84, 45, 43, "#683340");
    box(mid - 15, h - 82, 41, 39, "#cc8857");
    box(mid - 13, h - 80, 37, 35, "#8d4344");
  } else if (industry)
    for (const x of [mid - 16, mid + 23])
      for (let j = 25; j < 97; j += 10) box(x, h - j, 3, 6, "#efb558");
  for (let i = 0; i < 6; i++)
    floor.drawImage(
      img(i % 2 ? "debris" : "trash"),
      Math.floor(r() * (w - 20)),
      Math.floor(20 + r() * (h - 40)),
    );
  box(mid - 12, h - 12, 24, 12, "#664237");
  box(mid - 11, h - 11, 22, 4, "#cb9068");
  // A worn shop awning, gabled cottages, or stacked balconies over the pavement.
  const height = h + 16 + Math.max(floors - 2, 0) * 15;
  const roof = canvas(w, height),
    b = brushes(roof);
  const facade = height - 32 * Math.max(floors, 1);
  b.box(0, 0, w, height, ink);
  for (let x = 0; x < w; x += 16) {
    for (let y = 0; y < facade; y += 16)
      roof.drawImage(
        img("roofSheet"),
        (index % 2) * 128 + 16,
        16,
        16,
        16,
        x,
        y,
        16,
        16,
      );
    for (let y = facade; y < height; y += 16)
      roof.drawImage(img("brickSheet"), 48, 32, 16, 16, x, y, 16, 16);
  }
  b.box(0, facade, w, height - facade, accent + "55");
  if (style === "villa") {
    for (let i = 0; i < facade; i += 6) {
      b.box(2, i, w - 4, 5, i < facade / 2 ? "#ae5039" : "#82373a");
      for (let j = i % 12; j < w; j += 10) b.box(j, i, 1, 3, "#f59d63");
    }
    b.box(0, facade / 2, w, 4, "#F6a96a");
    b.box(32, 13, 16, 27, ink);
    b.box(34, 15, 12, 22, "#974632");
  } else {
    for (let i = 0; i < 6; i++)
      roof.drawImage(
        img(i % 3 ? "hole" : "litter"),
        Math.floor(r() * (w - 30)),
        Math.floor(r() * (facade - 24)),
      );
    for (const x of [16, w - 48]) roof.drawImage(img("vent"), x, 8);
  }
  for (let y = facade; y < height; y += 32) {
    b.box(0, y, w, 5, ink);
    b.box(2, y + 1, w - 4, 3, accent);
    b.box(2, y + 1, w - 4, 1, "#edcb91");
    for (const side of [-1, 1])
      for (let i = 0; i < Math.floor((mid - 14) / 27); i++) {
        const x = mid + side * (30 + i * 27) - 7;
        b.box(x - 2, y + 8, 18, 19, ink);
        roof.drawImage(img("broken"), x, y + 8);
        b.box(x - 3, y + 26, 20, 2, "#cfa382");
        if (r() < 0.3) b.line(x - 2, y + 22, x + 14, y + 11, "#ab6e40", 3);
        if (home && y < height - 32 && i % 2 === 0) {
          b.box(x - 5, y + 23, 24, 6, "#382f3e");
          b.box(x - 5, y + 21, 24, 2, "#c49368");
          for (let j = 0; j < 23; j += 5)
            b.box(x - 4 + j, y + 23, 1, 5, "#9f785c");
        }
      }
    if (style === "civic")
      for (const x of [9, mid - 23, mid + 18, w - 14]) {
        b.box(x, y, 6, 32, "#c7ab90");
        b.box(x, y, 2, 32, "#ffdda8");
      }
  }
  if (style === "market" || style === "clinic") {
    for (let i = 0; i < w; i += 8) {
      b.box(i, height - 43, 8, 14, i % 16 ? accent : "#f5d6a5");
      b.box(i, height - 29, 8, 2, "#37222c");
    }
    if (style === "clinic") {
      b.box(mid - 23, 15, 46, 46, accent);
      b.box(mid - 6, 21, 12, 34, "#ceffe2");
      b.box(mid - 17, 32, 34, 12, "#ceffe2");
    }
  } else if (industry) {
    for (const x of [12, w - 72]) {
      b.box(x, height - 27, 60, 27, ink);
      for (let j = 0; j < 5; j++)
        b.box(x + 2, height - 25 + j * 5, 56, 4, "#787684");
      b.box(x, height - 9, 60, 3, accent);
    }
  }
  for (const x of [0, w - 3]) b.box(x, 0, 3, height, ink);
  b.box(mid - 14, height - 27, 28, 27, ink);
  roof.drawImage(img("ajar"), mid - 14, height - 27);
  b.box(mid - 38, height - 49, 76, 19, ink);
  b.box(mid - 36, height - 47, 72, 15, accent);
  roof.font = '11px "Pixelify Sans", monospace';
  roof.textAlign = "center";
  roof.fillStyle = "#fff6ca";
  roof.fillText(title.toUpperCase(), mid, height - 36, 67);
  s.textures.addCanvas("floor" + index, floor.canvas);
  s.textures.addCanvas("roof" + index, roof.canvas);
}

export function paintRidge(
  c: CanvasRenderingContext2D,
  ridge: { x: number; y: number; w: number; h: number },
) {
  const { x, y, w, h } = ridge;
  const r = random(Math.abs(x * 13 + y) * 11);
  const { oval, box, line } = brushes(c);
  oval(x + 5, y + 7, w + 4, h, "#382f37");
  oval(x, y + 3, w, h, "#4f454b");
  oval(x - 2, y - 8, w - 3, h - 6, "#756661");
  oval(x - 8, y - 15, w - 9, h - 12, "#908176");
  for (let i = 0; i < 42; i++) {
    const a = r() * Math.PI * 2,
      radius = Math.sqrt(r()) * 0.91;
    const px = x + Math.cos(a) * w * radius,
      py = y - 8 + Math.sin(a) * h * radius;
    const size = 5 + Math.floor(r() * 15);
    oval(px, py, size, Math.ceil(size * 0.33), "#51464e");
    oval(
      px - 2,
      py - 4,
      size - 2,
      Math.ceil(size * 0.29),
      i % 3 ? "#8b7d75" : "#a59581",
    );
    line(px - size / 2, py - 6, px + size / 3, py - 9, "#bcaa91", 2);
    if (i % 4 === 0) box(px, py + 4, 6, 2, "#626847");
  }
}
