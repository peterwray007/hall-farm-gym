// Shared catalogue pricing: the server always uses database base prices.
export function ptSessions(slug:string):number {
 if(slug==="pt-single")return 1;
 const match=/^pt-(4|8|12)-sessions$/.exec(slug);
 return match?Number(match[1]):0;
}
export function ptPrice(basePence:number,slug:string,people:number=1):number {
 return basePence+(people===2?ptSessions(slug)*1000:0);
}
