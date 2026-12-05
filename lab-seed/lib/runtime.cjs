'use strict';
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../..'),folder=path.resolve(__dirname,'..');
async function startRuntime(config,settings,ds){
 const workdir=path.join(folder,'.local','runtime');fs.mkdirSync(workdir,{recursive:true,mode:0o700});process.chdir(workdir);
 const {Pool}=require('pg');
 const pool=new Pool({connectionString:config.LAB_DATABASE_URL,ssl:false,connectionTimeoutMillis:5000});
 const core=require(path.join(root,'src/infrastructure/database/postgres/PostgresRepositories.ts'));
 const {PostgresLearnerSupportRepository,LEARNER_SUPPORT_SCHEMA}=require(path.join(root,'src/infrastructure/database/postgres/PostgresLearnerSupportRepository.ts'));
 // This additive feature table is safe for an existing, already-attested local lab.
 await pool.query(LEARNER_SUPPORT_SCHEMA);
 const bundle={learnerSupportRepository:new PostgresLearnerSupportRepository(pool)};
 for(const [key,name] of Object.entries({userRepository:'PostgresUserRepository',studentRepository:'PostgresStudentRepository',teacherRepository:'PostgresTeacherRepository',guardianRepository:'PostgresGuardianRepository',academicRepository:'PostgresAcademicRepository',CBCAssessmentRepository:'PostgresCBCAssessmentRepository',schemeOfWorkRepository:'PostgresSchemeOfWorkRepository',lessonPlanRepository:'PostgresLessonPlanRepository',timetableRepository:'PostgresTimetableRepository',attendanceRepository:'PostgresAttendanceRepository',feeRepository:'PostgresFeeRepository',deletedStudentRepository:'PostgresDeletedStudentRepository',studentSponsorshipRepository:'PostgresStudentSponsorshipRepository',signatureRepository:'PostgresSignatureRepository',financialApprovalRepository:'PostgresFinancialApprovalRepository'}))bundle[key]=new core[name](pool);
 for(const [key,name] of Object.entries({recordOfWorkRepository:'PostgresRecordOfWorkRepository',complaintRepository:'PostgresComplaintRepository',systemLogRepository:'PostgresSystemLogRepository',lunchFeeRepository:'PostgresLunchFeeRepository',libraryRepository:'PostgresLibraryRepository',teacherClockInRepository:'PostgresTeacherClockInRepository',occurrenceRepository:'PostgresOccurrenceRepository',curriculumTrackerRepository:'PostgresCurriculumTrackerRepository',payrollRepository:'PostgresPayrollRepository',inventoryRepository:'PostgresInventoryRepository',teacherCorrectionRequestRepository:'PostgresTeacherCorrectionRequestRepository',ediaryRepository:'PostgresEDiaryRepository',parentConsentRepository:'PostgresParentConsentRepository',biometricCredentialRepository:'PostgresBiometricCredentialRepository',enquiryRepository:'PostgresEnquiryRepository',staffMessageRepository:'PostgresStaffMessageRepository',documentRegistry:'PostgresDocumentRegistry'})){
  const module=require(path.join(root,`src/infrastructure/database/postgres/${name}.ts`));bundle[key]=new module[name](pool);
 }
 const {PostgresPlanningRepository}=require(path.join(root,'src/application/planning/PlanningRepository.ts'));bundle.planningRepository=new PostgresPlanningRepository(pool);
 const {AppContainer}=require(path.join(root,'src/infrastructure/container.ts'));
 const container=new AppContainer(bundle);
 // No DatabaseFactory initialization, persisted database profiles, cloud fallback or archive purge.
 const {StudentMedicalProfile,ClinicVisit}=require(path.join(root,'src/core/domain/health/ClinicVisit.ts'));
 const {Announcement}=require(path.join(root,'src/core/domain/announcement/Announcement.ts'));
 const {CoCurricularClub,DisciplineIncident}=require(path.join(root,'src/core/domain/discipline/DisciplineIncident.ts'));
 const {ParentHelpRequest}=require(path.join(root,'src/core/domain/media/ParentHelpRequest.ts'));
 const {StudentProgressPhoto}=require(path.join(root,'src/core/domain/media/StudentProgressPhoto.ts'));
 const runtimeFile=path.join(folder,'.local','runtime.json');if(!fs.existsSync(runtimeFile))throw Error('Run seed first to create the memory-module fixture file.');
 const fixtures=JSON.parse(fs.readFileSync(runtimeFile));const created=new Date(ds.stamp);
 for(const row of fixtures.clinicProfiles)await container.clinicRepository.saveProfile(StudentMedicalProfile.create(row,row.id,created,created));
 for(const row of fixtures.clinicVisits)await container.clinicRepository.saveVisit(ClinicVisit.create(row,row.id,created,created));
 for(const row of fixtures.announcements)await container.announcementRepository.save(Announcement.create(row,row.id,created,created));
 for(const row of fixtures.clubs)await container.disciplineRepository.saveClub(CoCurricularClub.create(row,row.id,created,created));
 for(const row of fixtures.incidents)await container.disciplineRepository.saveIncident(DisciplineIncident.create(row,row.id,created,created));
 for(const row of fixtures.helpRequests||[])await container.mediaRepository.saveHelpRequest(ParentHelpRequest.create(row,row.id,created,created));
 for(const row of fixtures.progressPhotos||[])await container.mediaRepository.saveProgressPhoto(StudentProgressPhoto.create(row,row.id,created,created));
 // Existing auth stays in place. Only external transports are suppressed.
 const blocked=async()=>{throw Error('Real WhatsApp and payment services are disabled in the local lab.');};
 for(const method of ['connect','sendMessage','sendWhatsAppMessage','sendBulkMessages','initiateStkPush','initiateKcbBuniStk','getAccessToken','queryTransactionStatus']){
  if(typeof container.whatsAppClientManager[method]==='function')container.whatsAppClientManager[method]=blocked;
  if(typeof container.kcbBuniGateway[method]==='function')container.kcbBuniGateway[method]=blocked;
 }
 const capture=(channel)=>async(destination,subject,body)=>{
  const entry={id:`lab-runtime-${Date.now()}-${Math.random().toString(16).slice(2)}`,channel,destination,subject,message:body||subject,status:'SUPPRESSED',at:new Date().toISOString()};
  fs.appendFileSync(path.join(folder,'.local','notification-outbox.jsonl'),JSON.stringify(entry)+'\n',{mode:0o600});
  return {success:true,messageId:entry.id};
 };
 container.notificationService.sendSms=capture('SMS');
 // EmailService remains in its built-in test mode, preserving password-reset/OTP test capture.
 const {createExpressApp}=require(path.join(root,'src/infrastructure/http/app.ts'));
 const express=require('express'),app=express();app.use((req,res,next)=>{res.setHeader('X-SmartShule-Lab',settings.dataset);if(!/^\/(api(?:\/|$)|health(?:\/|$)|uploads(?:\/|$)|lab-assets(?:\/|$))/.test(req.path))return res.status(404).json({message:'Fictional lab API only. Use the guarded lab frontend on port 5173.'});next();});app.use('/lab-assets',express.static(path.join(folder,'assets')));app.use(createExpressApp(container));
 const server=app.listen(settings.apiPort,'127.0.0.1',()=>console.log(`LOCAL FICTIONAL LAB API: http://127.0.0.1:${settings.apiPort}. External services blocked. Memory modules loaded.`));
 const stop=()=>server.close(()=>{void pool.end().finally(()=>process.exit(0));});process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
module.exports={startRuntime};
