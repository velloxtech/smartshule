import {
  AssessmentIndicator,
  AssessmentToolSession,
  AssessmentToolType,
  AssessmentWorkflowStatus,
  LearnerToolEntry,
} from '../../core/domain/cbc/AssessmentTool';
import { PerformanceLevel } from '../../core/domain/cbc/CbcAssessment';
import { ConflictError, ForbiddenError, IdGenerator, NotFoundError, ValidationError } from '../../core/domain/shared/Errors';
import { StudentStatus } from '../../core/domain/user/Student';
import { UserRole } from '../../core/domain/user/User';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { AssessmentToolFilter, IAssessmentToolRepository } from '../../core/ports/repositories/IAssessmentToolRepository';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { IGuardianRepository, ITeacherRepository } from '../../core/ports/repositories/ITeacherRepository';
import { IUserRepository } from '../../core/ports/repositories/IUserRepository';
import { GuardianIdentityResolver } from '../shared/GuardianIdentityResolver';
import { AcademicActor, TeacherAssignmentAccess, sameTerm } from '../shared/TeacherAssignmentAccess';

const LEADERSHIP_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.HEAD_TEACHER,
  UserRole.DEPUTY_HEAD_TEACHER,
];

const TEACHER_ALLOWED_STATUSES: AssessmentWorkflowStatus[] = [
  'DRAFT',
  'IN_PROGRESS',
  'SUBMITTED',
  'PENDING_APPROVAL',
];

export interface CreateOrUpdateAssessmentToolDTO {
  id?: string;
  toolType: AssessmentToolType;
  title: string;
  isCustom?: boolean;
  academicYearId?: string;
  termId?: string;
  classRoomId: string;
  streamId?: string;
  learningAreaId?: string;
  strandId?: string;
  strandTitle?: string;
  subStrandId?: string;
  subStrandTitle?: string;
  specificLearningOutcome?: string;
  assessmentDate: string;
  activityDescription?: string;
  instructions?: string;
  indicators: AssessmentIndicator[];
  entries: LearnerToolEntry[];
  status?: AssessmentWorkflowStatus;
}

export interface ReviewAssessmentToolDTO {
  decision: 'APPROVE' | 'RETURN_FOR_REVISION';
  parentVisible?: boolean;
  reviewComments?: string;
}

export class AssessmentToolUseCases {
  constructor(
    private readonly toolRepository: IAssessmentToolRepository,
    private readonly cbcRepository: ICBCAssessmentRepository,
    private readonly studentRepository: IStudentRepository,
    private readonly academicRepository: IAcademicRepository,
    private readonly teacherRepository: ITeacherRepository,
    private readonly userRepository: IUserRepository,
    private readonly guardianRepository?: IGuardianRepository
  ) {}

  private isLeadership(role?: UserRole | string): boolean {
    if (!role) return false;
    return LEADERSHIP_ROLES.includes(String(role).toUpperCase() as UserRole);
  }

  private async resolvePeriod(schoolId: string, academicYearId?: string, termId?: string) {
    const years = await this.academicRepository.findAllYears(schoolId);
    const year =
      (academicYearId ? years.find((y) => y.id === academicYearId || y.name === academicYearId) : undefined) ||
      (await this.academicRepository.findCurrentYear(schoolId)) ||
      years[0];
    if (!year || year.schoolId !== schoolId) {
      throw new ValidationError('A valid academic year is required.');
    }

    const terms = await this.academicRepository.findTermsByYear(year.id);
    const term =
      (termId ? terms.find((t) => sameTerm(t.id, termId) || t.name.toLowerCase() === termId.toLowerCase()) : undefined) ||
      terms.find((t) => t.isCurrent) ||
      terms[0];
    if (!term || term.academicYearId !== year.id) {
      throw new ValidationError('A valid academic term is required.');
    }
    return { year, term };
  }

  private async resolveTeacherDisplayName(userId: string): Promise<string> {
    try {
      const u = await this.userRepository.findById(userId);
      if (u) return `${u.firstName} ${u.lastName}`.trim() || 'CBC Educator';
    } catch {
      // ignore
    }
    return 'CBC Educator';
  }

