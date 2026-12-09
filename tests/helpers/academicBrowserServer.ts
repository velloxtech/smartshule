import express from 'express';
import fs from 'fs';
import path from 'path';
import {AppContainer} from '../../src/infrastructure/container';
import {createExpressApp} from '../../src/infrastructure/http/app';
import {setupTestFixtures} from './testFixtures';
import {FormativeAssessment,AssessmentMethod,PerformanceLevel} from '../../src/core/domain/cbc/CbcAssessment';
(async()=>{
 const c=new AppContainer();await setupTestFixtures(c);
 const actor={userId:'usr-admin-01',role:'SUPER_ADMIN',schoolId:'school-001'};
 await c.CBCAssessmentRepository.saveFormative(FormativeAssessment.create({studentId:'student-001',teacherId:'usr-teacher-01',learningAreaId:'la-science-7',subStrandId:'substrand-scie-01',termId:'term-2026-1',academicYearId:'year-2026',assessmentDate:'2026-02-10',assessmentMethod:AssessmentMethod.PRACTICAL_WORK,performanceLevel:PerformanceLevel.MEETING_EXPECTATIONS,specificOutcomeTested:'Identify parts of a light microscope and state their functions',teacherRemarks:'Identifies microscope parts independently.'},'browser-published'));
 await c.academicAccess.publication(actor,'formative','browser-published',{action:'SUBMIT',revision:0,details:{assessmentActivity:'Microscope practical activity',areasForImprovement:'Practise precise scientific diagrams.',recommendations:'Label microscope diagrams regularly.'}});
 await c.academicAccess.publication(actor,'formative','browser-published',{action:'PUBLISH',revision:1});
 const app=express(),frontend=path.resolve('Frontend/smartshule');
 app.get('/academic-test.js',(_req,res)=>{res.type('js').send(fs.readFileSync(process.env.ACADEMIC_BROWSER_BUNDLE!));});
 app.get('/academic-test',(_req,res)=>{const styles=fs.readdirSync(path.join(frontend,'dist/assets')).filter(f=>f.endsWith('.css')).map(f=>`<link rel="stylesheet" href="/assets/${f}">`).join('');res.type('html').send(`<meta name="viewport" content="width=device-width, initial-scale=1">${styles}<div id="root"></div><script type="module" src="/academic-test.js"></script>`);});
 app.use(createExpressApp(c));const server=app.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({academicBrowserPort:(server.address() as any).port})));
 process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
})().catch(error=>{console.error(error);process.exit(1);});
