import { Entity } from '../shared/Entity';

export enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  LATE = 'LATE',
  EXCUSED = 'EXCUSED',
  SICK = 'SICK'
}

export enum AttendanceType {
  DAILY_MORNING = 'DAILY_MORNING',
  DAILY_AFTERNOON = 'DAILY_AFTERNOON',
  LESSON = 'LESSON'
}

export interface AbsenceFollowUp {
  contactedAt: string; // ISO date-time string
  contactMethod: 'PHONE_CALL' | 'SMS' | 'WHATSAPP' | 'IN_PERSON';
  contactedByUserId: string;
  contactedByName: string;
  guardianResponse?: string;
  resolutionStatus: 'PENDING' | 'RESOLVED' | 'ESCALATED_TO_HEADTEACHER';
  assignedTo?: string;
  notes?: string;
}

export interface StudentAttendanceEntry {
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  status: AttendanceStatus;
  remarks?: string;
  parentNotified: boolean;
  followUp?: AbsenceFollowUp;
}

export interface AttendanceRegisterProps {
  schoolId: string;
  classRoomId: string;
  streamId: string;
  academicYearId: string;
  termId: string;
  date: string; // YYYY-MM-DD
  type: AttendanceType;
  lessonId?: string;
  markedByTeacherId: string;
  entries: StudentAttendanceEntry[];
}

export class AttendanceRegister extends Entity<AttendanceRegisterProps> {
  public static create(props: AttendanceRegisterProps, id: string, createdAt?: Date, updatedAt?: Date): AttendanceRegister {
    return new AttendanceRegister(props, id, createdAt, updatedAt);
  }

  public get schoolId(): string {
    return this._props.schoolId;
  }

  public get classRoomId(): string {
    return this._props.classRoomId;
  }

  public get streamId(): string {
    return this._props.streamId;
  }

  public get academicYearId(): string {
    return this._props.academicYearId;
  }

  public get termId(): string {
    return this._props.termId;
  }

  public get date(): string {
    return this._props.date;
  }

  public get type(): AttendanceType {
    return this._props.type;
  }

  public get markedByTeacherId(): string {
    return this._props.markedByTeacherId;
  }

  public get entries(): StudentAttendanceEntry[] {
    return this._props.entries;
  }

  public get summary() {
    return summarizeAttendance(this._props.entries);
  }

  public markEntry(entry: StudentAttendanceEntry): void {
    const idx = this._props.entries.findIndex(e => e.studentId === entry.studentId);
    if (idx >= 0) {
      this._props.entries[idx] = entry;
    } else {
      this._props.entries.push(entry);
    }
    this.touch();
  }

  public updateMarkedBy(teacherId: string): void {
    if (teacherId && teacherId.trim() !== '') {
      this._props.markedByTeacherId = teacherId;
      this.touch();
    }
  }

  public removeEntry(studentId: string): void {
    this._props.entries = this._props.entries.filter(e => e.studentId !== studentId);
    this.touch();
  }

  public updateEntryFollowUp(studentId: string, followUp: AbsenceFollowUp): void {
    const idx = this._props.entries.findIndex(e => e.studentId === studentId);
    if (idx >= 0) {
      this._props.entries[idx].followUp = followUp;
      this.touch();
    }
  }

  public toJSON() {
    return {
      id: this.id,
      schoolId: this.schoolId,
      classRoomId: this.classRoomId,
      streamId: this.streamId,
      academicYearId: this.academicYearId,
      termId: this.termId,
      date: this.date,
      type: this.type,
      lessonId: this._props.lessonId,
      markedByTeacherId: this.markedByTeacherId,
      summary: this.summary,
      entries: this.entries,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

/** Excused and sick are recorded non-attendance; late is attendance. */
export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
  return Object.values(AttendanceStatus).includes(value as AttendanceStatus);
}
export function summarizeAttendance(entries: ReadonlyArray<{status: unknown}>) {
  const count=(status:AttendanceStatus)=>entries.filter(e=>e.status===status).length;
  const present=count(AttendanceStatus.PRESENT),absent=count(AttendanceStatus.ABSENT),late=count(AttendanceStatus.LATE),excused=count(AttendanceStatus.EXCUSED),sick=count(AttendanceStatus.SICK);
  const marked=present+absent+late+excused+sick;
  return {total:entries.length,marked,unmarked:entries.length-marked,present,absent,late,excused,sick,attending:present+late,attendancePercentage:marked?Math.round((present+late)*100/marked):0};
}
