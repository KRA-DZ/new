import type { Camp } from "./main";
import { locations, stations, rooms } from "./world";
import { checkpointKey, raidPlan, contract } from "./expedition";
// Only gameplay values belong in the checkpoint, never Phaser objects or timers.
export function dawnState(scene: Camp) {
  return {
    version: 1,
    camp: {
      day: scene.day,
      fuel: scene.fuel,
      coins: scene.coins,
      boards: scene.boards,
      storage: scene.storage,
      queue: scene.queue,
      progress: scene.progress,
      counter: scene.counter,
      buildings: scene.buildings,
      contributions: scene.contributions,
      levels: scene.levels,
      scrap: scene.scrap,
      tools: scene.tools,
      parts: scene.parts,
      sold: scene.sold,
      chopped: scene.chopped,
      deliverToShop: scene.deliverToShop,
      reserves: scene.reserves,
      report: scene.report,
      powered: scene.powered,
      power: scene.power,
      charge: scene.charge,
      ferryBuilt: scene.ferryBuilt,
      moduleCarrier: scene.moduleCarrier,
      storedAtGarage: scene.storedAtGarage,
      bunkerLoot: scene.bunkerLoot,
      victory: scene.victory,
      lastPatrol: scene.lastPatrol,
      waypoint: scene.waypoint,
    },
    route: {
      id: scene.location.id,
      room: scene.room,
      history: scene.history,
      returnPoint: scene.returnPoint,
    },
    team: scene.players.map(({ gear, wood, equipment, x, y }) => ({
      x,
      y,
      gear,
      wood,
      equipment,
    })),
    workers: scene.workers.map(({ job, load, product }) => ({
      job,
      load,
      product,
    })),
    sections: scene.fence.sections.map((s) => s.hp),
    slain: [...scene.slain],
    cleared: [...scene.cleared],
    visited: [...scene.visited],
    floors: [...scene.lootedFloors],
    locks: [...scene.floorGates]
      .filter(([, p]) => !p.visible)
      .map(([id]) => id),
    loot: scene.cityLoot.map((c) => c.opened),
    ore: scene.ore.map((n) => n.hp),
    fallen: [...scene.regrowing].map((t) => [
      scene.trees.indexOf(t),
      t.respawn - scene.elapsed,
    ]),
    guards: scene.enemies
      .filter((e) => !!e.guard)
      .map(({ x, y, key, floor, guard, hp }) => ({
        x,
        y,
        key,
        floor,
        guard,
        hp,
      })),
  };
}
export function hasSave() {
  try {
    return !!localStorage.getItem(checkpointKey);
  } catch {
    return false;
  }
}
export function saveDawn(scene: Camp) {
  try {
    localStorage.setItem(checkpointKey, JSON.stringify(dawnState(scene)));
  } catch {
    scene.say("Браузер не смог сохранить рассвет");
  }
}
export function restart(scene: Camp) {
  try {
    localStorage.removeItem(checkpointKey);
  } catch {
    scene.say("Нет доступа к сохранению");
    return;
  }
  location.reload();
}
export function loadDawn(scene: Camp) {
  let data: ReturnType<typeof dawnState>;
  try {
    const json = localStorage.getItem(checkpointKey);
    if (!json) return;
    data = JSON.parse(json);
    if (
      data.version !== 1 ||
      !data.camp?.day ||
      !locations[data.route.id] ||
      (data.route.room && !rooms[data.route.room]) ||
      data.team.some((a) => !Number.isFinite(a.x) || !Number.isFinite(a.y)) ||
      ![1, 2].includes(data.team.length) ||
      data.sections.length !== scene.fence.sections.length ||
      data.loot.length !== scene.cityLoot.length ||
      data.locks.some((id) => !rooms[id]?.walls) ||
      data.guards.some((g) => !scene.textures.exists(g.key + 0)) ||
      data.fallen.some(([index]) => !scene.trees[index])
    )
      throw Error("version");
  } catch {
    scene.say("Не удалось прочитать сохранение");
    return;
  }
  // Whitelist the scalar fields to keep storage separate from scene internals.
  for (const key of Object.keys(
    dawnState(scene).camp,
  ) as (keyof typeof data.camp)[]) {
    if (Object.hasOwn(data.camp, key))
      Object.assign(scene, { [key]: data.camp[key] });
  }
  scene.order = contract(scene.day);
  scene.siege = raidPlan(scene.day);
  scene.slain = new Set(data.slain);
  scene.cleared = new Set(data.cleared);
  scene.visited = new Set(data.visited);
  scene.lootedFloors = new Set(data.floors);
  data.team.forEach(({ gear, wood, equipment }, i) => {
    if (i) scene.spawnPlayer(i);
    Object.assign(scene.players[i], { gear, wood, equipment });
  });
  for (const { job, load, product } of data.workers) {
    scene.workers.push({
      ...scene.worker(job, stations[5].x, stations[5].y + 10),
      load,
      product,
    });
  }
  if (scene.buildings.walls) {
    scene.buildFence();
    scene.fence.sections.forEach((s, i) => {
      s.hp = data.sections[i];
      scene.refreshSection(s);
    });
  }
  for (const id of data.locks) {
    rooms[id].walls![2].solid = false;
    scene.floorGates.get(id)?.setVisible(false);
  }
  data.loot.forEach((opened, i) => {
    const cache = scene.cityLoot[i];
    if (opened) {
      cache.opened = true;
      cache.pic.setTint(0x95868a);
      cache.glint.setVisible(false);
    }
  });
  data.ore.forEach((hp, i) => {
    scene.ore[i].hp = hp;
    if (hp <= 0) scene.ore[i].pic.setTint(0x665d62);
  });
  for (const [index, time] of data.fallen) {
    const tree = scene.trees[index];
    tree.hp = 0;
    tree.respawn = time;
    tree.trunk.solid = false;
    tree.pic.setTexture("stump");
    scene.regrowing.add(tree);
  }
  for (const e of [...scene.enemies])
    if (e.guard || scene.slain.has(e.boss)) scene.kill(e, false);
  for (const { x, y, key, floor, guard, hp } of data.guards) {
    scene.spawn(x, y, key, -1, false, guard, floor);
    scene.enemies.at(-1)!.hp = hp;
  }
  scene.refreshCamp();
  scene.refreshDefenses();
  scene.enterLocation(locations[data.route.id]);
  scene.history = data.route.history;
  if (data.route.room)
    scene.transition(data.route.room, data.route.returnPoint);
  data.team.forEach(({ x, y }, i) =>
    Object.assign(scene.players[i], { x, y, ifr: 2 }),
  );
  scene.updateGates();
  scene.say("День " + scene.day + " • рассвет восстановлен");
}
