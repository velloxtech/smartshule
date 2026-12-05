import {SupportCase} from '../../domain/learner-support/LearnerSupport';
export interface ILearnerSupportRepository {
  list(schoolId:string, period?:{academicYearId:string;termId:string},studentIds?:string[]):Promise<SupportCase[]>;
  find(schoolId:string,id:string):Promise<SupportCase|null>;
  /** Insert or compare-and-swap. Never replace a concurrent history update. */
  save(record:SupportCase,expectedRevision:number|null):Promise<boolean>;
}
