export interface SlotPeriod {periodNumber:number;startTime:string;endTime:string;isBreak?:boolean;name?:string}
export const slotTime=(value?:string)=>value?.slice(0,5)||'';

export function timetablePeriodOptions(periods:SlotPeriod[],saved?:Partial<SlotPeriod>):SlotPeriod[]{
  const result=periods.filter(period=>Number.isSafeInteger(period.periodNumber)&&period.periodNumber>0).map(period=>({...period,startTime:slotTime(period.startTime),endTime:slotTime(period.endTime)}));
  if(saved?.periodNumber&&!result.some(period=>period.periodNumber===saved.periodNumber))result.push({periodNumber:saved.periodNumber,startTime:slotTime(saved.startTime),endTime:slotTime(saved.endTime),isBreak:saved.isBreak});
  return result.sort((a,b)=>a.periodNumber-b.periodNumber);
}

export function timetableSlotDefaults(saved:any,periods:SlotPeriod[]){
  const period=periods.find(item=>item.periodNumber===saved?.periodNumber)||periods[0];
  return {
    dayOfWeek:saved?.dayOfWeek||'MONDAY',periodNumber:String(saved?.periodNumber||period?.periodNumber||1),
    startTime:slotTime(saved?.startTime??period?.startTime),endTime:slotTime(saved?.endTime??period?.endTime),
    learningAreaId:saved?.learningAreaId||'',teacherId:saved?.teacherId||'',roomName:saved?.roomName||'',
    isBreak:Boolean(saved?.isBreak??period?.isBreak),breakLabel:saved?.label||(period?.isBreak?period.name||'Break':'')
  };
}

export function validateSlotTiming(day:string,period:string,start:string,end:string){
  if(!['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'].includes(day.toUpperCase()))return 'Choose a teaching day from Monday to Friday.';
  if(!Number.isSafeInteger(Number(period))||Number(period)<1)return 'Enter a positive whole period number.';
  const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(!time.test(start)||!time.test(end))return 'Enter a valid start and end time.';
  if(end<=start)return 'End time must be after start time.';
  return '';
}

export function teacherSlotConflict(slots:any[],target:{teacherId:string;slotId?:string;timetableId?:string;classRoomId:string;streamId:string;dayOfWeek:string;periodNumber:string;startTime:string;endTime:string}){
  return slots.find(slot=>{
    if(slot.isBreak||slot.isLunch||Boolean(target.slotId&&slot.id===target.slotId))return false;
    if(slot.teacherId&&slot.teacherId!==target.teacherId)return false;
    if(String(slot.dayOfWeek).toUpperCase()!==target.dayOfWeek.toUpperCase())return false;
    const sameTable=target.timetableId&&slot.timetableId?slot.timetableId===target.timetableId:slot.classRoomId===target.classRoomId&&(slot.streamId||'')===target.streamId;
    // The server validates both lessons in a swap against the final saved grid.
    if(target.slotId&&sameTable&&Number(slot.periodNumber)===Number(target.periodNumber))return false;
    return slot.startTime&&slot.endTime?slotTime(slot.startTime)<target.endTime&&target.startTime<slotTime(slot.endTime):Number(slot.periodNumber)===Number(target.periodNumber);
  });
}
