import {
  AssessmentToolIndicator,
  AssessmentToolType,
  AssessmentWorkflowStatus,
  CBCRubric,
} from '../types';
import { safeStorage } from './safeStorage';

export interface PerformanceLevelMeta {
  code: CBCRubric;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  selectedButtonClass: string;
  unselectedButtonClass: string;
  barColor: string;
  dotClass: string;
}

export const PERFORMANCE_LEVELS: readonly PerformanceLevelMeta[] = [
  {
    code: 'EE',
    label: 'Exceeds Expectations',
    shortLabel: 'Exceeds',
    description: 'Consistently demonstrates mastery and applies competencies independently across varied contexts.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    selectedButtonClass: 'bg-emerald-700 text-white border-emerald-800 shadow-xs',
    unselectedButtonClass: 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50',
    barColor: '#166534',
    dotClass: 'bg-emerald-600',
  },
  {
    code: 'ME',
    label: 'Meets Expectations',
    shortLabel: 'Meets',
    description: 'Demonstrates expected CBC/CBE competency understanding and consistent skill application.',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-300',
    selectedButtonClass: 'bg-blue-700 text-white border-blue-800 shadow-xs',
    unselectedButtonClass: 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50',
    barColor: '#1d4ed8',
    dotClass: 'bg-blue-600',
  },
  {
    code: 'AE',
    label: 'Approaches Expectations',
    shortLabel: 'Approaches',
    description: 'Shows emerging understanding of core concepts; benefits from guided practice and support.',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    selectedButtonClass: 'bg-amber-800 text-white border-amber-900 shadow-xs',
    unselectedButtonClass: 'bg-white text-amber-900 border-amber-200 hover:bg-amber-50',
    barColor: '#d97706',
    dotClass: 'bg-amber-600',
  },
  {
    code: 'BE',
    label: 'Below Expectations',
    shortLabel: 'Below',
    description: 'Requires structured scaffolding, targeted remediation, and individualized intervention.',
    badgeClass: 'bg-red-50 text-red-800 border-red-300',
    selectedButtonClass: 'bg-red-700 text-white border-red-800 shadow-xs',
    unselectedButtonClass: 'bg-white text-red-800 border-red-200 hover:bg-red-50',
    barColor: '#dc2626',
    dotClass: 'bg-red-600',
  },
] as const;

export const PERFORMANCE_LEVEL_MAP: Record<CBCRubric, PerformanceLevelMeta> = {
  EE: PERFORMANCE_LEVELS[0],
  ME: PERFORMANCE_LEVELS[1],
  AE: PERFORMANCE_LEVELS[2],
  BE: PERFORMANCE_LEVELS[3],
};

export interface AssessmentToolTemplateMeta {
  type: AssessmentToolType;
  name: string;
  shortName: string;
  category: string;
  icon: string;
  description: string;
  requiresLearningArea: boolean;
  defaultTitlePrefix: string;
  defaultIndicators: AssessmentToolIndicator[];
}

