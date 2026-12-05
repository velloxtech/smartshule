import mongoose from 'mongoose';
import {ILearnerSupportRepository} from '../../../core/ports/repositories/ILearnerSupportRepository';
import {SupportCase} from '../../../core/domain/learner-support/LearnerSupport';
const schema=new mongoose.Schema({id:{type:String,required:true,unique:true},schoolId:{type:String,required:true},academicYearId:String,termId:String,revision:Number,body:mongoose.Schema.Types.Mixed},{versionKey:false});
schema.index({schoolId:1,academicYearId:1,termId:1});
const Model=mongoose.models.LearnerSupportCase||mongoose.model('LearnerSupportCase',schema);
export class MongoLearnerSupportRepository implements ILearnerSupportRepository {
  async list(schoolId:string,period?:{academicYearId:string;termId:string},studentIds?:string[]){const rows=await Model.find({schoolId,...period,...(studentIds?{'body.scope.studentId':{$in:studentIds}}:{})}).lean();return rows.map((row:any)=>row.body as SupportCase);}
  async find(schoolId:string,id:string){const row:any=await Model.findOne({schoolId,id}).lean();return row?.body||null;}
  async save(row:SupportCase,expected:number|null){
    if(row.revision!==(expected===null?1:expected+1))throw Error('Invalid support record revision.');
    const data={id:row.id,schoolId:row.scope.schoolId,academicYearId:row.scope.academicYearId,termId:row.scope.termId,revision:row.revision,body:row};
    if(expected===null){try{await Model.create(data);return true;}catch(error:any){if(error.code===11000)return false;throw error;}}
    const result=await Model.updateOne({schoolId:data.schoolId,id:row.id,revision:expected},{$set:data});return result.modifiedCount===1;
  }
}
