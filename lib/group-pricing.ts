// Set to true when group-session purchases are ready to reopen.
export const groupPurchasesEnabled: boolean = false;

export const groupPacks = [1, 5, 10, 15] as const;
export type GroupPack = typeof groupPacks[number];

export function validPack(value: unknown): value is GroupPack {
  return groupPacks.some(count => count === value);
}

export function groupPrice(singlePence: number, count: GroupPack) {
  const discountPence = {1: 0, 5: 100, 10: 150, 15: 200};
  return (singlePence - discountPence[count]) * count;
}

export function groupLabel(count: GroupPack) {
  return "Group training · " + count + (count === 1 ? " session" : " sessions");
}
