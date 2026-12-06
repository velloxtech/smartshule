export type GeofenceDisplayState='inside'|'outside'|'locating'|'unknown'|'disabled'|'unavailable';
export function geofenceDisplayState(input:{configured:boolean;enabled:boolean;distance:number|null;radius:number;hasPosition:boolean;locating:boolean;error:string|null}):GeofenceDisplayState{
 if(!input.configured)return 'unavailable';
 if(!input.enabled&&(input.locating||input.error||!input.hasPosition||input.distance===null||!Number.isFinite(input.distance)))return 'disabled';
 if(input.locating)return 'locating';
 if(input.error||!input.hasPosition||input.distance===null||!Number.isFinite(input.distance))return 'unknown';
 return input.distance<=input.radius?'inside':'outside';
}
export const geofenceDisplay={
 inside:{title:'Within the school compound',badge:'Within compound',panel:'bg-emerald-50 border-emerald-300 text-emerald-900',badgeStyle:'bg-emerald-700 text-white',icon:'verified',iconStyle:'text-emerald-700'},
 outside:{title:'Outside the school compound',badge:'Outside boundary',panel:'bg-primary/5 border-primary/40 text-primary',badgeStyle:'bg-primary text-white',icon:'gpp_bad',iconStyle:'text-primary'},
 locating:{title:'Checking your GPS location…',badge:'Locating',panel:'bg-amber-50 border-amber-200 text-amber-900',badgeStyle:'bg-amber-100 text-amber-900',icon:'satellite_alt',iconStyle:'text-amber-700'},
 unknown:{title:'Location not verified',badge:'GPS unavailable',panel:'bg-amber-50 border-amber-200 text-amber-900',badgeStyle:'bg-amber-100 text-amber-900',icon:'location_off',iconStyle:'text-amber-700'},
 disabled:{title:'GPS verification is not required',badge:'Geofence disabled',panel:'bg-slate-50 border-slate-200 text-slate-700',badgeStyle:'bg-slate-200 text-slate-800',icon:'info',iconStyle:'text-slate-600'},
 unavailable:{title:'School location settings unavailable',badge:'Not verified',panel:'bg-amber-50 border-amber-200 text-amber-900',badgeStyle:'bg-amber-100 text-amber-900',icon:'location_off',iconStyle:'text-amber-700'},
} as const;