  private async getActorTeacherIdentifiers(actor: AcademicActor): Promise<string[]> {
    const ids = [actor.userId];
    try {
      const profile = await this.teacherRepository.findByUserId(actor.userId);
      if (profile && !ids.includes(profile.id)) ids.push(profile.id);
    } catch {
      // ignore
    }
    return ids;
  }

  private async validateEntriesBelongToCohort(
    schoolId: string,
    classRoomId: string,
    streamId: string | undefined,
    entries: LearnerToolEntry[]
  ): Promise<LearnerToolEntry[]> {
    const seen = new Set<string>();
    const validated: LearnerToolEntry[] = [];

    for (const entry of entries) {
      if (!entry.studentId || seen.has(entry.studentId)) continue;
      seen.add(entry.studentId);

      const student = await this.studentRepository.findById(entry.studentId);
      if (!student || student.schoolId !== schoolId) {
        throw new ForbiddenError(`Learner '${entry.studentId}' does not belong to this school.`);
      }
      if (student.classroomId !== classRoomId) {
        throw new ValidationError(
          `Learner '${student.fullName}' (${student.admissionNumber}) is not enrolled in the selected class.`
        );
      }
      if (streamId && student.streamId && student.streamId !== streamId) {
        throw new ValidationError(
          `Learner '${student.fullName}' (${student.admissionNumber}) is not enrolled in the selected stream.`
        );
      }

      validated.push({
        ...entry,
        studentName: student.fullName || entry.studentName,
        admissionNumber: student.admissionNumber || entry.admissionNumber,
        profilePhotoUrl: student.profilePhotoUrl || entry.profilePhotoUrl,
        indicatorRatings: entry.indicatorRatings || {},
        assessedAt: entry.assessedAt || new Date().toISOString(),
      });
    }
    return validated;
  }

  public async listSessions(filters: AssessmentToolFilter, actor: AcademicActor): Promise<AssessmentToolSession[]> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const isLeader = this.isLeadership(actor.role);
    if (!isLeader && actor.role !== UserRole.TEACHER) {
      throw new ForbiddenError('Assessment tool sessions are restricted to authorized teaching staff and leadership.');
    }

    const sessions = await this.toolRepository.list(actor.schoolId, filters);
    if (isLeader) return sessions;

