import assert from 'node:assert/strict';
import React from 'react';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext.tsx';
import { DashboardView } from '../src/components/views/DashboardView.tsx';
import type { Student, Teacher, SystemActivity } from '../src/types.ts';

const noop = () => {};

test('Admin DashboardView renders proposed KPI tiles, bento panels, and derives metrics strictly from real props', () => {
  const students = [
    {
      id: 'st-1',
      name: 'Alice Achieng',
      admNo: 'ADM-001',
      grade: 'Grade 1',
      gender: 'Girl',
      status: 'ACTIVE',
      feeBalance: 1500,
      totalFee: 6500,
      sponsorship: {
        id: 'sp-1',
        studentId: 'st-1',
        schoolId: 'sch-1',
        sponsorshipType: 'FULL',
        sponsorshipStatus: 'ACTIVE',
        sponsorName: 'Wings Foundation',
        createdAt: '2026-01-10',
        updatedAt: '2026-01-10',
      },
    },
    {
      id: 'st-2',
      name: 'Brian Otieno',
      admNo: 'ADM-002',
      grade: 'Grade 2',
      gender: 'Boy',
      status: 'ACTIVE',
      feeBalance: 0,
      totalFee: 5000,
    },
  ] as unknown as Student[];

  const teachers = [
    { id: 't-1', name: 'Tr. Syprose', tscNo: 'TSC-100', role: 'TEACHER', status: 'ACTIVE' },
  ] as unknown as Teacher[];

  const activities = [
    {
      id: 'act-1',
      title: 'Fee payment received',
      description: 'KSh 5,000 settled via M-Pesa',
      timestamp: '10:30 AM',
      icon: 'payments',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
  ] as SystemActivity[];

  const html = renderToStaticMarkup(
    <AuthProvider>
      <DashboardView
        students={students}
        teachers={teachers}
        activities={activities}
        totalCollectedFee={5000}
        onOpenMpesa={noop}
        onOpenCBCModal={noop}
        onOpenAdmitModal={noop}
        onOpenSmsModal={noop}
        onOpenExportReport={noop}
        onOpenUploadMarks={noop}
        onNavigateTab={noop}
      />
    </AuthProvider>
  );

  // 5 KPI Tiles
  assert.match(html, /Total Learners/);
  assert.match(html, /Teachers/);
  assert.match(html, /Sponsored Learners/);
  assert.match(html, /Fees Paid/);
  assert.match(html, /Outstanding Fees/);
  assert.match(html, /≈ 50\.0% of total/);
  assert.match(html, /KSh 5,000/);
  assert.match(html, /KSh 1,500/);
  assert.match(html, /Take Action →/);

  // Bento Panels
  assert.match(html, /Academic Performance Overview/);
  assert.match(html, /Learner Enrollment by Class/);
  assert.match(html, /Quick Actions/);
  assert.match(html, /Add New Learner/);
  assert.match(html, /Record Assessment/);
  assert.match(html, /Post Fee Payment/);
  assert.match(html, /Generate Reports/);
  assert.match(html, /Send Message/);
  assert.match(html, /Backup Data/);
  assert.match(html, /Recent Activities/);
  assert.match(html, /Fee Collection Summary/);
  assert.match(html, /Collection Rate/);
  assert.match(html, /System Notifications/);

  // Empty performance state without fabricated bar scores
  assert.match(html, /No summative assessment marks recorded yet/);
});
