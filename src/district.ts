// Coordinates are measured from the front door, including the collision plan.
export type Block = {
  x: number;
  y: number;
  title: string;
  style:
    | "villa"
    | "flats"
    | "civic"
    | "market"
    | "clinic"
    | "garage"
    | "fuel"
    | "tower";
  width: number;
  depth: number;
  floors: number;
  accent: string;
  furnishings: string[];
  supply: string;
};
export const blocks: Block[] = [
  {
    x: 485,
    y: 563,
    title: "Дом № 7",
    style: "villa",
    width: 200,
    depth: 144,
    floors: 2,
    accent: "#4d998a",
    furnishings: ["bed", "bench", "fridge", "shelf"],
    supply: "Припасы",
  },
  {
    x: 805,
    y: 584,
    title: "Дом № 9",
    style: "flats",
    width: 224,
    depth: 176,
    floors: 3,
    accent: "#b85b42",
    furnishings: ["shelf", "bed", "fridge", "bench"],
    supply: "Инструменты",
  },
  {
    x: 1120,
    y: 550,
    title: "Мэрия",
    style: "civic",
    width: 256,
    depth: 160,
    floors: 4,
    accent: "#6565a0",
    furnishings: ["bench", "shelf", "vending", "bench"],
    supply: "Электроника",
  },
  {
    x: 485,
    y: 1040,
    title: "Маркет",
    style: "market",
    width: 256,
    depth: 184,
    floors: 2,
    accent: "#ca5247",
    furnishings: ["fridge", "shelf", "vending", "cart"],
    supply: "Запасы",
  },
  {
    x: 805,
    y: 1066,
    title: "Аптека",
    style: "clinic",
    width: 192,
    depth: 136,
    floors: 2,
    accent: "#248579",
    furnishings: ["shelf", "bench", "fridge", "bed"],
    supply: "Лечение",
  },
  {
    x: 1120,
    y: 1045,
    title: "Гараж",
    style: "garage",
    width: 240,
    depth: 168,
    floors: 2,
    accent: "#d88c34",
    furnishings: ["tires", "barrelRust", "generator", "tires"],
    supply: "Силовой модуль",
  },
  {
    x: 1450,
    y: 1015,
    title: "Заправка",
    style: "fuel",
    width: 192,
    depth: 144,
    floors: 1,
    accent: "#407995",
    furnishings: ["barrelRust", "cart", "vending", "tires"],
    supply: "Топливо",
  },
  {
    x: 1450,
    y: 540,
    title: "Высотка",
    style: "tower",
    width: 224,
    depth: 168,
    floors: 5,
    accent: "#446887",
    furnishings: ["vending", "bench", "shelf", "fridge"],
    supply: "Детали",
  },
];
export const ferry = [
  { x: 54, y: 430, name: "Ивовые броды" },
  { x: 1084, y: 1152, name: "Гаражи" },
];
export function partitions(b: Block) {
  const split = b.style === "garage" ? -48 : b.style === "clinic" ? -25 : -32;
  const door = b.style === "villa" ? -71 : b.style === "flats" ? -95 : -62;
  const walls = [
    { x: split, y: door - 17, half: 4, depth: b.depth + door - 17 },
    { x: split, y: -5, half: 4, depth: -door - 22 },
  ];
  if (["flats", "tower", "civic", "villa"].includes(b.style)) {
    const span = (b.width / 2 + split - 27) / 2;
    walls.push({ x: -b.width / 2 + span, y: -48, half: span, depth: 6 });
    walls.push({ x: b.width / 2 - 24, y: -65, half: 24, depth: 6 });
  }
  if (b.style === "market") walls.push({ x: 44, y: -28, half: 25, depth: 6 });
  return walls;
}
export function floorLoot(id: string) {
  const [, index, level] = id.split("-");
  const style = blocks[Number(index)]?.style;
  const high = Number(level) >= 3;
  return {
    scrap: style === "garage" ? 7 : high ? 5 : 4,
    tools: style === "flats" || style === "clinic" ? 4 : 2,
    parts: high || style === "civic" ? 4 : 2,
  };
}
