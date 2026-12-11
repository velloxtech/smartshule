import { Announcement } from '../../../src/core/domain/announcement/Announcement';
import { UserRole } from '../../../src/core/domain/user/User';
import { AnnouncementUseCases } from '../../../src/application/announcements/AnnouncementUseCases';
import { AnnouncementController } from '../../../src/infrastructure/http/controllers/AnnouncementController';

describe('Announcement school and audience boundaries', () => {
  it.each([UserRole.PARENT, UserRole.GUARDIAN, UserRole.TEACHER])('%s cannot read a notice from another school by ID', async role => {
    const announcement = Announcement.create({schoolId:'other-school', title:'Private notice', content:'Other school content', authorName:'Admin', authorRole:'ADMIN'}, 'notice');
    const useCases = {getAnnouncementById:jest.fn().mockResolvedValue(announcement)} as unknown as AnnouncementUseCases;
    const controller = new AnnouncementController(useCases);
    const res:any = {status:jest.fn().mockReturnThis(), json:jest.fn()};
    const next = jest.fn();
    await controller.getAnnouncement({params:{id:'notice'}, user:{userId:'user', schoolId:'school', role}} as any, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({success:false, message:'Announcement not found'});
  });

  it.each([
    [UserRole.PARENT, 'ALL', 'PUBLISHED', 200],
    [UserRole.PARENT, 'PARENTS', 'PUBLISHED', 200],
    [UserRole.PARENT, 'TEACHERS', 'PUBLISHED', 403],
    [UserRole.TEACHER, 'TEACHERS', 'PUBLISHED', 200],
    [UserRole.TEACHER, 'PARENTS', 'PUBLISHED', 403],
    [UserRole.PARENT, 'ALL', 'DRAFT', 404],
  ] as const)('%s reading %s / %s receives %s', async (role, targetAudience, status, expectedStatus) => {
    const announcement = Announcement.create({schoolId:'school', title:'School notice', content:'Content', authorName:'Admin', authorRole:'ADMIN', targetAudience, status}, 'notice');
    const useCases = {getAnnouncementById:jest.fn().mockResolvedValue(announcement)} as unknown as AnnouncementUseCases;
    const controller = new AnnouncementController(useCases);
    const res:any = {status:jest.fn().mockReturnThis(), json:jest.fn()};
    const next = jest.fn();
    await controller.getAnnouncement({params:{id:'notice'}, user:{userId:'user', schoolId:'school', role}} as any, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(expectedStatus);
  });
});
