import { canvas, brushes, random } from "./art";
import { blocks, ferry } from "./district";
import {
  locations,
  locationAt,
  rooms,
  lairs,
  crypt,
  dist,
  stations,
  bridges,
  type Spot,
  type Location,
  type Tree,
} from "./world";

type Hero = Spot & { hp: number; angle: number; id: number };
type Threat = Spot & {
  hp: number;
  stalker: boolean;
  floor?: string;
  following?: unknown;
  boss: number;
};
type RegionState = {
  location: Location;
  room?: string;
  trees: Tree[];
  terrain: { texture: { getSourceImage(): unknown } }[];
  players: Hero[];
  enemies: Threat[];
  buildings: Record<string, number>;
  lootedFloors: Set<string>;
  floorGates: Map<string, { visible: boolean }>;
  cityLoot: { spot: Spot; opened: boolean }[];
  ferryBuilt: boolean;
  slain: Set<number>;
  cleared: Set<number>;
  visited: Set<number>;
  waypoint?: Spot;
  elapsed: number;
  clock: number;
  night: boolean;
  litGate(): Spot;
};
const gold = "#ffda80",
  paper = "#ffeaba",
  ink = "#231d27",
  sea = "#75eee3",
  red = "#ff705d";
const symbols = {
  flame: [
    "   y   ",
    "  yyo  ",
    " oyoo  ",
    " oooyo ",
    "oyooyo ",
    "oyyyyo ",
    " oooo  ",
  ],
  roof: [
    "   o   ",
    "  ooo  ",
    " ooooo ",
    "ooooooo",
    " yyywy ",
    " yw wy ",
    " yw wy ",
  ],
  skull: [" wwww ", "wwwwww", "w ww w", "w ww w", " wwww ", " w  w "],
  chest: [" yyyyy ", "yoooooy", "yyyyyyy", "oowwwoo", "ooooooo"],
  anchor: ["  b  ", " b b ", "  b  ", "bbbbb", "  b  ", "b b b", " bbb "],
  tower: ["www", "wbw", "wwwww", "wbwbw", "wwwww", "wbwbw", "wwwww", "ww ww"],
  down: ["wwwww", " wwww", "  www", "   ww", "    w"],
  stair: ["    w", "   ww", "  www", " wwww", "wwwww"],
  cross: ["  b  ", "  b  ", "bbbbb", "  b  ", "  b  "],
  gem: ["  b  ", " bbb ", "bbbbb", " bbb ", "  b  "],
  check: ["     g", "    gg", "g  gg ", " ggg  ", "  g   "],
  ruin: ["wwwwwww", " wwwww ", " w w w ", " w w w ", " w w w ", "wwwwwww"],
  crown: ["r  r  r", "rr r rr", "rrrrrrr", " rrrrr ", " yyyyy "],
};
type Symbol = keyof typeof symbols;
const colors: Record<string, string> = {
  b: sea,
  o: "#f47a42",
  w: paper,
  y: "#ffd863",
  g: "#abfa98",
  r: red,
};
function icon(
  c: CanvasRenderingContext2D,
  k: Symbol,
  x: number,
  y: number,
  n = 2,
) {
  const grid = symbols[k];
  x = Math.round(x - (grid[0].length * n) / 2);
  y = Math.round(y - (grid.length * n) / 2);
  for (const border of [2, 0]) {
    grid.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === " ") return;
        c.fillStyle = border ? ink : colors[ch];
        c.fillRect(
          x + i * n - border,
          y + j * n - border,
          n + border * 2,
          n + border * 2,
        );
      }),
    );
  }
}
function diamond(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size: number,
) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(Math.PI / 4);
  c.fillStyle = ink;
  c.fillRect(-size - 1, -size - 1, size * 2 + 2, size * 2 + 2);
  c.fillStyle = color;
  c.fillRect(-size + 1, -size + 1, size * 2 - 2, size * 2 - 2);
  c.restore();
}
function pointer(c: CanvasRenderingContext2D, x: number, y: number, p: Hero) {
  c.save();
  c.translate(x, y);
  c.rotate(p.angle);
  c.beginPath();
  c.moveTo(9, 0);
  c.lineTo(-6, 6);
  c.lineTo(-3, 0);
  c.lineTo(-6, -6);
  c.closePath();
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = p.id ? sea : "#fff298";
  c.fill();
  c.restore();
}
function exits(l: Location) {
  return [
    [l.row > 0, l.x, l.top + 18],
    [l.row < 4, l.x, l.bottom - 18],
    [l.col > 0, l.left + 19, l.roadY],
    [l.col < 4, l.right - 19, l.roadY],
  ] as const;
}
const belongs = (cell: Location, a: Spot) => locationAt(a.x, a.y) === cell;
const blockIcon = (b: (typeof blocks)[number]): Symbol =>
  b.style === "clinic" ? "cross" : b.floors >= 3 ? "tower" : "roof";

