import { INITIAL_STUDENTS } from './initialData';

/**
 * Non-sensitive student account directory metadata.
 * Password verification is handled exclusively on the Express backend
 * (`src/server/authService.ts`) using salted scrypt hashes.
 */
export interface StudentDirectoryEntry {
  studentId: string;
  rollNumber: number;
  fullName: string;
  arabicName: string;
  username: string;
  email: string;
  className: string;
  parentEmail: string;
  group?: string;
  avatarUrl: string;
}

export const STUDENT_DIRECTORY: StudentDirectoryEntry[] = INITIAL_STUDENTS.map((s) => {
  const cleanId = s.id.toLowerCase().replace(/[^a-z0-9]/g, '');
  const institutionalEmail = `${cleanId}@student.almillah.edu.ng`;

  return {
    studentId: s.id,
    rollNumber: s.rollNumber,
    fullName: s.fullName,
    arabicName: s.arabicName,
    username: s.id.toLowerCase(),
    email: institutionalEmail,
    className: 'Class Five (Boys)',
    parentEmail: s.parentEmail,
    group: s.group,
    avatarUrl: s.avatarUrl
  };
});
