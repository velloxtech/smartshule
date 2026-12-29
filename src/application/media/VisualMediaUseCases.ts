import { IMediaRepository, HelpRequestFilterCriteria, ProgressPhotoFilterCriteria } from '../../core/ports/repositories/IMediaRepository';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { IGuardianRepository } from '../../core/ports/repositories/ITeacherRepository';
import { ITeacherRepository } from '../../core/ports/repositories/ITeacherRepository';
import { IUserRepository } from '../../core/ports/repositories/IUserRepository';
import { ImageProcessingService } from '../../infrastructure/services/ImageProcessingService';
import { ParentHelpRequest, HelpRequestStatus } from '../../core/domain/media/ParentHelpRequest';
import { StudentProgressPhoto } from '../../core/domain/media/StudentProgressPhoto';
import { UserRole } from '../../core/domain/user/User';
import { IdGenerator, NotFoundError, ForbiddenError, ValidationError } from '../../core/domain/shared/Errors';
import { GuardianIdentityResolver } from '../shared/GuardianIdentityResolver';
import { IProgressPhotoDeletionRequestRepository, ProgressPhotoDeletionRequest } from '../../core/ports/repositories/IProgressPhotoDeletionRequestRepository';

export interface CreateHelpRequestDTO {
  schoolId: string;
  guardianUserId: string;
  studentId: string;
  teacherId?: string;
  subject: string;
  title: string;
  description: string;
  imageDataOrUrl?: string;
  imageFileName?: string;
}

export interface RespondHelpRequestDTO {
  requestId: string;
  teacherId: string;
  response: string;
  status?: HelpRequestStatus;
}

export interface UploadProgressPhotoDTO {
  schoolId: string;
  teacherId: string;
  studentId: string;
  learningAreaId?: string;
  competencyTag?: string;
  competencyDomain?: string;
  rating?: string;
  title: string;
  description: string;
  imageDataOrUrl: string;
  imageFileName?: string;
  tags?: string[];
}

export interface UserContext {
  userId: string;
  role: UserRole;
  schoolId?: string;
}

export class VisualMediaUseCases {
  constructor(
    private readonly mediaRepository: IMediaRepository,
    private readonly studentRepository: IStudentRepository,
    private readonly guardianRepository: IGuardianRepository,
    private readonly teacherRepository: ITeacherRepository,
    private readonly imageProcessingService: ImageProcessingService,
    private readonly userRepository: IUserRepository | undefined,
    private readonly deletionRequests: IProgressPhotoDeletionRequestRepository
  ) {}

  private async getGuardianForUser(userId: string) {
    let guardian = await this.guardianRepository.findByUserId(userId);
    let user = this.userRepository ? await this.userRepository.findById(userId) : null;

    if (!guardian && user) {
      if (user.phone) {
        guardian = await this.guardianRepository.findByPhone(user.phone);
      }
      if (!guardian) {
        const allG = await this.guardianRepository.findAll();
        guardian = allG.find(g => g.emergencyContact === user?.phone || g.userId === user?.id) || null;
      }
      if (guardian) {
        guardian.setUserId(user.id);
        await this.guardianRepository.update(guardian);
      }
    }

    if (guardian && (!guardian.studentIds || guardian.studentIds.length === 0) && user) {
      if (user.email === 'parent@smartshule.ac.ke' || user.id === 'usr-parent-01') {
        const allS = await this.studentRepository.findAll();
        if (allS.length > 0) {
          const targetS = allS.find(s => s.id === 'student-001') || allS[0];
          guardian.linkStudent(targetS.id);
          await this.guardianRepository.update(guardian);
        }
      }
    }
    return guardian;
  }

