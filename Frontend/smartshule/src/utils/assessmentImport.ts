export interface AssessmentImportRow {
  admissionNumber: string;
  learnerName?: string;
  score?: string;
  maxScore?: string;
  performanceLevel?: string;
  teacherRemarks?: string;
}

/** Reads CSV exported by Excel, including escaped quotes and multiline comments. */
export function parseAssessmentCSV(source: string): AssessmentImportRow[] {
  if (source.length > 2 * 1024 * 1024 || source.includes('\0')) throw new Error('Choose a CSV file smaller than 2 MB.');
  const table: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, closed = false;
  const pushCell = () => { row.push(cell.trim()); cell = ''; closed = false; };
  const pushRow = () => { pushCell(); if (row.some(Boolean)) table.push(row); row = []; if (table.length > 1001) throw new Error('Import up to 1,000 learners at a time.'); };
  const text = source.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else cell += char;
    } else if (char === '"' && !cell && !closed) quoted = true;
    else if (char === ',') pushCell();
    else if (char === '\r' || char === '\n') { if (char === '\r' && text[i + 1] === '\n') i++; pushRow(); }
    else if (closed && !/\s/.test(char)) throw new Error('A quoted CSV value contains unexpected text.');
    else if (char === '"') throw new Error('Quote CSV values containing quotation marks.');
    else cell += char;
    if (cell.length > 16000 || row.length > 20) throw new Error('A CSV cell or row is too large.');
  }
  if (quoted) throw new Error('A CSV value has an unclosed quotation mark.');
  if (cell || row.length || closed) pushRow();
  if (table.length < 2) throw new Error('The CSV needs a header and at least one learner row.');
  const aliases: Record<string, keyof AssessmentImportRow> = {
    admissionnumber: 'admissionNumber', admissionno: 'admissionNumber', admno: 'admissionNumber',
    learnername: 'learnerName', studentname: 'learnerName', name: 'learnerName',
    score: 'score', rawscore: 'score', marks: 'score', maxscore: 'maxScore', maximumscore: 'maxScore',
    performancelevel: 'performanceLevel', level: 'performanceLevel', rating: 'performanceLevel',
    teacherremarks: 'teacherRemarks', remarks: 'teacherRemarks', comment: 'teacherRemarks',
  };
  const columns = table[0].map(header => aliases[header.toLowerCase().replace(/[^a-z0-9]/g, '')]);
  const mapped = columns.filter(Boolean);
  if (new Set(mapped).size !== mapped.length) throw new Error('Two CSV columns map to the same assessment field.');
  if (!mapped.includes('admissionNumber') || (!mapped.includes('score') && !mapped.includes('performanceLevel'))) throw new Error('Include Admission Number and Score or Performance Level columns. Download the template for an example.');
  return table.slice(1).map((values, index) => {
    if (values.length > columns.length) throw new Error(`Row ${index + 2} has more values than the header.`);
    const result = { admissionNumber: '' } as AssessmentImportRow;
    columns.forEach((key, i) => { if (key && values[i] !== undefined && values[i] !== '') result[key] = values[i]; });
    return result;
  });
}
