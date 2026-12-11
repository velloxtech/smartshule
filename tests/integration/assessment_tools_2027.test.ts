import request from 'supertest';
import { Express } from 'express';
import { AppContainer } from '../../src/infrastructure/container';
import { createExpressApp } from '../../src/infrastructure/http/app';
import { setupTestFixtures, setupTestRoleAccounts } from '../helpers/testFixtures';
import { AcademicYear, AcademicTerm } from '../../src/core/domain/academic/AcademicYear';
import { ClassRoom, EducationLevel, Stream } from '../../src/core/domain/academic/ClassRoom';
import { ClassTeacherAssignment } from '../../src/core/domain/academic/TeacherAssignment';
import { CBCGradeLevel, Student, StudentGender, StudentStatus } from '../../src/core/domain/user/Student';
import { CoreCompetency, CoreValue } from '../../src/core/domain/cbc/CbcAssessment';

describe('2027 Assessment Tools Suite & Portfolio Integration', () => {
  let app: Express;
  let container: AppContainer;
  let adminToken: string;
  let sarahToken: string;
  let johnToken: string;
  let maryToken: string;

  const year2027Id = 'year-2027';
  const term2027Id = 'term-2027-1';
  const otherClassId = 'class-grade-4-unassigned';
  const otherStudentId = 'student-unassigned-01';

  beforeAll(async () => {
    container = new AppContainer();
    await setupTestFixtures(container);
    await setupTestRoleAccounts(container);

    // Add 2027 Academic Year & Term 1 (while 2026 remains isCurrent in fixtures)
    await container.academicRepository.saveYear(
      AcademicYear.create(
        {
          name: '2027',
          startDate: '2027-01-04',
          endDate: '2027-11-20',
          isCurrent: false,
          schoolId: 'school-001',
        },
        year2027Id
      )
    );
    await container.academicRepository.saveTerm(
      AcademicTerm.create(
        {
          academicYearId: year2027Id,
          termNumber: 1,
          name: 'Term 1',
          startDate: '2027-01-04',
          endDate: '2027-04-02',
          isCurrent: false,
        },
        term2027Id
      )
    );
    await container.academicRepository.saveClassTeacherAssignment(
      ClassTeacherAssignment.create(
        {
          schoolId: 'school-001',
          academicYearId: year2027Id,
          classRoomId: 'class-grade-7',
          streamId: 'stream-g7-east',
          teacherId: 'teacher-001',
          effectiveFrom: '2027-01-04',
          isActive: true,
        },
        'assign-2027-sarah'
      )
    );

    // Add an unrelated class & student that neither Sarah nor John nor Mary is authorized to access
    await container.academicRepository.saveClass(
      ClassRoom.create(
        {
          name: 'Grade 4',
          gradeLevel: CBCGradeLevel.GRADE_4,
          educationLevel: EducationLevel.UPPER_PRIMARY,
          schoolId: 'school-001',
        },
        otherClassId
      )
    );
    await container.academicRepository.saveStream(
      Stream.create(
        {
          name: 'North',
          classRoomId: otherClassId,
          capacity: 35,
        },
        'stream-g4-north'
      )
    );
    await container.studentRepository.save(
      Student.create(
        {
          admissionNumber: 'ADM-2026-999',
          upiNumber: 'NEMIS-X999',
          firstName: 'Amina',
          lastName: 'Hassan',
          dateOfBirth: '2016-03-10',
          gender: StudentGender.FEMALE,
          gradeLevel: CBCGradeLevel.GRADE_4,
          classroomId: otherClassId,
          streamId: 'stream-g4-north',
          schoolId: 'school-001',
          academicYearId: 'year-2026',
          guardianIds: [],
          status: StudentStatus.ACTIVE,
        },
        otherStudentId
      )
    );

    app = createExpressApp(container);

    const login = async (email: string, password: string) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      expect(res.status).toBe(200);
      return res.body.data.accessToken as string;
    };

    adminToken = await login('admin@smartshule.ac.ke', 'Admin@123');
    sarahToken = await login('teacher@smartshule.ac.ke', 'Teacher@123');
    johnToken = await login('john.ochieng@smartshule.ac.ke', 'Teacher@123');
    maryToken = await login('mary.kariuki@gmail.com', 'Guardian@123');
  });

  it('supports creating and retrieving all 7 assessment tools, including 2027 period sessions and custom assessments', async () => {
    const tools: Array<{
      toolType: string;
      title: string;
      learningAreaId?: string;
      isCustom?: boolean;
      extraEntry?: Record<string, any>;
    }> = [
      { toolType: 'FORMATIVE', title: 'Microscope Practical Formative', learningAreaId: 'la-science-7' },
      { toolType: 'SUMMATIVE', title: 'End of Term 1 Science Evaluation', learningAreaId: 'la-science-7' },
      {
        toolType: 'COMPETENCY_CHECKLIST',
        title: 'Grade 7 Term 1 Core Competencies',
        extraEntry: { targetedCompetencies: [CoreCompetency.CRITICAL_THINKING_AND_PROBLEM_SOLVING] },
      },
      {
        toolType: 'LEARNER_OBSERVATION',
        title: 'Lab Safety & Group Observation',
        extraEntry: { observationCategory: 'Practical Activity' },
      },
      {
        toolType: 'READING',
        title: 'Scientific Literacy Reading Check',
        learningAreaId: 'la-science-7',
        extraEntry: { readingActivity: 'Guided Reading: Cell Theory Passage' },
      },
      { toolType: 'MATHEMATICS', title: 'Algebraic Reasoning Check', learningAreaId: 'la-science-7', isCustom: true },
      {
        toolType: 'SOCIAL_EMOTIONAL',
        title: 'Peer Collaboration & Values Check',
        extraEntry: { valuesObserved: [CoreValue.RESPONSIBILITY, CoreValue.RESPECT] },
      },
    ];

    for (const [idx, spec] of tools.entries()) {
      const res = await request(app)
        .post('/api/v1/CBC/tools/sessions')
        .set('Authorization', `Bearer ${sarahToken}`)
        .send({
          toolType: spec.toolType,
          title: spec.title,
          isCustom: spec.isCustom || false,
          academicYearId: idx === 0 ? year2027Id : 'year-2026',
          termId: idx === 0 ? term2027Id : 'term-2026-1',
          classRoomId: 'class-grade-7',
          streamId: 'stream-g7-east',
          learningAreaId: spec.learningAreaId,
          assessmentDate: idx === 0 ? '2027-02-12' : `2026-02-0${idx + 1}`,
          indicators: [{ id: `ind-${idx}`, title: `Indicator for ${spec.toolType}` }],
          entries: [
            {
              studentId: 'student-001',
              indicatorRatings: { [`ind-${idx}`]: idx % 2 === 0 ? 'EE' : 'ME' },
              overallLevel: idx % 2 === 0 ? 'EE' : 'ME',
              generalObservations: `Observed strong focus during ${spec.title}`,
              strengths: 'Accurate explanation of steps',
              areasRequiringSupport: 'Needs more timed practice',
              recommendedIntervention: 'Provide two extension tasks',
              evidenceOfLearning: 'Lab worksheet and oral explanation',
              teacherRemarks: 'Keep up the steady progress',
              ...(spec.extraEntry || {}),
            },
          ],
          status: 'IN_PROGRESS',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.toolType).toBe(spec.toolType);
      expect(res.body.data.parentVisible).toBe(false);
    }

    // Verify 2027 session list & update works cleanly
    const list2027 = await request(app)
      .get(`/api/v1/CBC/tools/sessions?academicYearId=${year2027Id}&termId=${term2027Id}`)
      .set('Authorization', `Bearer ${sarahToken}`);
    expect(list2027.status).toBe(200);
    expect(list2027.body.data.length).toBe(1);
    const session2027Id = list2027.body.data[0].id;

    const update2027 = await request(app)
      .put(`/api/v1/CBC/tools/sessions/${session2027Id}`)
      .set('Authorization', `Bearer ${sarahToken}`)
      .send({ status: 'PENDING_APPROVAL' });
    expect(update2027.status).toBe(200);
    expect(update2027.body.data.status).toBe('PENDING_APPROVAL');
  });

  it('enforces teacher-to-class/subject authorization, cohort checks, and duplicate prevention', async () => {
    // 1. John Ochieng teaches Mathematics (la-math-7), NOT Science (la-science-7)
    const forbiddenSubject = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${johnToken}`)
      .send({
        toolType: 'FORMATIVE',
        title: 'Unauthorized Science Assessment',
        academicYearId: 'year-2026',
        termId: 'term-2026-1',
        classRoomId: 'class-grade-7',
        streamId: 'stream-g7-east',
        learningAreaId: 'la-science-7',
        assessmentDate: '2026-02-15',
        indicators: [{ id: 'ind-1', title: 'Science indicator' }],
        entries: [],
      });
    expect(forbiddenSubject.status).toBe(403);

    // 2. Sarah cannot create an assessment for unassigned Grade 4
    const forbiddenClass = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${sarahToken}`)
      .send({
        toolType: 'LEARNER_OBSERVATION',
        title: 'Grade 4 Unauthorized Observation',
        academicYearId: 'year-2026',
        termId: 'term-2026-1',
        classRoomId: otherClassId,
        assessmentDate: '2026-02-15',
        indicators: [{ id: 'ind-1', title: 'Observation' }],
        entries: [],
      });
    expect(forbiddenClass.status).toBe(403);

    // 3. Sarah cannot include a Grade 4 student inside a Grade 7 session
    const wrongCohort = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${sarahToken}`)
      .send({
        toolType: 'LEARNER_OBSERVATION',
        title: 'Cohort Validation Check',
        academicYearId: 'year-2026',
        termId: 'term-2026-1',
        classRoomId: 'class-grade-7',
        streamId: 'stream-g7-east',
        assessmentDate: '2026-02-16',
        indicators: [{ id: 'ind-1', title: 'Observation' }],
        entries: [
          {
            studentId: otherStudentId,
            indicatorRatings: { 'ind-1': 'ME' },
          },
        ],
      });
    expect(wrongCohort.status).toBe(400);

    // 4. Duplicate submission prevention (same teacher, class, stream, area, date, title)
    const mathPayload = {
      toolType: 'MATHEMATICS',
      title: 'Fractions Diagnostic',
      academicYearId: 'year-2026',
      termId: 'term-2026-1',
      classRoomId: 'class-grade-7',
      streamId: 'stream-g7-east',
      learningAreaId: 'la-math-7',
      assessmentDate: '2026-02-18',
      indicators: [{ id: 'ind-m1', title: 'Fraction equivalence' }],
      entries: [
        {
          studentId: 'student-001',
          indicatorRatings: { 'ind-m1': 'AE' },
          areasRequiringSupport: 'Needs visual fraction strips',
        },
      ],
    };
    const first = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${johnToken}`)
      .send(mathPayload);
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${johnToken}`)
      .send(mathPayload);
    expect(dup.status).toBe(409);
  });

  it('enforces approval workflow, parent visibility controls, and learner ownership on portfolios', async () => {
    // Create a session as John and submit for approval
    const created = await request(app)
      .post('/api/v1/CBC/tools/sessions')
      .set('Authorization', `Bearer ${johnToken}`)
      .send({
        toolType: 'MATHEMATICS',
        title: 'Term 1 Numeracy Portfolio Check',
        academicYearId: 'year-2026',
        termId: 'term-2026-1',
        classRoomId: 'class-grade-7',
        streamId: 'stream-g7-east',
        learningAreaId: 'la-math-7',
        assessmentDate: '2026-02-20',
        indicators: [{ id: 'ind-num', title: 'Solves multi-step problems' }],
        entries: [
          {
            studentId: 'student-001',
            indicatorRatings: { 'ind-num': 'EE' },
            overallLevel: 'EE',
            teacherRemarks: 'Excellent reasoning',
          },
        ],
        status: 'SUBMITTED',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('PENDING_APPROVAL');
    const sessionId = created.body.data.id;

    // Teacher cannot self-approve
    const selfApprove = await request(app)
      .put(`/api/v1/CBC/tools/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${johnToken}`)
      .send({ status: 'APPROVED' });
    expect(selfApprove.status).toBe(403);

    // Teacher cannot call review endpoint
    const teacherReview = await request(app)
      .post(`/api/v1/CBC/tools/sessions/${sessionId}/review`)
      .set('Authorization', `Bearer ${johnToken}`)
      .send({ decision: 'APPROVE', parentVisible: true });
    expect(teacherReview.status).toBe(403);

    // Before approval: Mary (parent of student-001) sees 0 unapproved tool assessments
    const parentBefore = await request(app)
      .get('/api/v1/CBC/tools/portfolio/student-001')
      .set('Authorization', `Bearer ${maryToken}`);
    expect(parentBefore.status).toBe(200);
    expect(
      parentBefore.body.data.toolAssessments.some((t: any) => t.sessionId === sessionId)
    ).toBe(false);

    // Mary cannot access unrelated learner's portfolio
    const parentForbidden = await request(app)
      .get(`/api/v1/CBC/tools/portfolio/${otherStudentId}`)
      .set('Authorization', `Bearer ${maryToken}`);
    expect(parentForbidden.status).toBe(403);

    // Admin approves internally first (parentVisible: false) -> still hidden from parent
    const approveInternal = await request(app)
      .post(`/api/v1/CBC/tools/sessions/${sessionId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE', parentVisible: false });
    expect(approveInternal.status).toBe(200);

    const parentInternal = await request(app)
      .get('/api/v1/CBC/tools/portfolio/student-001')
      .set('Authorization', `Bearer ${maryToken}`);
    expect(
      parentInternal.body.data.toolAssessments.some((t: any) => t.sessionId === sessionId)
    ).toBe(false);

    // Admin approves & releases to parents (parentVisible: true) -> visible to Mary
    const approveRelease = await request(app)
      .post(`/api/v1/CBC/tools/sessions/${sessionId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVE', parentVisible: true, reviewComments: 'Approved for parent release' });
    expect(approveRelease.status).toBe(200);
    expect(approveRelease.body.data.parentVisible).toBe(true);

    const parentAfter = await request(app)
      .get('/api/v1/CBC/tools/portfolio/student-001')
      .set('Authorization', `Bearer ${maryToken}`);
    expect(parentAfter.status).toBe(200);
    expect(
      parentAfter.body.data.toolAssessments.some((t: any) => t.sessionId === sessionId)
    ).toBe(true);

    // Teacher cannot edit or delete an APPROVED session
    const teacherEditApproved = await request(app)
      .put(`/api/v1/CBC/tools/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${johnToken}`)
      .send({ title: 'Tampered Title' });
    expect(teacherEditApproved.status).toBe(403);

    const teacherDeleteApproved = await request(app)
      .delete(`/api/v1/CBC/tools/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${johnToken}`);
    expect(teacherDeleteApproved.status).toBe(403);
  });

  it('provides accurate summary and administrative monitoring metrics from real records', async () => {
    const teacherSummary = await request(app)
      .get('/api/v1/CBC/tools/summary?academicYearId=year-2026&termId=term-2026-1')
      .set('Authorization', `Bearer ${sarahToken}`);
    expect(teacherSummary.status).toBe(200);
    expect(teacherSummary.body.data.totalLearners).toBe(1); // Only Grade 7 East
    expect(teacherSummary.body.data.assessedLearners).toBe(1);
    expect(teacherSummary.body.data.completionPercentage).toBe(100);
    expect(teacherSummary.body.data.teacherActivity).toEqual([]);

    const adminSummary = await request(app)
      .get('/api/v1/CBC/tools/summary?academicYearId=year-2026&termId=term-2026-1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSummary.status).toBe(200);
    expect(adminSummary.body.data.totalLearners).toBeGreaterThanOrEqual(2);
    expect(adminSummary.body.data.teacherActivity.length).toBeGreaterThanOrEqual(1);
    expect(adminSummary.body.data.classMonitoring.length).toBeGreaterThanOrEqual(2);
  });
});
