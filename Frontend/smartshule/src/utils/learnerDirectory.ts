import type { Student } from '../types';

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const normalize = (value: unknown) => text(value).toLowerCase().replace(/[^a-z0-9]/g, '');
export function hasPrimaryContact(student: Student) {
  const phone = text(student.guardianPhone);
  return /\d{7,}/.test(phone.replace(/\D/g, ''));
}
export function filterLearnerDirectory(students: Student[], search: string, grade: string, rating: string, contact: string) {
  const query = search.trim().toLowerCase();
  return students.filter(student => {
    const values = [student.name, student.admNo, student.admissionNumber, student.upi, student.nemis, student.guardianName, student.guardianPhone,
      ...(student.emergencyContacts || []).flatMap(person => [person.fullName, person.phone])];
    return (!query || values.some(value => text(value).toLowerCase().includes(query))) &&
      (grade === 'All' || normalize(student.grade) === normalize(grade)) &&
      (rating === 'All' || student.CBCRating === rating) &&
      (contact === 'All' || (contact === 'Available' ? hasPrimaryContact(student) : !hasPrimaryContact(student)));
  });
}
export function learnerDirectoryPage(students: Student[], requestedPage: number, pageSize: number) {
  const pages = Math.max(1, Math.ceil(students.length / pageSize));
  const page = Math.max(1, Math.min(requestedPage, pages));
  const start = (page - 1) * pageSize;
  return { page, pages, start, learners: students.slice(start, start + pageSize) };
}
