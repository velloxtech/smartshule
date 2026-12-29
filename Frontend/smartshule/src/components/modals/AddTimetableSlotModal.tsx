import React, { useState, useEffect } from 'react';
import {useDialogFocus} from '../../hooks/useDialogFocus';
import {matchGradeLevels} from '../../utils/formatters';
import {timetablePeriodOptions,timetableSlotDefaults,validateSlotTiming,teacherSlotConflict} from '../../utils/timetableSlotEditor';
import { apiService } from '../../services/api';
import { sortAndGroupClasses, sortClassesInCBCSequence } from '../../utils/classCategorization';
import { classGradeBand, teacherGradeBand } from '../../utils/teacherGradeBand';

interface AddTimetableSlotModalProps {
  isOpen: boolean;
  lockScope?: boolean;
  onClose: () => void;
  onSlotAdded: (data: any) => void;
  timetableId?: string;
  classRoomId?: string;
  streamId?: string;
  termId?: string;
  academicYearId?: string;
  classes?: any[];
  streams?: any[];
  learningAreas?: any[];
  teachers?: any[];
  initialSlot?: any;
  periods?: Array<{periodNumber: number; startTime: string; endTime: string; isBreak?: boolean; name?: string}>;
  availableDays?: Array<{ key: string; label: string }>;
  onDeleteSlot?: (slotId: string) => void;
}

