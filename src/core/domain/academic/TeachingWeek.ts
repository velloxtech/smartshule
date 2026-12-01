/** School lessons run Monday–Friday. Calendar exceptions can only reduce this week. */
export const TEACHING_WEEKDAYS = [1, 2, 3, 4, 5];
export const TEACHING_DAY_NAMES = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
export const isTeachingDate = (date: string) => TEACHING_WEEKDAYS.includes(new Date(`${date}T00:00:00Z`).getUTCDay());
