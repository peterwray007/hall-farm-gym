export const groupPacks = [1, 5, 10, 15] as const;
export type GroupPack = typeof groupPacks[number];

export function validPack(value: unknown): value is GroupPack {
  return groupPacks.some(count => count === value);
}

export function groupPrice(singlePence: number, count: GroupPack) {
  const percent = {1: 100, 5: 90, 10: 85, 15: 80};
  return Math.round(singlePence * percent[count] / 100) * count;
}

export function groupLabel(count: GroupPack) {
  return "Group training · " + count + (count === 1 ? " session" : " sessions");
}
