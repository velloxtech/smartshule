import {Request,Response,NextFunction} from 'express';
import {z} from 'zod';
import {LearnerSupportUseCases,isSupportParent} from '../../../application/learner-support/LearnerSupportUseCases';
import {AuthenticatedRequest} from '../middlewares/authMiddleware';
import {DocumentRegistry} from '../../../application/documents/DocumentRegistry';
import {ForbiddenError} from '../../../core/domain/shared/Errors';
const id=z.string().trim().min(1).max(200), text=z.string().trim().max(4000), date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/), revision=z.number().int().min(1);
const entry={date,observedLearningNeed:text.min(1),baselineEvidence:text.min(1),interventionProvided:text.optional(),progressEvidence:text.optional(),nextAction:text.optional(),status:z.enum(['ACTIVE','MONITORING','RESOLVED','DISMISSED']),reviewDate:date.optional()};
export const CreateSupportSchema=z.object({...entry,studentId:id,learningAreaId:id,academicYearId:id,termId:id,topicType:z.enum(['STRAND','SUB_STRAND']).optional(),topicId:id.optional()}).strict();
export const SupportEntrySchema=z.object({...entry,revision}).strict();
export const HomeActivitySchema=z.object({revision,goal:text.min(1),activity:text.min(1),resources:text.optional(),minutes:z.number().int().min(1).max(30),checkUnderstanding:text.min(1)}).strict();
export const SupportFeedbackSchema=z.object({revision,activityId:id,attempted:z.boolean(),note:text.optional()}).strict();
export const SupportReviewSchema=z.object({revision,note:text.min(1)}).strict();
export class LearnerSupportController {
  constructor(private useCases:LearnerSupportUseCases,private registry:DocumentRegistry){}
  private handle=(action:(req:AuthenticatedRequest)=>Promise<unknown>,status=200)=>async(req:Request,res:Response,next:NextFunction)=>{
    try{res.setHeader('Cache-Control','private, no-store');res.status(status).json({success:true,data:await action(req as AuthenticatedRequest)});}catch(error){next(error);}
  };
  list=this.handle(req=>this.useCases.overview(req.user!,z.object({schoolId:id.optional(),academicYearId:id.optional(),termId:id.optional(),classRoomId:id.optional(),learningAreaId:id.optional(),studentId:id.optional()}).strict().parse(req.query)));
  summary=this.handle(async req=>{const result=await this.useCases.overview(req.user!);return{stats:result.stats};});
  get=this.handle(req=>this.useCases.get(req.user!,id.parse(req.params.id)));
  create=this.handle(req=>this.useCases.create(req.user!,req.body),201);
  addEntry=this.handle(req=>this.useCases.addEntry(req.user!,id.parse(req.params.id),req.body));
  home=this.handle(req=>this.useCases.shareHomeActivity(req.user!,id.parse(req.params.id),req.body));
  feedback=this.handle(req=>this.useCases.parentFeedback(req.user!,id.parse(req.params.id),req.body));
  review=this.handle(req=>this.useCases.review(req.user!,id.parse(req.params.id),req.body));
  print=this.handle(async req=>{
    if(isSupportParent(req.user!))throw new ForbiddenError('The staff intervention register is private to school staff.');
    const row=await this.useCases.get(req.user!,id.parse(req.params.id));
    const record=row as any;
    const snapshot={id:record.id,scope:record.scope,studentName:record.studentName,admissionNumber:record.admissionNumber,className:record.className,learningAreaName:record.learningAreaName,topicName:record.topicName,entries:record.entries,title:'Academic intervention / remedial support record'};
    const issued=await this.registry.issue(req.user!.schoolId!,'LEARNER_SUPPORT_REGISTER',snapshot);
    return{...snapshot,documentSerial:issued.serial};
  });
}
