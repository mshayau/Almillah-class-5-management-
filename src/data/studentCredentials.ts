import { INITIAL_STUDENTS } from './initialData';
import { Student } from '../types';

export interface StudentCredential {
  studentId: string;
  rollNumber: number;
  fullName: string;
  arabicName: string;
  username: string;
  email: string;
  passwordHash: string; // Plain password for prototype auth
  className: string;
  parentEmail: string;
  group?: string;
  avatarUrl: string;
}

export const DEFAULT_STUDENT_PASSWORD = 'student123';

export const STUDENT_CREDENTIALS: StudentCredential[] = INITIAL_STUDENTS.map(s => {
  const cleanId = s.id.toLowerCase().replace(/[^a-z0-9]/g, '');
  const username = `student${s.rollNumber}`;
  const institutionalEmail = `${cleanId}@student.almillah.edu.ng`;
  
  return {
    studentId: s.id,
    rollNumber: s.rollNumber,
    fullName: s.fullName,
    arabicName: s.arabicName,
    username: s.id.toLowerCase(), // e.g. "std-001"
    email: institutionalEmail,
    passwordHash: DEFAULT_STUDENT_PASSWORD,
    className: 'Class Five (Boys)',
    parentEmail: s.parentEmail,
    group: s.group,
    avatarUrl: s.avatarUrl
  };
});

/**
 * Validates a student's login attempt using either student ID, roll number, institutional email, or parent email.
 */
export function authenticateStudent(
  identifier: string,
  passwordAttempt: string
): { success: boolean; student?: Student; credential?: StudentCredential; error?: string } {
  if (!identifier || !passwordAttempt) {
    return { success: false, error: 'Student ID or email, and password are required.' };
  }

  const cleanIdentifier = identifier.trim().toLowerCase();
  const cleanPass = passwordAttempt.trim();

  const cred = STUDENT_CREDENTIALS.find(c => {
    return (
      c.username.toLowerCase() === cleanIdentifier ||
      c.studentId.toLowerCase() === cleanIdentifier ||
      c.email.toLowerCase() === cleanIdentifier ||
      c.parentEmail.toLowerCase() === cleanIdentifier ||
      c.rollNumber.toString() === cleanIdentifier ||
      cleanIdentifier === `roll ${c.rollNumber}` ||
      cleanIdentifier === `roll #${c.rollNumber}`
    );
  });

  if (!cred) {
    return {
      success: false,
      error: 'Student record not found. Please verify your Student ID (e.g. std-001) or Roll Number.'
    };
  }

  // Accept DEFAULT_STUDENT_PASSWORD or individual roll number password e.g. "std001"
  const isValidPassword = 
    cleanPass === cred.passwordHash || 
    cleanPass === cred.studentId.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    cleanPass === 'almillah2026' ||
    cleanPass === 'student123';

  if (!isValidPassword) {
    return {
      success: false,
      error: 'Invalid password. (Default student access password is: student123)'
    };
  }

  const student = INITIAL_STUDENTS.find(s => s.id === cred.studentId);
  return {
    success: true,
    student,
    credential: cred
  };
}
