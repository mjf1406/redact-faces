import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { db } from '../db/db';
import { setPhotoDecision } from '../db/mutate';
import type { FaceRecord, PhotoRecord, StudentRecord } from '../domain';
import type { PhotoDecision } from '../engine/constants';
import { computeRedactionRects } from '../engine/redact';
import { fileByRelPath } from '../lib/files';
import { namedPhotoIdsForStudent } from './askQueue';

type Slot = {
  student: StudentRecord;
  photo: PhotoRecord | null;
  decision: PhotoDecision | null;
};

function buildSlots(
  students: StudentRecord[],
  photos: PhotoRecord[],
  faces: FaceRecord[],
  approvals: { studentId: string; photoId: string; decision: PhotoDecision }[],
): Slot[] {
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  const decisionOf = new Map(
    approvals.map((row) => [`${row.studentId}\0${row.photoId}`, row.decision] as const),
  );
  const slots: Slot[] = [];
  for (const student of students.filter((item) => item.consent === 'each')) {
    const named = [...namedPhotoIdsForStudent(student.id, faces)]
      .map((id) => byId.get(id))
      .filter((photo): photo is PhotoRecord => photo != null)
      .sort((a, b) => a.relPath.localeCompare(b.relPath));
    if (named.length === 0) {
      slots.push({ student, photo: null, decision: null });
      continue;
    }
    for (const photo of named) {
      slots.push({
        student,
        photo,
        decision: decisionOf.get(`${student.id}\0${photo.id}`) ?? null,
      });
    }
  }
  return slots;
}

export function AskStep({ projectId }: { projectId: string }) {
  const project = useLiveQuery(() => db.projects.get(projectId), [projectId]);
  const students = useLiveQuery(
    () => db.students.where('projectId').equals(projectId).sortBy('name'),
    [projectId],
  );
  const photos = useLiveQuery(
    () => db.photos.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const faces = useLiveQuery(
    () => db.faces.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const approvals = useLiveQuery(
    () => db.approvals.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const [index, setIndex] = useState<number | null>(null);

  if (!students || !photos || !faces || !approvals) return null;

  const slots = buildSlots(students, photos, faces, approvals);
  if (slots.length === 0) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          No one needs to approve each photo. Choose Ask each photo on the Permission step for
          anyone who must say yes to every photo.
        </p>
        <Button
          variant="outline"
          className="w-fit"
          render={<Link to="/p/$projectId/$step" params={{ projectId, step: 'permission' }} />}
        >
          Permission
        </Button>
      </div>
    );
  }

  const firstOpen = slots.findIndex((item) => item.photo && item.decision == null);
  const cursor = Math.min(
    slots.length - 1,
    Math.max(0, index ?? (firstOpen === -1 ? 0 : firstOpen)),
  );
  const slot = slots[cursor];
  const studentIds = [...new Set(slots.map((item) => item.student.id))];
  const studentNumber = studentIds.indexOf(slot.student.id) + 1;
  const studentPhotos = slots.filter((item) => item.student.id === slot.student.id && item.photo);
  const photoNumber = slot.photo
    ? studentPhotos.findIndex((item) => item.photo?.id === slot.photo?.id) + 1
    : 0;

  function choose(decision: PhotoDecision) {
    if (!slot.photo) return;
    setIndex(Math.min(slots.length - 1, cursor + 1));
    void setPhotoDecision(projectId, slot.student.id, slot.photo.id, decision);
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">
          Student {studentNumber} of {studentIds.length}
        </p>
        <h3 className="text-2xl font-semibold">Call {slot.student.name} over.</h3>
      </div>
      {slot.photo ? (
        <>
          <p className="text-sm text-muted-foreground">
            Photo {photoNumber} of {studentPhotos.length}. {slot.photo.relPath}
          </p>
          {project ? (
            <StudentPhoto
              projectHandle={project.dirHandle}
              photo={slot.photo}
              faces={faces.filter((face) => face.photoId === slot.photo?.id)}
              students={students}
              padding={project.settings.redactionPadding}
              studentId={slot.student.id}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Loading photo…</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={cursor === 0}
              onClick={() => setIndex(cursor - 1)}
            >
              Back
            </Button>
            <Button
              type="button"
              variant={slot.decision === 'approved' ? 'default' : 'outline'}
              onClick={() => choose('approved')}
            >
              Yes, show me in this photo
            </Button>
            <Button
              type="button"
              variant={slot.decision === 'rejected' ? 'default' : 'outline'}
              onClick={() => choose('rejected')}
            >
              No, black me out
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={cursor >= slots.length - 1}
              onClick={() => setIndex(cursor + 1)}
            >
              Next
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            No named photos of {slot.student.name} yet.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={cursor === 0}
              onClick={() => setIndex(cursor - 1)}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={cursor >= slots.length - 1}
              onClick={() => setIndex(cursor + 1)}
            >
              Next student
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function StudentPhoto({
  projectHandle,
  photo,
  faces,
  students,
  padding,
  studentId,
}: {
  projectHandle: FileSystemDirectoryHandle | null;
  photo: PhotoRecord;
  faces: FaceRecord[];
  students: StudentRecord[];
  padding: number;
  studentId: string;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    async function load() {
      if (!projectHandle) return;
      const file = await fileByRelPath(projectHandle, photo.relPath);
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
      if (!blob || cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }
    void load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo.id, photo.relPath, projectHandle]);

  const rects = computeRedactionRects(
    photo,
    faces,
    students,
    { redactionPadding: padding },
    { redactUnresolved: true, viewerStudentId: studentId },
  );

  if (!projectHandle) {
    return (
      <p className="text-sm text-muted-foreground">
        Reconnect the photo folder to show this photo.
      </p>
    );
  }

  return (
    <div className="relative inline-block max-w-full">
      {url ? (
        <img src={url} alt={photo.relPath} className="block h-auto max-h-[70vh] w-auto" />
      ) : (
        <p className="text-sm text-muted-foreground">Loading photo…</p>
      )}
      {rects.map((rect, rectIndex) => (
        <div
          key={`redact-${rectIndex}`}
          className="pointer-events-none absolute bg-black"
          style={{
            left: `${(rect.x / photo.width) * 100}%`,
            top: `${(rect.y / photo.height) * 100}%`,
            width: `${(rect.w / photo.width) * 100}%`,
            height: `${(rect.h / photo.height) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}
