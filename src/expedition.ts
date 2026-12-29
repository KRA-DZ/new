export const directions = ["Север", "Юг", "Запад", "Восток"];
export const rewards = ["Терновые силки", "Широкий луч", "Грузовая сбруя"];
export const roles = ["Таран", "Вор", "Метатель"] as const;
export type Role = (typeof roles)[number];
export type Goods = "log" | "plank";
export const goods = { log: "брёвна", plank: "доски" };
export type Power = "off" | "light" | "mill";
export const systems = {
  off: "Отключён",
  light: "Прожектор",
  mill: "Лесопилка",
};
export function contract(day: number) {
  const product: Goods = day % 2 ? "plank" : "log";
  return {
    product,
    quota: 8 + Math.min(day - 1, 4) * 2,
    filled: 0,
    bonus: 12 + Math.min(day, 8) * 2,
  };
}
export function raidPlan(day: number) {
  return {
    side: (3 * day + 2) % 4,
    wave: 0,
    kills: 0,
    damage: 0,
    stolen: 0,
    fuel: 0,
    traps: 0,
  };
}
export function waveRoles(day: number, wave: number): Role[] {
  return Array.from(
    { length: Math.min(4, 1 + Math.floor(day / 2)) },
    (_, n) => roles[(wave + n + day - 1) % 3],
  );
}
export const checkpointKey = "emberwood.dawn.v1";
export const treeKinds = [
  { name: "Дуб", hits: 4, yield: 3, pitch: 135 },
  { name: "Золотой дуб", hits: 5, yield: 6, pitch: 108 },
  { name: "Старый дуб", hits: 6, yield: 8, pitch: 87 },
  { name: "Сухостой", hits: 2, yield: 2, pitch: 240 },
  { name: "Сосна", hits: 3, yield: 3, pitch: 180 },
  { name: "Молодая сосна", hits: 2, yield: 3, pitch: 222 },
  { name: "Смолистая сосна", hits: 4, yield: 5, pitch: 155 },
];
