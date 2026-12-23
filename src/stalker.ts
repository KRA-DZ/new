import {
  dist,
  overlaps,
  wet,
  type Collider,
  type Location,
  type Spot,
} from "./world";

export type Stalker = {
  phase: "waking" | "search" | "chase" | "windup" | "recover" | "retreat";
  until: number;
  lastKnown?: Spot;
  lastSeen: number;
  noise?: Spot;
  retreatFrom?: Spot;
  route: Spot[];
  nextRoute: number;
};

export function newStalker(now: number): Stalker {
  return {
    phase: "waking",
    until: now + 3,
    lastSeen: -Infinity,
    route: [],
    nextRoute: 0,
  };
}

export function clearSight(a: Spot, b: Spot, walls: Collider[]) {
  const steps = Math.ceil(dist(a, b) / 5);
  for (let i = 1; i < steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    if (walls.some((wall) => overlaps(wall, x, y))) return false;
  }
  return true;
}

export function stalkerWalk(
  actor: Spot,
  brain: Stalker,
  goal: Spot,
  speed: number,
  dt: number,
  now: number,
  room: Location,
  walls: Collider[],
) {
  function walkable(x: number, y: number) {
    return (
      x > room.left + 3 &&
      x < room.right - 3 &&
      y > room.top + 3 &&
      y < room.bottom - 3 &&
      !wet(x, y) &&
      !walls.some((wall) => overlaps(wall, x, y))
    );
  }
  function direct(a: Spot, b: Spot) {
    const steps = Math.ceil(dist(a, b) / 6);
    for (let i = 1; i <= steps; i++)
      if (
        !walkable(
          a.x + ((b.x - a.x) * i) / steps,
          a.y + ((b.y - a.y) * i) / steps,
        )
      )
        return false;
    return true;
  }
  if (now >= brain.nextRoute) {
    brain.nextRoute = now + 0.55;
    brain.route = [];
    if (!direct(actor, goal)) {
      // Search this room only. Keep the closest reachable point when a target is
      // behind a locked door or some other impassable obstacle.
      type Node = Spot & { parent?: Node };
      const start: Node = { x: actor.x, y: actor.y };
      const queue = [start];
      const seen = new Set([0]);
      let closest = start;
      for (let i = 0; i < queue.length; i++) {
        const node = queue[i];
        if (dist(node, goal) < dist(closest, goal)) closest = node;
        if (dist(node, goal) < 38 && direct(node, goal)) {
          closest = { ...goal, parent: node };
          break;
        }
        for (const [dx, dy] of [
          [12, 0],
          [-12, 0],
          [0, 12],
          [0, -12],
        ]) {
          const x = node.x + dx,
            y = node.y + dy;
          const key =
            Math.round((x - start.x) / 12) +
            128 * Math.round((y - start.y) / 12);
          if (!seen.has(key) && direct(node, { x, y })) {
            seen.add(key);
            queue.push({ x, y, parent: node });
          }
        }
      }
      while (closest.parent) {
        brain.route.unshift(closest);
        closest = closest.parent;
      }
    }
  }
  while (brain.route.length && dist(actor, brain.route[0]) < 2)
    brain.route.shift();
  const next = brain.route[0] ?? goal;
  const ratio = Math.min(1, (speed * dt) / Math.max(0.01, dist(actor, next)));
  const x = actor.x + (next.x - actor.x) * ratio,
    y = actor.y + (next.y - actor.y) * ratio;
  if (walkable(x, actor.y)) actor.x = x;
  if (walkable(actor.x, y)) actor.y = y;
}