    const actorIds = await this.getActorTeacherIdentifiers(actor);
    const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
    const allowed: AssessmentToolSession[] = [];
    for (const session of sessions) {
      const isOwner = actorIds.includes(session.teacherId);
      const canCohort = await access.can(
        actor,
        {
          schoolId: session.schoolId,
          classRoomId: session.classRoomId,
          streamId: session.streamId,
          learningAreaId: session.learningAreaId,
          academicYearId: session.academicYearId,
          termId: session.termId,
        },
        false
      );
      if (isOwner || canCohort) {
        allowed.push(session);
      }
    }
    return allowed;
  }

  public async getSessionById(id: string, actor: AcademicActor): Promise<AssessmentToolSession> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const session = await this.toolRepository.findById(actor.schoolId, id);
    if (!session) throw new NotFoundError('Assessment session', id);

    if (this.isLeadership(actor.role)) return session;
    if (actor.role !== UserRole.TEACHER) {
      throw new ForbiddenError('Access denied.');
    }

    const actorIds = await this.getActorTeacherIdentifiers(actor);
    const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
    const permitted =
      actorIds.includes(session.teacherId) ||
      (await access.can(
        actor,
        {
          schoolId: session.schoolId,
          classRoomId: session.classRoomId,
          streamId: session.streamId,
          learningAreaId: session.learningAreaId,
          academicYearId: session.academicYearId,
          termId: session.termId,
        },
        false
      ));
    if (!permitted) throw new ForbiddenError('You are not authorized to view this assessment session.');
    return session;
  }

  public async createSession(dto: CreateOrUpdateAssessmentToolDTO, actor: AcademicActor): Promise<AssessmentToolSession> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const isLeader = this.isLeadership(actor.role);
    if (!isLeader && actor.role !== UserRole.TEACHER) {
      throw new ForbiddenError('Only teachers and academic leadership may create assessments.');
    }

    const { year, term } = await this.resolvePeriod(actor.schoolId, dto.academicYearId, dto.termId);

    const classroom = await this.academicRepository.findClassById(dto.classRoomId);
    if (!classroom || classroom.schoolId !== actor.schoolId) {
      throw new NotFoundError('Classroom', dto.classRoomId);
    }

    let streamName: string | undefined;
    if (dto.streamId) {
      const stream = await this.academicRepository.findStreamById(dto.streamId);
      if (!stream || stream.classRoomId !== classroom.id) {
        throw new ValidationError('Selected stream does not belong to the selected class.');
      }
      streamName = stream.name;
    }

    let learningAreaName: string | undefined;
    if (dto.learningAreaId) {
      const area = await this.academicRepository.findLearningAreaById(dto.learningAreaId);
      if (!area || area.schoolId !== actor.schoolId) {
        throw new NotFoundError('Learning area', dto.learningAreaId);
      }
      learningAreaName = area.name;
    } else if (['FORMATIVE', 'SUMMATIVE', 'READING', 'MATHEMATICS'].includes(dto.toolType)) {
      throw new ValidationError('Learning area is required for this assessment tool.');
    }

    const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
    await access.assert(
      actor,
      {
        schoolId: actor.schoolId,
        classRoomId: classroom.id,
        streamId: dto.streamId,
        learningAreaId: dto.learningAreaId,
        academicYearId: year.id,
        termId: term.id,
      },
      false
    );

    if (!dto.indicators || dto.indicators.length === 0) {
      throw new ValidationError('Add at least one assessment indicator.');
    }

    const existingSessions = await this.toolRepository.list(actor.schoolId, {
      academicYearId: year.id,
      termId: term.id,
      classRoomId: classroom.id,
      toolType: dto.toolType,
    });

    const normalizedTitle = dto.title.trim().toLowerCase();
    const dup = existingSessions.find(
      (s) =>
        s.teacherId === actor.userId &&
        (s.streamId || '') === (dto.streamId || '') &&
        (s.learningAreaId || '') === (dto.learningAreaId || '') &&
        s.assessmentDate === dto.assessmentDate &&
        s.title.trim().toLowerCase() === normalizedTitle
    );
    if (dup) {
      throw new ConflictError(
        `An assessment titled "${dto.title.trim()}" already exists for this class and date. Open it from My Assessments to continue editing.`
      );
    }

    const validatedEntries = await this.validateEntriesBelongToCohort(
      actor.schoolId,
      classroom.id,
      dto.streamId,
      dto.entries || []
    );

    const requestedStatus = dto.status || 'DRAFT';
    const safeStatus: AssessmentWorkflowStatus = isLeader
      ? requestedStatus
      : TEACHER_ALLOWED_STATUSES.includes(requestedStatus)
      ? requestedStatus === 'SUBMITTED'
        ? 'PENDING_APPROVAL'
        : requestedStatus
      : 'DRAFT';

    const now = new Date().toISOString();
    const teacherName = await this.resolveTeacherDisplayName(actor.userId);

    const session: AssessmentToolSession = {
      id: IdGenerator.generate(),
      schoolId: actor.schoolId,
      teacherId: actor.userId,
      teacherName,
      toolType: dto.toolType,
      title: dto.title.trim(),
      isCustom: Boolean(dto.isCustom),
      academicYearId: year.id,
      termId: term.id,
      classRoomId: classroom.id,
      className: classroom.name,
      streamId: dto.streamId || undefined,
      streamName,
      learningAreaId: dto.learningAreaId || undefined,
      learningAreaName,
      strandId: dto.strandId || undefined,
      strandTitle: dto.strandTitle || undefined,
      subStrandId: dto.subStrandId || undefined,
      subStrandTitle: dto.subStrandTitle || undefined,
      specificLearningOutcome: dto.specificLearningOutcome || undefined,
      assessmentDate: dto.assessmentDate,
      activityDescription: dto.activityDescription || undefined,
      instructions: dto.instructions || undefined,
      indicators: dto.indicators,
      entries: validatedEntries,
      status: safeStatus,
      parentVisible: safeStatus === 'APPROVED' && isLeader,
      submittedAt: ['SUBMITTED', 'PENDING_APPROVAL', 'APPROVED'].includes(safeStatus) ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };

    await this.toolRepository.save(session);
    return session;
  }

  public async updateSession(
    id: string,
    dto: Partial<CreateOrUpdateAssessmentToolDTO>,
    actor: AcademicActor
  ): Promise<AssessmentToolSession> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const existing = await this.toolRepository.findById(actor.schoolId, id);
    if (!existing) throw new NotFoundError('Assessment session', id);

    const isLeader = this.isLeadership(actor.role);
    const actorIds = await this.getActorTeacherIdentifiers(actor);
    if (!isLeader && (actor.role !== UserRole.TEACHER || !actorIds.includes(existing.teacherId))) {
      throw new ForbiddenError('You may only update your own assessment records.');
    }

    if (!isLeader && existing.status === 'APPROVED') {
      throw new ForbiddenError('Approved assessments are locked. Contact school leadership to reopen or revise.');
    }

    const targetClassId = dto.classRoomId || existing.classRoomId;
    const targetStreamId = dto.streamId !== undefined ? dto.streamId : existing.streamId;
    const targetLearningAreaId = dto.learningAreaId !== undefined ? dto.learningAreaId : existing.learningAreaId;

    const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
    await access.assert(
      actor,
      {
        schoolId: actor.schoolId,
        classRoomId: targetClassId,
        streamId: targetStreamId,
        learningAreaId: targetLearningAreaId,
        academicYearId: dto.academicYearId || existing.academicYearId,
        termId: dto.termId || existing.termId,
      },
      false
    );

    const validatedEntries =
      dto.entries !== undefined
        ? await this.validateEntriesBelongToCohort(actor.schoolId, targetClassId, targetStreamId, dto.entries)
        : existing.entries;

    let nextStatus = existing.status;
    if (dto.status) {
      if (isLeader) {
        nextStatus = dto.status;
      } else if (TEACHER_ALLOWED_STATUSES.includes(dto.status)) {
        nextStatus = dto.status === 'SUBMITTED' ? 'PENDING_APPROVAL' : dto.status;
      } else {
        throw new ForbiddenError('Only academic leadership may approve assessments or publish them to parents.');
      }
    }

    const now = new Date().toISOString();
    const updated: AssessmentToolSession = {
      ...existing,
      title: dto.title ? dto.title.trim() : existing.title,
      streamId: targetStreamId || undefined,
      learningAreaId: targetLearningAreaId || undefined,
      strandId: dto.strandId !== undefined ? dto.strandId : existing.strandId,
      strandTitle: dto.strandTitle !== undefined ? dto.strandTitle : existing.strandTitle,
      subStrandId: dto.subStrandId !== undefined ? dto.subStrandId : existing.subStrandId,
      subStrandTitle: dto.subStrandTitle !== undefined ? dto.subStrandTitle : existing.subStrandTitle,
      specificLearningOutcome:
        dto.specificLearningOutcome !== undefined ? dto.specificLearningOutcome : existing.specificLearningOutcome,
      assessmentDate: dto.assessmentDate || existing.assessmentDate,
      activityDescription:
        dto.activityDescription !== undefined ? dto.activityDescription : existing.activityDescription,
      instructions: dto.instructions !== undefined ? dto.instructions : existing.instructions,
      indicators: dto.indicators && dto.indicators.length > 0 ? dto.indicators : existing.indicators,
      entries: validatedEntries,
      status: nextStatus,
      parentVisible: nextStatus === 'APPROVED' ? existing.parentVisible : false,
      submittedAt:
        ['SUBMITTED', 'PENDING_APPROVAL', 'APPROVED'].includes(nextStatus) && !existing.submittedAt
          ? now
          : existing.submittedAt,
      updatedAt: now,
    };

    await this.toolRepository.save(updated);
    return updated;
  }

  public async reviewSession(
    id: string,
    dto: ReviewAssessmentToolDTO,
    actor: AcademicActor
  ): Promise<AssessmentToolSession> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    if (!this.isLeadership(actor.role)) {
      throw new ForbiddenError('Only school leadership may approve or return assessment records.');
    }

    const existing = await this.toolRepository.findById(actor.schoolId, id);
    if (!existing) throw new NotFoundError('Assessment session', id);

    const reviewerName = await this.resolveTeacherDisplayName(actor.userId);
    const now = new Date().toISOString();
    const nextStatus: AssessmentWorkflowStatus =
      dto.decision === 'APPROVE' ? 'APPROVED' : 'RETURNED_FOR_REVISION';

    const updated: AssessmentToolSession = {
      ...existing,
      status: nextStatus,
      parentVisible: nextStatus === 'APPROVED' ? (dto.parentVisible ?? true) : false,
      reviewedByUserId: actor.userId,
      reviewedByName: reviewerName,
      reviewedAt: now,
      reviewComments: dto.reviewComments?.trim() || existing.reviewComments,
      updatedAt: now,
    };

    await this.toolRepository.save(updated);
    return updated;
  }

  public async deleteSession(id: string, actor: AcademicActor): Promise<void> {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const existing = await this.toolRepository.findById(actor.schoolId, id);
    if (!existing) throw new NotFoundError('Assessment session', id);

    const isLeader = this.isLeadership(actor.role);
    const actorIds = await this.getActorTeacherIdentifiers(actor);
    if (!isLeader && (actor.role !== UserRole.TEACHER || !actorIds.includes(existing.teacherId))) {
      throw new ForbiddenError('You may only delete your own assessment sessions.');
    }
    if (!isLeader && existing.status === 'APPROVED') {
      throw new ForbiddenError('Approved assessment records cannot be deleted by teachers.');
    }
    await this.toolRepository.delete(actor.schoolId, id);
  }

  public async getLearnerPortfolio(studentId: string, actor: AcademicActor) {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const student = await this.studentRepository.findById(studentId);
    if (!student || student.schoolId !== actor.schoolId) {
      throw new NotFoundError('Learner', studentId);
    }

    const isParent = actor.role === UserRole.PARENT || actor.role === UserRole.GUARDIAN;
    const isLeader = this.isLeadership(actor.role);
    let teacherSubjectIds: Set<string> | null = null;

    if (isParent) {
      if (!this.guardianRepository) {
        throw new ForbiddenError('Guardian access verification is unavailable.');
      }
      const linked = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
        permission: 'academics',
        userId: actor.userId,
        guardianRepository: this.guardianRepository,
        studentRepository: this.studentRepository,
        userRepository: this.userRepository,
      });
      if (!linked.studentIds.includes(studentId)) {
        throw new ForbiddenError('Access denied: You may only view the assessment portfolio for your registered children.');
      }
    } else if (actor.role === UserRole.TEACHER) {
      const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
      const canCohort = await access.can(
        actor,
        { schoolId: student.schoolId, classRoomId: student.classroomId, streamId: student.streamId },
        false
      );
      if (!canCohort) {
        throw new ForbiddenError('You are not assigned to this learner’s class.');
      }
      const isClassTeacher = await access.canClassTeacher(actor, {
        schoolId: student.schoolId,
        classRoomId: student.classroomId,
        streamId: student.streamId,
      });
      if (!isClassTeacher) {
        const assigned = await access.assignments(actor);
        teacherSubjectIds = new Set(assigned.subjects.map((s) => s.learningAreaId));
      }
    } else if (!isLeader) {
      throw new ForbiddenError('Access denied.');
    }

    const [toolSessions, formatives, summatives, reportCards, learningAreas, years] = await Promise.all([
      this.toolRepository.list(actor.schoolId, { studentId }),
      this.cbcRepository.findFormatives({ studentId }),
      this.cbcRepository.findSummatives({ studentId }),
      this.cbcRepository.findReportCardsByStudent(studentId),
      this.academicRepository.findAllLearningAreas({ schoolId: actor.schoolId }).catch(() => []),
      this.academicRepository.findAllYears(actor.schoolId).catch(() => []),
    ]);

    const areaMap = new Map(learningAreas.map((a) => [a.id, a.name]));
    const termPairs = await Promise.all(
      years.map(async (y) => ({ year: y, terms: await this.academicRepository.findTermsByYear(y.id).catch(() => []) }))
    );
    const yearMap = new Map(years.map((y) => [y.id, y.name]));
    const termMap = new Map(termPairs.flatMap((p) => p.terms.map((t) => [t.id, t.name])));

    const toolEntries = toolSessions
      .filter((session) => {
        if (isParent) {
          // Strict parent approval & visibility gate
          return session.status === 'APPROVED' && session.parentVisible === true;
        }
        if (teacherSubjectIds && session.learningAreaId && !teacherSubjectIds.has(session.learningAreaId)) {
          return false;
        }
        return true;
      })
      .map((session) => {
        const entry = session.entries.find((e) => e.studentId === studentId)!;
        return {
          sessionId: session.id,
          toolType: session.toolType,
          title: session.title,
          assessmentDate: session.assessmentDate,
          academicYearId: session.academicYearId,
          academicYearName: yearMap.get(session.academicYearId) || session.academicYearId,
          termId: session.termId,
          termName: termMap.get(session.termId) || session.termId,
          learningAreaId: session.learningAreaId,
          learningAreaName:
            session.learningAreaName || (session.learningAreaId ? areaMap.get(session.learningAreaId) : undefined),
          strandTitle: session.strandTitle,
          subStrandTitle: session.subStrandTitle,
          specificLearningOutcome: session.specificLearningOutcome,
          teacherName: session.teacherName || 'CBC Educator',
          status: session.status,
          parentVisible: session.parentVisible,
          indicators: session.indicators,
          entry,
        };
      });

    const filteredFormatives = formatives
      .filter((f) => !teacherSubjectIds || teacherSubjectIds.has(f.learningAreaId))
      .map((f) => {
        const j = f.toJSON();
        return {
          ...j,
          learningAreaName: areaMap.get(j.learningAreaId) || j.learningAreaId,
          academicYearName: yearMap.get(j.academicYearId) || j.academicYearId,
          termName: termMap.get(j.termId) || j.termId,
        };
      });

    const filteredSummatives = summatives
      .filter((s) => !teacherSubjectIds || teacherSubjectIds.has(s.learningAreaId))
      .map((s) => {
        const j = s.toJSON();
        return {
          ...j,
          learningAreaName: areaMap.get(j.learningAreaId) || j.learningAreaId,
          academicYearName: yearMap.get(j.academicYearId) || j.academicYearId,
          termName: termMap.get(j.termId) || j.termId,
        };
      });

    return {
      student: {
        id: student.id,
        fullName: student.fullName,
        admissionNumber: student.admissionNumber,
        gradeLevel: student.gradeLevel,
        classroomId: student.classroomId,
        streamId: student.streamId,
        profilePhotoUrl: student.profilePhotoUrl,
      },
      toolAssessments: toolEntries,
      formativeAssessments: filteredFormatives,
      summativeAssessments: filteredSummatives,
      reportCards: reportCards.map((r) => ({
        ...r.toJSON(),
        academicYearName: yearMap.get(r.academicYearId) || r.academicYearId,
        termName: termMap.get(r.termId) || r.termId,
      })),
    };
  }

  public async getSummaryAndMonitoring(
    filters: { academicYearId?: string; termId?: string },
    actor: AcademicActor
  ) {
    if (!actor?.schoolId) throw new ForbiddenError('A school-scoped account is required.');
    const isLeader = this.isLeadership(actor.role);
    if (!isLeader && actor.role !== UserRole.TEACHER) {
      throw new ForbiddenError('Summary metrics are restricted to teaching staff and academic leadership.');
    }

    const { year, term } = await this.resolvePeriod(actor.schoolId, filters.academicYearId, filters.termId);

    const [allStudents, classes, allTeachers, allSessions, allFormatives, allSummatives] = await Promise.all([
      this.studentRepository.findAll({ schoolId: actor.schoolId }),
      this.academicRepository.findAllClasses(actor.schoolId),
      this.teacherRepository.findAll(),
      this.toolRepository.list(actor.schoolId, { academicYearId: year.id, termId: term.id }),
      this.cbcRepository.findFormatives({ academicYearId: year.id, termId: term.id }),
      this.cbcRepository.findSummatives({ academicYearId: year.id, termId: term.id }),
    ]);

    const activeStudents = allStudents.filter((s) => s.status === StudentStatus.ACTIVE);
    let scopedStudents = activeStudents;
    let scopedClasses = classes;
    let scopedSessions = allSessions;

    if (!isLeader && actor.role === UserRole.TEACHER) {
      const access = new TeacherAssignmentAccess(this.academicRepository, this.teacherRepository);
      const assigned = await access.assignments(actor, { academicYearId: year.id, termId: term.id });
      const classIds = new Set<string>();
      for (const a of [...assigned.classes, ...assigned.subjects]) {
        if (a.classRoomId) classIds.add(a.classRoomId);
        else if (a.streamId) {
          const st = await this.academicRepository.findStreamById(a.streamId);
          if (st) classIds.add(st.classRoomId);
        }
      }
      scopedClasses = classes.filter((c) => classIds.has(c.id));
      scopedStudents = activeStudents.filter((s) => {
        const classMatch = s.classroomId && classIds.has(s.classroomId);
        if (!classMatch) return false;
        const cohortChecks = [...assigned.classes, ...assigned.subjects].filter(
          (a) => a.classRoomId === s.classroomId || (!a.classRoomId && a.streamId === s.streamId)
        );
        return cohortChecks.some((a) => !a.streamId || a.streamId === s.streamId);
      });
      const actorIds = await this.getActorTeacherIdentifiers(actor);
      scopedSessions = allSessions.filter((s) => actorIds.includes(s.teacherId) || classIds.has(s.classRoomId));
    }

    const scopedStudentIds = new Set(scopedStudents.map((s) => s.id));
    const scopedFormatives = allFormatives.filter((f) => scopedStudentIds.has(f.studentId));
    const scopedSummatives = allSummatives.filter((s) => scopedStudentIds.has(s.studentId));

    const assessedStudentIds = new Set<string>();
    const distribution: Record<PerformanceLevel, number> = { EE: 0, ME: 0, AE: 0, BE: 0 };

    for (const session of scopedSessions) {
      for (const entry of session.entries || []) {
        if (scopedStudentIds.has(entry.studentId)) {
          assessedStudentIds.add(entry.studentId);
        }
        const ratings = Object.values(entry.indicatorRatings || {});
        if (ratings.length > 0) {
          for (const lvl of ratings) {
            if (lvl in distribution) distribution[lvl as PerformanceLevel]++;
          }
        } else if (entry.overallLevel && entry.overallLevel in distribution) {
          distribution[entry.overallLevel]++;
        }
      }
    }
    for (const f of scopedFormatives) {
      assessedStudentIds.add(f.studentId);
      if (f.performanceLevel in distribution) distribution[f.performanceLevel]++;
    }
    for (const s of scopedSummatives) {
      assessedStudentIds.add(s.studentId);
      if (s.overallPerformanceLevel in distribution) distribution[s.overallPerformanceLevel]++;
    }

    const totalLearners = scopedStudents.length;
    const conductedSessionsCount = scopedSessions.filter((s) =>
      ['SUBMITTED', 'PENDING_APPROVAL', 'APPROVED'].includes(s.status)
    ).length;
    const pendingSessionsCount = scopedSessions.filter((s) =>
      ['DRAFT', 'IN_PROGRESS', 'PENDING_APPROVAL', 'RETURNED_FOR_REVISION'].includes(s.status)
    ).length;

    const totalRatings = distribution.EE + distribution.ME + distribution.AE + distribution.BE;
    const proficientCount = distribution.EE + distribution.ME;

    const completionPercentage =
      totalLearners > 0 ? Math.min(100, Math.round((assessedStudentIds.size / totalLearners) * 100)) : 0;
    const competencyProgressPercentage =
      totalRatings > 0 ? Math.round((proficientCount / totalRatings) * 100) : 0;

    // Class-level completion breakdown (useful for both teachers and admins)
    const classMonitoring = scopedClasses.map((cls) => {
      const clsStudents = scopedStudents.filter((s) => s.classroomId === cls.id);
      const clsStudentIds = new Set(clsStudents.map((s) => s.id));
      const clsSessions = scopedSessions.filter((s) => s.classRoomId === cls.id);
      const clsAssessed = new Set<string>();
      for (const sess of clsSessions) {
        for (const e of sess.entries || []) {
          if (clsStudentIds.has(e.studentId)) clsAssessed.add(e.studentId);
        }
      }
      for (const f of scopedFormatives) {
        if (clsStudentIds.has(f.studentId)) clsAssessed.add(f.studentId);
      }
      for (const s of scopedSummatives) {
        if (clsStudentIds.has(s.studentId)) clsAssessed.add(s.studentId);
      }
      const clsPending = clsSessions.filter((s) =>
        ['DRAFT', 'IN_PROGRESS', 'PENDING_APPROVAL', 'RETURNED_FOR_REVISION'].includes(s.status)
      ).length;
      const clsApproved = clsSessions.filter((s) => s.status === 'APPROVED').length;
      const pct = clsStudents.length > 0 ? Math.round((clsAssessed.size / clsStudents.length) * 100) : 0;
      return {
        classRoomId: cls.id,
        className: cls.name,
        gradeLevel: cls.gradeLevel,
        totalLearners: clsStudents.length,
        assessedLearners: clsAssessed.size,
        completionPercentage: pct,
        sessionsCount: clsSessions.length,
        approvedCount: clsApproved,
        pendingCount: clsPending,
      };
    });

    // Teacher-level monitoring (for leadership)
    let teacherActivity: Array<{
      teacherId: string;
      teacherName: string;
      totalSessions: number;
      submittedOrApproved: number;
      pendingApproval: number;
      drafts: number;
    }> = [];

    if (isLeader) {
      const userMap = new Map<string, string>();
      for (const t of allTeachers) {
        const u = await this.userRepository.findById(t.userId).catch(() => null);
        if (u && (!u.schoolId || u.schoolId === actor.schoolId)) userMap.set(t.userId, `${u.firstName} ${u.lastName}`.trim());
      }
      const byTeacher = new Map<string, AssessmentToolSession[]>();
      for (const sess of allSessions) {
        const list = byTeacher.get(sess.teacherId) || [];
        list.push(sess);
        byTeacher.set(sess.teacherId, list);
      }
      teacherActivity = Array.from(byTeacher.entries()).map(([tid, list]) => ({
        teacherId: tid,
        teacherName: list[0]?.teacherName || userMap.get(tid) || 'Teacher',
        totalSessions: list.length,
        submittedOrApproved: list.filter((s) => ['SUBMITTED', 'APPROVED'].includes(s.status)).length,
        pendingApproval: list.filter((s) => s.status === 'PENDING_APPROVAL').length,
        drafts: list.filter((s) => ['DRAFT', 'IN_PROGRESS', 'RETURNED_FOR_REVISION'].includes(s.status)).length,
      }));
    }

    return {
      academicYearId: year.id,
      academicYearName: year.name,
      termId: term.id,
      termName: term.name,
      totalLearners,
      assessedLearners: assessedStudentIds.size,
      assessmentsConducted: conductedSessionsCount + scopedFormatives.length + scopedSummatives.length,
      toolSessionsConducted: conductedSessionsCount,
      assessmentsPending: pendingSessionsCount,
      completionPercentage,
      competencyProgressPercentage,
      distribution,
      classMonitoring,
      teacherActivity,
      pendingApprovalSessions: isLeader
        ? allSessions.filter((s) => ['PENDING_APPROVAL', 'SUBMITTED'].includes(s.status))
        : [],
    };
  }
}
