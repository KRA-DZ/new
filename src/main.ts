import Phaser from "phaser";
import "./style.css";
import { load, paint, canvas, poses } from "./art";
import {
  ground,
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
} from "./world";
import { ForestAudio } from "./audio";
type Pic = Phaser.GameObjects.Image;
type Player = Spot & {
  id: number;
  pic: Pic;
  tool: Pic;
  shadow: Pic;
  stack: Pic[];
  hp: number;
  ifr: number;
  cd: number;
  angle: number;
  flip: boolean;
  wood: number;
  gear: number;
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
  guard?: Spot;
  phase: number;
};
type Worker = Spot & {
  pic: Pic;
  shadow: Pic;
  job: number;
  cd: number;
  cargo: Pic;
  target?: Tree;
  load: number;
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
  market = stations[3];
const projects: Record<
  string,
  { name: string; action: string; wood: number; gold: number; scale: number }
> = {
  house: { name: "Штаб", action: "штаб", wood: 12, gold: 5, scale: 2.35 },
  mill: {
    name: "Лесопилка",
    action: "лесопилку",
    wood: 15,
    gold: 10,
    scale: 2.35,
  },
  shop: {
    name: "Торговая лавка",
    action: "торговую лавку",
    wood: 9,
    gold: 5,
    scale: 1.7,
  },
  walls: { name: "Частокол", action: "частокол", wood: 12, gold: 8, scale: 1 },
};
const clamp = Phaser.Math.Clamp;
const dayLength = 120,
  nightStart = 78;
function walk(a: Spot, b: Spot, v: number) {
  const k = Math.min(1, v / Math.max(0.01, dist(a, b)));
  a.x += (b.x - a.x) * k;
  a.y += (b.y - a.y) * k;
}
class Camp extends Phaser.Scene {
  soundFX = new ForestAudio();
  players: Player[] = [];
  enemies: Enemy[] = [];
  workers: Worker[] = [];
  trees: Tree[] = [];
  scenery: Pic[] = [];
  occluders: Pic[] = [];
  visibleCenter = { x: 9999, y: 9999 };
  // Only nearby scenery belongs on the depth-sorted display list.
  stream(x: number, y: number) {
    if (
      Math.abs(x - this.visibleCenter.x) < 36 &&
      Math.abs(y - this.visibleCenter.y) < 36
    )
      return;
    this.visibleCenter = { x, y };
    for (const pic of this.scenery) {
      const nearby =
        Math.abs(pic.x - x) < this.scale.width / 2 + 122 &&
        Math.abs(pic.y - y) < this.scale.height / 2 + 157;
      if (!nearby && pic.displayList) pic.removeFromDisplayList();
      else if (nearby && !pic.displayList) pic.addToDisplayList();
    }
  }
  walls: Pic[] = [];
  logs: Pic[] = [];
  output: Pic[] = [];
  saw!: Pic;
  hazards: {
    x: number;
    y: number;
    life: number;
    sigil: Phaser.GameObjects.Arc;
  }[] = [];
  warning!: Phaser.GameObjects.Graphics;
  drift = 0;
  buyer!: Worker;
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
  buildings: Record<string, number> = { house: 0, mill: 0, shop: 0, walls: 0 };
  plots = new Map<string, { building: Pic; detail: Pic }>();
  capacity = 18;
  room?: Room;
  bunkerLoot = false;
  cityLoot: { spot: Spot; pic: Pic; opened: boolean }[] = [];
  obstacles: { x: number; y: number; half: number; depth: number }[] = [];
  returnPoint: Spot = { x: 0, y: 0 };
  health = 0;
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
    ground(this);
    const map = populate(this);
    this.trees = map.trees;
    this.obstacles = map.obstacles;
    interiors(this);
    for (const plot of stations)
      if (projects[plot.key]) {
        const building = map.put(plot.x, plot.y, "plot");
        const detail = this.pic(plot.x, plot.y - 16, "trim2")
          .setDepth(plot.y + 0.1)
          .setVisible(false);
        this.plots.set(plot.key, { building, detail });
      }
    for (const [index, spot] of caches.entries()) {
      this.cityLoot.push({
        spot,
        pic: map.put(spot.x, spot.y, "loot", 1.3),
        opened: false,
      });
      for (let i = 0; i < 3 + index; i++) {
        const angle = i * 2.4;
        this.spawn(
          spot.x + Math.cos(angle) * 45,
          spot.y + Math.sin(angle) * 29,
          "dead",
          -1,
          false,
          spot,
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
    this.buyer = this.worker(3, 100, 86);
    for (let i = 0; i < 5; i++)
      this.logs.push(this.pic(67, -25 - i * 5, "log"));
    for (const x of [-1, 1])
      for (let i = 0; i < 4; i++) {
        this.walls.push(map.put(x * (40 + i * 16), -70, "stakes", 0.65));
        this.walls.push(map.put(x * (32 + i * 16), 90, "stakes", 0.65));
      }
    this.scenery = this.children.list.filter(
      (obj) =>
        obj instanceof Phaser.GameObjects.Image &&
        obj.texture.key !== "land" &&
        !this.enemies.some((e) => obj === e.pic || obj === e.shadow) &&
        obj !== this.buyer.pic &&
        obj !== this.buyer.shadow,
    ) as Pic[];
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
    this.cameras.main.setBounds(-750, -600, 1500, 1200).setRoundPixels(true);
    window.addEventListener("resize", () =>
      this.scale.resize(Math.ceil(innerWidth / 3), Math.ceil(innerHeight / 3)),
    );
    this.scale.on("resize", () => this.resize());
    this.resize();
    this.setupHUD();
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (this.page) return;
      this.soundFX.unlock();
      this.goal = this.cameras.main.getWorldPoint(p.x, p.y);
    });

    window.addEventListener("keydown", (e) => {
      this.soundFX.unlock();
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
    });
  }
  worker(job: number, x: number, y: number): Worker {
    return {
      job,
      x,
      y,
      cargo: this.pic(x, y, "log").setVisible(false),
      pic: this.pic(x, y, "npc0idle0"),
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
  ) {
    const hp = boss >= 0 ? 15 : 3 + Math.min(5, this.day - 1);
    const pic = this.pic(x, y, key + 0);
    if (stalker || boss >= 0) pic.setScale(1.5);
    this.enemies.push({
      x,
      y,
      key,
      pic,
      hp,
      max: hp,
      stalker,
      guard,
      phase: x + y,
      boss,
      ability: 2,
      cd: 0,
      shadow: this.pic(x, y, "shade").setScale(0.6),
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
    $("stock").innerHTML = ["log", "plank", "coin"]
      .map(
        (k, i) =>
          '<div title="' +
          ["Брёвна в мешках", "Доски", "Золото"][i] +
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
    $("quest").onclick = () => this.menu("map");
    $("pause").onclick = () => this.menu("pause");
    $("audio").onclick = () => {
      this.soundFX.toggle();
      this.speaker();
    };
    this.speaker();
    $("hud").hidden = false;
  }
  speaker() {
    $("audio").innerHTML =
      '<svg viewBox="0 0 16 16"><path d="M1 5h3l5-4v14l-5-4H1z"/><path fill="none" stroke="#ffdf9a" stroke-width="1.6" d="' +
      (this.soundFX.enabled
        ? "M11 5q3 3 0 6M13 2q5 6 0 12"
        : "M11 5l5 6m-5 0 5-6") +
      '"/></svg>';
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
    if (k === "KeyM") $("audio").click();
    if (k === "Escape") this.menu("pause");
    if (k === "KeyP" && this.players.length === 1) {
      this.spawnPlayer(1);
      this.players[1].x = this.players[0].x + 18;
      this.players[1].y = this.players[0].y;
      this.say("Игрок 2 в лагере • стрелки / K / L");
    }
    if (/^Digit[1-5]$/.test(k)) this.select(Number(k[5]) - 1);
    if (k === "KeyE" || k === "KeyL")
      this.interact(this.players[k === "KeyE" ? 0 : 1]);
  }
  menu(page: string) {
    this.page = page;
    $("shade").hidden = !page;
    this.goal = undefined;
    if (!page) return;
    const dialog = $("dialog");
    dialog.innerHTML =
      "<h1>" +
      (
        {
          pause: "Emberwood",
          map: "Окрестности лагеря",
          build: "Мастерская лагеря",
          lost: "Огонь погас",
          win: "Победа над хранителями",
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
      btn("Начать заново", "↻", () => location.reload());
      return;
    }
    if (page === "win")
      text(
        "Три хранителя побеждены. Можно остаться и продолжить развивать лагерь.",
      );
    if (page === "pause") {
      text(
        "WASD • Движение &nbsp; Space • Рубка и бой<br>E • Взаимодействие &nbsp; 1–5 • Инструменты<br>Щелчок по земле — идти, по дереву — рубить.<br>Удерживайте Shift, чтобы бежать.",
      );
      text(
        "Подбрасывайте дрова до сумерек. Тепло лечит, а свет отпугивает Преследователя. Победите трёх хранителей леса.",
      );
      if (this.players.length === 1)
        btn("Добавить второго игрока", "P", () => {
          this.menu("");
          this.press("KeyP");
        });
      else text("Игрок 2 • Стрелки, K — рубка и бой, L — действие");
      btn("Мастерская", "4", () => this.menu("build"));
      btn("Карта мира", "5", () => this.menu("map"));
    }
    if (page === "map") {
      const c = canvas(390, 258);
      dialog.append(c.canvas);
      c.drawImage(
        this.textures.get("land").getSourceImage() as HTMLCanvasElement,
        0,
        0,
        390,
        258,
      );
      c.font = '16px "Pixelify Sans"';
      c.textAlign = "center";
      const dot = (a: Spot, name: string, color: string) => {
        let x = 195 + a.x * 0.26,
          y = 129 + a.y * 0.215;
        c.fillStyle = "#281e2a";
        c.fillRect(x - 5, y - 5, 10, 10);
        c.fillStyle = color;
        c.fillRect(x - 3, y - 3, 6, 6);
        c.lineWidth = 3;
        c.strokeStyle = "#241923";
        c.strokeText(name, x, y + 21);
        c.fillStyle = "white";
        c.fillText(name, x, y + 21);
      };
      lairs.forEach((l, i) =>
        dot(l, this.slain.has(i) ? "Побеждён" : l.title, "#f34c43"),
      );
      dot(fire, "Лагерь", "#ffb438");
      dot({ x: 0, y: 300 }, "Разрушенный город", "#c68638");
      this.players.forEach((p) =>
        dot(this.room ? this.returnPoint : p, "", "#ffffff"),
      );
      text(
        "Победите хранителей • " +
          this.slain.size +
          " / 3<br>Запад — Янтарный лес<br>Север — Глухие сосны<br>Восток — Ивовая река и Пепельные руины<br>Юг — Разрушенный город",
      );
    }
    if (page === "build") {
      text(
        this.coins +
          " золота &nbsp; • &nbsp; " +
          this.boards +
          " досок &nbsp; • &nbsp; " +
          this.storage +
          " брёвен в запасе",
      );
      const p = this.players.find((p) => p.hp > 0)!;
      for (const [key, project] of Object.entries(projects)) {
        const level = this.buildings[key],
          { wood, gold, boards } = this.projectCost(key);
        const nearby = dist(p, stations.find((a) => a.key === key)!) < 48;
        btn(
          project.name + " • Ур. " + level,
          level === 3
            ? "Готово"
            : level === 0 && !nearby
              ? "Участок"
              : this.costLabel(key),
          () => {
            this.upgrade(key, p);
            this.menu("build");
          },
          !!this.room ||
            level >= 3 ||
            (!level && !nearby) ||
            this.coins < gold ||
            this.boards < boards ||
            p.wood + this.storage < wood,
        );
      }
      const hearth = this.levels[2],
        hearthCost = 8 + hearth * 5;
      btn(
        "Костёр • Ур. " + hearth,
        hearth === 3 ? "Готово" : hearthCost + " золота / 2 доски",
        () => {
          this.coins -= hearthCost;
          this.boards -= 2;
          this.levels[2]++;
          this.menu("build");
        },
        !!this.room ||
          hearth >= 3 ||
          this.coins < hearthCost ||
          this.boards < 2,
      );
      const staff = [
        { name: "Лесоруб", price: 15, ready: this.buildings.house >= 1 },
        {
          name: "Грузчик и торговец",
          price: 20,
          ready: this.buildings.mill >= 2 && this.buildings.shop >= 2,
        },
        {
          name: "Строитель",
          price: 25,
          ready: this.buildings.house >= 2 && this.buildings.walls >= 1,
        },
      ];
      staff.forEach(({ name, price, ready }, i) => {
        btn(
          name,
          this.levels[4 + i] ? "Нанят" : ready ? price + " золота" : "Закрыто",
          () => {
            this.coins -= price;
            this.levels[4 + i] = 1;
            this.workers.push(this.worker(i, -105, -19));
            this.menu("build");
          },
          !ready || !!this.levels[4 + i] || this.coins < price || !!this.room,
        );
      });
      text(
        "Штаб I открывает найм лесоруба. Лесопилка и лавка II открывают грузчика. Штаб II и частокол I открывают строителя.",
      );
    }
    btn("Вернуться в игру", "Esc", () => this.menu(""));
  }
  refreshCamp() {
    for (const [key, { building, detail }] of this.plots) {
      const level = this.buildings[key];
      building
        .setTexture(level && key !== "walls" ? key : "plot")
        .setScale(level && key !== "walls" ? projects[key].scale : 1);
      const detailY = key === "shop" ? 30 : 53;
      detail
        .setTexture(level === 3 ? "trim3" : "trim2")
        .setY(building.y - detailY)
        .setVisible(level >= 2 && key !== "walls");
    }
    this.saw.setVisible(!!this.buildings.mill);
    for (const pic of [this.buyer.pic, this.buyer.shadow])
      pic.setVisible(!!this.buildings.shop);
  }
  repair() {
    this.health = 5 + this.buildings.walls * 4;
    this.walls.forEach((w) =>
      w
        .setTexture(this.buildings.walls >= 2 ? "reinforced" : "wall")
        .setScale(this.buildings.walls === 3 ? 1.2 : 1)
        .clearTint(),
    );
  }
  projectCost(key: string) {
    const l = this.buildings[key],
      p = projects[key];
    return {
      wood: l ? 0 : p.wood,
      gold: l ? 8 * l + 6 : p.gold,
      boards: l ? 4 * l : 0,
    };
  }
  costLabel(key: string) {
    const { wood, gold, boards } = this.projectCost(key);
    return [
      wood && wood + " брёвен",
      boards && boards + " досок",
      gold + " золота",
    ]
      .filter(Boolean)
      .join(" / ");
  }
  upgrade(key: string, p: Player) {
    const l = this.buildings[key];
    if (l >= 3) return;
    const { wood, gold, boards } = this.projectCost(key);
    if (
      this.coins < gold ||
      this.boards < boards ||
      p.wood + this.storage < wood
    ) {
      return this.say("Не хватает ресурсов • " + this.costLabel(key));
    }
    const carried = Math.min(p.wood, wood);
    p.wood -= carried;
    this.storage -= wood - carried;
    this.coins -= gold;
    this.boards -= boards;
    this.buildings[key]++;
    if (key === "walls") this.repair();
    this.refreshCamp();
    this.say(projects[key].name + " • Ур. " + this.buildings[key]);
    this.soundFX.tone(300, 850, 0.24);
  }
  transition(room: Room | undefined, origin: Spot) {
    this.room = room;
    this.goal = undefined;
    this.returnPoint = { x: origin.x, y: origin.y };
    this.players.forEach((p, i) => {
      p.x = (room ? rooms[room].x : origin.x) + i * 19;
      p.y = room ? 35 : origin.y + 26;
      p.ifr = 1.5;
    });
    this.cameras.main.setBackgroundColor(room ? "#17131d" : "#263f32");
    if (room) this.cameras.main.removeBounds().centerOn(rooms[room].x, 0);
    else this.cameras.main.setBounds(-750, -600, 1500, 1200);
    this.cameras.main.fadeIn(180, 23, 19, 29);
    this.veil.setVisible(false);
    this.warning.clear();
    this.hud();
  }
  interiorProp(p: Player) {
    return this.room && rooms[this.room].props.find((a) => dist(a, p) < 29);
  }
  useInterior(p: Player) {
    const prop = this.interiorProp(p);
    if (!prop) return;
    switch (prop.key) {
      case "exitDoor":
        this.transition(undefined, this.returnPoint);
        break;
      case "bed":
        if (!this.fuel) return this.say("Сначала разожгите костёр");
        this.fuel = Math.max(0, this.fuel - 12);
        this.clock = dayLength;
        this.nightfall(0);
        break;
      case "chest":
        if (this.capacity >= 36)
          return this.say("Мешок уже расширен до предела");
        if (this.boards < 4)
          return this.say("Для расширения мешка нужны 4 доски");
        this.boards -= 4;
        this.capacity += 6;
        this.say("Вместимость мешка • " + this.capacity + " брёвен");
        break;
      case "rack":
        if (this.levels[0] >= 3) return this.say("Оружие улучшено до предела");
        if (this.coins < 8 || this.boards < 3)
          return this.say("Нужно 8 золота и 3 доски");
        this.coins -= 8;
        this.boards -= 3;
        this.levels[0]++;
        this.say("Урон топора и меча увеличен");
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
  say(s: string) {
    this.alert = 2.2;
    $("notice").textContent = s;
  }
  nearest(p: Player) {
    return stations.find((a) => dist(a, p) < (a === fire ? 32 : 48));
  }
  interact(p?: Player) {
    if (!p || p.hp <= 0) return;
    if (this.room) return this.useInterior(p);
    if (dist(p, crypt) < 27) return this.transition("crypt", crypt);
    const cache = this.cityLoot.find((c) => dist(c.spot, p) < 24);
    if (cache) {
      if (cache.opened) return this.say("Ящик пуст");
      if (this.enemies.some((e) => e.guard === cache.spot))
        return this.say("Сначала одолейте охрану");
      cache.opened = true;
      cache.pic.setAlpha(0.48);
      this.coins += 16;
      this.boards += 5;
      this.say("Редкая добыча • 16 золота и 5 досок");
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
      this.queue += n;
      p.wood = 0;
      this.storage = 0;
      this.say("В очереди на распил • " + n + " брёвен");
    } else if (a === market) {
      if (!this.boards) return this.say("Сначала напилите досок");
      if (this.buyer.cd > 0) return this.say("Покупатель скоро вернётся");
      this.sell(p);
    } else if (a.key === "walls") {
      if (this.health >= 5 + this.buildings.walls * 4)
        return this.say("Частокол цел • улучшения в мастерской (4)");
      if (!this.boards) return this.say("Для ремонта нужна доска");
      this.boards--;
      this.repair();
    } else this.transition("house", a);
    this.soundFX.tone(270, 540);
  }
  sell(p: Player) {
    const n = this.boards;
    this.boards = 0;
    this.coins += n * 4;
    this.sold += n;
    this.buyer.cd = 11;
    this.say("Продано досок • " + n + " · +" + n * 4 + " золота");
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
            x: () => p.x,
            y: () => p.y - 12,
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
    t.hp -= p ? 1 + this.levels[0] : 1;
    this.burst(t, t.kind === 1 ? 0xffbe24 : 0x98df52);
    if (p) {
      this.soundFX.tone(180, 45, 0.18, 0.19, 0, "triangle");
      this.freeze = 0.046;
    }
    this.tweens.add({ targets: t.pic, angle: 4, duration: 56, yoyo: true });
    if (t.hp > 0) return;
    t.respawn = this.elapsed + 64;
    t.pic.setTexture("stump");
    if (p) {
      this.storage += Math.max(0, p.wood + 3 - this.capacity);
      p.wood = Math.min(this.capacity, p.wood + 3);
      this.chopped++;
      this.goal = undefined;
      this.soundFX.tone(120, 26, 0.42, 0.18);
    } else this.storage += 3;
  }
  action(p: Player) {
    if (p.cd > 0 || this.room) return;
    const e = this.enemies
      .filter((e) => dist(e, p) < (p.gear === 1 ? 46 : 34))
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    const t = this.trees
      .filter((t) => t.hp > 0 && Math.abs(t.x - p.x) < 34 && dist(t, p) < 34)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    let target = e || t;
    if (target) {
      p.flip = target.x < p.x;
      p.angle = Math.atan2(target.y - p.y, target.x - p.x);
    }
    p.cd = 0.39;
    if (e) {
      if (e.stalker) {
        this.say("Достаньте факел • 3");
        return;
      }
      e.hp -= (p.gear === 1 ? 3 : 1) + this.levels[0];
      this.soundFX.tone(220, 32, 0.21, 0.18, 0, "triangle");
      this.burst(e, 0xff5d39);
      this.freeze = 0.035;
      walk(e, p, -7);
      if (e.boss >= 0)
        this.say(lairs[e.boss].title + " • " + Math.max(0, e.hp) + " ОЗ");
      if (e.hp <= 0) {
        this.coins += e.boss >= 0 ? 45 : 3;
        this.kill(e);
        if (e.boss >= 0) {
          this.slain.add(e.boss);
          this.say("Печать получена • +45 золота");
          if (this.slain.size === 3) this.menu("win");
        }
      }
    } else if (t) {
      if (p.wood >= this.capacity) {
        this.goal = undefined;
        return this.say(
          "Мешок полон • отнесите брёвна на стройку или лесопилку",
        );
      }
      p.gear = 0;
      this.chop(t, p);
    } else this.soundFX.tone(250, 70, 0.14, 0.025);
  }
  kill(e: Enemy) {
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
    const moving = !!(x || y);
    if (moving) {
      let len = Math.hypot(x, y),
        step = dt * (is("ShiftLeft") ? 120 : 78);
      p.angle = Math.atan2(y, x);
      if (x) p.flip = x < 0;
      const valid = (x: number, y: number) =>
        this.room
          ? Math.abs(x - rooms[this.room].x) < 82 && y > -40 && y < 59
          : Math.abs(x) < 650 &&
            Math.abs(y) < 490 &&
            !wet(x, y) &&
            !this.obstacles.some(
              (a) => Math.abs(a.x - x) < a.half && y < a.y && y > a.y - a.depth,
            ) &&
            !stations.some(
              (a) =>
                (a === fire ||
                  (this.buildings[a.key] > 0 && a.key !== "walls")) &&
                Math.abs(a.x - x) <
                  (a === fire ? 15 : a === market ? 30 : 42) &&
                y < a.y &&
                y > a.y - (a === fire ? 12 : 32),
            ) &&
            !this.trees.some(
              (t) => t.hp > 0 && Math.abs(t.x - x) < 7 && Math.abs(t.y - y) < 5,
            ) &&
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
    const swing = p.cd > 0 ? Math.sin((p.cd / 0.39) * Math.PI) : 0;
    p.tool
      .setTexture(tools[p.gear])
      .setPosition(p.x + side * (12 + swing * 5), p.y - 7 + swing * 3)
      .setOrigin(0.4, 0.8)
      .setAngle(side * (0 + 89 * swing))
      .setFlipX(p.flip)
      .setDepth(p.y + 0.1);
    p.stack.forEach((s, i) =>
      s
        .setPosition(p.x - side * 9, p.y - 4 - i * 5)
        .setDepth(p.y + 0.2)
        .setVisible(i < Math.ceil(p.wood / 3)),
    );
  }
  work(w: Worker, dt: number) {
    w.cd -= dt;
    let target: Spot = w,
      pose: keyof typeof poses = "idle";
    if (w.job === 3) {
      target = w.cd > 4 ? { x: 202, y: 78 } : { x: 100, y: 86 };
    }
    if (w.job === 0) {
      if (!w.target || w.target.hp <= 0) {
        w.target = this.trees
          .filter((t) => t.hp > 0 && !wet(t.x, t.y) && t.x < 180 && t.y < 240)
          .sort((a, b) => dist(a, mill) - dist(b, mill))[0];
      }
      if (w.target) {
        target = { x: w.target.x - 12, y: w.target.y };
        if (dist(w, target) < 2) {
          pose = "axe";
          if (w.cd <= 0) {
            this.chop(w.target);
            w.cd = 1.45;
          }
        }
      }
    }
    if (w.job === 1) {
      target = w.load || !this.boards ? { x: 90, y: -14 } : { x: 99, y: 82 };
      if (!w.load && this.storage && !this.boards) {
        target = this.workers.find((a) => a.job === 0) ?? stations[0];
        if (dist(w, target) < 6) {
          w.load = this.storage;
          this.storage = 0;
        }
      } else if (dist(w, target) < 4) {
        if (w.load) {
          this.queue += w.load;
          w.load = 0;
        } else if (this.boards && this.buyer.cd <= 0)
          this.sell(this.players.find((p) => p.hp > 0)!);
      }
    }
    if (w.job === 2) {
      target = { x: -43, y: 84 };
      if (
        dist(w, target) < 3 &&
        this.boards &&
        this.health < 5 + this.buildings.walls * 4
      ) {
        pose = "hamering";
        if (w.cd <= 0) {
          this.boards--;
          this.repair();
          w.cd = 4;
        }
      }
    }
    if (dist(w, target) > 1) {
      pose = w.load ? "carry" : "run";
      w.pic.setFlipX(target.x < w.x);
      walk(w, target, dt * 38);
    } else w.pic.setFlipX(false);
    w.pic
      .setTexture(
        "npc" +
          (w.job % 2) +
          pose +
          (Math.floor(this.elapsed * 10) % poses[pose]),
      )
      .setPosition(w.x, w.y + 25)
      .setDepth(w.y);
    w.cargo
      .setVisible(w.load > 0)
      .setPosition(w.x, w.y - 15)
      .setDepth(w.y + 0.1);
    w.shadow.setPosition(w.x, w.y + 3).setDepth(-1210);
  }
  radius() {
    return this.fuel > 0 ? 32 + 0.84 * this.fuel + this.levels[2] * 22 : 0;
  }
  enemy(e: Enemy, dt: number) {
    let p = this.players
      .filter((p) => p.hp > 0)
      .sort((a, b) => dist(a, e) - dist(b, e))[0];
    if (!p) return;
    let d = dist(e, p);
    e.cd -= dt;
    const boss = e.boss >= 0;
    if (e.guard && (d > 105 || dist(p, e.guard) > 133)) {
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
    else if (
      e.stalker &&
      ((this.fuel > 0 && dist(e, fire) < this.radius() + 12) ||
        (p.gear === 2 && d < 80))
    )
      walk(
        e,
        this.fuel > 0 && dist(e, fire) < this.radius() + 12 ? fire : p,
        -dt * 74,
      );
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
      let speed = boss
        ? 29 + e.boss * 4
        : e.stalker
          ? 64
          : 24 + Math.min(17, this.day * 2);
      if (!boss && !e.stalker && dist(e, fire) < this.radius()) speed *= 0.48;
      if (!boss && !e.stalker && dist(e, fire) < this.radius() * 0.48) {
        walk(e, fire, -dt * 50);
        speed = 0;
      }
      if (e.key === "dead" && boss && e.cd < 0.35) speed *= 2;
      if (d > 15) walk(e, p, speed * dt);
      if (
        !boss &&
        !e.stalker &&
        this.health > 0 &&
        dist(e, fire) < 122 &&
        e.cd <= 0
      ) {
        this.health--;
        e.hp -= 3;
        e.cd = 1.4;
        this.burst(e, 0xffd041);
        if (!this.health) this.walls.forEach((w) => w.setTint(0x80766e));
        if (e.hp <= 0) {
          this.kill(e);
          return;
        }
      }
      if (d < 20 && e.cd <= 0 && p.ifr <= 0) {
        this.damage(p, e.stalker ? 2 : 1);
        e.cd = 1;
      }
    }
    e.pic
      .setTexture(
        e.key + (Math.floor(this.elapsed * 9) % (e.key === "dead" ? 8 : 6)),
      )
      .setPosition(e.x, e.y)
      .setFlipX(p.x < e.x)
      .setDepth(e.y);
    if (e.stalker)
      e.pic.setTexture("hunter" + (Math.floor(this.elapsed * 9) % 6));
    e.shadow.setPosition(e.x, e.y + 5).setDepth(-1250);
  }
  damage(p: Player, amount: number) {
    if (p.ifr > 0 || p.hp <= 0) return;
    p.hp -= amount;
    p.ifr = 1.5;
    this.cameras.main.shake(120, 0.005);
    this.soundFX.tone(138, 22, 0.35, 0.17, 0, "sawtooth");
    if (p.hp <= 0) {
      p.pic.setAlpha(0.2);
      p.tool.setVisible(false);
      p.stack.forEach((s) => s.setVisible(false));
      if (this.players.every((p) => p.hp <= 0)) this.menu("lost");
    }
  }
  nightfall(dt: number) {
    this.clock += dt;
    if (this.clock >= dayLength) {
      this.day++;
      this.clock = 0;
      this.night = false;
      for (const e of [...this.enemies])
        if (e.boss < 0 && !e.guard) this.kill(e);
      this.say("Рассвет • пережито ночей — " + (this.day - 1) + "");
      const survivor = this.players.find((p) => p.hp > 0)!;
      this.players.forEach((p) => {
        if (p.hp <= 0) {
          p.x = survivor.x;
          p.y = survivor.y;
          p.tool.setVisible(true);
        }
        p.hp = 5;
      });
    }
    if (this.clock >= nightStart && !this.night) {
      this.night = true;
      this.say("Наступила ночь • держитесь света");
      this.raid = 0;
      const p = this.players[0];
      this.spawn(p.x - 170, p.y - 128, "bones", -1, true);
      this.soundFX.tone(180, 32, 2, 0.19, 0, "triangle");
    }
    if (this.night) {
      this.raid -= dt;
      if (this.raid <= 0) {
        this.raid = Math.max(4, 9 - this.day * 0.4);
        const p = this.players.find((p) => p.hp > 0)!;
        for (let i = 0; i < Math.min(4, 1 + Math.floor(this.day / 2)); i++) {
          let a = Math.random() * 6.28;
          this.spawn(
            p.x + Math.cos(a) * 178,
            p.y + Math.sin(a) * 178,
            ["dead", "orc", "bones"][Math.floor(Math.random() * 3)],
          );
        }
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
      if (!r) return;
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
    for (const p of this.players)
      if (p.hp > 0) {
        reveal(p, 148, 0.9, p.angle);
        reveal(p, p.gear === 2 ? 83 : 40, 0.82);
      }
    for (const e of this.enemies)
      if (e.stalker) {
        c.fillStyle = "#ff3039";
        c.globalCompositeOperation = "source-over";
        for (let j of [-3, 3])
          c.fillRect(
            Math.round(e.x - x + w / 2 + j),
            Math.round(e.y - y + h / 2 - 32),
            2,
            2,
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
    const p = this.players[0],
      txt = (id: string, v: string | number) => {
        if ($(id).textContent !== String(v)) $(id).textContent = String(v);
      };
    const area = this.room ? rooms[this.room].name : region(p.x, p.y);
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
    const prop = this.interiorProp(p);
    const cache = this.cityLoot.find((c) => dist(c.spot, p) < 24);
    let prompt = "";
    if (this.room) {
      if (prop) prompt = "E • " + prop.action;
    } else if (cache) {
      if (!cache.opened) prompt = "E • Обыскать ящик";
    } else if (dist(p, crypt) < 27) prompt = "E • Спуститься в бункер";
    else if (station === fire)
      prompt = "E • Подкинуть дрова • " + Math.ceil(this.fuel) + "%";
    else if (station && projects[station.key] && !this.buildings[station.key]) {
      prompt =
        "E • Построить " +
        projects[station.key].action +
        ": " +
        this.costLabel(station.key);
    } else if (station === mill)
      prompt = "E • Загрузить лесопилку • " + this.queue + " в очереди";
    else if (station === market)
      prompt = "E • Продать доски • 4 золота за штуку";
    else if (station?.key === "house") prompt = "E • Войти в штаб";
    else if (station?.key === "walls") prompt = "E • Починить частокол";
    else if (this.trees.some((t) => t.hp > 0 && dist(t, p) < 34))
      prompt = "Space • Рубить дерево";
    txt("tip", prompt);
    txt(
      "goal",
      this.night
        ? "Пережить ночь"
        : this.sold
          ? "Хранители леса"
          : "Развитие лагеря",
    );
    txt(
      "task",
      this.night
        ? "Поддерживайте огонь"
        : !this.buildings.mill
          ? "Лесопилка • 15 брёвен"
          : !this.buildings.shop
            ? "Торговая лавка • 9 брёвен"
            : this.sold
              ? "Печати • " + this.slain.size + " / 3"
              : this.boards
                ? "E • Продать доски"
                : this.queue
                  ? "Брёвен в очереди • " + this.queue
                  : "E • Загрузить лесопилку",
    );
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
    if (!this.room) this.nightfall(dt);
    for (const p of this.players) if (p.hp > 0) this.move(p, dt);
    const alive = this.players.filter((p) => p.hp > 0);
    const x = Math.round(Phaser.Math.Average(alive.map((p) => p.x))),
      y = Math.round(Phaser.Math.Average(alive.map((p) => p.y)));
    this.stream(x, y);
    if (this.room) {
      this.cameras.main.centerOn(
        clamp(x, rooms[this.room].x - 80, rooms[this.room].x + 80),
        clamp(y, -40, 48),
      );
      this.marker.setPosition(this.players[0].x, this.players[0].y - 21);
      this.hud();
      return;
    }
    this.cameras.main.centerOn(x, y);
    const actors: Spot[] = [...alive, ...this.enemies, ...this.workers];
    for (const t of this.trees) {
      if (t.hp <= 0 && t.respawn < this.elapsed) {
        t.hp = 3;
        t.pic.setTexture("tree" + t.kind);
      }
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
    for (const a of this.occluders)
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
    if (this.buildings.shop) this.work(this.buyer, dt);
    for (let w of this.workers) this.work(w, dt);
    this.warning.clear();
    for (let e of [...this.enemies]) this.enemy(e, dt);
    this.hazards = this.hazards.filter((h) => {
      h.life -= dt;
      if (h.life > 0) return true;
      h.sigil.destroy();
      this.burst(h, 0xff5030);
      for (const p of alive) if (dist(p, h) < 31) this.damage(p, 2);
      return false;
    });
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
    if (this.queue) {
      this.progress +=
        (dt * (1 + Math.max(0, this.buildings.mill - 1) * 0.65)) / 2;
      if (this.progress >= 1) {
        this.progress = 0;
        this.boards += 2;
        this.queue--;
        this.soundFX.tone(320, 130, 0.18, 0.04);
      }
    }
    this.saw.rotation += dt * (this.queue ? 9 : 0.24);
    this.logs.forEach((a, i) => a.setVisible(i < this.queue).setDepth(-20 + i));
    this.output.forEach((a, i) => a.setVisible(i * 2 < this.boards));
    this.belt
      .setDepth(-19)
      .setVisible(this.queue > 0)
      .setPosition(76 + this.progress * 48, -30)
      .setTexture(this.progress > 0.5 ? "plank" : "log");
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
