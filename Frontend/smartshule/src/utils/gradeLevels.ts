/** Standard school grades must remain selectable before subjects or learners exist. */
export const CBC_GRADE_LEVELS = ['PLAYGROUP', 'PP1', 'PP2', ...Array.from({length:9}, (_, index) => `GRADE_${index+1}`)] as const;
