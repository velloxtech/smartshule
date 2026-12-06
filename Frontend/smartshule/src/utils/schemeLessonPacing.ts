/** Weekly pacing is planned curriculum time, separate from actual classroom dates. */
export function defaultSchemePacing(scheme:any) {
  if(scheme?.planningState?.pacing)return scheme.planningState.pacing;
  const entries=(scheme?.entries||[]).filter((entry:any)=>!entry.archivedAt);
  const lessonsPerWeek=Math.max(5,...entries.map((entry:any)=>entry.lessonNumber));
  const allocated=(scheme?.planningState?.allocations||[]).reduce((sum:number,row:any)=>sum+row.lessons,0);
  return {weeks:Math.min(52,Math.max(13,Math.ceil(allocated/lessonsPerWeek),...entries.map((entry:any)=>entry.weekNumber))),lessonsPerWeek};
}

export function subStrandSchemeLessons(entries:any[],subStrandId:string) {
  return entries.filter(entry=>!entry.archivedAt&&entry.subStrandId===subStrandId)
    .sort((a,b)=>a.weekNumber-b.weekNumber||a.lessonNumber-b.lessonNumber);
}

export function editableSubStrandLessons(weeks:any[],subStrandId:string,approved:Set<string>) {
  return weeks.flatMap(week=>week.lessons).filter(lesson=>lesson.entry?.subStrandId===subStrandId&&!lesson.entry.archivedAt&&!approved.has(lesson.entry.id)&&!lesson.lessonPlan&&!lesson.recordOfWorkStatus&&!lesson.recordsOfWork?.length).map(lesson=>lesson.entry);
}

/** Do not accidentally replace the next sub-strand when a weekly boundary is shared. */
export function schemeLessonRange(lessons:any[],approved:Set<string>,requestedPart?:string) {
  const blocked=(lesson:any)=>approved.has(lesson.entry?.id)||lesson.lessonPlan||lesson.recordOfWorkStatus||lesson.recordsOfWork?.length;
  let first=requestedPart?lessons.findIndex(lesson=>!blocked(lesson)&&lesson.entry?.subStrandId===requestedPart):-1;
  if(first<0)first=lessons.findIndex(lesson=>!blocked(lesson)&&(!requestedPart||!lesson.entry));
  if(first<0)return {subStrandId:requestedPart||'',firstLesson:0,lastLesson:0};
  const subStrandId=requestedPart||lessons[first].entry?.subStrandId||'';
  const existingPart=Boolean(lessons[first].entry);
  const available:any[]=[];
  for(const lesson of lessons.slice(first)){
    if(blocked(lesson)||(existingPart&&!lesson.entry)||(subStrandId&&lesson.entry&&lesson.entry.subStrandId!==subStrandId))break;
    available.push(lesson);
  }
  return {subStrandId,firstLesson:available[0]?.lessonNumber||0,lastLesson:available.at(-1)?.lessonNumber||0};
}