export class Atlas {
  maps = new Map<number, HTMLCanvasElement>();
  next = 0;
  last = "";
  // Downsample the actual roads and waterways once per location. Paint small
  // silhouettes over this base, leaving actors and quest markers on a live layer.
  landscape(s: RegionState, l: Location) {
    if (this.maps.has(l.id)) return this.maps.get(l.id)!;
    const c = canvas(200, 162),
      { box, line } = brushes(c);
    c.imageSmoothingEnabled = true;
    c.drawImage(
      s.terrain[l.id].texture.getSourceImage() as HTMLCanvasElement,
      0,
      0,
      200,
      162,
    );
    c.imageSmoothingEnabled = false;
    const im = c.getImageData(0, 0, 200, 162),
      v = im.data;
    const colors = {
      camp: ["#5c8053", "#72955c", "#92a562"],
      pine: ["#2c6151", "#396b56", "#4f8160"],
      ruins: ["#3e665e", "#587869", "#7c9071"],
      ridge: ["#5c5350", "#766859", "#a28b68"],
      amber: ["#83513b", "#a47244", "#c59651"],
      river: ["#446e58", "#548761", "#76965c"],
      city: ["#413b4b", "#62505b", "#846961"],
    };
    for (let i = 0; i < v.length; i += 4) {
      const [r, g, b] = [v[i], v[i + 1], v[i + 2]];
      const tint =
        b > r + 22 && g > r + 30
          ? "#287492"
          : l.biome === "city"
            ? colors.city[r < 88 ? 0 : r < 125 ? 1 : 2]
            : r > 185 && r > g + 19
              ? "#e6ba71"
              : colors[l.biome][g < 100 ? 0 : g < 145 ? 1 : 2];
      const n = parseInt(tint.slice(1), 16);
      v[i] = n >> 16;
      v[i + 1] = (n >> 8) & 255;
      v[i + 2] = n & 255;
    }
    c.putImageData(im, 0, 0);
    const rand = random(l.id * 91 + 16);
    for (const tree of s.trees) {
      if (!belongs(l, tree) || rand() < 0.25) continue;
      const x = Math.round((tree.x - l.left) / 3.2),
        y = Math.round((tree.y - l.top) / 3.21);
      const oak = tree.kind < 4;
      box(x - 1, y - 2, 2, 3, "#43342c");
      for (let j = 0; j < 4; j++) {
        const w = oak && j < 3 ? 2 : j;
        box(x - w, y - 6 + j, 2 * w + 1, 2, "#213e37");
        box(
          x - w,
          y - 7 + j,
          1 + w,
          2,
          l.biome === "amber" ? "#da9a46" : "#56854b",
        );
      }
    }
    for (const a of bridges.filter((b) => belongs(l, b))) {
      const x = (a.x - l.left) / 3.2,
        y = (a.y - l.top) / 3.21;
      for (let i = -16; i <= 16; i += 2)
        box(
          x + (a.vertical ? -4 : i),
          y + (a.vertical ? i : -4),
          a.vertical ? 9 : 2,
          a.vertical ? 2 : 9,
          i % 4 ? "#885239" : "#bd8958",
        );
    }
    for (const b of blocks.filter((b) => belongs(l, b))) {
      const x = (b.x - l.left) / 3.2,
        y = (b.y - l.top) / 3.21,
        w = Math.round(b.width / 3.2),
        h = Math.round(b.depth / 3.21);
      box(x - w / 2, y - h, w, h, "#372b35");
      box(x - w / 2 + 2, y - h + 2, w - 4, h - 4, b.accent);
      box(x - w / 2 + 2, y - h + 2, w - 4, 2, "#e4ad85");
      line(x - 4, y, x + 4, y, "#ffdf95", 2);
    }
    this.maps.set(l.id, c.canvas);
    return c.canvas;
  }
  mini(s: RegionState, el: HTMLCanvasElement) {
    const l = s.location,
      room = s.room ? rooms[s.room] : undefined;
    const instance = s.room ?? String(l.id);
    if (this.next > s.elapsed && instance === this.last) return;
    this.next = s.elapsed + 0.09;
    this.last = instance;
    const c = el.getContext("2d")!,
      { box } = brushes(c);
    const width = 2 * (room?.half ?? 90);
    const X = (x: number) =>
      room ? 100 + (180 * (x - room.x)) / width : (x - l.left) / 3.2;
    const Y = (y: number) => (room ? 81 + y : ((y - l.top) * 162) / 520);
    c.imageSmoothingEnabled = false;
    if (room) {
      box(0, 0, 200, 162, "#241e2c");
      box(9, 22, 182, 121, room.accent ?? "#805744");
      box(12, 25, 176, 115, "#57424a");
      for (const w of room.walls ?? [])
        if (w.solid)
          box(
            X(w.x - w.half),
            Y(w.y - w.depth),
            Math.ceil((w.half * 360) / width),
            w.depth,
            "#bc9874",
          );
      for (const prop of room.props) {
        if (
          prop.decor ||
          (prop.key === "reinforced" && !s.floorGates.get(s.room!)?.visible)
        )
          continue;
        icon(
          c,
          prop.key === "stairs"
            ? prop.action.startsWith("Спуститься")
              ? "down"
              : "stair"
            : prop.key === "mat" || prop.key === "exitDoor"
              ? "roof"
              : prop.key === "reinforced"
                ? "skull"
                : s.lootedFloors.has(s.room!)
                  ? "check"
                  : "chest",
          X(prop.x),
          Y(prop.y),
        );
      }
    } else {
      c.drawImage(this.landscape(s, l), 0, 0);
      for (const [active, x, y] of exits(l))
        if (active) diamond(c, X(x), Y(y), gold, 4);
      if (l.id === 12) {
        for (const a of stations) {
          const x = X(a.x),
            y = Y(a.y) - 4;
          if (a.key === "pit") icon(c, "flame", x, y);
          else if (s.buildings[a.key]) icon(c, "roof", x, y);
          else {
            box(x - 4, y - 4, 9, 9, ink);
            box(x - 3, y - 3, 7, 7, "#a47047");
            box(x - 2, y, 5, 1, paper);
            box(x, y - 2, 1, 5, paper);
          }
        }
        if (s.clock >= 62) {
          const gate = s.litGate();
          icon(c, "crown", X(gate.x), Y(gate.y));
        }
      }
      for (const b of blocks.filter((b) => belongs(l, b)))
        icon(c, blockIcon(b), X(b.x), Y(b.y) - 5);
      if (belongs(l, crypt)) icon(c, "ruin", X(crypt.x), Y(crypt.y));
      for (const dock of ferry.filter((d) => belongs(l, d)))
        icon(c, "anchor", X(dock.x), Y(dock.y));
      for (const a of s.cityLoot)
        if (!a.opened && belongs(l, a.spot))
          icon(c, "chest", X(a.spot.x), Y(a.spot.y), 1);
      if (s.waypoint && belongs(l, s.waypoint))
        icon(c, "gem", X(s.waypoint.x), Y(s.waypoint.y));
    }
    const players = s.players.filter((p) => p.hp > 0);
    for (const e of s.enemies) {
      if (e.following || e.floor !== s.room || (!room && !belongs(l, e)))
        continue;
      if (e.boss >= 0) icon(c, "crown", X(e.x), Y(e.y));
      else if (players.some((p) => dist(e, p) < (s.night ? 100 : 156))) {
        if (e.stalker) icon(c, "skull", X(e.x), Y(e.y));
        else diamond(c, X(e.x), Y(e.y), red, 3);
      }
    }
    for (const p of players)
      pointer(
        c,
        Math.max(7, Math.min(193, X(p.x))),
        Math.max(7, Math.min(155, Y(p.y))),
        p,
      );
    const caption = document.getElementById("place")!;
    const label = room?.name ?? l.name;
    if (caption.textContent !== label) caption.textContent = label;
  }
  world(s: RegionState, dialog: HTMLElement, danger: boolean) {
    const w = 124,
      h = 93;
    const c = canvas(w * 5, h * 5),
      { box } = brushes(c);
    c.canvas.setAttribute("aria-label", "Карта мира · 25 локаций");
    dialog.append(c.canvas);
    const panel = document.createElement("p");
    panel.className = "route";
    dialog.append(panel);
    const legend = document.createElement("div");
    legend.className = "legend";
    dialog.append(legend);
    for (const [k, name] of [
      ["flame", "Лагерь"],
      ["roof", "Здание"],
      ["ruin", "Бункер"],
      ["crown", "Хранитель"],
      ["anchor", "Переправа"],
      ["check", "Зачищено"],
      ["gem", "Метка"],
    ] as const) {
      const badge = canvas(21, 21);
      icon(badge, k, 10, 10);
      const label = document.createElement("span");
      const img = new Image();
      img.src = badge.canvas.toDataURL();
      img.alt = "";
      label.append(img, name);
      legend.append(label);
    }
    const draw = (hover?: Location) => {
      for (const l of locations) {
        const x = l.col * w,
          y = l.row * h,
          current = s.location === l,
          marked = s.waypoint && belongs(l, s.waypoint);
        box(x, y, w, h, ink);
        box(
          x + 1,
          y + 1,
          w - 2,
          h - 2,
          current
            ? danger
              ? red
              : gold
            : hover === l
              ? paper
              : marked
                ? sea
                : "#826048",
        );
        c.drawImage(this.landscape(s, l), x + 3, y + 3, w - 6, h - 6);
        if (!s.visited.has(l.id)) box(x + 3, y + 3, w - 6, h - 6, "#211c2c42");
        box(x + 3, y + h - 22, w - 6, 19, "#191625e8");
        c.font = '13px "Pixelify Sans",monospace';
        c.textAlign = "center";
        c.fillStyle = current ? gold : paper;
        c.fillText(l.name, x + w / 2, y + h - 9, w - 10);
        const X = (a: number) => x + 12 + ((a - l.left) * (w - 24)) / 640;
        const Y = (a: number) => y + 10 + ((a - l.top) * (h - 38)) / 520;
        const b = lairs.findIndex((a) => belongs(l, a));
        if (b >= 0 && !s.slain.has(b))
          icon(c, "crown", X(lairs[b].x), Y(lairs[b].y));
        if (s.cleared.has(l.id) || s.slain.has(b))
          icon(c, "check", x + 13, y + 13);
        if (l.id === 12) icon(c, "flame", x + w / 2, y + 36, 3);
        if (belongs(l, crypt)) icon(c, "ruin", X(crypt.x) - 9, Y(crypt.y) - 11);
        for (const a of blocks.filter((a) => belongs(l, a)))
          icon(c, blockIcon(a), X(a.x), Y(a.y) - 4);
        for (const a of ferry.filter((a) => belongs(l, a)))
          icon(c, "anchor", X(a.x) + (l.id === 24 ? 22 : 0), Y(a.y));
        if (marked) icon(c, "gem", x + w - 15, y + 14);
        if (current)
          for (const p of s.players) {
            const bx = x + 17 + 23 * p.id;
            box(bx - 11, y + 49, 22, 18, ink);
            c.fillStyle = p.id ? sea : gold;
            c.fillText("P" + (p.id + 1), bx, y + 62);
          }
      }
      const focus =
        hover ??
        locations.find((l) => s.waypoint && belongs(l, s.waypoint)) ??
        s.location;
      const info = blocks
        .filter((b) => belongs(focus, b))
        .map((b) => b.title + " · " + b.supply);
      const boss = lairs.find((b) => belongs(focus, b));
      if (boss) info.push(boss.title);
      if (ferry.some((f) => belongs(focus, f)))
        info.push(
          s.ferryBuilt
            ? "Причал открыт"
            : "Ремонт причала · 8 досок и 3 металлолома",
        );
      panel.textContent =
        (danger ? "Преследователь рядом!  " : "") +
        focus.name +
        "  •  " +
        (info.join(" / ") || "Щелчок ставит или снимает метку");
    };
    const cell = (e: MouseEvent) => {
      const r = c.canvas.getBoundingClientRect();
      return locations[
        Math.min(4, Math.floor(((e.clientX - r.left) * 5) / r.width)) +
          Math.min(4, Math.floor(((e.clientY - r.top) * 5) / r.height)) * 5
      ];
    };
    let hover: Location | undefined;
    c.canvas.onmousemove = (e) => {
      const l = cell(e);
      if (hover !== l) {
        hover = l;
        draw(l);
      }
    };
    c.canvas.onmouseleave = () => {
      hover = undefined;
      draw();
    };
    c.canvas.onclick = (e) => {
      const l = cell(e);
      s.waypoint =
        s.waypoint && belongs(l, s.waypoint)
          ? undefined
          : { x: l.x, y: l.roadY };
      draw(l);
    };
    draw();
  }
}
