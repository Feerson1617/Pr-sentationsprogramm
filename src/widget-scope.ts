/** Visibility and lifetime are independent; keep existing scope tokens compatible. */
export const widgetScopes=[
  {value:"slide",label:"Diese Folie · dauerhaft"},
  {value:"global",label:"Alle Folien · dauerhaft"},
  {value:"temporary-slide",label:"Diese Folie · nur diese Stunde"},
  {value:"temporary",label:"Alle Folien · nur diese Stunde"},
];
export function widgetScope(scope:string){
  return {global:scope==="global"||scope==="temporary",temporary:scope==="temporary"||scope==="temporary-slide"};
}
