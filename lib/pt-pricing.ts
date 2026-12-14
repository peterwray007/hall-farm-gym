// Shared catalogue pricing: the server always uses database base prices.
export function ptSessions(slug:string):number {
 if(slug==="pt-single")return 1;
 const match=/^pt-(4|8|12)-sessions$/.exec(slug);
 return match?Number(match[1]):0;
}
export function ptPrice(basePence:number,slug:string,people:number=1):number {
 // Joint PT packages have their own prices, independent of solo discounts.
 const jointPrices:Record<string,number>={"pt-single":5000,"pt-4-sessions":19000,"pt-8-sessions":36000,"pt-12-sessions":52500};
 return people===2?(jointPrices[slug]??basePence):basePence;
}
