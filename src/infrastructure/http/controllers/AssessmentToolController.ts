import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AssessmentToolUseCases } from '../../../application/cbc/AssessmentToolUseCases';
import { ASSESSMENT_TOOL_TYPES, ASSESSMENT_WORKFLOW_STATUSES } from '../../../core/domain/cbc/AssessmentTool';
import { CoreCompetency, CoreValue, PerformanceLevel } from '../../../core/domain/cbc/CbcAssessment';
import { SystemLogUseCases } from '../../../application/system-logs/SystemLogUseCases';

const IndicatorSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(300),
  description: z.string().max(1000).optional(),
  category: z.string().max(150).optional(),
  outcomeRef: z.string().max(300).optional(),
});

const LearnerEntrySchema = z.object({
  studentId: z.string().min(1),
  studentName: z.string().optional().default(''),
  admissionNumber: z.string().optional().default(''),
  profilePhotoUrl: z.string().optional(),
  indicatorRatings: z.record(z.string(), z.nativeEnum(PerformanceLevel)).default({}),
  overallLevel: z.nativeEnum(PerformanceLevel).optional(),
  generalObservations: z.string().max(4000).optional(),
  strengths: z.string().max(4000).optional(),
  areasRequiringSupport: z.string().max(4000).optional(),
  recommendedIntervention: z.string().max(4000).optional(),
  evidenceOfLearning: z.string().max(4000).optional(),
  teacherRemarks: z.string().max(4000).optional(),
  observationCategory: z.string().max(200).optional(),
  readingActivity: z.string().max(300).optional(),
  targetedCompetencies: z.array(z.nativeEnum(CoreCompetency)).optional(),
  valuesObserved: z.array(z.nativeEnum(CoreValue)).optional(),
  assessedAt: z.string().optional(),
});

export const CreateAssessmentToolSessionSchema = z.object({
  toolType: z.enum(ASSESSMENT_TOOL_TYPES as [string, ...string[]]),
  title: z.string().min(2, 'Assessment title is required').max(200),
  isCustom: z.boolean().optional(),
  academicYearId: z.string().optional(),
  termId: z.string().optional(),
  classRoomId: z.string().min(1, 'Class is required'),
  streamId: z.string().optional(),
  learningAreaId: z.string().optional(),
  strandId: z.string().optional(),
  strandTitle: z.string().optional(),
  subStrandId: z.string().optional(),
  subStrandTitle: z.string().optional(),
  specificLearningOutcome: z.string().max(1000).optional(),
  assessmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Assessment date must be YYYY-MM-DD'),
  activityDescription: z.string().max(2000).optional(),
  instructions: z.string().max(2000).optional(),
  indicators: z.array(IndicatorSchema).min(1, 'At least one indicator is required'),
  entries: z.array(LearnerEntrySchema).default([]),
  status: z.enum(ASSESSMENT_WORKFLOW_STATUSES as [string, ...string[]]).optional(),
});

export const UpdateAssessmentToolSessionSchema = CreateAssessmentToolSessionSchema.partial();

export const ReviewAssessmentToolSessionSchema = z.object({
  decision: z.enum(['APPROVE', 'RETURN_FOR_REVISION']),
  parentVisible: z.boolean().optional(),
  reviewComments: z.string().max(2000).optional(),
});

export class AssessmentToolController {
  constructor(
    private readonly useCases: AssessmentToolUseCases,
    private readonly systemLogUseCases?: SystemLogUseCases
  ) {}

  public summary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.useCases.getSummaryAndMonitoring(
        {
          academicYearId: req.query.academicYearId as string | undefined,
          termId: req.query.termId as string | undefined,
        },
        (req as any).user
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };

  public reportingRecords = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.useCases.getReportingRecords({academicYearId: req.query.academicYearId as string | undefined, termId: req.query.termId as string | undefined}, (req as any).user);
      return res.status(200).json({success: true, data});
    } catch (error) { next(error); }
  };

  public listSessions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.useCases.listSessions(
        {
          academicYearId: req.query.academicYearId as string | undefined,
          termId: req.query.termId as string | undefined,
          classRoomId: req.query.classRoomId as string | undefined,
          streamId: req.query.streamId as string | undefined,
          learningAreaId: req.query.learningAreaId as string | undefined,
          toolType: req.query.toolType as string | undefined,
          status: req.query.status as string | undefined,
          studentId: req.query.studentId as string | undefined,
        },
        (req as any).user
      );
      return res.status(200).json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  };

  public getSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.useCases.getSessionById(req.params.id as string, (req as any).user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };

  public createSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const data = await this.useCases.createSession(req.body, user);
      this.systemLogUseCases
        ?.log({
          schoolId: user?.schoolId || 'school-001',
          level: 'AUDIT',
          category: 'ACADEMICS',
          action: 'ASSESSMENT_TOOL_SAVED',
          actorUserId: user?.userId || user?.id,
          actorEmail: user?.email,
          actorRole: user?.role,
          ipAddress: req.ip || (req.socket?.remoteAddress as string),
          status: 'SUCCESS',
          details: `Created ${data.toolType} assessment "${data.title}" (${data.entries.length} learners, status ${data.status})`,
          metadata: { sessionId: data.id, toolType: data.toolType, classRoomId: data.classRoomId },
        })
        .catch(() => {});
      return res.status(201).json({ success: true, message: 'Assessment saved successfully', data });
    } catch (err) {
      next(err);
    }
  };

  public updateSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const data = await this.useCases.updateSession(req.params.id as string, req.body, user);
      this.systemLogUseCases
        ?.log({
          schoolId: user?.schoolId || 'school-001',
          level: 'AUDIT',
          category: 'ACADEMICS',
          action: 'ASSESSMENT_TOOL_UPDATED',
          actorUserId: user?.userId || user?.id,
          actorEmail: user?.email,
          actorRole: user?.role,
          ipAddress: req.ip || (req.socket?.remoteAddress as string),
          status: 'SUCCESS',
          details: `Updated ${data.toolType} assessment "${data.title}" (${data.entries.length} learners, status ${data.status})`,
          metadata: { sessionId: data.id, toolType: data.toolType, status: data.status },
        })
        .catch(() => {});
      return res.status(200).json({ success: true, message: 'Assessment updated successfully', data });
    } catch (err) {
      next(err);
    }
  };

  public reviewSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const data = await this.useCases.reviewSession(req.params.id as string, req.body, user);
      this.systemLogUseCases
        ?.log({
          schoolId: user?.schoolId || 'school-001',
          level: 'AUDIT',
          category: 'ACADEMICS',
          action: 'ASSESSMENT_TOOL_REVIEWED',
          actorUserId: user?.userId || user?.id,
          actorEmail: user?.email,
          actorRole: user?.role,
          ipAddress: req.ip || (req.socket?.remoteAddress as string),
          status: 'SUCCESS',
          details: `Reviewed assessment "${data.title}": ${data.status} (parentVisible=${data.parentVisible})`,
          metadata: { sessionId: data.id, status: data.status, parentVisible: data.parentVisible },
        })
        .catch(() => {});
      return res.status(200).json({ success: true, message: 'Assessment review saved', data });
    } catch (err) {
      next(err);
    }
  };

  public deleteSession = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.useCases.deleteSession(req.params.id as string, (req as any).user);
      return res.status(200).json({ success: true, message: 'Assessment session deleted' });
    } catch (err) {
      next(err);
    }
  };

  public learnerPortfolio = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.useCases.getLearnerPortfolio(req.params.studentId as string, (req as any).user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };
}