export const ASSESSMENT_TOOL_TEMPLATES: readonly AssessmentToolTemplateMeta[] = [
  {
    type: 'FORMATIVE',
    name: 'Formative Assessment Template',
    shortName: 'Formative',
    category: 'Continuous Assessment',
    icon: 'fact_check',
    description:
      'Evaluate learners continuously against specific learning outcomes, indicators, evidence of learning, and targeted interventions.',
    requiresLearningArea: true,
    defaultTitlePrefix: 'Formative Check',
    defaultIndicators: [
      {
        id: 'ind-form-1',
        title: 'Understanding of specific learning outcome',
        category: 'Core Outcome',
        description: 'Demonstrates grasp of the targeted strand and sub-strand learning outcome.',
      },
      {
        id: 'ind-form-2',
        title: 'Practical application & evidence of learning',
        category: 'Application',
        description: 'Applies skill or concept accurately during guided class activity.',
      },
    ],
  },
  {
    type: 'SUMMATIVE',
    name: 'Summative Assessment Template',
    shortName: 'Summative',
    category: 'End-of-Term Evaluation',
    icon: 'military_tech',
    description:
      'Record end-of-term competency achievement across learning area strands with qualitative feedback and overall readiness.',
    requiresLearningArea: true,
    defaultTitlePrefix: 'End-of-Term Summative',
    defaultIndicators: [
      {
        id: 'ind-sum-1',
        title: 'Strand mastery & concept retention',
        category: 'Terminal Mastery',
        description: 'Overall mastery of covered curriculum strands for the term.',
      },
      {
        id: 'ind-sum-2',
        title: 'Independent problem-solving & transfer',
        category: 'Application',
        description: 'Applies knowledge independently in terminal tasks.',
      },
    ],
  },
  {
    type: 'COMPETENCY_CHECKLIST',
    name: 'CBC/CBE Competency Checklist',
    shortName: 'Competency Checklist',
    category: 'Competency Tracking',
    icon: 'checklist',
    description:
      'Track learner development across KICD Core Competencies with achievement levels, evidence, and development notes.',
    requiresLearningArea: false,
    defaultTitlePrefix: 'CBC Core Competency Checklist',
    defaultIndicators: [
      { id: 'comp-comm', title: 'Communication & Collaboration', category: 'Core Competency' },
      { id: 'comp-crit', title: 'Critical Thinking & Problem Solving', category: 'Core Competency' },
      { id: 'comp-crea', title: 'Creativity & Imagination', category: 'Core Competency' },
      { id: 'comp-citz', title: 'Citizenship', category: 'Core Competency' },
      { id: 'comp-digi', title: 'Digital Literacy', category: 'Core Competency' },
      { id: 'comp-lear', title: 'Learning to Learn', category: 'Core Competency' },
      { id: 'comp-self', title: 'Self-Efficacy', category: 'Core Competency' },
    ],
  },
  {
    type: 'LEARNER_OBSERVATION',
    name: 'Learner Observation Record',
    shortName: 'Observation Record',
    category: 'Classroom Observation',
    icon: 'visibility',
    description:
      'Document structured classroom observations, learner strengths, areas needing support, and chronological portfolio notes.',
    requiresLearningArea: false,
    defaultTitlePrefix: 'Classroom Observation Record',
    defaultIndicators: [
      {
        id: 'obs-eng',
        title: 'Task engagement & attentiveness',
        category: 'Classroom Behaviour',
      },
      {
        id: 'obs-ind',
        title: 'Independent & guided task execution',
        category: 'Learning Progress',
      },
      {
        id: 'obs-peer',
        title: 'Peer interaction & participation',
        category: 'Participation',
      },
    ],
  },
  {
    type: 'READING',
    name: 'Reading Assessment Tool',
    shortName: 'Reading Tool',
    category: 'Literacy & Reading',
    icon: 'menu_book',
    description:
      'Capture learner reading comprehension, fluency, participation, vocabulary development, and reading activity observations.',
    requiresLearningArea: true,
    defaultTitlePrefix: 'Reading Assessment',
    defaultIndicators: [
      { id: 'read-comp', title: 'Reading comprehension', category: 'Comprehension' },
      { id: 'read-flu', title: 'Reading fluency & expression', category: 'Fluency' },
      { id: 'read-part', title: 'Reading participation & confidence', category: 'Participation' },
      { id: 'read-voc', title: 'Vocabulary development & decoding', category: 'Vocabulary' },
    ],
  },
  {
    type: 'MATHEMATICS',
    name: 'Mathematics Assessment Tool',
    shortName: 'Mathematics Tool',
    category: 'Numeracy & Reasoning',
    icon: 'calculate',
    description:
      'Assess number recognition, operations, mathematical reasoning, problem-solving, and conceptual understanding.',
    requiresLearningArea: true,
    defaultTitlePrefix: 'Mathematics Competency Assessment',
    defaultIndicators: [
      { id: 'math-rec', title: 'Number recognition & place value', category: 'Number Sense' },
      { id: 'math-ops', title: 'Number operations & accuracy', category: 'Operations' },
      { id: 'math-reas', title: 'Mathematical reasoning', category: 'Reasoning' },
      { id: 'math-prob', title: 'Problem-solving in real contexts', category: 'Problem Solving' },
      { id: 'math-conc', title: 'Understanding mathematical concepts', category: 'Conceptual Mastery' },
    ],
  },
  {
    type: 'SOCIAL_EMOTIONAL',
    name: 'Social-Emotional Development Assessment',
    shortName: 'Social-Emotional',
    category: 'Holistic & Values',
    icon: 'diversity_3',
    description:
      'Document constructive growth in social interaction, communication, collaboration, responsibility, values, and behaviour.',
    requiresLearningArea: false,
    defaultTitlePrefix: 'Social-Emotional Development Check',
    defaultIndicators: [
      { id: 'sel-soc', title: 'Social interaction & empathy', category: 'Social Interaction' },
      { id: 'sel-com', title: 'Respectful communication', category: 'Communication' },
      { id: 'sel-col', title: 'Collaboration & teamwork', category: 'Collaboration' },
      { id: 'sel-par', title: 'Active classroom participation', category: 'Participation' },
      { id: 'sel-res', title: 'Responsibility & self-management', category: 'Responsibility' },
      { id: 'sel-val', title: 'Values & positive behaviour', category: 'Values & Behaviour' },
    ],
  },
] as const;