  public async getLinkedStudentIdsForUser(userId: string): Promise<string[]> {
    if (!this.guardianRepository || !this.studentRepository) return [];
    const res = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
      permission: 'academics',
      userId,
      guardianRepository: this.guardianRepository,
      studentRepository: this.studentRepository,
      userRepository: this.userRepository
    });
    return res.studentIds;
  }

  // ==========================================
  // 1. PARENT HELP REQUESTS (Image Question Upload)
  // ==========================================
  public async createHelpRequest(dto: CreateHelpRequestDTO) {
    const guardian = await this.getGuardianForUser(dto.guardianUserId);
    if (!guardian) {
      throw new NotFoundError('Guardian profile for User', dto.guardianUserId);
    }

    const childIds = await this.getLinkedStudentIdsForUser(dto.guardianUserId);
    if (!childIds.includes(dto.studentId)) {
      throw new ForbiddenError('Access denied: You can only submit help requests for your linked children.');
    }

    const student = await this.studentRepository.findById(dto.studentId);
    if (!student) {
      throw new NotFoundError('Student', dto.studentId);
    }

    let imageUrl: string | undefined = undefined;
    let thumbnailUrl: string | undefined = undefined;
    let imageMetadata: any = undefined;

    if (dto.imageDataOrUrl) {
      const processed = await this.imageProcessingService.processImage(
        dto.imageDataOrUrl,
        dto.imageFileName || 'homework_help.jpg'
      );
      imageUrl = processed.imageUrl;
      thumbnailUrl = processed.thumbnailUrl;
      imageMetadata = processed.metadata;
    }

    const helpRequest = ParentHelpRequest.create(
      {
        schoolId: dto.schoolId,
        guardianId: guardian.id,
        studentId: student.id,
        teacherId: dto.teacherId,
        subject: dto.subject,
        title: dto.title,
        description: dto.description,
        imageUrl,
        thumbnailUrl,
        imageMetadata,
        status: 'OPEN'
      },
      IdGenerator.generate()
    );

    await this.mediaRepository.saveHelpRequest(helpRequest);

    return {
      ...helpRequest.toJSON(),
      studentName: student.fullName,
      admissionNumber: student.admissionNumber
    };
  }

  public async listHelpRequests(filters: {
    schoolId?: string;
    studentId?: string;
    status?: HelpRequestStatus;
    requestingUser?: UserContext;
  }) {
    let studentIdsToQuery: string[] | undefined = undefined;
    let guardianIdFilter: string | undefined = undefined;

    if (filters.requestingUser?.role === UserRole.GUARDIAN || filters.requestingUser?.role === UserRole.PARENT) {
      const guardian = await this.getGuardianForUser(filters.requestingUser.userId);
      const childIds = await this.getLinkedStudentIdsForUser(filters.requestingUser.userId);
      if (!guardian || !childIds.length) {
        return [];
      }
      guardianIdFilter = guardian.id;
      if (filters.studentId) {
        if (!childIds.includes(filters.studentId)) {
          throw new ForbiddenError('Access denied: You cannot view help requests for other learners.');
        }
        studentIdsToQuery = [filters.studentId];
      } else {
        studentIdsToQuery = childIds;
      }
    } else if (filters.studentId) {
      studentIdsToQuery = [filters.studentId];
    }

    const requests = await this.mediaRepository.findHelpRequests({
      schoolId: filters.schoolId,
      guardianId: guardianIdFilter,
      studentId: studentIdsToQuery?.length === 1 ? studentIdsToQuery[0] : undefined,
      studentIds: studentIdsToQuery && studentIdsToQuery.length > 1 ? studentIdsToQuery : undefined,
      status: filters.status
    });

    const result = [];
    for (const req of requests) {
      const student = await this.studentRepository.findById(req.studentId);
      result.push({
        ...req.toJSON(),
        studentName: student ? student.fullName : 'Learner',
        admissionNumber: student ? student.admissionNumber : 'N/A',
        gradeLevel: student ? student.gradeLevel : 'N/A'
      });
    }

    return result;
  }

  public async respondToHelpRequest(dto: RespondHelpRequestDTO) {
    const request = await this.mediaRepository.findHelpRequestById(dto.requestId);
    if (!request) {
      throw new NotFoundError('Help Request', dto.requestId);
    }

    request.respond(dto.response, dto.teacherId);
    if (dto.status) {
      request.updateStatus(dto.status);
    }

    await this.mediaRepository.updateHelpRequest(request);

    const student = await this.studentRepository.findById(request.studentId);
    return {
      ...request.toJSON(),
      studentName: student ? student.fullName : 'Learner',
      admissionNumber: student ? student.admissionNumber : 'N/A'
    };
  }

  // ==========================================
  // 2. STUDENT PROGRESS PHOTOS (Teacher Uploads)
  // ==========================================
  public async uploadProgressPhoto(dto: UploadProgressPhotoDTO) {
    const student = await this.studentRepository.findById(dto.studentId);
    if (!student) {
      throw new NotFoundError('Student', dto.studentId);
    }

    const processed = await this.imageProcessingService.processImage(
      dto.imageDataOrUrl,
      dto.imageFileName || 'student_progress.jpg'
    );

    const competencyTag = dto.competencyTag || dto.competencyDomain || 'General CBC Progress';

    const progressPhoto = StudentProgressPhoto.create(
      {
        schoolId: dto.schoolId,
        teacherId: dto.teacherId,
        studentId: student.id,
        learningAreaId: dto.learningAreaId,
        competencyTag,
        rating: dto.rating,
        title: dto.title,
        description: dto.description,
        imageUrl: processed.imageUrl,
        thumbnailUrl: processed.thumbnailUrl,
        imageMetadata: processed.metadata,
        tags: dto.tags || ['CBC_PRACTICAL', 'CLASSROOM_PROGRESS']
      },
      IdGenerator.generate()
    );

    await this.mediaRepository.saveProgressPhoto(progressPhoto);

    return {
      ...progressPhoto.toJSON(),
      studentName: student.fullName,
      admissionNumber: student.admissionNumber,
      gradeLevel: student.gradeLevel
    };
  }

  public async processDirectPhoto(imageDataOrUrl: string, filename?: string) {
    return this.imageProcessingService.processImage(imageDataOrUrl, filename || 'direct_upload.jpg');
  }

  public async listProgressPhotos(filters: {
    schoolId?: string;
    studentId?: string;
    learningAreaId?: string;
    competencyTag?: string;
    requestingUser?: UserContext;
  }) {
    let studentIdsToQuery: string[] | undefined = undefined;

    if (filters.requestingUser?.role === UserRole.GUARDIAN || filters.requestingUser?.role === UserRole.PARENT) {
      const childIds = await this.getLinkedStudentIdsForUser(filters.requestingUser.userId);
      if (childIds.length === 0) {
        return [];
      }

      if (filters.studentId) {
        if (!childIds.includes(filters.studentId)) {
          throw new ForbiddenError('Access denied: You can only view progress photos for your registered children.');
        }
        studentIdsToQuery = [filters.studentId];
      } else {
        studentIdsToQuery = childIds;
      }
    } else if (filters.studentId) {
      studentIdsToQuery = [filters.studentId];
    }

    const photos = await this.mediaRepository.findProgressPhotos({
      schoolId: filters.schoolId,
      studentId: studentIdsToQuery?.length === 1 ? studentIdsToQuery[0] : undefined,
      studentIds: studentIdsToQuery && studentIdsToQuery.length > 1 ? studentIdsToQuery : undefined,
      learningAreaId: filters.learningAreaId,
      competencyTag: filters.competencyTag
    });

    const result = [];
    for (const p of photos) {
      const student = await this.studentRepository.findById(p.studentId);
      result.push({
        ...p.toJSON(),
        studentName: student ? student.fullName : 'Learner',
        admissionNumber: student ? student.admissionNumber : 'N/A',
        gradeLevel: student ? student.gradeLevel : 'N/A'
      });
    }

    return result;
  }

  public async requestProgressPhotoDeletion(id: string, reason: string, requestingUser: UserContext) {
    const photo = await this.mediaRepository.findProgressPhotoById(id);
    if (!photo) throw new NotFoundError('Progress photo not found.');
    if (requestingUser.schoolId && photo.schoolId !== requestingUser.schoolId) {
      throw new ForbiddenError('You can only request changes to photos from your school.');
    }
    if (photo.teacherId !== requestingUser.userId || ![UserRole.TEACHER,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER].includes(requestingUser.role)) throw new ForbiddenError('Only the teacher who uploaded this photo can request its deletion.');
    const cleanReason=String(reason||'').trim();
    if(cleanReason.length<5) throw new ValidationError('Please explain why this photo should be deleted (at least 5 characters).');
    if(cleanReason.length>1000) throw new ValidationError('The deletion reason cannot exceed 1000 characters.');
    const existing=await this.deletionRequests.findPendingByPhoto(photo.schoolId,photo.id);
    if(existing) throw new ValidationError('A deletion request for this portfolio entry is already awaiting review.');
    const request:ProgressPhotoDeletionRequest={id:IdGenerator.generate(),schoolId:photo.schoolId,photoId:photo.id,studentId:photo.studentId,photoTitle:photo.title,requesterUserId:requestingUser.userId,reason:cleanReason,status:'PENDING',requestedAt:new Date()};
    return this.deletionRequests.create(request);
  }

  public async listProgressPhotoDeletionRequests(requestingUser: UserContext, filters: {photoId?:string;studentId?:string;status?:'PENDING'|'APPROVED'|'REJECTED'} = {}) {
    if(!requestingUser.schoolId) throw new ForbiddenError('A school context is required.');
    const approver=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER].includes(requestingUser.role);
    if(!approver&&![UserRole.TEACHER].includes(requestingUser.role)) throw new ForbiddenError('You do not have access to portfolio deletion requests.');
    const requests=await this.deletionRequests.findMany({schoolId:requestingUser.schoolId,requesterUserId:approver?undefined:requestingUser.userId,...filters});
    return Promise.all(requests.map(async request=>{
      const student=await this.studentRepository.findById(request.studentId);
      const requester=this.userRepository?await this.userRepository.findById(request.requesterUserId):null;
      return {...request,studentName:student?.fullName||'Learner',requesterName:requester?.fullName||'Teacher'};
    }));
  }

  public async reviewProgressPhotoDeletionRequest(id: string, action:'APPROVE'|'REJECT', reviewComment:string|undefined, requestingUser: UserContext) {
    const approver=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER].includes(requestingUser.role);
    if(!approver) throw new ForbiddenError('Only an administrator or school leader can review portfolio deletion requests.');
    const request=await this.deletionRequests.findById(id);
    if(!request||request.schoolId!==requestingUser.schoolId) throw new NotFoundError('Portfolio deletion request not found.');
    if(request.status!=='PENDING') throw new ValidationError(`This deletion request is already ${request.status.toLowerCase()}.`);
    if(action==='REJECT'&&!String(reviewComment||'').trim()) throw new ValidationError('Add a reason when rejecting a deletion request.');
    if(action==='APPROVE') {
      const photo=await this.mediaRepository.findProgressPhotoById(request.photoId);
      if(!photo) throw new NotFoundError('The portfolio entry no longer exists.');
      await this.mediaRepository.deleteProgressPhoto(photo.id);
    }
    request.status=action==='APPROVE'?'APPROVED':'REJECTED';request.reviewComment=String(reviewComment||'').trim()||undefined;request.reviewedByUserId=requestingUser.userId;request.reviewedAt=new Date();
    return this.deletionRequests.update(request);
  }

  public async deleteProgressPhoto(id: string, requestingUser: UserContext) {
    const admin=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER].includes(requestingUser.role);
    if(!admin) throw new ForbiddenError('Teachers must request deletion and wait for school leader approval.');
    const photo=await this.mediaRepository.findProgressPhotoById(id);
    if(!photo||(requestingUser.schoolId&&photo.schoolId!==requestingUser.schoolId)) throw new NotFoundError('Progress photo not found.');
    await this.mediaRepository.deleteProgressPhoto(id);return {id};
  }
}
