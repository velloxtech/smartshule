import type { DashboardSummary } from '../types';

export function dashboardHeadlineMetrics(summary: DashboardSummary | null) {
  return {
    learners: summary?.counts?.totalStudents ?? summary?.totalStudents ?? null,
    teachers: summary?.counts?.totalTeachers ?? summary?.totalTeachers ?? null,
    collected: summary?.finance?.totalCollected ?? summary?.totalCollectedFees ?? null,
  };
}