export const AddTimetableSlotModal: React.FC<AddTimetableSlotModalProps> = ({
  isOpen,
  lockScope = false,
  onClose,
  onSlotAdded,
  timetableId = '',
  classRoomId,
  streamId,
  termId,
  academicYearId,
  classes: propClasses = [],
  streams: propStreams = [],
  learningAreas: propLearningAreas = [],
  teachers: propTeachers = [],
  initialSlot,
  periods = [],
  availableDays = [
    { key: 'MONDAY', label: 'Monday' },
    { key: 'TUESDAY', label: 'Tuesday' },
    { key: 'WEDNESDAY', label: 'Wednesday' },
    { key: 'THURSDAY', label: 'Thursday' },
    { key: 'FRIDAY', label: 'Friday' },
  ],
  onDeleteSlot,
}) => {
  const defaults=timetableSlotDefaults(initialSlot,periods);
  const periodOptions=timetablePeriodOptions(periods,initialSlot);
  const [classesList, setClassesList] = useState<any[]>(propClasses);
  const [selectedClassRoomId, setSelectedClassRoomId] = useState<string>(classRoomId || '');
  const [streamsList, setStreamsList] = useState<any[]>(propStreams);
  const [selectedStreamId, setSelectedStreamId] = useState<string>(streamId || '');

  const [learningAreas, setLearningAreas] = useState<any[]>(propLearningAreas);
  const [teachers, setTeachers] = useState<any[]>(propTeachers);
  const selectedClassBand = classGradeBand(classesList.find((item) => item.id === selectedClassRoomId));
  const availableTeachers = selectedClassBand
    ? teachers.filter((teacher) => teacherGradeBand(teacher, classesList, streamsList) === selectedClassBand)
    : teachers;

  const [dayOfWeek, setDayOfWeek] = useState<string>(
    initialSlot?.dayOfWeek || availableDays[0]?.key || defaults.dayOfWeek
  );
  const [periodNumber, setPeriodNumber] = useState<string>(
    defaults.periodNumber
  );
  const [startTime, setStartTime] = useState<string>(defaults.startTime);
  const [endTime, setEndTime] = useState<string>(defaults.endTime);
  const [learningAreaId, setLearningAreaId] = useState<string>(initialSlot?.learningAreaId || '');
  const [teacherId, setTeacherId] = useState<string>(initialSlot?.teacherId || '');
  const [roomName, setRoomName] = useState<string>(initialSlot?.roomName || '');
  const [isCustomRoom, setIsCustomRoom] = useState<boolean>(false);
  const [customRoomValue, setCustomRoomValue] = useState<string>(initialSlot?.roomName || '');
  const [isBreak, setIsBreak] = useState<boolean>(defaults.isBreak);
  const [breakLabel, setBreakLabel] = useState<string>(defaults.breakLabel);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [optionsError,setOptionsError]=useState('');
  const [availabilityError,setAvailabilityError]=useState('');
  const dialog=useDialogFocus(isOpen,onClose,isLoading);

  // Real-time Teacher Clash Detection State
  const [clashWarning, setClashWarning] = useState<string | null>(null);
  const [isCheckingClash, setIsCheckingClash] = useState<boolean>(false);
  const [isClashBlocked, setIsClashBlocked] = useState<boolean>(false);

  const handlePeriodChange = (value:string) => {
    setPeriodNumber(value);
    const period=periodOptions.find(item=>item.periodNumber===Number(value));
    if(period){setStartTime(period.startTime);setEndTime(period.endTime);setIsBreak(Boolean(period.isBreak));setBreakLabel(period.isBreak?period.name||'Break':'');}
  };

  const handleBreakToggle = (checked: boolean) => {
    setIsBreak(checked);
    if (checked && !breakLabel) {
      setBreakLabel('Break');
    }
  };

  // Reset every editable field between sessions; empty values must clear prior slots.
  useEffect(() => {
    if(!isOpen)return;
    const value=timetableSlotDefaults(initialSlot,periods);
    setSelectedClassRoomId(classRoomId||initialSlot?.classRoomId||'');
    setSelectedStreamId(streamId??initialSlot?.streamId??'');
    setDayOfWeek(initialSlot?.dayOfWeek||availableDays[0]?.key||value.dayOfWeek);
    setPeriodNumber(value.periodNumber);setStartTime(value.startTime);setEndTime(value.endTime);
    setLearningAreaId(value.learningAreaId);setTeacherId(value.teacherId);
    setRoomName(value.roomName);setCustomRoomValue(value.roomName);setIsCustomRoom(false);
    setIsBreak(value.isBreak);setBreakLabel(value.breakLabel);
    setError(null);setClashWarning(null);setIsClashBlocked(false);setAvailabilityError('');
  }, [initialSlot, classRoomId, streamId, isOpen]);

  // Load actual school options without assigning an arbitrary subject or teacher.
  useEffect(() => {
    if(!isOpen)return;
    let live=true;
    setOptionsError('');
    setLearningAreas(propLearningAreas);setTeachers(propTeachers);setClassesList(sortClassesInCBCSequence(propClasses));
    Promise.all([
      propLearningAreas.length?Promise.resolve({success:true,data:propLearningAreas}):apiService.getLearningAreas(),
      propTeachers.length?Promise.resolve({success:true,data:propTeachers}):apiService.getTeachers(),
      propClasses.length?Promise.resolve({success:true,data:propClasses}):apiService.getClasses()
    ]).then(([areas,staff,classes])=>{
      if(!live)return;
      if(!areas.success||!staff.success||!classes.success)throw Error('Class, subject or teacher options could not be loaded. Close and reopen this form to retry.');
      setLearningAreas(areas.data||[]);setTeachers(staff.data||[]);setClassesList(sortClassesInCBCSequence(classes.data||[]));
    }).catch(reason=>{if(live)setOptionsError(reason.message||'Timetable options could not be loaded.');});
    return()=>{live=false;};
  },[isOpen]);

  useEffect(() => {
    if(!isOpen||!selectedClassRoomId){setStreamsList([]);return;}
    let live=true;setStreamsList(propStreams.filter(stream=>!stream.classRoomId||stream.classRoomId===selectedClassRoomId));
    apiService.getStreamsByClass(selectedClassRoomId).then(response=>{if(live&&response.success)setStreamsList(response.data||[]);}).catch(()=>{/* Preserve supplied or saved stream context; never substitute another stream. */});
    return()=>{live=false;};
  },[isOpen,selectedClassRoomId]);

  // Real-time Teacher Clash Detection
  // Checks if the selected teacher already has another class scheduled on the same day and period
  useEffect(() => {
    if (!isOpen) return;

    if (!teacherId || isBreak || !startTime || !endTime) {
      setIsCheckingClash(false);setAvailabilityError('');
      setClashWarning(null);
      setIsClashBlocked(false);
      return;
    }

    let isMounted = true;
    setIsCheckingClash(true);setClashWarning(null);setIsClashBlocked(false);setAvailabilityError('');

    apiService.getTeacherTimetable(teacherId, termId || '', academicYearId)
      .then((res) => {
        if (!isMounted) return;
        setIsCheckingClash(false);
        if(!res.success||!Array.isArray(res.data))throw Error('Availability unavailable');
        const slots = res.data;

        const conflict=teacherSlotConflict(slots,{teacherId,slotId:initialSlot?.id,timetableId,classRoomId:selectedClassRoomId,streamId:selectedStreamId,dayOfWeek,periodNumber,startTime,endTime});

        if (conflict) {
          const teacherObj = teachers.find((t) => t.id === teacherId);
          const teacherName = teacherObj?.name || teacherObj?.user?.fullName || 'This teacher';
          const confClassName = classesList.find((c) => c.id === conflict.classRoomId)?.name || 'another class';

          setClashWarning(
            `${teacherName} already has a lesson in ${confClassName} at this time. Choose another teacher or time.`
          );
          setIsClashBlocked(true);
        } else {
          setClashWarning(null);
          setIsClashBlocked(false);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setIsCheckingClash(false);setAvailabilityError('Availability could not be checked. Saving will validate the timetable.');setIsClashBlocked(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, teacherId, dayOfWeek, periodNumber, startTime, endTime, selectedClassRoomId, selectedStreamId, isBreak, timetableId, termId, academicYearId, classesList, teachers, initialSlot?.id]);

  const currentClassObj = classesList.find((c) => c.id === selectedClassRoomId);
  const availableAreas=learningAreas.filter(area=>!currentClassObj?.gradeLevel||!area.gradeLevel||matchGradeLevels(area.gradeLevel,currentClassObj.gradeLevel));
  const currentStreamObj = streamsList.find((s) => s.id === selectedStreamId);
  const activeClassRoomLabel = currentClassObj
    ? (currentStreamObj ? `${currentClassObj.name} ${currentStreamObj.name}` : `${currentClassObj.name} Room`)
    : 'Classroom';

  const allClassroomOptions = classesList
    .map((c) => `${c.name} Room`)
    .filter((name) => name !== activeClassRoomLabel && name !== `${currentClassObj?.name} Room`);

  const STANDARD_LABS = [
    'Integrated Science Lab',
    'Computer / ICT Lab',
    'Pre-Technical Studies Workshop',
    'Home Science & Nutrition Lab',
    'Creative Arts & Music Studio',
    'School Library & Resource Hub',
  ];

  const STANDARD_FACILITIES = [
    'School Hall / Auditorium',
    'Agriculture Demonstration Plot',
    'Sports Field & Physical Education',
    'General Classroom',
    'Remedial Study Hall',
  ];

  const PREDEFINED_ROOMS = [
    activeClassRoomLabel,
    ...STANDARD_LABS,
    ...STANDARD_FACILITIES,
    ...allClassroomOptions,
  ];

  const isExistingNonStandardRoom = Boolean(
    roomName && !PREDEFINED_ROOMS.includes(roomName)
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const timingError=validateSlotTiming(dayOfWeek,periodNumber,startTime,endTime);
    if(timingError){setError(timingError);return;}
    if(!selectedClassRoomId){setError('Choose a class.');return;}
    if(!isBreak&&(!teacherId||!availableAreas.some(area=>area.id===learningAreaId))){setError('Choose a learning area for this class and its teacher.');return;}
    if(!isBreak&&selectedClassBand&&!availableTeachers.some(teacher=>teacher.id===teacherId)){setError('Choose a teacher assigned to the same grade band as this class.');return;}
    if(isBreak&&!breakLabel.trim()){setError('Enter a name for the break.');return;}
    if(!isBreak&&isCustomRoom&&!customRoomValue.trim()){setError('Enter the room name.');return;}
    if(isCheckingClash){setError('Wait for the teacher availability check to finish.');return;}
    if (isClashBlocked) {
      setError(clashWarning || 'Scheduling clash: teacher is already booked in another class at this time.');
      return;
    }

    setIsLoading(true);
    setError(null);

    const selectedArea = learningAreas.find((la) => la.id === learningAreaId);
    const selectedTeacher = teachers.find((t) => t.id === teacherId);
    const resolvedTeacherName = selectedTeacher
      ? (selectedTeacher.name || selectedTeacher.user?.fullName || `Teacher ${selectedTeacher.tscNumber || ''}`)
      : undefined;

    const finalRoomName = isBreak
      ? undefined
      : (isCustomRoom ? customRoomValue.trim() : (roomName || activeClassRoomLabel));

    try {
      const res = await apiService.addTimetableSlot({
        timetableId: timetableId || undefined,
        slotId: initialSlot?.id,
        classRoomId: selectedClassRoomId || undefined,
        streamId: selectedStreamId || undefined,
        termId: termId || undefined,
        academicYearId,
        dayOfWeek,
        periodNumber: Number(periodNumber),
        startTime,
        endTime,
        learningAreaId: isBreak ? undefined : learningAreaId,
        learningAreaName: isBreak ? undefined : (selectedArea?.name || selectedArea?.code),
        teacherId: isBreak ? undefined : teacherId,
        teacherName: isBreak ? undefined : resolvedTeacherName,
        roomName: isBreak ? undefined : finalRoomName,
        isBreak,
        isLunch: isBreak && breakLabel.toLowerCase().includes('lunch'),
        label: isBreak ? breakLabel : undefined,
      });

      if (res.success && res.data) {
        onSlotAdded(res.data);
        onClose();
      } else {
        setError(res.message || 'The timetable slot could not be saved.');
      }
    } catch (err: any) {
      setError(err.message || 'The timetable slot could not be saved. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ui-dialog-backdrop z-50">
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="timetable-slot-title" aria-busy={isLoading} className="ui-dialog max-w-2xl">
        <div className="ui-dialog-header">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <span className="material-symbols-outlined text-[24px]">calendar_add_on</span>
            </div>
            <div>
              <h3 id="timetable-slot-title" className="text-xl font-bold leading-tight">
                {initialSlot?.id ? 'Edit Timetable Slot' : 'Assign Timetable Slot'}
              </h3>

            </div>
          </div>
          <button aria-label="Close" title="Close"
            onClick={onClose}
            type="button" disabled={isLoading} className="ui-button"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col"><div className="ui-dialog-body"><fieldset disabled={isLoading} className="min-w-0 space-y-4">
          {initialSlot?.id && <p className="text-sm text-on-surface-variant">Change the day or period to move this lesson. Occupied periods swap when saved.</p>}
          {error && (
            <div role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">
              {error}
            </div>
          )}

          {optionsError&&<p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">{optionsError}</p>}
          {/* Target Class & Stream Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2 border-b border-outline-variant/20">
            <div>
              <label htmlFor="timetable-class" className="mb-1 block text-sm font-semibold text-on-surface">
                Class
              </label>
              <select id="timetable-class"
                disabled={lockScope}
                value={selectedClassRoomId}
                onChange={(e) => {
                  setSelectedClassRoomId(e.target.value);
                  setSelectedStreamId('');setLearningAreaId('');setTeacherId('');setRoomName('');setCustomRoomValue('');setIsCustomRoom(false);
                }}
                className="ui-field"
              >
                {!lockScope&&<option value="">Choose class</option>}
                {lockScope && !classesList.some(c => c.id === selectedClassRoomId) && <option value={selectedClassRoomId}>{initialSlot?.className || 'Assigned class'}</option>}
                {classesList.length === 0 ? (
                  <option value="">No classes configured</option>
                ) : (
                  sortAndGroupClasses(classesList).map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="timetable-stream" className="mb-1 block text-sm font-semibold text-on-surface">
                Stream (Optional)
              </label>
              <select id="timetable-stream"
                disabled={lockScope}
                value={selectedStreamId}
                onChange={(e) => setSelectedStreamId(e.target.value)}
                className="ui-field"
              >
                <option value="">Whole class (no stream)</option>
                {selectedStreamId && !streamsList.some(s => s.id === selectedStreamId) && <option value={selectedStreamId}>{initialSlot?.streamName || 'Saved stream'}</option>}
                {streamsList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="timetable-day" className="mb-1 block text-sm font-semibold text-on-surface">
                Day
              </label>
              <select id="timetable-day"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="ui-field"
              >
                {availableDays.filter(day => ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY'].includes(day.key.toUpperCase())).map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="timetable-period" className="mb-1 block text-sm font-semibold text-on-surface">
                Period
              </label>
              {periodOptions.length?<select id="timetable-period" aria-label="Period" value={periodNumber} onChange={event=>handlePeriodChange(event.target.value)} className="ui-field">
                {periodOptions.map(period=><option key={period.periodNumber} value={String(period.periodNumber)}>Period {period.periodNumber}{period.isBreak?' · Break':''}{(Number(periodNumber)===period.periodNumber?startTime:period.startTime)?` · ${Number(periodNumber)===period.periodNumber?startTime:period.startTime}–${Number(periodNumber)===period.periodNumber?endTime:period.endTime}`:''}</option>)}
              </select>:<input id="timetable-period" aria-label="Period" type="number" min="1" step="1" required value={periodNumber} onChange={event=>setPeriodNumber(event.target.value)} className="ui-field"/>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="timetable-start" className="mb-1 block text-sm font-semibold text-on-surface">
                Start Time
              </label>
              <input id="timetable-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="ui-field"
              />
            </div>
            <div>
              <label htmlFor="timetable-end" className="mb-1 block text-sm font-semibold text-on-surface">
                End Time
              </label>
              <input id="timetable-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="ui-field"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isBreak"
              checked={isBreak}
              onChange={(e) => handleBreakToggle(e.target.checked)}
              className="w-4 h-4 text-primary rounded"
            />
            <label htmlFor="isBreak" className="text-xs font-semibold text-on-surface">
              Break or lunch period
            </label>
          </div>

          {isBreak ? (
            <div>
              <label htmlFor="timetable-break-label" className="mb-1 block text-sm font-semibold text-on-surface">
                Break Label
              </label>
              <input id="timetable-break-label"
                type="text"
                placeholder="e.g. Morning Tea & Milk, Lunch Break"
                value={breakLabel}
                onChange={(e) => setBreakLabel(e.target.value)}
                required
                className="ui-field"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="timetable-area" className="mb-1 block text-sm font-semibold text-on-surface">
                  Learning area
                </label>
                <select id="timetable-area"
                  value={learningAreaId}
                  onChange={(e) => setLearningAreaId(e.target.value)}
                  className="ui-field"
                >
                  <option value="">Choose learning area</option>
                  {availableAreas.length === 0 ? (
                    <option value="">No learning areas found</option>
                  ) : (
                    availableAreas.map((la) => (
                      <option key={la.id} value={la.id}>
                        {la.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="timetable-teacher" className="block text-sm font-semibold text-on-surface">
                    Teacher
                  </label>
                  {isCheckingClash && (
                    <span className="text-[10px] text-primary animate-pulse font-semibold">
                      Checking availability...
                    </span>
                  )}
                </div>
                <select
                  disabled={lockScope}
                  id="timetable-teacher" value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className={`ui-field ${
                    isClashBlocked ? 'border-error ring-1 ring-error' : 'border-outline-variant/40'
                  }`}
                >
                  <option value="">Choose teacher</option>
                  {teacherId && !availableTeachers.some(t => t.id === teacherId) && <option value={teacherId}>{initialSlot?.teacherName || 'Assigned teacher'}</option>}
                  {availableTeachers.length === 0 ? (
                    <option value="">No teachers assigned to this grade band</option>
                  ) : (
                    availableTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name || t.user?.fullName || `Teacher ${t.tscNumber || ''}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {availabilityError&&<p role="status" className="text-sm text-on-surface-variant">{availabilityError}</p>}
              {/* Real-time Clash Warning Banner */}
              {clashWarning && (
                <div className="p-3 rounded-xl bg-error/15 border border-error/40 text-error flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">block</span>
                  <div className="flex-1">
                    <p className="text-xs font-bold leading-tight">{clashWarning}</p>

                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="timetable-room" className="block text-sm font-semibold text-on-surface">
                    Room
                  </label>
                  {!isCustomRoom ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomRoom(true);
                        setCustomRoomValue(roomName || activeClassRoomLabel);
                      }}
                      className="text-[11px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <span className="material-symbols-outlined text-[13px]">edit_note</span>
                      <span>Custom Room</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomRoom(false);
                        setRoomName(activeClassRoomLabel);
                      }}
                      className="text-[11px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <span className="material-symbols-outlined text-[13px]">list</span>
                      <span>Select from Dropdown</span>
                    </button>
                  )}
                </div>

                {!isCustomRoom ? (
                  <select
                    id="timetable-room" value={roomName || activeClassRoomLabel}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setIsCustomRoom(true);
                        setCustomRoomValue('');
                      } else {
                        setRoomName(e.target.value);
                      }
                    }}
                    required
                    className="ui-field"
                  >
                    <optgroup label="Assigned Class Room">
                      <option value={activeClassRoomLabel}>
                        {activeClassRoomLabel} (Current Class)
                      </option>
                    </optgroup>

                    <optgroup label="Laboratories & Specialist Facilities">
                      {STANDARD_LABS.map((lab) => (
                        <option key={lab} value={lab}>
                          {lab}
                        </option>
                      ))}
                    </optgroup>

                    <optgroup label="Shared & Outdoor Facilities">
                      {STANDARD_FACILITIES.map((facility) => (
                        <option key={facility} value={facility}>
                          {facility}
                        </option>
                      ))}
                    </optgroup>

                    {allClassroomOptions.length > 0 && (
                      <optgroup label="Other Classrooms">
                        {allClassroomOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </optgroup>
                    )}

                    {isExistingNonStandardRoom && (
                      <optgroup label="Custom Assigned Room">
                        <option value={roomName}>{roomName}</option>
                      </optgroup>
                    )}

                    <optgroup label="Custom / Other">
                      <option value="__CUSTOM__">Other (Enter custom room name)...</option>
                    </optgroup>
                  </select>
                ) : (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      id="timetable-room" value={customRoomValue}
                      onChange={(e) => {
                        setCustomRoomValue(e.target.value);
                        setRoomName(e.target.value);
                      }}
                      placeholder="e.g. Science Lab 1, Grade 7 East, Pavilion 2"
                      required
                      autoFocus
                      className="ui-field"
                    />
                    <p className="text-[10px] text-on-surface-variant">
                      Type specific facility or room designation.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          </fieldset></div><footer className="ui-dialog-footer">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading} className="ui-button"
            >
              Cancel
            </button>
            {initialSlot?.id && onDeleteSlot && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Are you sure you want to remove this timetable slot?')) {
                    onDeleteSlot(initialSlot.id);
                    onClose();
                  }
                }}
                disabled={isLoading} className="ui-button ui-button-danger"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                <span>Delete</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading || isClashBlocked || isCheckingClash || Boolean(optionsError)}
              className="ui-button ui-button-primary"
            >
              <span className="material-symbols-outlined text-[16px]">
                {isClashBlocked ? 'block' : 'save'}
              </span>
              <span>
                {isLoading
                  ? 'Saving…'
                  : isClashBlocked
                  ? 'Teacher unavailable'
                  : isCheckingClash?'Checking availability…':'Save slot'}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};
