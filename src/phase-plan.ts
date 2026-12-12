import type {AppRef} from "./app-types";

export const phaseForms=["","Einzelarbeit","Partnerarbeit","Gruppenarbeit","Plenum"] as const;
export type PhaseForm=typeof phaseForms[number];
export type PlannedPhase={name:string;minutes:number;form:PhaseForm};
export type PhasePlan={version:1;phases:PlannedPhase[];color:string;sound:boolean};
export const defaultPhasePlan=():PhasePlan=>({
  version:1,phases:[{name:"Einzelarbeit",minutes:5,form:""},{name:"Austausch",minutes:3,form:""},{name:"Sicherung",minutes:5,form:""}],color:"#39734b",sound:false,
});
export const normalizePhaseName=(value:string)=>value.replace(/[\x00-\x1f\x7f\s]+/gu," ").trim().slice(0,30).replace(/[\uD800-\uDBFF]$/,"").trim();
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:readonly string[])=>Object.keys(v).length===allowed.length&&allowed.every(k=>Object.hasOwn(v,k));
export function validPhasePlan(value:unknown):value is PhasePlan{
  if(!record(value)||!keys(value,["version","phases","color","sound"])||value.version!==1||
    typeof value.color!=="string"||!/^#[0-9a-f]{6}$/i.test(value.color)||typeof value.sound!=="boolean"||
    !Array.isArray(value.phases)||value.phases.length<1||value.phases.length>3)return false;
  return value.phases.every(p=>record(p)&&keys(p,["name","minutes","form"])&&typeof p.name==="string"&&
    p.name.length>0&&p.name===normalizePhaseName(p.name)&&typeof p.minutes==="number"&&Number.isInteger(p.minutes)&&
    p.minutes>=1&&p.minutes<=180&&phaseForms.includes(p.form as PhaseForm));
}
// Content hash of the manifest for the first widget that understands plans.
// Keep this revision readable when a newer widget is shipped.
export const preparedPhaseRevision="9e8bf7ce90080b88fd28e4c3d699d37f68e817fc2dcb524e8aa2dd116e951024";
const currentPhaseRevision=()=>preparedPhaseRevision;
/** Configuration is allowed only for a content-addressed bundled phase widget.
 * Add future compatible revisions explicitly; never rely on app title or filename alone. */
export function supportsPreparedPhases(ref:AppRef|undefined,revision=currentPhaseRevision()):boolean{
  return !!ref&&!!revision&&/^[a-f0-9]{64}$/.test(revision)&&ref.entry==="arbeitsphasen.html"&&ref.rev===revision;
}
export function legacyPhaseWidget(ref:AppRef|undefined):boolean{
  return !!ref&&ref.entry==="arbeitsphasen.html"&&[
    "8872adffc20b6a6bcd77c88da5e8e92da9b2d36b347e984eeda453c9a555b4d9",
    "276cea9612e28a8f77c251672138536e1db943c28eaa9fa07e732da2a397d793",
  ].includes(ref.rev);
}
/** The fragment is read only by the verified local HTML file, never sent to an
 * external service or added to the native IPC API. Fail closed if a prepared
 * plan cannot be delivered, rather than silently running a different plan. */
export function preparedPhaseUrl(url:string,ref:AppRef,plan:PhasePlan|undefined,revision=currentPhaseRevision()):string|null{
  if(!plan)return url;
  if(!supportsPreparedPhases(ref,revision)||!validPhasePlan(plan)||
    !/^folio-app:\/\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/arbeitsphasen\.html$/.test(url))return null;
  return url+"#folio-phase="+encodeURIComponent(JSON.stringify(plan));
}
