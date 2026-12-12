import {assessmentScore} from '../../core/domain/cbc/AssessmentScore';

/** Use the same verified raw-mark rules as learner portfolios and report cards. */
export function recordedScorePercentage(scores: unknown): number | null {
  const result = assessmentScore(scores);
  return !result.scoreIssue && result.rawScore !== undefined && result.maxScore !== undefined
    ? result.rawScore / result.maxScore * 100 : null;
}

export function learningAreaReportName(id: string | undefined, name?: string): string {
  if (name?.trim() && name !== id) return name.trim();
  return !id || ['la-general', 'general', 'unknown'].includes(id.toLowerCase()) ? 'General assessment' : 'Learning area not specified';
}
