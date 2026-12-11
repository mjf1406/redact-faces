import type { Consent, FaceState } from '../engine/constants';

export type AskFace = {
  state: FaceState;
  studentId: string | null;
  photoId?: string;
};

export function namedPhotoIdsForStudent(studentId: string, faces: readonly AskFace[]) {
  const ids = new Set<string>();
  for (const face of faces) {
    if (face.state === 'confirmed' && face.studentId === studentId && face.photoId) {
      ids.add(face.photoId);
    }
  }
  return ids;
}

export function askPhotoCounts(
  students: readonly { id: string; consent: Consent }[],
  faces: readonly AskFace[],
  approvals: readonly { studentId: string; photoId: string }[],
) {
  const decided = new Set(approvals.map((row) => `${row.studentId}\0${row.photoId}`));
  let total = 0;
  let answered = 0;
  for (const student of students) {
    if (student.consent !== 'each') continue;
    for (const photoId of namedPhotoIdsForStudent(student.id, faces)) {
      total += 1;
      if (decided.has(`${student.id}\0${photoId}`)) answered += 1;
    }
  }
  return { total, answered, waiting: total - answered };
}
