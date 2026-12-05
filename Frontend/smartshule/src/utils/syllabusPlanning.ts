/** Planning estimates describe allocations; they never imply teaching completion. */
export function syllabusAllocationSummary(allocated: number, capacity: number, locked: boolean, needsTimetable: boolean) {
  if (locked) return `${allocated} lessons allocated · Plan saved`;
  if (needsTimetable || capacity === 0) return `${allocated} lessons allocated · Timetable not set`;
  if (allocated < capacity) return `${allocated} of ${capacity} lessons allocated`;
  if (allocated > capacity) return `${allocated} lessons planned · ${capacity} timetable slots`;
  return `All ${capacity} lessons allocated`;
}
