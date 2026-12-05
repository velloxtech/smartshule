import {ILearnerSupportRepository} from '../../../core/ports/repositories/ILearnerSupportRepository';
import {SupportCase} from '../../../core/domain/learner-support/LearnerSupport';
export class InMemoryLearnerSupportRepository implements ILearnerSupportRepository {
  private records=new Map<string,SupportCase>();
  async list(schoolId:string,period?:{academicYearId:string;termId:string},studentIds?:string[]) {
    return structuredClone([...this.records.values()].filter(row=>row.scope.schoolId===schoolId&&(!studentIds||studentIds.includes(row.scope.studentId))&&(!period||(row.scope.academicYearId===period.academicYearId&&row.scope.termId===period.termId))));
  }
  async find(schoolId:string,id:string){const row=this.records.get(id);return row?.scope.schoolId===schoolId?structuredClone(row):null;}
  async save(row:SupportCase,expected:number|null){
    const previous=this.records.get(row.id);
    if(expected===null?Boolean(previous):!previous||previous.scope.schoolId!==row.scope.schoolId||previous.revision!==expected)return false;
    if(row.revision!==(expected===null?1:expected+1))throw Error('Invalid support record revision.');
    this.records.set(row.id,structuredClone(row));return true;
  }
}