export function getAssessmentToolMeta(type: AssessmentToolType): AssessmentToolTemplateMeta {
  return (
    ASSESSMENT_TOOL_TEMPLATES.find((t) => t.type === type) || ASSESSMENT_TOOL_TEMPLATES[0]
  );
}

export const WORKFLOW_STATUS_META: Record<
  AssessmentWorkflowStatus,
  { label: string; badgeClass: string; icon: string }
> = {
  DRAFT: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: 'edit_note',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
    icon: 'pending',
  },
  SUBMITTED: {
    label: 'Submitted',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-300',
    icon: 'task_alt',
  },
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: 'hourglass_top',
  },
  APPROVED: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    icon: 'verified',
  },
  RETURNED_FOR_REVISION: {
    label: 'Returned for Revision',
    badgeClass: 'bg-red-50 text-red-800 border-red-300',
    icon: 'assignment_return',
  },
};

export const KICD_CORE_COMPETENCIES = [
  { code: 'COMMUNICATION_AND_COLLABORATION', label: 'Communication & Collaboration' },
  { code: 'CRITICAL_THINKING_AND_PROBLEM_SOLVING', label: 'Critical Thinking & Problem Solving' },
  { code: 'CREATIVITY_AND_IMAGINATION', label: 'Creativity & Imagination' },
  { code: 'CITIZENSHIP', label: 'Citizenship' },
  { code: 'DIGITAL_LITERACY', label: 'Digital Literacy' },
  { code: 'LEARNING_TO_LEARN', label: 'Learning to Learn' },
  { code: 'SELF_EFFICACY', label: 'Self-Efficacy' },
] as const;

export const KICD_CORE_VALUES = [
  { code: 'LOVE', label: 'Love' },
  { code: 'RESPONSIBILITY', label: 'Responsibility' },
  { code: 'RESPECT', label: 'Respect' },
  { code: 'UNITY', label: 'Unity' },
  { code: 'PEACE', label: 'Peace' },
  { code: 'INTEGRITY', label: 'Integrity' },
  { code: 'SOCIAL_JUSTICE', label: 'Social Justice' },
] as const;

export const OBSERVATION_CATEGORIES = [
  'Classroom Engagement',
  'Practical Activity',
  'Group Collaboration',
  'Independent Task',
  'Oral Presentation',
  'Pastoral & Wellbeing',
] as const;

export function buildDraftStorageKey(
  schoolId: string | undefined,
  userId: string | undefined,
  toolType: AssessmentToolType,
  sessionId?: string
): string {
  return `smartshule_assess_draft_v1:${schoolId || 'school'}:${userId || 'user'}:${sessionId || toolType}`;
}

export function saveLocalAssessmentDraft(key: string, payload: unknown): void {
  try {
    safeStorage.setItem(key, JSON.stringify({ savedAt: new Date().toISOString(), payload }));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalAssessmentDraft<T = any>(key: string): { savedAt: string; payload: T } | null {
  try {
    const raw = safeStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.payload) return parsed;
  } catch {
    // ignore corrupted draft
  }
  return null;
}

export function clearLocalAssessmentDraft(key: string): void {
  safeStorage.removeItem(key);
}
