import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '@/components/ui/button';
import { db } from '../db/db';
import { readPermission } from '../lib/files';

export function PhotosTab({ projectId }: { projectId: string }) {
  const project = useLiveQuery(() => db.projects.get(projectId), [projectId]);

  async function chooseFolder() {
    const handle = await window.showDirectoryPicker({ mode: 'read' });
    await db.projects.update(projectId, { dirHandle: handle });
  }

  async function reconnect() {
    if (!project?.dirHandle) return;
    await readPermission(project.dirHandle);
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void chooseFolder()}>
          Choose photo folder
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void reconnect()}
          disabled={!project?.dirHandle}
        >
          Reconnect folder
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {project?.dirHandle
          ? 'Folder chosen. Continue to scan the photos.'
          : 'No folder chosen yet.'}
      </p>
    </section>
  );
}
