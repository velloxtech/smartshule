import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { EmployeeRegistryService } from '../../../application/hr/EmployeeRegistryService';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

export const EmployeeDraftSchema = z.object({
  userId: z.string().min(1), teacherId: z.string().optional(),
  employeeCategory: z.enum(['TEACHING','NON_TEACHING','ADMINISTRATIVE','MANAGEMENT','SUPPORT','TEMPORARY','CONTRACT','INTERN','TRAINEE']).optional(),
  employmentType: z.string().max(40).optional(), employmentStatus: z.string().max(40).optional(),
  jobTitle: z.string().max(150).optional(), department: z.string().max(150).optional(),
  startDate: z.string().max(50).optional(), contractStartDate: z.string().optional(), contractEndDate: z.string().optional(),
  reportingManagerUserId: z.string().optional(), profileData: z.record(z.string(), z.unknown()).optional(),
  completionStatus: z.enum(['DRAFT','IN_PROGRESS','COMPLETE']).optional()
});
export const ComplianceDraftSchema = z.object({
  employeeProfileId:z.string().optional(),agency:z.enum(['KRA','NSSF','SHA','AHL','TSC','NITA','DOSHS','ODPC','IMMIGRATION']),
  recordType:z.enum(['REGISTRATION','RETURN','PAYMENT','VERIFICATION','INSPECTION','RENEWAL','TRAINING','INCIDENT']),
  obligationName:z.string().min(1).max(180),period:z.string().max(20).optional(),status:z.enum(['PENDING','REQUIRES_VERIFICATION','SUBMITTED','PAID','COMPLIANT','ACTION_REQUIRED','OVERDUE','NOT_APPLICABLE']).optional(),
  dueDate:z.string().optional(),submittedAt:z.string().optional(),paidAt:z.string().optional(),expiresAt:z.string().optional(),filingReference:z.string().max(180).optional(),paymentReference:z.string().max(180).optional(),responsibleUserId:z.string().optional(),evidenceMetadata:z.record(z.string(),z.unknown()).optional()
});

export class EmployeeRegistryController {
  constructor(private readonly service: EmployeeRegistryService) {}
  compliance = async (req: AuthenticatedRequest,res:Response,next:NextFunction)=>{try{return res.json({success:true,data:await this.service.compliance(this.actor(req))});}catch(error){return next(error);}};
  createCompliance = async (req:AuthenticatedRequest,res:Response,next:NextFunction)=>{try{return res.status(201).json({success:true,data:await this.service.saveCompliance(this.actor(req),req.body)});}catch(error){return next(error);}};
  updateCompliance = async (req:AuthenticatedRequest,res:Response,next:NextFunction)=>{try{return res.json({success:true,data:await this.service.saveCompliance(this.actor(req),req.body,String(req.params.id))});}catch(error){return next(error);}};
  candidates = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { return res.json({ success: true, data: await this.service.candidates(this.actor(req), typeof req.query.q === 'string' ? req.query.q : '') }); }
    catch (error) { return next(error); }
  };
  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const rows = await this.service.list(this.actor(req), { q: typeof req.query.q === 'string' ? req.query.q : undefined, status: typeof req.query.status === 'string' ? req.query.status : undefined, category: typeof req.query.category === 'string' ? req.query.category : undefined });
      return res.json({ success: true, data: rows });
    } catch (error) { return next(error); }
  };
  get = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { const row = await this.service.get(this.actor(req), String(req.params.id)); return row ? res.json({ success: true, data: row }) : res.status(404).json({ success: false, message: 'Employee not found.' }); }
    catch (error) { return next(error); }
  };
  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { const row = await this.service.saveDraft(this.actor(req), req.body); return res.status(201).json({ success: true, data: row }); }
    catch (error) { return next(error); }
  };
  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { const row = await this.service.saveDraft(this.actor(req), req.body, String(req.params.id)); return res.json({ success: true, data: row }); }
    catch (error) { return next(error); }
  };
  private actor(req: AuthenticatedRequest) {
    if (!req.user?.schoolId) throw new Error('A school context is required.');
    return { userId: req.user.userId, schoolId: req.user.schoolId, role: req.user.role };
  }
}
