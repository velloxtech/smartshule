import type { CBCReportCardData, BroadsheetResult, BroadsheetRow } from '../types';

const positiveInteger = (value: unknown): number | null => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};

/** Keep the class rank and denominator from the same cohort, including unassessed learners. */
export function reportCardClassStanding(
  report: Pick<CBCReportCardData, 'classPosition' | 'classPopulation'> | null,
  broadsheet: Pick<BroadsheetResult, 'totalClassStudents'> | null,
  row: Pick<BroadsheetRow, 'classRank' | 'evaluatedCount'> | null,
) {
  const reportPopulation = positiveInteger(report?.classPopulation);
  const population = reportPopulation ?? positiveInteger(broadsheet?.totalClassStudents);
  const rank = reportPopulation !== null
    ? positiveInteger(report?.classPosition)
    : row?.evaluatedCount === 0 ? null : positiveInteger(row?.classRank);
  const position = population !== null && rank !== null && rank <= population ? rank : null;
  return {
    population,
    position,
    text: position !== null ? `${position} out of ${population}` : 'Not ranked',
    fraction: position !== null ? `${position} / ${population}` : 'Not ranked',
  };
}
