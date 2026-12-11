import { describe, expect, it } from 'vitest';
import { projectStepProgress, wizardStartStep, type ProgressInput } from './projectProgress';

function input(patch: Partial<ProgressInput> = {}): ProgressInput {
  return {
    hasFolder: false,
    photos: [],
    faces: [],
    students: [],
    approvals: [],
    ...patch,
  };
}

function step(steps: ReturnType<typeof projectStepProgress>, id: string) {
  const found = steps.find((item) => item.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe('project step progress', () => {
  it('starts every step empty', () => {
    const steps = projectStepProgress(input());
    expect(steps.map((item) => item.status)).toEqual([
      'not-started',
      'not-started',
      'not-started',
      'not-started',
      'not-started',
      'done',
      'not-started',
      'not-started',
    ]);
    expect(step(steps, 'photos').detail).toBe('Choose a photo folder');
    expect(step(steps, 'scan').detail).toBe('Choose a photo folder first');
    expect(wizardStartStep(steps)).toBe('photos');
  });

  it('treats a chosen folder as done and starts on the scan', () => {
    const steps = projectStepProgress(input({ hasFolder: true }));
    expect(step(steps, 'photos')).toMatchObject({
      status: 'done',
      value: 100,
      detail: 'Folder chosen',
    });
    expect(step(steps, 'scan').detail).toBe('Start the scan');
    expect(wizardStartStep(steps)).toBe('scan');
  });

  it('counts a partial scan and leaves later steps waiting', () => {
    const steps = projectStepProgress(
      input({
        hasFolder: true,
        photos: [
          { status: 'done' },
          { status: 'done' },
          { status: 'pending' },
          { status: 'error' },
        ],
        faces: [
          { state: 'unassigned', studentId: null },
          { state: 'unassigned', studentId: null },
        ],
      }),
    );
    expect(step(steps, 'photos')).toMatchObject({
      status: 'done',
      value: 100,
      detail: 'Folder chosen',
    });
    expect(step(steps, 'scan')).toMatchObject({
      status: 'in-progress',
      value: 50,
      detail: '2 of 4 scanned. 1 photo failed',
    });
    expect(step(steps, 'names').detail).toBe('2 faces still need a name');
    expect(wizardStartStep(steps)).toBe('scan');
  });

  it('moves through names, guesses, and permission', () => {
    const steps = projectStepProgress(
      input({
        hasFolder: true,
        photos: [{ status: 'done' }, { status: 'done' }],
        faces: [
          { state: 'confirmed', studentId: 'a' },
          { state: 'suggested', studentId: null },
          { state: 'safe', studentId: null },
        ],
        students: [
          { id: 'a', consent: 'yes' },
          { id: 'b', consent: null },
        ],
      }),
    );
    expect(step(steps, 'photos').status).toBe('done');
    expect(step(steps, 'scan').status).toBe('done');
    expect(step(steps, 'names')).toMatchObject({
      status: 'done',
      detail: 'Every group has a name',
    });
    expect(step(steps, 'guesses')).toMatchObject({
      status: 'in-progress',
      detail: '1 guess to check',
    });
    expect(step(steps, 'permission').detail).toBe('1 of 2 has a choice');
    expect(step(steps, 'ask')).toMatchObject({
      status: 'done',
      detail: 'No one needs to approve photos',
    });
    expect(step(steps, 'review').status).toBe('in-progress');
    expect(wizardStartStep(steps)).toBe('guesses');
  });

  it('marks save ready when every photo is scanned and every face is resolved', () => {
    const steps = projectStepProgress(
      input({
        hasFolder: true,
        photos: [{ status: 'done' }],
        faces: [{ state: 'confirmed', studentId: 'a' }],
        students: [{ id: 'a', consent: 'no' }],
      }),
    );
    expect(step(steps, 'review').status).toBe('done');
    expect(step(steps, 'permission').status).toBe('done');
    expect(step(steps, 'export')).toMatchObject({
      status: 'ready',
      value: 100,
      detail: 'Ready to save the copies',
    });
    expect(step(steps, 'ask').status).toBe('done');
    expect(wizardStartStep(steps)).toBe('export');
  });

  it('stops on ask until each named photo has an answer', () => {
    const steps = projectStepProgress(
      input({
        hasFolder: true,
        photos: [{ status: 'done' }, { status: 'done' }],
        faces: [
          { state: 'confirmed', studentId: 'a', photoId: 'p1' },
          { state: 'confirmed', studentId: 'a', photoId: 'p2' },
        ],
        students: [
          { id: 'a', consent: 'each' },
          { id: 'b', consent: 'yes' },
        ],
        approvals: [{ studentId: 'a', photoId: 'p1', decision: 'rejected' }],
      }),
    );
    expect(step(steps, 'permission').status).toBe('done');
    expect(step(steps, 'ask')).toMatchObject({
      status: 'in-progress',
      value: 50,
      detail: '1 of 2 photos answered',
    });
    expect(wizardStartStep(steps)).toBe('ask');
  });

  it('does not wait on ask when that student has no named photos', () => {
    const steps = projectStepProgress(
      input({
        hasFolder: true,
        photos: [{ status: 'done' }],
        faces: [{ state: 'suggested', studentId: null, photoId: 'p1' }],
        students: [{ id: 'a', consent: 'each' }],
      }),
    );
    expect(step(steps, 'ask')).toMatchObject({
      status: 'done',
      detail: 'No named photos to approve',
    });
  });
});
