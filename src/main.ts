import { loadDawn, saveDawn, restart, hasSave } from "./checkpoint";
import { Atlas } from "./atlas";
import { ferry, floorLoot } from "./district";
import {
  directions,
  goods,
  contract,
  treeKinds,
  rewards,
  raidPlan,
  waveRoles,
  systems,
  type Power,
  type Role,
} from "./expedition";
import Phaser from "phaser";
import "./style.css";
import { load, paint, canvas, plotSign } from "./art";
import {
  ground,
  locations,
  locationAt,
  exitTo,
  roomW,
  roomH,
  floorEntries,
  Location,
  halfW,
  blocks,
  indoors,
  populate,
  wet,
  dist,
  region,
  stations,
  lairs,
  Spot,
  Tree,
  crypt,
  caches,
  rooms,
  Room,
  interiors,
  Collider,
  campRoute,
  fixture,
  overlaps,
  unstick,
  cliffWalls,
  fenceLayout,
  type FenceSection,
} from "./world";
import {
  carryLimit,
  equipmentCost,
  equipmentNames,
  lanternReach,
  swingTime,
  type Equipment,
  type Upgrade,
} from "./equipment";
import { ForestAudio } from "./audio";
import { clearSight, newStalker, stalkerWalk, type Stalker } from "./stalker";
type Pic = Phaser.GameObjects.Image;
type Player = Spot & {
  id: number;
  pic: Pic;
  tool: Pic;
  shadow: Pic;
  stack: Pic[];
  cargo: Pic;
  hp: number;
  ifr: number;
  cd: number;
  angle: number;
  flip: boolean;
  wood: number;
  gear: number;
  equipment: Equipment;
};
type Enemy = Spot & {
  pic: Pic;
  shadow: Pic;
  hp: number;
  max: number;
  cd: number;
  boss: number;
  ability: number;
  key: string;
  stalker: boolean;
  brain?: Stalker;
  guard?: Spot;
  phase: number;
  alertUntil: number;
  floor?: Room;
  raider?: {
    role: Role;
    gate: number;
    passed: boolean;
    escaping?: "boards" | "storage" | "coins";
    snared?: number;
  };
  following?: { time: number; entry: Spot };
};
type Worker = Spot & {
  pic: Pic;
  shadow: Pic;
  job: number;
  cd: number;
  cargo: Pic;
  target?: Tree;
  load: number;
  product: "log" | "plank";
  route: Spot[];
  destination?: Spot;
  working: number;
};
const $ = (id: string) => document.getElementById(id)!;
const tools = ["axe", "sword", "torch", "hammer", "map"];
const labels = [
  "Рубить • Space",
  "Меч • Space",
  "Факел • отпугивает Преследователя",
  "Стройки и работники",
  "Карта мира",
];
const fire = stations[2],
  mill = stations[1],
  market = stations[3],
  hut = stations[5];
const projects: Record<
  string,
  { name: string; action: string; wood: number; gold: number }
> = {
  house: { name: "Главный дом", action: "главный дом", wood: 12, gold: 5 },
  mill: {
    name: "Лесопилка",
    action: "лесопилку",
    wood: 15,
    gold: 10,
  },
  shop: {
    name: "Торговая лавка",
    action: "торговую лавку",
    wood: 9,
    gold: 5,
  },
  hut: { name: "Барак рабочих", action: "барак рабочих", wood: 9, gold: 5 },
  walls: {
    name: "Деревянный забор",
    action: "деревянный забор",
    wood: 12,
    gold: 8,
  },
};
const clamp = Phaser.Math.Clamp;
const dayLength = 120,
  nightStart = 78;
function walk(a: Spot, b: Spot, v: number) {
  const k = Math.min(1, v / Math.max(0.01, dist(a, b)));
  a.x += (b.x - a.x) * k;
  a.y += (b.y - a.y) * k;
}
export class Camp extends Phaser.Scene {
  atlas = new Atlas();
  soundFX = new ForestAudio();
  players: Player[] = [];
  enemies: Enemy[] = [];
  workers: Worker[] = [];
  trees: Tree[] = [];
  scenery: Pic[] = [];
  sectors = new Map<number, Pic[]>();
  visibleSprites = new Set<Pic>();
  activeTrees: Tree[] = [];
  regrowing = new Set<Tree>();
  campObstacles: Collider[] = [];
  nearbyObstacles: Collider[] = [];
  activeOccluders: Pic[] = [];
  occluders: Pic[] = [];
  visibleCenter = { x: 9999, y: 9999 };
  // Only nearby scenery belongs on the depth-sorted display list.
  stream(x: number, y: number) {
    const w = this.scale.width / 2,
      h = this.scale.height / 2;
    if (!this.room) {
      const room = this.location;
      x = clamp(
        x,
        room.left + Math.min(w, roomW / 2),
        room.right - Math.min(w, roomW / 2),
      );
      y = clamp(
        y,
        room.top + Math.min(h, roomH / 2),
        room.bottom - Math.min(h, roomH / 2),
      );
    }
    if (
      Math.abs(x - this.visibleCenter.x) < 36 &&
      Math.abs(y - this.visibleCenter.y) < 36
    )
      return;
    this.visibleCenter = { x, y };
    this.nearbyObstacles = this.obstacles.filter(
      (a) =>
        Math.abs(a.x - x) < w + 160 + a.half &&
        Math.abs(a.y - y) < h + 160 + a.depth,
    );
    const next = new Set<Pic>();
    for (
      let i = Math.floor((x - w - 160) / 192);
      i <= Math.floor((x + w + 160) / 192);
      i++
    )
      for (
        let j = Math.floor((y - h - 210) / 192);
        j <= Math.floor((y + h + 210) / 192);
        j++
      ) {
        const sector = this.sectors.get(i + j * 100);
        if (!sector) continue;
        for (const pic of sector)
          if (
            Math.abs(pic.x - x) < w + 160 &&
            Math.abs(pic.y - y) < h + 210 &&
            (this.room
              ? Math.abs(pic.x - rooms[this.room].x) <
                (rooms[this.room].half ?? 90) + 10
              : Math.abs(pic.x) < halfW &&
                locationAt(pic.x, pic.y) === this.location)
          ) {
            next.add(pic);
            if (!pic.displayList) pic.addToDisplayList();
          }
      }
    for (const pic of this.visibleSprites)
      if (!next.has(pic)) pic.removeFromDisplayList();
    this.visibleSprites = next;
    this.activeTrees = this.trees.filter((t) => t.pic.displayList);
    this.activeOccluders = this.occluders.filter((a) => a.displayList);
  }
  fencePictures = new Map<FenceSection, Pic[]>();
  logs: Pic[] = [];
  output: Pic[] = [];
  saw!: Pic;
  hazards: {
    x: number;
    y: number;
    life: number;
    sigil: Phaser.GameObjects.Arc;
    siege?: boolean;
  }[] = [];
  warning!: Phaser.GameObjects.Graphics;
  drift = 0;
  buyers: (Worker & {
    step: number;
    order: Pic;
    bubble: Pic;
    variant: number;
  })[] = [];
  reserves = { log: 2, plank: 0 };
  order = contract(1);
  siege = raidPlan(1);
  report = "";
  moduleCarrier = -1;
  storedAtGarage = 0;
  powered = false;
  charge = 0;
  power: Power = "off";
  searchlight!: Pic;
  snares: Pic[] = [];
  ferryBuilt = false;
  landings: Pic[] = [];
  warnings = new Set<string>();
  history: { room?: Room; entry: Spot }[] = [];
  visited = new Set([12]);
  lastPatrol: Record<number, number> = {};
  victory = false;
  counter = { log: 0, plank: 0 };
  stockPics: Pic[] = [];
  deliverToShop = true;
  nextBuyer = 0;
  visitorCount = 0;
  fence = fenceLayout();
  posts: Pic[] = [];
  workerObstacles: Collider[] = [];
  fixtures = stations.map(fixture);
  marker!: Pic;
  flame!: Pic;
  glow!: Pic;
  shade!: CanvasRenderingContext2D;
  veil!: Pic;
  belt!: Pic;
  clock = 0;
  elapsed = 0;
  day = 1;
  fuel = 74;
  coins = 20;
  boards = 0;
  queue = 0;
  progress = 0;
  storage = 0;
  levels = [0, 0, 0, 0, 0, 0, 0];
  buildings: Record<string, number> = {
    house: 0,
    mill: 0,
    shop: 0,
    walls: 0,
    hut: 0,
  };
  plots = new Map<
    string,
    {
      building: Pic;
      detail: Pic;
      label: Pic;
      collider: Collider;
    }
  >();
  contributions: Record<string, ReturnType<Camp["projectCost"]>> = {};
  room?: Room;
  location = locations[12];
  terrain: Pic[] = [];
  ore: ReturnType<typeof populate>["ore"] = [];
  floorGates!: ReturnType<typeof interiors>;
  lootedFloors = new Set<Room>();
  cleared = new Set<number>();

