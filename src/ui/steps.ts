export type FlowStep =
  'photos' | 'scan' | 'names' | 'guesses' | 'permission' | 'ask' | 'review' | 'export';

export const FLOW_STEPS: { id: FlowStep; label: string; title: string; help: string }[] = [
  {
    id: 'photos',
    label: 'Photos',
    title: 'Add the photo folder',
    help: 'Choose the folder of class photos, then continue.',
  },
  {
    id: 'scan',
    label: 'Scan',
    title: 'Scan the photos',
    help: 'The scan runs on this computer. Keep this page open until it finishes.',
  },
  {
    id: 'names',
    label: 'Names',
    title: 'Name each group',
    help: 'Each group looks like one person. Type their name. If a face is someone else, click it and choose Wrong student.',
  },
  {
    id: 'guesses',
    label: 'Check',
    title: 'Check the guesses',
    help: 'Say yes if the name is right. If it is the wrong student, leave the face as its own group or move it to someone else.',
  },
  {
    id: 'permission',
    label: 'Permission',
    title: 'Who can be shown',
    help: 'Yes means this person stays visible. Ask each photo means you call them over to say yes or no for every photo. No, or no choice, means the face is blacked out.',
  },
  {
    id: 'ask',
    label: 'Ask',
    title: 'Ask each student',
    help: 'Call over each student who must approve their own photos. Everyone else is blacked out. Yes keeps this student visible in that photo. No blacks them out.',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Check every photo',
    help: 'Look through the photos before you save. You are responsible for the final check.',
  },
  {
    id: 'export',
    label: 'Save',
    title: 'Save the copies',
    help: 'This downloads a zip of new photos. The originals are not changed.',
  },
];

export function isFlowStep(value: string): value is FlowStep {
  return FLOW_STEPS.some((step) => step.id === value);
}
