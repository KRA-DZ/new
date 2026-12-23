export type Equipment = { axe: number; bag: number; lantern: number };
export type Upgrade = keyof Equipment;

export const equipmentNames: Record<Upgrade, string> = {
  axe: "Топор",
  bag: "Мешок",
  lantern: "Фонарь",
};
export function equipmentCost(key: Upgrade, level: number) {
  return {
    gold:
      key === "bag" ? level * 4 : key === "axe" ? 8 + level * 6 : 6 + level * 5,
    boards: (key === "bag" ? 4 : key === "axe" ? 3 : 2) + level,
  };
}
export const carryLimit = (gear: Equipment) => 18 + gear.bag * 6;
export const swingTime = (gear: Equipment) => 0.39 - gear.axe * 0.035;
export const lanternReach = (gear: Equipment) => 83 + gear.lantern * 18;