  enterLocation(next: Location) {
    if (this.location !== next) this.visibleCenter.x = 9999;
    this.location = next;
    for (const [id, pic] of this.terrain.entries()) {
      if (id === next.id && !pic.displayList) pic.addToDisplayList();
      else if (id !== next.id && pic.displayList) pic.removeFromDisplayList();
    }
    this.cameras.main.setBounds(next.left, next.top, roomW, roomH);
  }
  safeEntry(point: Spot, room: Location) {
    for (let radius = 0; radius <= 128; radius += 8) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const x = point.x + dx * radius,
          y = point.y + dy * radius;
        if (
          x > room.left + 6 &&
          x < room.right - 6 &&
          y > room.top + 6 &&
          y < room.bottom - 6 &&
          !wet(x, y) &&
          !this.obstacles.some((a) => overlaps(a, x, y))
        )
          return { x, y };
      }
    }
    return point;
  }
  crossExit(exit: NonNullable<ReturnType<typeof exitTo>>, leader: Player) {
    const previous = this.location;
    const wasCleared = !this.enemies.some(
      (e) => !e.floor && !e.stalker && locationAt(e.x, e.y) === previous,
    );
    if (wasCleared) this.cleared.add(previous.id);
    for (const e of this.enemies) {
      if (e.floor || e.raider || e.boss >= 0) continue;
      if (
        e.following ||
        (e.brain &&
          ["chase", "windup", "recover"].includes(e.brain.phase) &&
          locationAt(e.x, e.y) === previous) ||
        (locationAt(e.x, e.y) === previous &&
          e.key === "dead" &&
          (e.alertUntil > this.elapsed || dist(e, leader) < 108))
      ) {
        if (e.brain) {
          e.brain.phase = "chase";
          e.brain.route = [];
          e.brain.nextRoute = 0;
        }
        e.following = { time: this.elapsed + 1.5, entry: exit.entry };
        e.pic.setVisible(false);
        e.shadow.setVisible(false);
      }
    }
    this.enterLocation(exit.room);
    if (
      exit.room.biome === "city" &&
      this.visited.has(exit.room.id) &&
      this.lastPatrol[exit.room.id] !== this.day
    ) {
      this.cityPatrol(exit.room);
    }
    this.visited.add(exit.room.id);
    this.lastPatrol[exit.room.id] = this.day;
    this.goal = undefined;
    this.warning.clear();
    for (const p of this.players) {
      const offset = p === leader ? 0 : 24;
      const eastWest = exit.room.row === previous.row;
      Object.assign(
        p,
        this.safeEntry(
          {
            x:
              exit.entry.x +
              (eastWest ? Math.sign(previous.x - exit.room.x) * -offset : 0),
            y:
              exit.entry.y +
              (eastWest ? 0 : Math.sign(previous.y - exit.room.y) * -offset),
          },
          exit.room,
        ),
      );
    }
    this.cameras.main.centerOn(leader.x, leader.y).fadeIn(140, 24, 24, 32);
  }
  tickPursuit() {
    for (const e of this.enemies) {
      if (!e.following || e.following.time > this.elapsed) continue;
      const entry = this.safeEntry(e.following.entry, this.location);
      Object.assign(e, entry);
      e.following = undefined;
      if (e.guard) e.guard = { ...entry };
      if (e.brain) {
        e.brain.lastKnown = entry;
        e.brain.lastSeen = this.elapsed;
        e.brain.route = [];
        e.brain.nextRoute = 0;
      }
      e.alertUntil = this.elapsed + 12;
    }
  }
  bunkerLoot = false;
  scrap = 0;
  tools = 0;
  parts = 0;
  roofs: Pic[] = [];
  turrets: Pic[] = [];
  lamps: Pic[] = [];
  generator!: Pic;
  nextShot = 0;
  waypoint?: Spot;
  cityLoot: {
    spot: (typeof caches)[number];
    glint: Pic;
    pic: Pic;
    opened: boolean;
  }[] = [];
  obstacles: Collider[] = [];
  cityObstacles: Collider[] = [];
  returnPoint: Spot = { x: 0, y: 0 };

  chopped = 0;
  sold = 0;
  slain = new Set<number>();
  page = "";
  area = "Угольный лагерь";
  timer = 0;
  alert = 0;
  raid = 0;
  freeze = 0;
  nextSound = 3;
  night = false;
  nextParticle = 0;
  keys = new Set<string>();
  goal?: Spot;
  preload() {
    load(this);
  }
  create() {
    paint(this);
    this.terrain = ground(this);
    this.enterLocation(this.location);
    const map = populate(this);
    this.trees = map.trees;
    this.ore = map.ore;
    this.roofs = map.roofs;
    this.generator = this.pic(-146, -26, "generator");
    this.landings = ferry.map((pt) =>
      this.pic(pt.x + 10, pt.y + 18, "landing")
        .setDepth(-1300)
        .setVisible(false),
    );
    this.searchlight = this.pic(0, 0, "flood").setVisible(false);
    this.snares = this.gates().map((g) =>
      this.pic(
        g.x + Math.sign(g.x) * 20,
        g.y + (g.side ? 4 : Math.sign(g.y) * 19),
        "snare",
      ).setVisible(false),
    );
    for (const x of [-145, 145])
      for (const y of [-93, 119]) {
        this.turrets.push(this.pic(x, y, "turret").setDepth(y + 6));
        this.lamps.push(this.pic(x * 0.79, y + 4, "flood").setDepth(y + 7));
      }
    this.cityObstacles = map.obstacles;
    this.obstacles = [
      ...map.obstacles,
      ...cliffWalls(),
      ...this.fixtures,
      ...this.fence.walls,
      ...this.trees.map((t) => t.trunk),
    ];
    this.campObstacles = this.obstacles.filter(
      (a) => Math.abs(a.x) < 330 && Math.abs(a.y) < 310,
    );
    this.floorGates = interiors(this);
    for (const [id, floor] of Object.entries(rooms)) {
      if (floor.enemy)
        this.spawn(
          floor.enemy.x,
          floor.enemy.y,
          "dead",
          -1,
          false,
          floor.enemy,
          id,
        );
    }
    for (const cell of locations) {
      if (cell.biome === "camp" || cell.biome === "city") continue;
      const anchor = this.safeEntry({ x: cell.x + 130, y: cell.y - 72 }, cell);
      const key =
        cell.biome === "ruins" || cell.biome === "ridge"
          ? "bones"
          : cell.biome === "river"
            ? "dead"
            : "orc";
      this.spawn(anchor.x, anchor.y, key, -1, false, anchor);
    }
    for (const plot of stations)
      if (projects[plot.key]) {
        const building = map.put(plot.x, plot.y, "plot");
        const detail = this.pic(plot.x, plot.y - 16, "trim2")
          .setDepth(plot.y + 0.1)
          .setVisible(false);
        const label = this.pic(
          plot.x,
          plot.y - 26,
          plotSign(this, projects[plot.key].name),
        ).setDepth(1100);
        this.plots.set(plot.key, {
          building,
          detail,
          label,
          collider: this.fixtures[stations.indexOf(plot)],
        });
      }
    for (const spot of caches) {
      const glint = this.pic(
        spot.x,
        spot.y -
          (spot.name === "багажник" ? 34 : spot.name === "ящик" ? 14 : 29),
        "glint",
      ).setDepth(spot.y + 0.2);
      this.cityLoot.push({
        glint,
        spot,
        pic: map.put(spot.x, spot.y, spot.texture, 1),
        opened: false,
      });
    }
    for (const { x, y } of blocks) {
      for (const d of [-1, 1]) {
        const patrol = { x: x + d * 90, y: y + 135 };
        for (let i = 0; i < 4; i++)
          this.spawn(
            patrol.x + Math.cos(i * 2.4) * 37,
            patrol.y + Math.sin(i * 2.4) * 24,
            "dead",
            -1,
            false,
            patrol,
          );
      }
    }
    this.flame = this.pic(0, -29, "flame0");
    this.glow = this.pic(0, -46, "glow")
      .setOrigin(0.5)
      .setDepth(-28)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.saw = this.pic(110, -55, "blade").setOrigin(0.5).setDepth(-32);
    for (let i = 0; i < 3; i++)
      this.output.push(this.pic(141, -18 - i * 9, "plank").setDepth(-13 + i));
    this.belt = this.pic(101, -23, "log");
    for (let i = 0; i < 2; i++)
      this.stockPics.push(
        this.pic(92 + i * 32, market.y - 13, i ? "plank" : "lumber")
          .setScale(0.72)
          .setDepth(market.y + 0.2)
          .setVisible(false),
      );
    for (let i = 0; i < 5; i++)
      this.logs.push(this.pic(67, -25 - i * 5, "log"));
    for (const section of this.fence.sections)
      this.fencePictures.set(
        section,
        section.panels.map((panel) =>
          this.pic(
            panel.x,
            panel.y,
            section.side ? "fenceSide" : "wall",
          ).setVisible(false),
        ),
      );
    this.workerObstacles = this.campObstacles.filter(
      (wall) =>
        !this.fence.sections.some(
          (section) => section.gate && section.wall === wall,
        ),
    );
    for (const post of this.fence.posts)
      this.posts.push(this.pic(post.x, post.y, "gatePost").setVisible(false));
    this.scenery = this.children.list.filter(
      (obj) =>
        obj instanceof Phaser.GameObjects.Image &&
        !obj.texture.key.startsWith("land-") &&
        !this.enemies.some((e) => obj === e.pic || obj === e.shadow),
    ) as Pic[];
    this.scenery.push(...map.scenery);
    for (const pic of this.scenery) {
      const id = Math.floor(pic.x / 192) + 100 * Math.floor(pic.y / 192);
      let sector = this.sectors.get(id);
      if (!sector) this.sectors.set(id, (sector = []));
      sector.push(pic);
      if (pic.displayList) this.visibleSprites.add(pic);
    }
    this.occluders = this.scenery.filter((p) =>
      /^(house|shop|mill|statue|pillar|shrub|lamp|rubble|rustcar|wreck|streetlamp)/.test(
        p.texture.key,
      ),
    );
    this.occluders.push(...Array.from(this.plots.values(), (p) => p.building));
    this.spawnPlayer(0);
    this.refreshCamp();
    this.warning = this.add.graphics().setDepth(1300);
    this.marker = this.pic(0, -35, "pointer").setDepth(2000);
    lairs.forEach((l, i) => this.spawn(l.x, l.y, l.key, i));
    this.shade = canvas(1, 1);
    this.textures.addCanvas("lightmap", this.shade.canvas);
    this.veil = this.add.image(0, 0, "lightmap").setDepth(2500).setOrigin(0.5);
    // Scale the complete native pixel buffer 3x, including lights and camera motion.
    this.cameras.main.setRoundPixels(true);
    window.addEventListener("resize", () =>
      this.scale.resize(Math.ceil(innerWidth / 3), Math.ceil(innerHeight / 3)),
    );
    this.scale.on("resize", () => this.resize());
    this.resize();
    this.setupHUD();
    loadDawn(this);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (this.page) return;
      this.soundFX.unlock();
      this.goal = this.cameras.main.getWorldPoint(p.x, p.y);
    });

    window.addEventListener("keydown", (e) => {
      this.soundFX.unlock();
      if (e.code === "Space") {
        e.preventDefault();
        if (this.page) return;
        if (!e.repeat) this.action(this.players[0]);
      }
      this.keys.add(e.code);
      if (!e.repeat) this.press(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      if (!this.page) this.menu("pause");
    });
    this.hud();
  }
  resize() {
    this.visibleCenter.x = 9999;
    const w = Math.ceil(this.scale.width) + 4,
      h = Math.ceil(this.scale.height) + 4;
    (this.textures.get("lightmap") as Phaser.Textures.CanvasTexture).setSize(
      w,
      h,
    );
    this.veil.setSizeToFrame().setOrigin(0.5);
  }
  pic(x: number, y: number, k: string) {
    return this.add.image(x, y, k).setOrigin(0.5, 1).setDepth(y);
  }
  spawnPlayer(id: number) {
    const x = id * 23,
      y = 13;
    this.players.push({
      id,
      x,
      y,
      pic: this.pic(x, y, "hero0"),
      shadow: this.pic(x, y, "shade").setScale(0.53, 0.67),
      tool: this.pic(x, y, "axe").setScale(0.77),
      cargo: this.pic(x, y, "module").setVisible(false),
      stack: Array.from({ length: 12 }, () =>
        this.pic(x, y, "log").setVisible(false),
      ),
      hp: 5,
      ifr: 0,
      cd: 0,
      flip: false,
      angle: 0,
      wood: 0,
      gear: 0,
      equipment: { axe: 0, bag: 0, lantern: 0 },
    });
  }
  worker(job: number, x: number, y: number): Worker {
    return {
      job,
      x,
      y,
      cargo: this.pic(x, y, "log").setVisible(false),
      pic: this.pic(x, y, "citizen" + (job % 3) + "Idle0"),
      route: [],
      product: "log",
      working: 0,
      shadow: this.pic(x, y, "shade").setScale(0.4),
      load: 0,
      cd: 0,
    };
  }
  spawn(
    x: number,
    y: number,
    key: string,
    boss = -1,
    stalker = false,
    guard?: Spot,
    floor?: Room,
  ) {
    const hp = boss >= 0 ? 15 : 3 + Math.min(5, this.day - 1);
    const pic = this.pic(x, y, stalker ? "stalker-idle" : key + 0);
    if (boss >= 0) pic.setScale(1.5);
    this.enemies.push({
      x,
      y,
      key,
      pic,
      hp,
      max: hp,
      stalker,
      brain: stalker ? newStalker(this.elapsed) : undefined,
      guard,
      floor,
      phase: x + y,
      alertUntil: 0,
      boss,
      ability: 2,
      cd: 0,
      shadow: this.pic(x, y, "shade").setScale(stalker ? 1.1 : 0.6),
    });
  }
  htmlIcon(k: string) {
    return (
      '<img alt="" src="' +
      (this.textures.get(k).getSourceImage() as HTMLCanvasElement).toDataURL() +
      '">'
    );
  }
  setupHUD() {
    const icon = (k: string) => this.htmlIcon(k);
    $("face").innerHTML = icon("hero0");
    $("life").innerHTML = icon("heart").repeat(5);
    $("heat").firstElementChild!.innerHTML = icon("torch");
    $("day").firstElementChild!.innerHTML = icon("sun");
    $("stock").innerHTML = ["log", "plank", "coin", "scrap", "hammer", "parts"]
      .map(
        (k, i) =>
          '<div title="' +
          [
            "Брёвна в мешках",
            "Доски",
            "Золото",
            "Металлолом",
            "Инструменты",
            "Детали генератора",
          ][i] +
          '">' +
          icon(k) +
          '<span id="res' +
          i +
          '"></span></div>',
      )
      .join("");
    $("quest").firstElementChild!.firstElementChild!.innerHTML = icon("map");
    $("bar").innerHTML = tools
      .map(
        (k, i) =>
          '<button aria-label="' +
          ["Топор", "Меч", "Факел", "Мастерская", "Карта"][i] +
          '" title="' +
          labels[i] +
          '"><small>' +
          (i + 1) +
          "</small>" +
          icon(k) +
          "</button>",
      )
      .join("");
    Array.from($("bar").children).forEach(
      (el, i) => ((el as HTMLElement).onclick = () => this.select(i)),
    );
    $("mini").onclick = () => this.menu("map");
    $("quest").onclick = () => this.menu("map");
    $("pause").onclick = () => this.menu("pause");
    $("hud").addEventListener("pointerdown", (e) => {
      if ((e.target as Element).closest("#bar button, #pause, #mini"))
        e.preventDefault();
    });
    $("hud").hidden = false;
  }
  select(i: number) {
    this.soundFX.unlock();
    this.soundFX.tone(470, 600);
    if (i >= 3) {
      this.menu(i === 3 ? "build" : "map");
      return;
    }
    this.players[0].gear = i;
  }
  press(k: string) {
    if (this.page) {
      if (
        ["Escape", "KeyR", "Digit4", "Digit5"].includes(k) &&
        this.page !== "lost"
      )
        this.menu("");
      return;
    }

    if (k === "Escape") this.menu("pause");
    if (k === "KeyP" && this.players.length === 1) {
      this.spawnPlayer(1);
      this.players[1].x = this.players[0].x + 18;
      this.players[1].y = this.players[0].y;
      this.say("Игрок 2 в лагере • стрелки / K / L");
    }
    if (/^Digit[1-5]$/.test(k)) this.select(Number(k[5]) - 1);
    if (/^Digit[7-9]$/.test(k) && this.players[1])
      this.players[1].gear = Number(k[5]) - 7;
    if (k === "KeyE" || k === "KeyL")
      this.interact(this.players[k === "KeyE" ? 0 : 1]);
  }
  menu(page: string) {
    this.page = page;
    this.keys.clear();
    $("shade").hidden = !page;
    this.goal = undefined;
    if (!page) return;
    const dialog = $("dialog");
    dialog.dataset.page = page;
    dialog.style.width =
      page === "map"
        ? "min(696px,96vw)"
        : page === "build"
          ? "min(630px,96vw)"
          : "";
    dialog.innerHTML =
      "<h1>" +
      (
        {
          pause: "Emberwood",
          map: "Окрестности лагеря",
          build: "Мастерская лагеря",
          lost: "Огонь погас",
          win: "Лагерь спасён",
          reset: "Начать сначала?",
        } as Record<string, string>
      )[page] +
      "</h1>";
    const text = (s: string) => {
      let p = document.createElement("p");
      p.innerHTML = s;
      dialog.append(p);
    };
    const btn = (
      name: string,
      label: string,
      fn: () => void,
      disabled = false,
    ) => {
      const b = document.createElement("button");
      b.innerHTML = name + "<b>" + label + "</b>";
      b.disabled = disabled;
      b.onclick = fn;
      dialog.append(b);
    };
    if (page === "lost") {
      text(
        "Пережито ночей — " +
          (this.day - 1) +
          " · собрано печатей — " +
          this.slain.size +
          ".",
      );
      if (hasSave()) btn("Продолжить с рассвета", "↻", () => location.reload());
      btn("Начать заново", "", () => restart(this));
      return;
    }
    if (page === "win")
      text(
        "Три печати собраны. Лагерь укреплён, торговля и генератор работают. Можно продолжить игру.",
      );
    if (page === "pause") {
      text(
        "WASD • Движение &nbsp; Space • Рубка и бой<br>E • Взаимодействие &nbsp; 1–5 • Инструменты<br>Щелчок по земле — идти, по дереву — рубить.<br>Удерживайте Shift, чтобы бежать.",
      );
      text(
        "Подбрасывайте дрова до сумерек. Тепло лечит, а свет отпугивает Преследователя. Продайте товар, соберите три печати, зажгите прожектор и возведите забор.",
      );
      for (const channel of ["effects", "music"] as const) {
        const label = document.createElement("label");
        label.textContent = channel === "effects" ? "Звуки" : "Музыка";
        const slider = document.createElement("input");
        slider.type = "range";
        slider.value = String(this.soundFX[channel] * 100);
        const value = document.createElement("b");
        value.textContent = slider.value + "%";
        slider.oninput = () => {
          this.soundFX.unlock();
          this.soundFX.volume(channel, Number(slider.value) / 100);
          value.textContent = slider.value + "%";
        };
        label.append(slider, value);
        dialog.append(label);
      }
      if (this.players.length === 1)
        btn("Добавить второго игрока", "P", () => {
          this.menu("");
          this.press("KeyP");
        });
      else
        text(
          "Игрок 2 • Стрелки, K — рубка и бой, L — действие, 7–9 — снаряжение",
        );
      btn("Мастерская", "4", () => this.menu("build"));
      btn("Карта мира", "5", () => this.menu("map"));
      if (hasSave()) {
        btn("Вернуться к рассвету", "Сбросить текущий день", () =>
          location.reload(),
        );
        btn("Новая игра", "Удалить сохранение", () => this.menu("reset"));
      } else text("Игра сохраняется в этом браузере на рассвете.");
    }
    if (page === "reset") {
      btn("Стереть прогресс и начать сначала", "Подтвердить", () =>
        restart(this),
      );
    }
    if (page === "map") {
      const stalker = this.enemies.find((e) => e.stalker);
      const danger =
        !!stalker &&
        (!!stalker.following ||
          dist(stalker, this.room ? this.returnPoint : this.players[0]) < 250);
      this.atlas.world(this, dialog, danger);
    }
    if (page === "build") {
      text(
        this.coins +
          " золота &nbsp; • &nbsp; " +
          this.boards +
          " досок &nbsp; • &nbsp; " +
          this.storage +
          " брёвен в запасе<br>Металлолом " +
          this.scrap +
          " • Инструменты " +
          this.tools +
          " • Детали генератора " +
          this.parts +
          "<br>Ищите материалы в городе на юго-востоке.",
      );
      text(
        "Заказ до сумерек • " +
          goods[this.order.product] +
          " " +
          this.order.filled +
          "/" +
          this.order.quota +
          " · " +
          (this.order.filled >= this.order.quota
            ? "оплачен"
            : this.night
              ? "закрыт"
              : "+" +
                this.order.bonus +
                " золота, осталось " +
                Math.ceil(nightStart - this.clock) +
                " с"),
      );
      this.management(btn);
      const p = this.players.find((p) => p.hp > 0)!;
      for (const [key, project] of Object.entries(projects)) {
        const level = this.buildings[key],
          started = this.contributions[key];
        const nearby = dist(p, stations.find((a) => a.key === key)!) < 48;
        btn(
          project.name +
            " • Ур. " +
            level +
            (level > 0 && level < 3
              ? "<br>" +
                ((
                  {
                    house: ["Теплоизоляция", "Фонари периметра"],
                    walls: ["Укрепление", "Турели"],
                    mill: ["Автоподача", "Двойная подача"],
                  } as Record<string, string[]>
                )[key]?.[level - 1] ?? "")
              : ""),
          level === 3
            ? "Готово"
            : level === 0 && !nearby
              ? "Участок"
              : (started ? "Осталось " : "Взнос ") + this.costLabel(key),
          () => {
            this.upgrade(key, p);
            this.menu("build");
          },
          !!this.room ||
            level >= 3 ||
            (!level && !nearby) ||
            !this.canContribute(key, p),
        );
      }
      const hearth = this.levels[2];
      btn(
        "Костёр • Усиление " + hearth + "/3",
        hearth === 3 ? "Готово" : this.costLabel("pit"),
        () => {
          this.upgrade("pit", p);
          this.menu("build");
        },
        !!this.room || hearth >= 3 || !this.canContribute("pit", p),
      );
      const staff = ["Дровосек", "Носильщик", "Ремонтник"];
      staff.forEach((name, i) => {
        const price = [15, 20, 25][i];
        btn(
          name,
          this.levels[4 + i]
            ? "Нанят"
            : !this.buildings.hut
              ? "Нужен барак"
              : price + " золота",
          () => {
            this.coins -= price;
            this.levels[4 + i] = 1;
            this.workers.push(this.worker(i, hut.x, hut.y + 10));
            this.menu("build");
          },
          !this.buildings.hut ||
            !!this.levels[4 + i] ||
            this.coins < price ||
            !!this.room,
        );
      });
      if (this.levels[5] && this.buildings.shop)
        btn("Поставки в лавку", this.deliverToShop ? "Вкл." : "Выкл.", () => {
          this.deliverToShop = !this.deliverToShop;
          this.menu("build");
        });
      text(
        "Дровосек заготавливает брёвна. Носильщик снабжает лесопилку и лавку. Ремонтник расходует по доске на починку забора.",
      );
    }
    btn("Вернуться в игру", "Esc", () => this.menu(""));
  }
  refreshCamp() {
    for (const [key, { building, detail, label, collider }] of this.plots) {
      const level = this.buildings[key];
      const built = level > 0;
      collider.solid = built && key !== "walls";
      label.setVisible(!built);
      building
        .setTexture(
          built
            ? key === "walls"
              ? "sign"
              : key
            : this.contributions[key]
              ? "scaffold"
              : "plot",
        )
        .setDepth(built ? building.y : -1300);
      detail
        .setTexture(level === 3 ? "trim3" : "trim2")
        .setY(building.y - (key === "shop" ? 30 : 53))
        .setVisible(level >= 2 && key !== "walls");
    }
    this.saw.setVisible(!!this.buildings.mill);
    this.generator
      .setVisible(!!this.buildings.house)
      .setTint(this.powered ? 0xffffff : 0xaba2a2);
    this.landings.forEach((p) => p.setVisible(this.ferryBuilt));
    this.turrets.forEach((t) => t.setVisible(this.buildings.walls === 3));
    this.lamps.forEach((t) => t.setVisible(this.buildings.house === 3));
    for (const p of this.players) unstick(p, this.obstacles);
    for (const w of this.workers) w.destination = undefined;
  }
  refreshSection(section: FenceSection) {
    const built = section.max > 0,
      alive = section.hp > 0;
    section.wall.solid = built && alive && !section.open;
    const texture =
      section.gate && !section.open
        ? section.side
          ? "gateSide"
          : "gate"
        : section.side
          ? "fenceSide"
          : this.buildings.walls >= 2
            ? "reinforced"
            : "wall";
    for (const pic of this.fencePictures.get(section) ?? []) {
      pic
        .setTexture(texture)
        .setVisible(built)
        .setAlpha(
          !alive
            ? 0.25
            : section.open
              ? 0.5
              : 0.48 + (0.52 * section.hp) / section.max,
        );
      if (section.gate)
        pic.setScale(section.open ? 0.55 : 1, section.open ? 0.67 : 1);
    }
  }
  buildFence() {
    for (const section of this.fence.sections) {
      const max = (section.gate ? 6 : 8) + (this.buildings.walls - 1) * 4;
      if (!section.max) section.hp = max;
      else if (section.hp > 0) section.hp += max - section.max;
      section.max = max;
      this.refreshSection(section);
    }
    for (const post of this.posts) post.setVisible(true);
    this.updateGates();
  }
  updateGates() {
    if (!this.buildings.walls) return;
    const friendly = [
      ...(this.room ? [] : this.players.filter((p) => p.hp > 0)),
      ...this.buyers,
      ...this.workers,
    ];
    for (const gate of this.fence.sections) {
      if (!gate.gate || !gate.hp) continue;
      const open = friendly.some((p) => dist(p, gate) < 29);
      if (gate.open !== open) {
        gate.open = open;
        this.refreshSection(gate);
      }
    }
  }
  sectionAt(p: Spot) {
    if (!this.buildings.walls) return;
    let closest: FenceSection | undefined,
      distance = 30;
    for (const section of this.fence.sections) {
      const next = this.sectionDistance(section, p);
      if (next < distance) {
        distance = next;
        closest = section;
      }
    }
    return closest;
  }
  sectionDistance(section: FenceSection, p: Spot) {
    const wall = section.wall;
    return Math.hypot(
      Math.max(0, Math.abs(wall.x - p.x) - wall.half),
      Math.max(0, p.y - wall.y, wall.y - wall.depth - p.y),
    );
  }
  repairSection(section: FenceSection) {
    if (!section.max || section.hp >= section.max || !this.boards) return false;
    const area = { ...section.wall, solid: true };
    if (
      !section.hp &&
      !section.gate &&
      [...this.players, ...this.buyers, ...this.workers, ...this.enemies].some(
        (p) => overlaps(area, p.x, p.y),
      )
    )
      return false;
    this.boards--;
    section.hp = Math.min(section.max, section.hp + 3);
    if (section.gate && !section.wall.solid) section.open = true;
    this.refreshSection(section);
    this.updateGates();
    return true;
  }
  projectCost(key: string) {
    if (key === "pit")
      return {
        wood: 0,
        gold: 8 + this.levels[2] * 5,
        boards: 2,
        scrap: 0,
        tools: 0,
        parts: 0,
      };
    const l = this.buildings[key],
      p = projects[key];
    return {
      wood: l ? 0 : p.wood,
      gold: l ? 8 * l + 6 : p.gold,
      boards: l ? 4 * l : 0,
      scrap: l * (key === "walls" ? 3 : 1),
      tools: l,
      parts:
        l && (key === "house" || key === "mill" || (key === "walls" && l === 2))
          ? l
          : 0,
    };
  }
  remainingCost(key: string) {
    const cost = this.projectCost(key),
      paid = this.contributions[key];
    if (paid)
      for (const resource of Object.keys(cost) as (keyof typeof cost)[])
        cost[resource] -= paid[resource];
    return cost;
  }
  available(p: Player) {
    return {
      wood: p.wood + this.storage,
      gold: this.coins,
      boards: this.boards,
      scrap: this.scrap,
      tools: this.tools,
      parts: this.parts,
    };
  }
  canContribute(key: string, p: Player) {
    const offer = this.remainingCost(key),
      stock = this.available(p);
    return (Object.keys(offer) as (keyof typeof offer)[]).some(
      (k) => offer[k] > 0 && stock[k] > 0,
    );
  }
  costLabel(key: string) {
    const { wood, gold, boards, scrap, tools, parts } = this.remainingCost(key);
    return [
      wood && wood + " брёвен",
      gold && gold + " золота",
      boards && boards + " досок",
      scrap && "металл " + scrap,
      tools && "инстр. " + tools,
      parts && "детали " + parts,
    ]
      .filter(Boolean)
      .join(" / ");
  }
  upgrade(key: string, p: Player) {
    if ((key === "pit" ? this.levels[2] : this.buildings[key]) >= 3) return;
    if (!this.canContribute(key, p))
      return this.say("Нужны материалы • " + this.costLabel(key));
    const remaining = this.remainingCost(key),
      stock = this.available(p);
    const paid = this.contributions[key] ?? {
      wood: 0,
      gold: 0,
      boards: 0,
      scrap: 0,
      tools: 0,
      parts: 0,
    };
    for (const k of Object.keys(remaining) as (keyof typeof remaining)[]) {
      const amount = Math.min(remaining[k], stock[k]);
      remaining[k] -= amount;
      paid[k] += amount;
      if (k === "wood") {
        const carried = Math.min(p.wood, amount);
        p.wood -= carried;
        this.storage -= amount - carried;
      } else if (k === "gold") this.coins -= amount;
      else this[k] -= amount;
    }
    this.contributions[key] = paid;
    const completed = Object.values(remaining).every((amount) => amount === 0);
    const name = key === "pit" ? "Костёр" : projects[key].name;
    if (completed) {
      delete this.contributions[key];
      const level = key === "pit" ? ++this.levels[2] : ++this.buildings[key];
      if (key === "walls") {
        this.buildFence();
        if (level === 1 && !this.reserves.plank) this.reserves.plank = 1;
      }
      this.say(name + " • Ур. " + level);
    } else this.say(name + " • внесён взнос. Осталось " + this.costLabel(key));
    this.refreshCamp();
    this.soundFX.tone(300, completed ? 850 : 470, 0.22);
  }
  transition(room: Room | undefined, origin: Spot) {
    this.room = room;
    for (const enemy of this.enemies) {
      const visible =
        enemy.floor === room &&
        !enemy.following &&
        (room !== undefined || locationAt(enemy.x, enemy.y) === this.location);
      enemy.pic.setVisible(visible);
      enemy.shadow.setVisible(visible);
    }
    this.visibleCenter.x = 9999;
    this.goal = undefined;
    this.returnPoint = { x: origin.x, y: origin.y };
    this.players.forEach((p, i) => {
      if (room) {
        p.x = rooms[room].x + i * 19;
        p.y = 35;
      } else
        Object.assign(
          p,
          this.safeEntry(
            { x: origin.x + i * 19, y: origin.y + 26 },
            locationAt(origin.x, origin.y),
          ),
        );
      p.ifr = 1.5;
    });
    this.cameras.main.setBackgroundColor(room ? "#17131d" : "#263f32");
    if (room) {
      this.cameras.main.removeBounds().centerOn(rooms[room].x, 0);
      for (const pic of this.terrain)
        if (pic.displayList) pic.removeFromDisplayList();
    } else this.enterLocation(locationAt(origin.x, origin.y));
    this.cameras.main.fadeIn(180, 23, 19, 29);
    this.veil.setVisible(false);
    this.warning.clear();
    this.hud();
  }
  interiorProp(p: Player) {
    if (!this.room) return;
    const id = this.room;
    return rooms[id].props
      .filter(
        (a) =>
          !a.decor &&
          dist(a, p) < 25 &&
          (a.key !== "reinforced" || this.floorGates.get(id)?.visible),
      )
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
  }
  floorBounds(id: Room, x: number, y: number) {
    return (
      Math.abs(x - rooms[id].x) < (rooms[id].half ?? 90) - 8 &&
      y > -40 &&
      y < 59
    );
  }
  useInterior(p: Player) {
    const prop = this.interiorProp(p);
    if (!prop) return;
    switch (prop.key) {
      case "stairs":
        if (prop.target) this.openFloor(prop.target, { x: p.x, y: p.y });
        else {
          const back = this.history.pop();
          if (!back) break;
          const { room, entry } = back;
          this.transition(room, this.returnPoint);
          this.players.forEach((player, i) => {
            const dest = { x: entry.x + i * 8, y: entry.y };
            Object.assign(
              player,
              room ? dest : this.safeEntry(dest, this.location),
            );
            if (room)
              unstick(player, rooms[room].walls ?? [], (x, y) =>
                this.floorBounds(room, x, y),
              );
          });
        }
        break;
      case "reinforced":
        this.breach(p, !!this.tools);
        break;
      case "shelf":
      case "locker": {
        const id = this.room!;
        if (this.floorGates.get(id)?.visible)
          return this.say("Сначала разберите баррикаду");
        if (id === "city-5" && !this.powered && this.moduleCarrier < 0) {
          this.moduleCarrier = p.id;
          const leave = Math.max(0, p.wood - this.capacity(p));
          p.wood -= leave;
          this.storedAtGarage += leave;
          this.soundFX.tone(260, 890, 0.45);
          this.say(
            "Модуль взят • доставьте к генератору у дома" +
              (leave ? " • в шкафу осталось брёвен " + leave : ""),
          );
          this.lootedFloors.add(id);
          return;
        }
        if (id === "city-5" && this.storedAtGarage) {
          const n = Math.min(this.storedAtGarage, this.capacity(p) - p.wood);
          p.wood += n;
          this.storedAtGarage -= n;
          return this.say("Взято брёвен • " + n);
        }
        if (this.lootedFloors.has(id)) return this.say("Тайник уже пуст");
        this.lootedFloors.add(id);
        const { scrap, tools, parts } = floorLoot(id);
        this.scrap += scrap;
        this.tools += tools;
        this.parts += parts;
        this.say(
          "Металлолом +" +
            scrap +
            " • Инструменты +" +
            tools +
            " • Детали +" +
            parts,
        );
        this.soundFX.tone(450, 1080);
        break;
      }
      case "mat":
      case "exitDoor":
        this.transition(undefined, this.returnPoint);
        break;
      case "bed":
        if (!this.night) return this.say("Отдыхать можно только ночью");
        if (
          this.enemies.some(
            (e) =>
              e.raider ||
              (e.stalker &&
                !this.stalkerLight(this.returnPoint) &&
                dist(e, this.returnPoint) < 125),
          ) ||
          this.hazards.some((h) => h.siege)
        )
          return this.say("Сначала отразите налёт на лагерь");
        if (this.fuel < 12) return this.say("Для отдыха нужно 12% топлива");
        this.fuel = Math.max(0, this.fuel - 12);
        this.clock = dayLength;
        this.nightfall(0);
        break;
      case "chest":
        this.upgradeEquipment(p, "bag");
        break;
      case "rack":
        this.upgradeEquipment(p, "axe");
        break;
      case "lamp":
        this.upgradeEquipment(p, "lantern");
        break;
      case "loot":
        if (this.bunkerLoot) return this.say("Тайник уже пуст");
        this.bunkerLoot = true;
        this.coins += 24;
        this.boards += 6;
        this.say("Тайник • 24 золота и 6 досок");
        break;
    }
  }
  equipmentOffer(p: Player, key: Upgrade) {
    const lvl = p.equipment[key];
    if (lvl >= 3) return equipmentNames[key] + " • максимум";
    const { gold, boards } = equipmentCost(key, lvl);
    const benefit =
      key === "axe"
        ? "+1 к рубке и урону топора"
        : key === "bag"
          ? "+6 брёвен"
          : "+18 к дальности света";
    return (
      equipmentNames[key] +
      " " +
      lvl +
      " → " +
      (lvl + 1) +
      " • " +
      benefit +
      " • " +
      [gold && gold + " золота", boards + " досок"].filter(Boolean).join(" / ")
    );
  }
  upgradeEquipment(p: Player, key: Upgrade) {
    const lvl = p.equipment[key],
      { gold, boards } = equipmentCost(key, lvl);
    if (lvl >= 3 || this.coins < gold || this.boards < boards)
      return this.say(this.equipmentOffer(p, key));
    this.coins -= gold;
    this.boards -= boards;
    p.equipment[key]++;
    this.say(
      "Игрок " +
        (p.id + 1) +
        " • " +
        equipmentNames[key] +
        " улучшен до ур. " +
        p.equipment[key],
    );
    this.soundFX.tone(340, 720);
  }
  openFloor(target: Room, entry: Spot) {
    const previous = this.room;
    this.history.push({ room: previous, entry });
    this.transition(target, previous ? this.returnPoint : entry);
    const stairs = rooms[target].props[0];
    this.players.forEach((p, i) => {
      p.x = stairs.x + i * 8;
      p.y = stairs.y - 13;
    });
  }
  say(s: string) {
    this.alert = 2.2;
    $("notice").textContent = s;
  }
  nearest(p: Player) {
    return stations
      .filter((a) => {
        if (a.key === "house" && this.buildings.house)
          return Math.abs(p.x - a.x) < 25 && p.y >= a.y && p.y - a.y < 36;
        return dist(a, p) < (a === fire ? 32 : 48);
      })
      .sort((a, b) => dist(p, a) - dist(p, b))[0];
  }
  interact(p?: Player) {
    if (!p || p.hp <= 0) return;
    if (this.room) return this.useInterior(p);
    const dock = ferry.findIndex((a) => dist(a, p) < 33);
    if (dock >= 0) return this.useFerry(p, dock);
    if (
      this.buildings.house &&
      dist(p, this.generator) < 23 &&
      Math.abs(p.x - stations[0].x) > 24
    )
      return this.useGenerator(p);
    const stairs = floorEntries.find(
      (entry) => dist(entry, p) < 25 && indoors(p),
    );
    if (stairs) return this.openFloor(stairs.target, { x: p.x, y: p.y });
    if (dist(p, crypt) < 27) return this.transition("crypt", crypt);
    const cache = this.cityLoot.find((c) => dist(c.spot, p) < 24);
    if (cache) {
      if (cache.opened) return this.say("Уже обыскано");
      cache.opened = true;
      cache.pic.setTint(0x95868a);
      cache.glint.setVisible(false);
      const { scrap, tools, parts } = cache.spot;
      this.scrap += scrap;
      this.tools += tools;
      this.parts += parts;
      this.coins += 4;
      const style = indoors(p)?.style;
      if (style === "clinic") p.hp = 5;
      if (style === "market") this.boards += 3;
      if (style === "fuel") this.fuel = Math.min(100, this.fuel + 22);
      this.soundFX.tone(520, 1150);
      this.say(
        [
          "+4 золота",
          style === "clinic"
            ? "Лечение"
            : style === "market"
              ? "Доски +3"
              : style === "fuel"
                ? "Топливо +22%"
                : "",
          scrap && "Металлолом +" + scrap,
          tools && "Инструменты +" + tools,
          parts && "Детали генератора +" + parts,
        ]
          .filter(Boolean)
          .join(" • "),
      );
      return;
    }
    const section = this.sectionAt(p);
    if (section && section.hp < section.max) {
      if (this.repairSection(section))
        this.say("Починено • " + section.hp + "/" + section.max);
      else
        this.say(
          !this.boards
            ? "Для ремонта нужна доска"
            : "Освободите повреждённую секцию",
        );
      return;
    }
    const a = this.nearest(p);
    if (a && projects[a.key] && !this.buildings[a.key])
      return this.upgrade(a.key, p);
    if (!a) {
      this.action(p);
      return;
    }
    if (a === fire) {
      if (!p.wood && !this.storage)
        return this.say("Нужно бревно, чтобы подкормить огонь");
      if (this.fuel >= 99) return this.say("Костёр уже на полную");
      if (p.wood) p.wood--;
      else this.storage--;
      this.fuel = Math.min(100, this.fuel + 29);
      this.say("Дрова подброшены • " + Math.ceil(this.fuel) + "%");
      this.burst(fire, 0xffd343);
    } else if (a === mill) {
      let n = p.wood + this.storage;
      if (!n) return this.say("Принесите брёвна на лесопилку");
      this.transfer(p, mill, "log", n);
      this.queue += n;
      p.wood = 0;
      this.storage = 0;
      this.say("В очереди на распил • " + n + " брёвен");
    } else if (a === market) {
      if (!p.wood && !this.boards)
        return this.say("Принесите брёвна или доски");
      this.transfer(p, market, p.wood ? "log" : "plank", p.wood || this.boards);
      this.counter.log += p.wood;
      this.counter.plank += this.boards;
      p.wood = 0;
      this.boards = 0;
      this.say(
        this.night
          ? "Лавка закрыта • товар оставлен до утра"
          : "Товар на прилавке",
      );
    } else if (a.key === "walls") {
      this.say("Ремонтируйте секции на месте • улучшения в мастерской (4)");
    } else if (a.key === "hut") this.menu("build");
    else this.transition("house", a);
    this.soundFX.tone(270, 540);
  }
  trade(dt: number) {
    const path = [
      { x: 224, y: 14 },
      { x: 151, y: 14 },
      { x: 151, y: 86 },
      { x: 110, y: 86 },
    ];
    if (this.night) {
      this.nextBuyer = 0;
      // Reverse from the current leg rather than walking via the counter.
      for (const buyer of this.buyers)
        if (buyer.step > 0) buyer.step = 1 - buyer.step;
    } else this.nextBuyer -= dt;
    if (!this.night && this.buyers.length < 2 && this.nextBuyer <= 0) {
      const worker = this.worker(3, path[0].x, path[0].y);
      worker.product = this.visitorCount % 2 ? "log" : "plank";
      this.buyers.push({
        ...worker,
        step: 1,
        variant: this.visitorCount++ % 3,
        bubble: this.pic(worker.x, worker.y, "order").setDepth(1400),
        order: this.pic(worker.x, worker.y, worker.product)
          .setScale(0.7)
          .setDepth(1401),
      });
      this.nextBuyer = 4;
    }
    const nearby = this.players.filter((p) => p.hp > 0 && dist(p, market) < 38);
    const carrier = nearby.find((p) => p.wood > 0);
    const available = {
      log: this.counter.log + (carrier?.wood ?? 0),
      plank:
        this.counter.plank +
        (nearby.length ? Math.max(0, this.boards - this.reserves.plank) : 0),
    };
    const queue = this.buyers.filter((b) => b.step > 0);
    for (const buyer of [...this.buyers]) {
      const index = queue.indexOf(buyer);
      const pos = path[Math.abs(buyer.step)];
      const target =
        buyer.step === 3 ? { x: pos.x + index * 26, y: pos.y } : pos;
      const moving = dist(buyer, target) > 1;
      if (moving) {
        buyer.pic.setFlipX(target.x < buyer.x);
        walk(buyer, target, dt * 44);
      } else if (buyer.step === 0) {
        for (const obj of [
          buyer.pic,
          buyer.shadow,
          buyer.cargo,
          buyer.bubble,
          buyer.order,
        ])
          obj.destroy();
        this.buyers.splice(this.buyers.indexOf(buyer), 1);
        continue;
      } else if (buyer.step < 3) buyer.step++;
      else if (!this.night && index === 0) {
        const type = buyer.product;
        const n = Math.min(6, available[type]);
        if (n) {
          const fromStock = Math.min(n, this.counter[type]);
          this.counter[type] -= fromStock;
          if (type === "plank") this.boards -= n - fromStock;
          else if (carrier) carrier.wood -= n - fromStock;
          this.sell(nearby[0] ?? this.players.find((p) => p.hp > 0)!, n, type);
          buyer.step = -2;
        } else {
          buyer.cd += dt;
          if (buyer.cd > 1.3 && (available.plank || available.log)) {
            buyer.product = type === "plank" ? "log" : "plank";
            buyer.cd = 0;
          } else if (buyer.cd > 9) buyer.step = -2;
        }
      }
      this.animateVillager(buyer, buyer.variant, moving);
      const y = buyer.y - 33 + Math.round(Math.sin(this.elapsed * 4) * 1.5);
      buyer.bubble.setPosition(buyer.x, y).setVisible(buyer.step > 0);
      buyer.order
        .setTexture(buyer.product)
        .setPosition(buyer.x, y - (buyer.product === "log" ? 11 : 7))
        .setVisible(buyer.step > 0);
    }
    this.stockPics[0].setVisible(this.counter.log > 0);
    this.stockPics[1].setVisible(this.counter.plank > 0);
  }
  sell(p: Player, n: number, product: "plank" | "log") {
    const gold = n * (product === "log" ? 2 : 4);
    let bonus = 0;
    if (
      this.order.product === product &&
      this.order.filled < this.order.quota &&
      !this.night
    ) {
      this.order.filled = Math.min(this.order.quota, this.order.filled + n);
      if (this.order.filled === this.order.quota) {
        bonus = this.order.bonus;
        this.soundFX.tone(540, 1250, 0.4, 0.09);
      }
    }
    this.coins += gold + bonus;
    this.sold += n;
    const label = this.add
      .text(market.x, market.y - 30, "+" + (gold + bonus) + " золота", {
        fontFamily: '"Pixelify Sans", monospace',
        fontSize: "24px",
        color: "#ffdf57",
        stroke: "#311e29",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScale(0.5)
      .setDepth(2550);
    this.tweens.add({
      targets: label,
      y: label.y - 38,
      duration: 1500,
      alpha: 0,
      ease: "Sine.in",
      onComplete: () => label.destroy(),
    });
    this.say(
      "Продано " +
        (product === "log" ? "брёвен" : "досок") +
        " • " +
        n +
        " · +" +
        gold +
        " золота" +
        (bonus ? " • Заказ выполнен +" + bonus : ""),
    );
    for (let i = 0; i < Math.min(n * 2, 14); i++) {
      let pic = this.pic(market.x, market.y - 16, "coin")
        .setDepth(2020)
        .setScale(0.67);
      this.tweens.add({
        targets: pic,
        x: pic.x + Math.random() * 56 - 28,
        y: pic.y - 28 - Math.random() * 22,
        duration: 280,
        delay: i * 40,
        onComplete: () =>
          this.tweens.add({
            targets: pic,
            x: () => (dist(p, market) < 240 ? p.x : market.x),
            y: () => (dist(p, market) < 240 ? p.y - 12 : market.y - 30),
            duration: 340,
            ease: "Quad.in",
            onComplete: () => {
              pic.destroy();
              this.soundFX.tone(860, 1520, 0.15, 0.035);
            },
          }),
      });
    }
  }
  burst(a: Spot, color: number) {
    for (let i = 0; i < 11; i++) {
      let p = this.add.rectangle(a.x, a.y - 18, 3, 3, color).setDepth(1900);
      this.tweens.add({
        targets: p,
        x: p.x + Math.random() * 52 - 26,
        y: p.y - Math.random() * 34,
        alpha: 0,
        angle: 220,
        duration: 320 + Math.random() * 290,
        onComplete: () => p.destroy(),
      });
    }
  }
  chop(t: Tree, p?: Player) {
    const species = treeKinds[t.kind];
    if (p) this.stalkerNoise(t, 260);
    t.hp -= p ? 1 + p.equipment.axe : 1;
    this.burst(t, t.kind === 1 ? 0xffbe24 : 0x98df52);
    if (p) {
      this.soundFX.tone(species.pitch, 45, 0.18, 0.19, 0, "triangle");
      this.freeze = 0.046;
    }
    this.tweens.add({ targets: t.pic, angle: 4, duration: 56, yoyo: true });
    if (t.hp > 0) return;
    this.regrowing.add(t);
    t.respawn = this.elapsed + 35 + species.hits * 8;
    t.trunk.solid = false;
    t.pic.setTexture("stump");
    if (p) {
      const count = Math.min(this.capacity(p) - p.wood, species.yield);
      this.storage += species.yield - count;
      p.wood += count;
      this.transfer(t, p, "log", count);
      this.say(
        species.name +
          " • брёвна +" +
          count +
          " · мешок " +
          p.wood +
          "/" +
          this.capacity(p) +
          (species.yield > count ? " · запас +" + (species.yield - count) : ""),
      );
      this.chopped++;
      this.goal = undefined;
      this.soundFX.tone(120, 26, 0.42, 0.18);
    } else this.storage += species.yield;
  }
  action(p: Player) {
    if (p.hp <= 0 || p.cd > 0) return;
    if (
      this.room &&
      p.gear === 0 &&
      this.interiorProp(p)?.key === "reinforced"
    ) {
      this.breach(p, false);
      p.cd = swingTime(p.equipment);
      return;
    }
    const e = this.enemies
      .filter(
        (e) =>
          !e.following &&
          e.floor === this.room &&
          (this.room || locationAt(e.x, e.y) === this.location) &&
          dist(e, p) < (p.gear === 1 ? 46 : 34) &&
          (!e.guard || indoors(e) === indoors(p)) &&
          !rooms[this.room ?? ""]?.walls?.some((w) =>
            overlaps(w, (e.x + p.x) / 2, (e.y + p.y) / 2),
          ),
      )
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    const t = this.trees
      .filter((t) => t.hp > 0 && Math.abs(t.x - p.x) < 34 && dist(t, p) < 34)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    const node =
      !this.room && this.ore.find((n) => n.hp > 0 && dist(p, n) < 33);
    if (!e && node) {
      this.stalkerNoise(node, 260);
      p.cd = swingTime(p.equipment);
      this.burst(node, 0xd3c2a6);
      this.soundFX.tone(410, 92, 0.2, 0.11, 0, "triangle");
      if (--node.hp === 0) {
        node.pic.setTint(0x665d62);
        if (node.key === "ironOre") {
          this.scrap += 3;
          this.say("Железная руда переработана • металлолом +3");
        } else {
          this.coins += 6;
          this.say("Камень продан • +6 золота");
        }
      }
      return;
    }
    let target = e || t;
    if (target) {
      p.flip = target.x < p.x;
      p.angle = Math.atan2(target.y - p.y, target.x - p.x);
    }
    p.cd = swingTime(p.equipment);
    for (const zombie of this.enemies)
      if (
        zombie.guard &&
        !zombie.following &&
        zombie.floor === this.room &&
        dist(p, zombie) < (t || e ? 320 : 235)
      )
        zombie.alertUntil = this.elapsed + 8;
    if (e) {
      if (e.stalker) {
        this.say("Достаньте факел • 3");
        return;
      }
      this.stalkerNoise(p, 180);
      e.hp -= p.gear === 1 ? 3 : 1 + p.equipment.axe;
      this.soundFX.tone(220, 32, 0.21, 0.18, 0, "triangle");
      this.burst(e, 0xff5d39);
      this.freeze = 0.035;
      walk(e, p, -7);
      if (e.floor)
        unstick(e, rooms[e.floor].walls ?? [], (x, y) =>
          this.floorBounds(e.floor!, x, y),
        );
      else if (e.guard) unstick(e, this.cityObstacles);
      if (e.boss >= 0)
        this.say(lairs[e.boss].title + " • " + Math.max(0, e.hp) + " ОЗ");
      if (e.hp <= 0) {
        this.coins += e.boss >= 0 ? 45 : 3;
        this.kill(e);
        if (e.boss >= 0) {
          this.slain.add(e.boss);
          this.say("Печать • " + rewards[e.boss] + " • +45 золота");
          this.refreshDefenses();
        }
      }
    } else if (t) {
      if (p.wood >= this.capacity(p)) {
        this.goal = undefined;
        return this.say(
          "Мешок полон • отнесите брёвна на стройку или лесопилку",
        );
      }
      p.gear = 0;
      this.chop(t, p);
    } else this.soundFX.tone(250, 70, 0.14, 0.025);
  }
  kill(e: Enemy, defeated = true) {
    if (e.raider && defeated) {
      this.siege.kills++;
      if (e.raider.escaping) {
        this[e.raider.escaping]++;
        this.siege.stolen--;
        this.say("Припасы возвращены");
      }
    }
    e.shadow.destroy();
    e.pic.destroy();
    this.enemies.splice(this.enemies.indexOf(e), 1);
  }

  move(p: Player, dt: number) {
    const is = (k: string) => Number(this.keys.has(k));
    let x = p.id ? is("ArrowRight") - is("ArrowLeft") : is("KeyD") - is("KeyA"),
      y = p.id ? is("ArrowDown") - is("ArrowUp") : is("KeyS") - is("KeyW");
    p.cd -= dt;
    p.ifr -= dt;
    if (!p.id) {
      if (x || y) this.goal = undefined;
      if (this.goal) {
        let a = this.goal;
        let t = this.trees
          .filter(
            (t) =>
              t.hp > 0 &&
              Math.abs(t.x - a.x) < 22 &&
              a.y < t.y + 4 &&
              a.y > t.y - t.pic.height,
          )
          .sort((a, b) => b.y - a.y)[0];
        if (t) a = t;
        if (dist(p, a) < (t ? 22 : 4)) {
          if (t) this.action(p);
          else this.goal = undefined;
        } else {
          x = a.x - p.x;
          y = a.y - p.y;
        }
      }
    }
    const local =
      Math.abs(p.x - this.visibleCenter.x) < this.scale.width / 2 + 64 &&
      Math.abs(p.y - this.visibleCenter.y) < this.scale.height / 2 + 64
        ? this.nearbyObstacles
        : this.obstacles;
    if (!this.room) unstick(p, local);
    else
      unstick(p, rooms[this.room].walls ?? [], (x, y) =>
        this.floorBounds(this.room!, x, y),
      );
    const exterior = this.location;
    const moving = !!(x || y);
    if (moving) {
      let len = Math.hypot(x, y),
        step =
          dt *
          (is("ShiftLeft") ? 120 : 78) *
          (this.moduleCarrier === p.id && !this.slain.has(2) ? 0.76 : 1);
      p.angle = Math.atan2(y, x);
      if (x) p.flip = x < 0;
      const valid = (x: number, y: number) =>
        this.room
          ? this.floorBounds(this.room, x, y) &&
            !rooms[this.room].walls?.some((w) => overlaps(w, x, y))
          : (!!exitTo(exterior, x, y) ||
              (x >= exterior.left &&
                x < exterior.right &&
                y >= exterior.top &&
                y < exterior.bottom)) &&
            !wet(x, y) &&
            !local.some((a) => overlaps(a, x, y)) &&
            !this.players.some(
              (q) =>
                q !== p &&
                q.hp > 0 &&
                (Math.abs(x - q.x) > this.scale.width * 0.68 ||
                  Math.abs(y - q.y) > this.scale.height * 0.65) &&
                dist({ x, y }, q) > dist(p, q),
            );
      if (valid(p.x + (x / len) * step, p.y)) p.x += (x / len) * step;
      if (valid(p.x, p.y + (y / len) * step)) p.y += (y / len) * step;
    }
    if (!this.room) {
      const exit = exitTo(exterior, p.x, p.y);
      if (exit) this.crossExit(exit, p);
    }
    if (is(p.id ? "KeyK" : "Space")) this.action(p);
    const side = p.flip ? -1 : 1,
      frame = moving ? 1 + (Math.floor(this.elapsed * 11) % 2) : 0;
    p.pic
      .setTexture("hero" + frame)
      .setPosition(p.x, p.y)
      .setDepth(p.y)
      .setFlipX(p.flip)
      .setAlpha(p.ifr > 0 ? 0.55 : 1);
    if (p.id) p.pic.setTexture("partner" + frame);
    p.shadow.setPosition(p.x, p.y + 3).setDepth(-1200);
    const swing =
      p.cd > 0 ? Math.sin((p.cd / swingTime(p.equipment)) * Math.PI) : 0;
    p.tool
      .setTexture(tools[p.gear])
      .setPosition(p.x + side * (12 + swing * 5), p.y - 7 + swing * 3)
      .setOrigin(0.4, 0.8)
      .setAngle(side * (0 + 89 * swing))
      .setFlipX(p.flip)
      .setDepth(p.y + 0.1);
    const cargo = this.moduleCarrier === p.id;
    p.cargo
      .setVisible(cargo)
      .setDepth(p.y + 0.3)
      .setPosition(p.x - side * 10, p.y - 4);
    p.stack.forEach((s, i) =>
      s
        .setPosition(
          p.x - side * 9,
          p.y -
            4 -
            i * 5 -
            (cargo ? 16 : 0) +
            Math.round(
              moving ? Math.sin(this.elapsed * 11 + i * 0.32) * 1.3 : 0,
            ),
        )
        .setDepth(p.y + 0.2)
        .setVisible(i < Math.ceil(p.wood / 3)),
    );
  }
  animateVillager(w: Worker, variant: number, moving: boolean) {
    const pose = moving ? "Walk" : "Idle";
    const frame =
      Math.floor(this.elapsed * (moving ? 9 : 5)) % (moving ? 6 : 4);
    w.pic
      .setTexture("citizen" + variant + pose + frame)
      .setPosition(w.x, w.y)
      .setDepth(w.y);
    w.shadow.setPosition(w.x, w.y + 4).setDepth(-1210);
  }
  work(w: Worker, dt: number) {
    let pickup: Worker["product"] | undefined;
    const repairTarget =
      w.job === 2
        ? this.fence.sections.find((section) => section.hp < section.max)
        : undefined;
    w.cd -= dt;
    unstick(w, this.workerObstacles);
    if (
      w.route[0] &&
      this.workerObstacles.some((a) => overlaps(a, w.route[0].x, w.route[0].y))
    )
      w.route = [];
    let target: Spot = { x: hut.x + w.job * 17, y: hut.y + 9 };
    if (w.job === 0) {
      if (!w.target || w.target.hp <= 0) {
        w.target = this.trees
          .filter((t) => {
            const x = t.x + (t.x < 0 ? 14 : -14);
            return (
              t.hp > 0 &&
              t.x < 200 &&
              t.x > -250 &&
              Math.abs(t.y) < 220 &&
              !wet(x, t.y) &&
              !this.workerObstacles.some((a) => overlaps(a, x, t.y))
            );
          })
          .sort((a, b) => dist(w, a) - dist(w, b))[0];
      }
      if (w.target)
        target = { x: w.target.x + (w.target.x < 0 ? 14 : -14), y: w.target.y };
    } else if (w.job === 1) {
      if (w.load) {
        target =
          w.product === "log" && this.buildings.mill && !this.pendingLogs()
            ? { x: 88, y: -17 }
            : { x: 90, y: 84 };
      } else if (this.pendingLogs() && this.storage > this.reserves.log) {
        pickup = "log";
        target = { x: hut.x, y: hut.y + 12 };
      } else if (
        this.buildings.shop &&
        this.deliverToShop &&
        this.boards > this.reserves.plank
      ) {
        pickup = "plank";
        target = { x: 122, y: -18 };
      } else if (
        this.storage > this.reserves.log &&
        (this.buildings.mill || (this.buildings.shop && this.deliverToShop))
      ) {
        pickup = "log";
        target = { x: hut.x, y: hut.y + 12 };
      }
    } else if (repairTarget) {
      target = {
        x: clamp(repairTarget.x, -148, 148),
        y: clamp(repairTarget.y, -84, 105),
      };
    }
    unstick(target, this.workerObstacles);
    const moving = dist(w, target) > 2;
    if (moving) {
      if (!w.route.length && w.cd > 0) return;
      if (
        !w.destination ||
        dist(w.destination, target) > 1 ||
        !w.route.length
      ) {
        w.destination = target;
        w.route = campRoute(w, target, this.workerObstacles);
        if (!w.route.length) {
          if (w.job === 0) w.target = undefined;
          w.cd = 0.75;
          return;
        }
      }
      const next = w.route[0];
      if (next) {
        if (next.x !== w.x) w.pic.setFlipX(next.x < w.x);
        walk(w, next, dt * 48);
        if (dist(w, next) < 0.1) w.route.shift();
      }
    }
    let tool = "";
    if (!moving && w.job === 0 && w.target?.hp) {
      tool = "axe";
      w.pic.setFlipX(w.target.x < w.x);
      if (w.cd <= 0) {
        this.chop(w.target);
        w.cd = 1.1;
      }
    }
    if (!moving && w.job === 1) {
      if (w.load) {
        if (w.product === "log" && this.buildings.mill && !this.pendingLogs())
          this.queue += w.load;
        else this.counter[w.product] += w.load;
        w.load = 0;
      } else if (pickup === "plank") {
        w.product = "plank";
        w.load = Math.min(6, Math.max(0, this.boards - this.reserves.plank));
        this.boards -= w.load;
      } else if (pickup === "log") {
        w.product = "log";
        w.load = Math.min(
          6,
          this.pendingLogs() || 6,
          Math.max(0, this.storage - this.reserves.log),
        );
        this.storage -= w.load;
      }
    }
    if (!moving && w.job === 2 && repairTarget && this.boards) {
      tool = "hammer";
      w.working += dt;
      if (w.working >= 1.25) {
        if (this.repairSection(repairTarget)) this.burst(w, 0xffd35e);
        w.working = 0;
      }
    }
    const side = w.pic.flipX ? -1 : 1;
    this.animateVillager(w, w.job, moving);
    w.cargo
      .setVisible(!!tool || w.load > 0)
      .setTexture(tool || w.product)
      .setScale(tool ? 0.75 : 1)
      .setOrigin(0.5, 0.8)
      .setPosition(w.x + (tool ? side * 10 : 0), w.y - (tool ? 11 : 27))
      .setAngle(tool ? side * (15 + 65 * Math.sin(this.elapsed * 8)) : 0)
      .setFlipX(side < 0)
      .setDepth(w.y + 0.2);
  }
  machinery(dt: number) {
    const hold = this.reserves.log + (this.levels[5] ? this.pendingLogs() : 0);
    if (this.buildings.mill >= 2 && this.queue === 0 && this.storage > hold) {
      this.queue = Math.min(
        this.storage - hold,
        this.buildings.mill === 3 ? 6 : 3,
      );
      this.storage -= this.queue;
    }
    if (
      this.buildings.walls === 3 &&
      this.fence.sections.some((section) => section.hp > 0) &&
      this.elapsed >= this.nextShot
    ) {
      for (const gun of this.turrets) {
        const target = this.enemies.find(
          (e) =>
            !e.stalker && e.boss < 0 && dist(e, gun) < (e.raider ? 176 : 110),
        );
        if (!target) continue;
        this.nextShot = this.elapsed + 0.85;
        const shot = this.add
          .graphics()
          .lineStyle(1, 0xffcf6d)
          .lineBetween(gun.x, gun.y - 20, target.x, target.y - 12)
          .setDepth(1400);
        this.tweens.add({
          targets: shot,
          alpha: 0,
          duration: 130,
          onComplete: () => shot.destroy(),
        });
        this.burst(target, 0xffaa44);
        if (--target.hp <= 0) this.kill(target);
      }
    }
    for (const { glint } of this.cityLoot)
      if (glint.displayList)
        glint.setAlpha(0.75 + 0.25 * Math.sin(this.elapsed * 4));
    for (const [i, roof] of this.roofs.entries()) {
      if (!roof.displayList) continue;
      const inside = this.players.some(
        (p) =>
          p.hp > 0 &&
          Math.abs(roof.x - p.x) < roof.width / 2 - 2 &&
          p.y < roof.y + 5 &&
          p.y > roof.y - blocks[i].depth,
      );
      const behind = this.players.some(
        (p) =>
          Math.abs(p.x - roof.x) < roof.width / 2 &&
          p.y <= roof.y - blocks[i].depth &&
          p.y > roof.y - roof.height,
      );
      roof.setAlpha(
        clamp(roof.alpha + dt * (inside ? -6 : 5), 0, behind ? 0.36 : 1),
      );
    }
  }
  radius() {
    return this.fuel > 0
      ? 32 +
          0.84 * this.fuel +
          this.levels[2] * 22 +
          Math.max(0, this.buildings.house - 1) * 50
      : 0;
  }
  stalkerNoise(point: Spot, radius: number) {
    const e = this.enemies.find(
      (enemy) =>
        enemy.brain &&
        !enemy.following &&
        locationAt(enemy.x, enemy.y) === this.location,
    );
    if (e?.brain && dist(e, point) <= radius)
      e.brain.noise = { x: point.x, y: point.y };
  }
  stalkerLight(point: Spot) {
    if (this.power === "light" && dist(point, this.litGate()) < this.beam())
      return this.litGate();
    if (this.fuel <= 0) return;
    if (dist(point, fire) < this.radius() + 4) return fire;
    if (this.buildings.house === 3)
      return this.lamps.find((lamp) => dist(point, lamp) < 88);
  }
  nearbyForHunter() {
    const room = this.location;
    return this.obstacles.filter(
      (w) =>
        w.solid &&
        w.x + w.half > room.left &&
        w.x - w.half < room.right &&
        w.y > room.top &&
        w.y - w.depth < room.bottom,
    );
  }
  updateStalker(e: Enemy, brain: Stalker, dt: number) {
    const now = this.elapsed,
      room = this.location,
      walls = this.nearbyForHunter();
    const visible = this.players
      .filter((p) => p.hp > 0 && dist(e, p) < 220 && clearSight(e, p, walls))
      .sort((a, b) => dist(e, a) - dist(e, b))[0];
    const torch = this.players.find(
      (p) =>
        p.hp > 0 &&
        p.gear === 2 &&
        dist(e, p) < lanternReach(p.equipment) - 19 &&
        clearSight(e, p, walls),
    );
    const light =
      this.stalkerLight(e) ?? (visible && this.stalkerLight(visible)) ?? torch;
    const change = (state: Stalker["phase"], seconds = 0) => {
      brain.phase = state;
      brain.until = now + seconds;
      brain.route = [];
      brain.nextRoute = 0;
    };
    let goal: Spot | undefined,
      speed = 70;
    if (brain.phase === "waking" && now < brain.until) {
      e.pic.setAlpha(0.5);
    } else {
      e.pic.setAlpha(1);
      if (light) {
        if (brain.phase !== "retreat") {
          change("retreat", 2.4);
          brain.lastKnown = undefined;
          brain.noise = undefined;
          brain.retreatFrom = light;
          this.soundFX.tone(140, 46, 0.45, 0.06);
        }
      } else if (
        brain.phase === "waking" ||
        (brain.phase === "retreat" && now >= brain.until)
      ) {
        change("search");
        brain.retreatFrom = undefined;
      }
      if (brain.phase === "retreat" && brain.retreatFrom) {
        const source = brain.retreatFrom;
        const angle = Math.atan2(e.y - source.y, e.x - source.x);
        goal = {
          x: clamp(
            e.x + Math.cos(angle) * 126,
            room.left + 12,
            room.right - 12,
          ),
          y: clamp(
            e.y + Math.sin(angle) * 126,
            room.top + 12,
            room.bottom - 12,
          ),
        };
        speed = 96;
      } else if (brain.phase === "windup") {
        this.warning.lineStyle(2, 0xff784f, 0.9).strokeCircle(e.x, e.y, 32);
        if (now >= brain.until) {
          if (visible && dist(e, visible) < 32 && !this.stalkerLight(visible))
            this.damage(visible, 2);
          change("recover", 0.65);
        }
      } else if (brain.phase !== "recover" || now >= brain.until) {
        if (visible) {
          if (brain.phase !== "chase") {
            change("chase");
            this.soundFX.tone(96, 61, 0.38, 0.08);
          }
          brain.lastKnown = { x: visible.x, y: visible.y };
          brain.lastSeen = now;
          if (dist(e, visible) < 27) {
            change("windup", 0.46);
            this.soundFX.tone(74, 132, 0.34, 0.11);
          }
        } else if (brain.noise) {
          change("search");
          brain.lastKnown = brain.noise;
          brain.lastSeen = now;
        } else if (brain.phase === "chase" && now - brain.lastSeen > 2.3)
          change("search");
        else if (brain.phase === "recover") change("search");
        if (brain.lastKnown && now - brain.lastSeen <= 6)
          goal = brain.lastKnown;
        if (
          !goal ||
          (brain.phase === "search" && dist(e, goal) < 7 && !brain.noise)
        ) {
          if (!goal) {
            brain.lastKnown = {
              x: clamp(
                e.x + Math.cos(e.phase) * 99,
                room.left + 14,
                room.right - 14,
              ),
              y: clamp(
                e.y + Math.sin(e.phase) * 99,
                room.top + 14,
                room.bottom - 14,
              ),
            };
            e.phase += 2.4;
            brain.lastSeen = now - 3.5;
            goal = brain.lastKnown;
          } else if (dist(e, goal) < 7) brain.lastSeen = now - 7;
        }
        speed = brain.phase === "chase" ? 82 : 49;
      }
    }
    brain.noise = undefined;
    const before = e.x;
    if (goal && brain.phase !== "windup")
      stalkerWalk(e, brain, goal, speed, dt, now, room, walls);
    const pose =
      brain.phase === "windup"
        ? "windup"
        : brain.phase === "retreat"
          ? "retreat"
          : goal && Math.floor(now * 6) % 2
            ? "step"
            : "idle";
    e.pic
      .setTexture("stalker-" + pose)
      .setPosition(e.x, e.y)
      .setDepth(e.y);
    if (Math.abs(e.x - before) > 0.05) e.pic.setFlipX(e.x < before);
    e.shadow.setPosition(e.x, e.y + 5).setDepth(-1250);
  }
  enemy(e: Enemy, dt: number) {
    let p = this.players
      .filter((p) => p.hp > 0)
      .sort((a, b) => dist(a, e) - dist(b, e))[0];
    if (!p) return;
    const active =
      !e.following &&
      e.floor === this.room &&
      (e.floor || locationAt(e.x, e.y) === this.location);
    e.pic.setVisible(!!active);
    e.shadow.setVisible(!!active);
    if (e.raider) return this.raidEnemy(e, dt);
    if (!active) {
      // A hunter outside the building can reach its door while the party searches upstairs.
      if (
        e.brain &&
        !e.following &&
        this.room &&
        locationAt(e.x, e.y) === this.location
      ) {
        const trail = e.brain;
        if (
          trail.noise ||
          trail.phase === "chase" ||
          trail.phase === "windup"
        ) {
          const entrance = this.returnPoint;
          const walls = this.nearbyForHunter();
          const source = this.stalkerLight(e);
          const target = source
            ? { x: e.x + (e.x - source.x), y: e.y + (e.y - source.y) }
            : entrance;
          if (dist(e, target) > 17)
            stalkerWalk(
              e,
              trail,
              target,
              54,
              dt,
              this.elapsed,
              this.location,
              walls,
            );
          trail.lastKnown = entrance;
          trail.lastSeen = this.elapsed;
          trail.phase = "chase";
          trail.noise = undefined;
        }
      }
      return;
    }
    if (e.brain) return this.updateStalker(e, e.brain, dt);
    if (e.floor) {
      const walls = rooms[e.floor].walls ?? [];
      const next = { x: e.x, y: e.y };
      walk(next, p, dt * 28);
      if (!walls.some((w) => overlaps(w, next.x, e.y))) e.x = next.x;
      if (!walls.some((w) => overlaps(w, e.x, next.y))) e.y = next.y;
      e.pic
        .setPosition(e.x, e.y)
        .setDepth(e.y)
        .setFlipX(p.x < e.x)
        .setTexture("dead" + (Math.floor(this.elapsed * 8) % 8));
      e.shadow.setPosition(e.x, e.y + 5);
      e.cd -= dt;
      if (
        e.cd <= 0 &&
        dist(e, p) < 14 &&
        !walls.some((w) => overlaps(w, (p.x + e.x) / 2, (p.y + e.y) / 2))
      ) {
        this.damage(p, 1);
        e.cd = 1.3;
      }
      return;
    }
    let d = dist(e, p);
    e.cd -= dt;
    const boss = e.boss >= 0;
    const before = { x: e.x, y: e.y };
    if (e.guard && e.key === "dead" && d < 105 && dist(p, e.guard) < 133)
      e.alertUntil = this.elapsed + 3;
    const hunting = e.alertUntil > this.elapsed;
    if (e.guard && !hunting && d > 500 && dist(e, e.guard) < 66) return;
    if (e.guard && !hunting && (d > 105 || dist(p, e.guard) > 133)) {
      const angle = this.elapsed * 0.37 + e.phase;
      walk(
        e,
        {
          x: e.guard.x + Math.cos(angle) * 37,
          y: e.guard.y + Math.sin(angle) * 24,
        },
        dt * 18,
      );
    } else if (boss && dist(lairs[e.boss], p) > 132)
      walk(e, lairs[e.boss], dt * 26);
    else {
      if (boss) {
        e.ability -= dt;
        if (e.ability <= 0) {
          e.ability = 5;
          if (e.boss === 0) this.spawn(e.x + 23, e.y, "orc");
          if (e.boss === 1) {
            const sigil = this.add
              .circle(p.x, p.y, 31, 0xb91d2a, 0.32)
              .setStrokeStyle(2, 0xff5343)
              .setDepth(-950);
            this.hazards.push({ x: p.x, y: p.y, life: 0.88, sigil });
          }
          if (e.boss === 2) walk(e, p, Math.min(d, 45));
          this.soundFX.tone(80, 38, 0.68, 0.11);
        }
        this.warning.fillStyle(0x291e32).fillRect(e.x - 18, e.y - 55, 36, 6);
        this.warning
          .fillStyle(0xff593f)
          .fillRect(e.x - 17, e.y - 54, Math.ceil((e.hp / e.max) * 34), 4);
      }
      let speed = boss ? 29 + e.boss * 4 : 24 + Math.min(17, this.day * 2);
      if (!boss && !e.stalker && dist(e, fire) < this.radius()) speed *= 0.48;
      if (!boss && !e.stalker && dist(e, fire) < this.radius() * 0.48) {
        walk(e, fire, -dt * 50);
        speed = 0;
      }
      if (e.key === "dead" && boss && e.cd < 0.35) speed *= 2;
      if (d > 15) {
        const house = indoors(p) ?? indoors(e);
        if (
          e.guard &&
          house &&
          indoors(p) !== indoors(e) &&
          (Math.abs(e.x - house.x) > 10 || e.y > house.y + 6)
        ) {
          const outside = !indoors(e);
          const beside = outside && e.y < house.y;
          walk(
            e,
            { x: beside ? e.x : house.x, y: house.y + (outside ? 5 : -14) },
            speed * dt,
          );
        } else walk(e, p, speed * dt);
      }
      const blocked = this.fence.sections.find((section) =>
        overlaps(section.wall, e.x, e.y),
      );
      if (blocked) {
        e.x = before.x;
        e.y = before.y;
        if (!boss && e.cd <= 0) {
          blocked.hp = Math.max(0, blocked.hp - 2);
          e.cd = 1.15;
          this.refreshSection(blocked);
          this.burst(e, 0xffd041);
        }
      }
      if (
        !blocked &&
        d < 20 &&
        (!e.guard || indoors(e) === indoors(p)) &&
        e.cd <= 0 &&
        p.ifr <= 0
      ) {
        this.damage(p, 1);
        e.cd = 1;
      }
    }
    if (this.fence.walls.some((wall) => overlaps(wall, e.x, e.y))) {
      e.x = before.x;
      e.y = before.y;
    }
    e.x = clamp(e.x, this.location.left + 1, this.location.right - 1);
    e.y = clamp(e.y, this.location.top + 1, this.location.bottom - 1);
    if (e.guard) {
      const blocked = (x: number, y: number) =>
        wet(x, y) || this.cityObstacles.some((o) => overlaps(o, x, y));
      if (blocked(e.x, before.y)) e.x = before.x;
      if (blocked(e.x, e.y)) e.y = before.y;
    }
    e.pic
      .setTexture(
        e.key + (Math.floor(this.elapsed * 9) % (e.key === "dead" ? 8 : 6)),
      )
      .setPosition(e.x, e.y)
      .setFlipX(p.x < e.x)
      .setDepth(e.y);
    e.shadow.setPosition(e.x, e.y + 5).setDepth(-1250);
  }
  damage(p: Player, amount: number) {
    if (p.ifr > 0 || p.hp <= 0) return;
    p.hp -= amount;
    p.ifr = 1.5;
    this.cameras.main.shake(120, 0.005);
    this.soundFX.tone(138, 22, 0.35, 0.17, 0, "sawtooth");
    if (p.hp <= 0) {
      if (this.moduleCarrier === p.id) {
        p.cargo.setVisible(false);
        this.moduleCarrier = -1;
        this.lootedFloors.delete("city-5");
        this.say("Модуль утерян • вернитесь к шкафу в гараже");
      }
      p.pic.setAlpha(0.2);
      p.tool.setVisible(false);
      p.stack.forEach((s) => s.setVisible(false));
      if (this.players.every((p) => p.hp <= 0)) this.menu("lost");
    }
  }
  capacity(p: Player) {
    return (
      carryLimit(p.equipment) -
      (this.moduleCarrier === p.id ? (this.slain.has(2) ? 4 : 12) : 0)
    );
  }
  transfer(from: Spot, to: Spot, key: string, n: number) {
    for (let i = 0; i < Math.min(n, 6); i++) {
      const chip = this.pic(from.x + i * 3 - 8, from.y - 10, key).setDepth(
        1550,
      );
      this.tweens.add({
        targets: chip,
        y: chip.y - 28,
        x: chip.x + 8 - i * 3,
        angle: i % 2 ? 25 : -25,
        delay: i * 45,
        duration: 160,
        ease: "Quad.out",
        onComplete: () => {
          this.tweens.add({
            targets: chip,
            x: to.x,
            y: to.y - 14,
            angle: 0,
            duration: 210,
            ease: "Quad.in",
            onComplete: () => chip.destroy(),
          });
        },
      });
    }
  }
  pendingLogs() {
    if (
      !this.buildings.shop ||
      !this.deliverToShop ||
      this.night ||
      this.order.product !== "log"
    )
      return 0;
    return Math.max(0, this.order.quota - this.order.filled - this.counter.log);
  }
  useFerry(p: Player, index: number) {
    if (!this.ferryBuilt) {
      if (this.boards < 8 || this.scrap < 3)
        return this.say("Для переправы нужны 8 досок и 3 металлолома");
      this.boards -= 8;
      this.scrap -= 3;
      this.ferryBuilt = true;
      this.refreshCamp();
      this.burst(p, 0xf5c361);
      this.soundFX.tone(100, 480, 0.32);
      return this.say("Переправа готова • E, чтобы переплыть");
    }
    const to = ferry[1 - index];
    const room = locationAt(to.x, to.y);
    this.crossExit({ room, entry: { x: to.x - 10, y: to.y + 12 } }, p);
    this.say("Переправа • " + to.name);
    this.soundFX.tone(120, 58, 0.65, 0.1);
  }
  cityPatrol(room: Location) {
    // Once per day, fill gaps in the street patrol without growing it indefinitely.
    const active = this.enemies.filter(
      (e) => e.guard && !e.floor && locationAt(e.x, e.y) === room,
    );
    const strength =
      blocks.filter((b) => locationAt(b.x, b.y) === room).length * 8;
    this.cleared.delete(room.id);
    for (const [i, e] of active.entries()) {
      if (e.following || e.alertUntil > this.elapsed) continue;
      e.guard = this.safeEntry(
        {
          x: room.x + (i % 2 ? 1 : -1) * 65,
          y: room.roadY - 20 - (i % 4) * 19,
        },
        room,
      );
    }
    for (let i = 0; i < Math.min(3, strength - active.length); i++) {
      const pos = this.safeEntry(
        { x: room.x - 32 + i * 26, y: room.roadY - 42 },
        room,
      );
      this.spawn(pos.x, pos.y, "dead", -1, false, pos);
    }
    this.say("На улицах новый патруль");
  }
  breach(p: Player, quiet: boolean) {
    const id = this.room!;
    const prop = rooms[id].props[1];
    if (!quiet && p.gear !== 0)
      return this.say("Возьмите топор (1) или найдите инструменты");
    if (quiet) this.tools--;
    rooms[id].walls![2].solid = false;
    this.floorGates.get(id)?.setVisible(false);
    this.burst(prop, 0xca9b62);
    this.soundFX.tone(
      quiet ? 380 : 150,
      70,
      quiet ? 0.12 : 0.6,
      quiet ? 0.03 : 0.17,
    );
    if (!quiet && rooms[id].block !== undefined) {
      const entry = rooms[id].props[0];
      const guard = { x: entry.x, y: entry.y - 18 };
      this.spawn(guard.x, guard.y, "dead", -1, false, guard, id);
      for (const e of this.enemies)
        if (e.guard && !e.floor && dist(e, this.returnPoint) < 370)
          e.alertUntil = this.elapsed + 24;
      this.stalkerNoise(this.returnPoint, 540);
      this.say("Грохот разбудил мёртвых • проверьте лестницу!");
    } else this.say(quiet ? "Тихо открыто • −1 инструмент" : "Проход открыт");
  }
  useGenerator(p: Player) {
    if (this.powered) return this.menu("build");
    if (this.moduleCarrier !== p.id)
      return this.say("Нужен силовой модуль • гараж, 2-й этаж");
    if (this.boards < 6) return this.say("Для монтажа нужны 6 досок");
    this.boards -= 6;
    this.moduleCarrier = -1;
    p.cargo.setVisible(false);
    this.powered = true;
    this.charge = 36;
    this.power = "light";
    this.refreshCamp();
    this.refreshDefenses();
    this.burst(this.generator, 0x68fccc);
    this.soundFX.tone(82, 440, 0.65);
    this.say("Генератор запущен • питание в мастерской (4)");
  }
  management(
    btn: (
      name: string,
      value: string,
      fn: () => void,
      disabled?: boolean,
    ) => void,
  ) {
    const info = document.createElement("details");
    const header = document.createElement("summary");
    header.textContent =
      "Дневник • " +
      directions[this.siege.side] +
      " · " +
      waveRoles(this.day, this.siege.wave).join(", ");
    info.append(header);
    $("dialog").append(info);
    const notes = (message: string) => {
      const p = document.createElement("p");
      p.textContent = message;
      info.append(p);
    };
    for (const key of ["log", "plank"] as const) {
      const amounts = [0, 1, 2, 4, 8, 12, 16];
      btn("Резерв • " + goods[key], this.reserves[key] + "  →", () => {
        this.reserves[key] =
          amounts[(amounts.indexOf(this.reserves[key]) + 1) % amounts.length];
        this.menu("build");
      });
    }
    notes(
      "Автоподача и носильщик оставят резерв на складе. Вручную можно сдать весь запас.",
    );
    if (this.powered) {
      const next: Power =
        this.power === "off"
          ? "light"
          : this.power === "light" && this.buildings.mill
            ? "mill"
            : "off";
      btn(
        "Питание • " +
          systems[this.power] +
          " · " +
          Math.ceil(this.charge) +
          " с",
        "→ " + systems[next],
        () => {
          this.power = next;
          this.refreshDefenses();
          this.menu("build");
        },
        this.charge <= 0,
      );
      notes(
        "Прожектор замедляет врагов у ворот. Лесопилка работает вдвое быстрее, но шумит. Заряд расходуется ночью и при ускорении пилы. На рассвете заряд восстановится.",
      );
    } else
      notes(
        "Генератор • силовой модуль из гаража и 6 досок. Подойдите к левой стене главного дома.",
      );
    notes(
      "Налёт • " +
        directions[this.siege.side] +
        " · " +
        waveRoles(this.day, this.siege.wave).join(", ") +
        (this.report ? "\n" + this.report : ""),
    );
    notes(
      "Печати • " +
        rewards
          .map(
            (r, i) =>
              (this.slain.has(i) ? "✓ " : "") + lairs[i].title + " — " + r,
          )
          .join("\n"),
    );
    if (!this.ferryBuilt)
      notes("Ивовые броды ↔ Гаражи • 8 досок и 3 металлолома на причале.");
  }
  gates() {
    return this.fence.sections.filter((s) => s.gate);
  }
  litGate() {
    return this.gates()[this.siege.side];
  }
  beam() {
    return this.slain.has(1) ? 128 : 85;
  }
  refreshDefenses() {
    const gate = this.litGate();
    this.searchlight
      .setPosition(gate.x + 12, gate.y + 4)
      .setDepth(gate.y + 5)
      .setVisible(this.power === "light");
    this.snares.forEach((s, i) =>
      s.setVisible(
        this.slain.has(0) && i === this.siege.side && this.siege.traps < 3,
      ),
    );
  }
  gridTick(dt: number) {
    if (this.power === "off") return;
    if (this.power === "light" ? this.night : this.queue > 0)
      this.charge = Math.max(0, this.charge - dt);
    if (!this.charge) {
      this.power = "off";
      this.refreshDefenses();
      this.say("Заряд исчерпан • подождите до рассвета");
    }
  }
  warn(id: string, message: string) {
    if (this.warnings.has(id)) return;
    this.warnings.add(id);
    this.say(message);
    this.soundFX.tone(440, 180, 0.55, 0.09);
  }
  raidWave() {
    const gate = this.litGate();
    const team = waveRoles(this.day, this.siege.wave++);
    for (const [i, role] of team.entries()) {
      const lane = (i - (team.length - 1) / 2) * 14;
      const pos = this.safeEntry(
        {
          x: gate.x + (gate.side ? Math.sign(gate.x) * 67 : lane),
          y: gate.y + (gate.side ? lane : Math.sign(gate.y) * 87),
        },
        locations[12],
      );
      this.spawn(
        pos.x,
        pos.y,
        role === "Таран" ? "orc" : role === "Вор" ? "dead" : "bones",
      );
      const e = this.enemies.at(-1)!;
      e.raider = { role, gate: this.siege.side, passed: false };
      e.pic.setTint(
        role === "Таран" ? 0xff9365 : role === "Вор" ? 0xd4f775 : 0xbfafff,
      );
      if (role === "Таран") e.pic.setScale(1.25);
    }
    this.say(
      (this.siege.wave === 1 ? "Ночь • лавка закрыта • " : "Атака • ") +
        directions[this.siege.side] +
        " · " +
        team.join(" · "),
    );
  }
  strikeGate(gate: FenceSection, n: number) {
    this.siege.damage += Math.min(n, gate.hp);
    gate.hp = Math.max(0, gate.hp - n);
    this.refreshSection(gate);
    this.burst(gate, 0xffcb61);
  }
  raidEnemy(e: Enemy, dt: number) {
    const attack = e.raider!,
      gate = this.gates()[attack.gate];
    const d = dist(e, gate),
      lit = this.power === "light" && d < this.beam();
    const forward = gate.side
      ? { x: -Math.sign(gate.x), y: 0 }
      : { x: 0, y: -Math.sign(gate.y) };
    const line = (n: number) => ({
      x: gate.x + forward.x * n,
      y: gate.y + forward.y * n,
    });
    e.cd -= dt * (lit ? 0.45 : 1);
    if (!attack.snared && d < 29 && this.slain.has(0) && this.siege.traps < 3) {
      this.siege.traps++;
      attack.snared = this.elapsed + 4;
      e.hp -= 2;
      this.burst(e, 0x98db59);
      this.refreshDefenses();
      if (e.hp <= 0) {
        this.kill(e);
        return;
      }
    }
    const speed = (lit ? 0.4 : 1) * (attack.role === "Вор" ? 42 : 28);
    let goal: Spot = gate;
    const victim = this.players.find((p) => p.hp > 0 && dist(e, p) < 19);
    const toss = attack.role === "Метатель";
    if (attack.escaping) {
      goal = d < 12 || !attack.passed ? line(-63) : gate;
      if (d < 12) attack.passed = false;
      if (!attack.passed && d > 52) {
        this.kill(e, false);
        return;
      }
    } else if (!attack.passed && gate.wall.solid && d < (toss ? 66 : 16)) {
      goal = e;
      if (e.cd <= 0) {
        if (toss) this.throwRock(gate);
        else this.strikeGate(gate, attack.role === "Таран" ? 2 : 1);
        e.cd = toss ? 3.5 : 1.75;
      }
    } else if (toss && !gate.wall.solid && dist(e, fire) < 165) {
      goal = e;
      if (e.cd <= 0) {
        this.throwRock(
          this.players.find((p) => p.hp > 0 && dist(p, e) < 135) ?? fire,
        );
        e.cd = 3.5;
      }
    } else {
      if (d < 6) attack.passed = true;
      if (attack.passed) {
        goal = fire;
        if (dist(e, fire) < 24) {
          goal = e;
          if (e.cd <= 0) {
            if (attack.role === "Вор") {
              const item = this.boards
                ? "boards"
                : this.storage
                  ? "storage"
                  : this.coins
                    ? "coins"
                    : undefined;
              if (item) {
                this[item]--;
                this.siege.stolen++;
                attack.escaping = item;
                this.say("Вор унёс припасы • перехватите его у ворот!");
              }
            }
            if (!attack.escaping) this.drainFire(4);
            e.cd = 3;
          }
        }
      }
    }
    if (!attack.snared || attack.snared < this.elapsed) {
      if (victim && !attack.escaping && e.cd <= 0) {
        this.damage(victim, 1);
        e.cd = 1.5;
      }
      if (goal !== e) {
        e.pic.setFlipX(goal.x < e.x);
        walk(e, goal, speed * dt * (dist(e, fire) < this.radius() ? 0.65 : 1));
      }
    }
    e.pic
      .setPosition(e.x, e.y)
      .setDepth(e.y)
      .setTexture(
        e.key + (Math.floor(this.elapsed * 8) % (e.key === "dead" ? 8 : 6)),
      );
    e.shadow.setPosition(e.x, e.y + 5).setDepth(-1250);
  }
  drainFire(n: number) {
    this.siege.fuel += Math.min(this.fuel, n);
    this.fuel = Math.max(0, this.fuel - n);
  }
  throwRock(where: Spot) {
    const { x, y } = where;
    const sigil = this.add
      .circle(x, y, 24, 0xb91d2a, 0.32)
      .setStrokeStyle(2, 0xff784d)
      .setDepth(-950);
    this.hazards.push({ x, y, life: 1.2, sigil, siege: true });
  }
  nightfall(dt: number) {
    this.clock += dt;
    if (this.clock >= dayLength) {
      const r = this.siege;
      this.report =
        "Ночь " +
        this.day +
        " · отбито врагов " +
        r.kills +
        " · урон ограде " +
        r.damage +
        " · украдено " +
        r.stolen +
        " · потеря огня " +
        Math.ceil(r.fuel) +
        "%";
      this.day++;
      this.clock = 0;
      this.night = false;
      for (const e of [...this.enemies])
        if (e.boss < 0 && !e.guard) this.kill(e, false);
      for (const h of this.hazards) h.sigil.destroy();
      this.hazards = [];
      this.order = contract(this.day);
      this.siege = raidPlan(this.day);
      this.warnings.clear();
      if (this.powered) this.charge = 36;
      this.refreshDefenses();
      this.say("Рассвет • " + this.report);
      this.alert = 5;
      const survivor = this.players.find((p) => p.hp > 0)!;
      for (const p of this.players) {
        if (p.hp <= 0) {
          p.x = survivor.x;
          p.y = survivor.y;
          p.tool.setVisible(true);
        }
        p.hp = 5;
      }
      saveDawn(this);
    }
    if (this.clock >= nightStart - 16 && this.clock < nightStart)
      this.warn(
        "dusk",
        "Скоро ночь • " +
          directions[this.siege.side] +
          " · " +
          waveRoles(this.day, 0).join(", "),
      );
    if (this.fuel < 18) this.warn("fuel", "Огонь слабеет • подбросьте дрова");
    if (this.clock >= nightStart && !this.night) {
      this.night = true;
      this.raid = 0;
      const p = this.room
        ? this.returnPoint
        : this.players.find((p) => p.hp > 0)!;
      const entry = this.safeEntry(
        {
          x: clamp(
            p.x - 170,
            this.location.left + 18,
            this.location.right - 18,
          ),
          y: clamp(
            p.y - 128,
            this.location.top + 18,
            this.location.bottom - 18,
          ),
        },
        this.location,
      );
      this.spawn(entry.x, entry.y, "bones", -1, true);
      this.soundFX.tone(180, 32, 2, 0.19, 0, "triangle");
    }
    if (this.night) {
      this.raid -= dt;
      if (this.raid <= 0 && this.clock < dayLength - 5) {
        this.raid = Math.max(7, 12 - this.day * 0.45);
        this.raidWave();
      }
    }
    this.fuel = Math.max(
      0,
      this.fuel -
        (dt * (this.night ? 0.78 : 0.19)) / (1 + 0.15 * this.levels[2]),
    );
  }
  light(x: number, y: number) {
    const c = this.shade,
      w = c.canvas.width,
      h = c.canvas.height;
    const amount = clamp(
      Math.min(
        (this.clock - nightStart + 14) / 14,
        (dayLength - this.clock) / 9,
      ),
      0,
      1,
    );
    this.veil.setVisible(amount > 0);
    if (!amount) return;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.fillStyle = "rgba(10,9,38," + amount * 0.94 + ")";
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
    const reveal = (a: Spot, r: number, alpha: number, angle?: number) => {
      let X = a.x - x + w / 2,
        Y = a.y - y + h / 2 - 9;
      if (!r || X < -r || Y < -r || X > w + r || Y > h + r) return;
      let g = c.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, "rgba(0,0,0," + alpha + ")");
      g.addColorStop(0.64, "rgba(0,0,0," + alpha * 0.78 + ")");
      g.addColorStop(1, "#0000");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(X, Y);
      c.arc(
        X,
        Y,
        r,
        angle === undefined ? 0 : angle - 0.65,
        angle === undefined ? Math.PI * 2 : angle + 0.65,
      );
      c.fill();
    };
    reveal(fire, this.radius(), 1);
    if (this.power === "light") reveal(this.litGate(), this.beam() + 20, 1);
    if (this.fuel > 0 && this.buildings.house === 3)
      for (const lamp of this.lamps) reveal(lamp, 112, 1);
    for (const p of this.players)
      if (p.hp > 0) {
        reveal(
          p,
          p.gear === 2 ? 148 + p.equipment.lantern * 18 : 148,
          0.9,
          p.angle,
        );
        reveal(p, p.gear === 2 ? lanternReach(p.equipment) : 40, 0.82);
      }
    for (const e of this.enemies)
      if (e.brain && !e.following && locationAt(e.x, e.y) === this.location) {
        c.fillStyle = e.brain.phase === "windup" ? "#ff7848" : "#e6a650";
        c.globalCompositeOperation = "source-over";
        for (const j of [-5, 5])
          c.fillRect(
            Math.round(e.x - x + w / 2 + j - 1),
            Math.round(e.y - y + h / 2 - 54),
            2,
            1,
          );
      }
    this.veil.setPosition(Math.round(x), Math.round(y));
  }
  particle(x: number, y: number, smoke = false) {
    const el = this.add
      .rectangle(
        x + Math.random() * 11 - 5,
        y,
        smoke ? 6 : 2,
        smoke ? 5 : 2,
        smoke ? 0xffefcf : 0xffe26b,
        smoke ? 0.44 : 1,
      )
      .setDepth(y + 10);
    this.tweens.add({
      targets: el,
      y: y - 30,
      x: x + 12,
      alpha: 0,
      scale: smoke ? 2 : 0.4,
      duration: smoke ? 2300 : 940,
      onComplete: () => el.destroy(),
    });
  }
  hud() {
    this.atlas.mini(this, $("radar") as HTMLCanvasElement);
    const p = this.players[0].hp > 0 ? this.players[0] : this.players.at(-1)!,
      txt = (id: string, v: string | number) => {
        if ($(id).textContent !== String(v)) $(id).textContent = String(v);
      };
    const area = this.room
      ? rooms[this.room].name
      : (indoors(p)?.title ?? region(p.x, p.y));
    const pt = this.waypoint;
    const direction = pt
      ? Math.round((Math.atan2(pt.y - p.y, pt.x - p.x) * 4) / Math.PI)
      : 0;
    txt(
      "waypoint",
      pt && !this.room
        ? "Метка  " +
            "→↘↓↙←↖↑↗"[(direction + 8) % 8] +
            "  " +
            Math.round(dist(p, pt))
        : "",
    );
    if (area !== this.area) {
      this.area = area;
      this.timer = 2;
      txt("area", area);
    }
    if (this.timer <= 0) txt("area", "");
    if (this.alert <= 0) txt("notice", "");
    [
      this.players.reduce((n, p) => p.wood + n, 0),
      this.boards,
      this.coins,
      this.scrap,
      this.tools,
      this.parts,
    ].forEach((a, i) => txt("res" + i, a));
    Array.from($("life").children).forEach(
      (a, i) => ((a as HTMLElement).style.opacity = i < p.hp ? "1" : ".2"),
    );
    $("fuel").style.width = this.fuel + "%";
    Array.from($("bar").children).forEach((b, i) =>
      b.classList.toggle("active", p.gear === i),
    );
    if (this.players.length > 1)
      txt(
        "partner",
        "Игрок 2   " +
          (this.players[1].hp > 0
            ? "♥ ".repeat(this.players[1].hp)
            : "Воскреснет на рассвете"),
      );
    txt("date", (this.night ? "Ночь " : "День ") + this.day);
    const t = (360 + Math.floor((this.clock * 12) / 5) * 5) % 1440;
    txt(
      "time",
      String(Math.floor(t / 60)).padStart(2, "0") +
        ":" +
        String(t % 60).padStart(2, "0"),
    );
    $("cycle").style.width = (this.clock / dayLength) * 100 + "%";
    let sky = $("day").firstElementChild as HTMLElement;
    if (sky.dataset.n !== String(this.night)) {
      sky.dataset.n = String(this.night);
      sky.innerHTML = this.htmlIcon(this.night ? "moon" : "sun");
    }
    const station = this.nearest(p);
    const section = this.sectionAt(p);
    const prop = this.interiorProp(p);
    const floor = floorEntries.find((s) => dist(s, p) < 25 && indoors(p));
    const ore = this.ore.find((n) => n.hp > 0 && dist(n, p) < 33);
    const cache = this.cityLoot.find((c) => dist(c.spot, p) < 24);
    let prompt = "";
    const dock = ferry.findIndex((a) => dist(a, p) < 33);
    if (this.room) {
      if (prop) {
        const key = ({ chest: "bag", rack: "axe", lamp: "lantern" } as const)[
          prop.key as "chest" | "rack" | "lamp"
        ];
        prompt = "E • " + (key ? this.equipmentOffer(p, key) : prop.action);
        if (prop.key === "reinforced")
          prompt = this.tools
            ? "E • Тихо (1 инструмент)   |   Space • Выбить топором"
            : "E • Выбить топором (шум)";
        if (
          prop.key === "locker" &&
          this.room === "city-5" &&
          !this.lootedFloors.has(this.room)
        )
          prompt =
            "E • Взять модуль · займёт " +
            (this.slain.has(2) ? 4 : 12) +
            " мест";
        if (prop.key === "bed")
          prompt = !this.night
            ? "Отдых доступен ночью"
            : this.enemies.some((e) => e.raider)
              ? "Сначала отразите налёт"
              : "E • До рассвета (−12% огня)";
      }
      const partner = this.players[1];
      if (partner?.hp) {
        const other = this.interiorProp(partner);
        const key =
          other &&
          ({ chest: "bag", rack: "axe", lamp: "lantern" } as const)[
            other.key as "chest" | "rack" | "lamp"
          ];
        if (key)
          prompt +=
            (prompt ? "  |  " : "") +
            "L • " +
            this.equipmentOffer(partner, key);
      }
    } else if (dock >= 0)
      prompt = this.ferryBuilt
        ? "E • Переправа → " + ferry[1 - dock].name
        : "E • Починить переправу · 8 досок / 3 металлолома";
    else if (
      this.buildings.house &&
      dist(p, this.generator) < 23 &&
      Math.abs(p.x - stations[0].x) > 24
    )
      prompt = this.powered
        ? "E • Управлять питанием"
        : "E • Починить генератор · модуль и 6 досок";
    else if (section && section.hp < section.max) {
      prompt =
        "E • " +
        (section.gate ? "Починить калитку" : "Починить секцию") +
        " " +
        section.hp +
        "/" +
        section.max +
        " • 1 доска";
    } else if (floor)
      prompt =
        "E • " +
        (floor.basement ? "Спуститься в подвал" : "Подняться на 2-й этаж");
    else if (ore)
      prompt =
        "Space • " +
        (ore.key === "ironOre" ? "Добыть железную руду" : "Добыть камень");
    else if (cache) {
      if (!cache.opened) prompt = "E • Обыскать " + cache.spot.name;
    } else if (dist(p, crypt) < 27) prompt = "E • Спуститься в бункер";
    else if (station === fire)
      prompt = "E • Подкинуть дрова • " + Math.ceil(this.fuel) + "%";
    else if (station && projects[station.key] && !this.buildings[station.key]) {
      prompt =
        (this.contributions[station.key]
          ? "E • Продолжить стройку • "
          : "E • Построить ") +
        projects[station.key].action +
        ": " +
        this.costLabel(station.key);
    } else if (station === mill)
      prompt = "E • Загрузить лесопилку • " + this.queue + " в очереди";
    else if (station === market)
      prompt =
        (this.night
          ? "E • Оставить товар до утра · доски "
          : "E • На прилавок · доски ") +
        this.counter.plank +
        " · брёвна " +
        this.counter.log;
    else if (station?.key === "house") prompt = "E • Войти в главный дом";
    else if (station?.key === "hut") prompt = "E • Нанять работников";
    else if (section?.gate && section.hp > 0)
      prompt = section.open
        ? "Калитка открыта"
        : "Калитка открывается при подходе";
    else if (station?.key === "walls") prompt = "4 • Улучшить ограду";
    else {
      const tree = this.activeTrees
        .filter((t) => t.hp > 0 && dist(t, p) < 34)
        .sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (tree) {
        const kind = treeKinds[tree.kind];
        prompt =
          "Space • " +
          kind.name +
          " · ещё ударов " +
          Math.ceil(tree.hp / (1 + p.equipment.axe)) +
          " · брёвна +" +
          kind.yield;
      }
    }
    txt("tip", prompt);
    const urgent = this.night || this.clock >= nightStart - 16;
    const raid = this.enemies.filter((e) => e.raider);
    const mission =
      this.moduleCarrier >= 0
        ? "Модуль у игрока " + (this.moduleCarrier + 1)
        : !this.buildings.mill
          ? "Лесопилка • 15 брёвен"
          : !this.buildings.shop
            ? "Торговая лавка • 9 брёвен"
            : !this.sold
              ? "Отнесите товар к лавке"
              : !this.buildings.house
                ? "Постройте главный дом"
                : !this.powered
                  ? "Гараж • модуль на 2-м этаже"
                  : !this.buildings.walls
                    ? "Постройте забор"
                    : "Печати • " + this.slain.size + " / 3";
    txt(
      "goal",
      urgent
        ? "Налёт • " + directions[this.siege.side]
        : this.victory
          ? "Лагерь спасён"
          : "Развитие лагеря",
    );
    txt(
      "task",
      urgent
        ? this.night
          ? raid.length
            ? raid
                .map((e) => e.raider!.role)
                .slice(0, 3)
                .join(" · ")
            : "Ворота в безопасности"
          : "До ночи " + Math.ceil(nightStart - this.clock) + " с"
        : mission,
    );
    txt(
      "order",
      this.powered && (this.night || this.power === "mill")
        ? systems[this.power] + " · " + Math.ceil(this.charge) + " с"
        : this.night
          ? "Огонь " + Math.ceil(this.fuel) + "%"
          : this.moduleCarrier >= 0
            ? "К генератору у дома • 6 досок"
            : !this.buildings.shop
              ? "До ночи " + Math.ceil(nightStart - this.clock) + " с"
              : this.order.filled === this.order.quota
                ? "Заказ выполнен"
                : "Заказ • " +
                  goods[this.order.product] +
                  " " +
                  this.order.filled +
                  "/" +
                  this.order.quota +
                  " · +" +
                  this.order.bonus,
    );
  }
  simulate(dt: number, alive: Player[]) {
    if (this.buildings.shop) this.trade(dt);
    for (let w of this.workers) this.work(w, dt);
    this.warning.clear();
    for (let e of [...this.enemies]) this.enemy(e, dt);
    this.hazards = this.hazards.filter((h) => {
      h.life -= dt;
      if (h.life > 0) return true;
      h.sigil.destroy();
      this.burst(h, 0xff5030);
      if (h.siege) {
        const gate = this.litGate();
        if (dist(h, gate) < 8 && gate.hp) this.strikeGate(gate, 1);
        if (dist(h, fire) < 24) this.drainFire(3);
      }
      for (const p of alive)
        if (dist(p, h) < (h.siege ? 24 : 31)) this.damage(p, h.siege ? 1 : 2);
      return false;
    });
    this.gridTick(dt);
    this.machinery(dt);
    if (this.queue) {
      this.progress +=
        (dt *
          (this.power === "mill" ? 2 : 1) *
          (1 + Math.max(0, this.buildings.mill - 1) * 0.65)) /
        2;
      if (this.progress >= 1) {
        this.progress = 0;
        this.boards += 2;
        this.queue--;
        if (this.power === "mill") {
          this.stalkerNoise(mill, 440);
          for (const e of this.enemies)
            if (e.guard && !e.floor && dist(e, mill) < 350)
              e.alertUntil = this.elapsed + 6;
        }
        if (this.location.id === 12 && !this.room)
          this.soundFX.tone(320, 130, 0.18, 0.04);
      }
    }
    this.saw.rotation += dt * (this.queue ? 9 : 0.24);
    this.logs.forEach((a, i) => a.setVisible(i < this.queue).setDepth(-20 + i));
    this.output.forEach((a, i) =>
      a.setVisible(!!this.buildings.mill && i * 2 < this.boards),
    );
    this.belt
      .setDepth(-19)
      .setVisible(this.queue > 0)
      .setPosition(76 + this.progress * 48, -30)
      .setTexture(this.progress > 0.5 ? "plank" : "log");
  }
  update(_: number, delta: number) {
    if (this.page) return;
    let dt = Math.min(0.05, delta / 1000);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.elapsed += dt;
    this.alert -= dt;
    this.timer -= dt;
    if (!this.room) {
      const leader = this.players.find((p) => p.hp > 0);
      if (leader && locationAt(leader.x, leader.y) !== this.location)
        this.enterLocation(locationAt(leader.x, leader.y));
    }
    this.nightfall(dt);
    this.tickPursuit();
    for (const t of this.regrowing)
      if (t.hp <= 0 && t.respawn < this.elapsed) {
        this.regrowing.delete(t);
        t.hp = treeKinds[t.kind].hits;
        t.trunk.solid = true;
        t.pic.setTexture("tree" + t.kind);
      }
    this.updateGates();
    const oldRoom = this.location;
    for (const p of this.players) {
      if (p.hp > 0) this.move(p, dt);
      if (oldRoom !== this.location) break;
    }
    const alive = this.players.filter((p) => p.hp > 0);
    const x = Math.round(Phaser.Math.Average(alive.map((p) => p.x))),
      y = Math.round(Phaser.Math.Average(alive.map((p) => p.y)));
    this.stream(x, y);
    this.simulate(dt, alive);
    if (this.page) return;
    if (
      !this.victory &&
      this.slain.size === 3 &&
      this.powered &&
      this.sold &&
      this.buildings.walls
    ) {
      this.victory = true;
      this.menu("win");
      return;
    }
    if (this.room) {
      this.cameras.main.centerOn(
        this.scale.width >= 230 ? rooms[this.room].x : x,
        this.scale.height >= 185 ? 0 : y,
      );

      this.marker.setPosition(this.players[0].x, this.players[0].y - 21);
      this.hud();
      return;
    }
    this.cameras.main.centerOn(x, y);
    for (const { label } of this.plots.values())
      if (label.visible)
        label.setAlpha(
          alive.some(
            (a) =>
              Math.abs(label.x - a.x) < 45 && Math.abs(label.y - a.y + 8) < 18,
          )
            ? 0.35
            : 1,
        );
    const actors: Spot[] = [
      ...alive,
      ...this.enemies.filter(
        (e) =>
          Math.abs(e.x - x) < this.scale.width / 2 + 90 &&
          Math.abs(e.y - y) < this.scale.height / 2 + 110,
      ),
      ...this.workers,
    ];
    for (const t of this.activeTrees) {
      if (
        Math.abs(x - t.x) < this.scale.width / 2 + 50 &&
        Math.abs(y - t.y) < this.scale.height / 2 + 100
      )
        t.pic.setAlpha(
          t.hp > 0 &&
            actors.some(
              (p) => Math.abs(p.x - t.x) < 21 && p.y < t.y && p.y > t.y - 93,
            )
            ? 0.38
            : 1,
        );
    }
    for (const a of this.activeOccluders)
      if (a.displayList) {
        a.setAlpha(
          actors.some(
            (p) =>
              Math.abs(p.x - a.x) < a.width / 2 &&
              p.y < a.y &&
              p.y > a.y - a.height,
          )
            ? 0.32
            : 1,
        );
      }
    if (this.elapsed > this.drift) {
      this.drift = this.elapsed + 0.25;
      const u = x + (Math.random() - 0.5) * this.scale.width,
        v = y + (Math.random() - 0.5) * this.scale.height;
      const mote = this.add
        .rectangle(u, v, 2, 1, this.night ? 0xe7ff77 : 0xfff099, 0)
        .setDepth(2600);
      this.tweens.add({
        targets: mote,
        x: u + 45,
        y: v - 16,
        alpha: 0.82,
        duration: 1850,
        ease: "Sine.inOut",
        yoyo: true,
        onComplete: () => mote.destroy(),
      });
    }
    let p = this.players[0];
    this.marker
      .setPosition(p.x, p.y - 21 + Math.round(Math.sin(this.elapsed * 4) * 2))
      .setVisible(p.hp > 0);
    this.flame
      .setTexture("flame" + (Math.floor(this.elapsed * 9) % 4))
      .setVisible(this.fuel > 0)
      .setY(-22);
    this.glow
      .setVisible(this.fuel > 0)
      .setAlpha(0.53 + 0.08 * Math.sin(this.elapsed * 13))
      .setScale(0.56 + this.fuel / 180);
    if (this.nextParticle < this.elapsed) {
      this.nextParticle = this.elapsed + 0.15;
      if (this.fuel > 0) this.particle(0, -54);
      if (this.buildings.house) this.particle(-79, -117, true);
      if (this.queue) this.particle(131, -117, true);
    }
    if (this.nextSound < this.elapsed) {
      this.nextSound = this.elapsed + 4;
      this.soundFX.ambient(this.night);
      for (let a of alive)
        if (dist(a, fire) < this.radius()) a.hp = Math.min(5, a.hp + 1);
    }
    this.light(this.cameras.main.midPoint.x, this.cameras.main.midPoint.y);
    if (this.game.loop.frame % 6 === 0) this.hud();
  }
}
const game = new Phaser.Game({
  type: Phaser.CANVAS,
  scene: Camp,
  parent: "world",
  pixelArt: true,
  roundPixels: true,
  backgroundColor: "#263f32",
  audio: { noAudio: true },
  scale: {
    mode: Phaser.Scale.NONE,
    zoom: 3,
    width: Math.ceil(innerWidth / 3),
    height: Math.ceil(innerHeight / 3),
  },
});
export { game };
