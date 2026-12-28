// Only data dictionaries are mutable. No plug-in code or user-supplied HTML.
export const kitIndex=Object.create(null);
export const eligibility=Object.create(null);
export const extraProfiles=Object.create(null);
export function installRules(pack){
 for(const [target,values] of [[kitIndex,pack.kits],[eligibility,pack.eligibility],[extraProfiles,pack.extraProfiles]]){
  for(const k of Object.keys(target))delete target[k];
  for(const [k,v] of Object.entries(values||{}))target[k]=v
 }
}
