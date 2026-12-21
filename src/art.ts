import Phaser from "phaser";
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const pc = "Pixel Crawler/Environment/",
  ss = "Sunnyside/Sunnyside_World_ASSET_PACK_V2.1/Sunnyside_World_Assets/",
  post = "PostApocalypse/";
export const poses = { idle: 9, run: 8, axe: 10, carry: 8, hamering: 23 };
export function load(s: Phaser.Scene) {
  const png = (name: string, path: string) =>
    s.load.image(name, "/assets/" + path + ".png");
  const city = {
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
  for (const [pose, n] of Object.entries(poses))
    for (const layer of ["base", "longhair", "bowlhair", "tools"]) {
      png(
        layer + pose,
        ss +
          "Characters/Human/" +
          (pose === "hamering" ? "HAMMERING" : pose.toUpperCase()) +
          "/" +
          layer +
          "_" +
          pose +
          "_strip" +
          n,
      );
    }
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
  for (const [pose, n] of Object.entries(poses))
    for (let i = 0; i < n; i++)
      for (let v = 0; v < 2; v++) {
        art("npc" + v + pose + i, 96, 64, (_, c) => {
          for (const l of [
            "base",
            v ? "longhair" : "bowlhair",
            ...(["hamering", "axe"].includes(pose) ? ["tools"] : []),
          ])
            c.drawImage(src(l + pose), i * 96, 0, 96, 64, 0, 0, 96, 64);
        });
      }
  for (let i = 0; i < 6; i++)
    art("hunter" + i, 64, 64, (_, c) => {
      c.drawImage(src("bones" + i), 0, 0);
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = "#1f1026";
      c.fillRect(0, 0, 64, 64);
    });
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
    line(31, 16, 43, 16, "#ffda84", 2);
    line(37, 10, 37, 22, "#ffda84", 2);
  });
  art("stakes", 16, 13, ({ box, line }) => {
    line(0, 9, 15, 9, "#886043", 2);
    for (const x of [2, 12]) {
      box(x, 3, 3, 10, "#563730");
      box(x, 2, 2, 9, "#d1a26a");
    }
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
  for (let v = 0; v < 2; v++)
    art(v ? "mill" : "house", 104, 88, (b, c) => {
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
      const colors = v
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
      if (!v) {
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
