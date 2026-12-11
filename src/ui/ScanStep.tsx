import { useLiveQuery } from 'dexie-react-hooks';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { db } from '../db/db';
import { cancelScan, pauseScan, scanProject } from '../scan/runScan';
import { formatEta } from './eta';
import { useUi } from './store';
import { VirtualRows } from './virtual';

export function ScanStep({ projectId }: { projectId: string }) {
  const project = useLiveQuery(() => db.projects.get(projectId), [projectId]);
  const photos = useLiveQuery(
    () => db.photos.where('projectId').equals(projectId).toArray(),
    [projectId],
  );
  const scan = useUi((state) => state.scan);
  const problems = (photos ?? []).filter(
    (photo) => photo.status === 'error' || photo.status === 'unsupported',
  );
  const showEta =
    scan.running && (scan.etaMs != null || scan.done < scan.total || scan.total === 0);

  return (
    <section className="grid gap-4">
      <Alert>
        <AlertDescription className="text-foreground">
          <p>Do not close this tab. On a phone, do not leave this page.</p>
          <p>The computer may slow down a lot. That is normal.</p>
          <p>The photos and the scan stay on this computer. They are not sent to a server.</p>
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="lg"
          className="h-12 w-full px-10 text-base lg:w-auto lg:min-w-72"
          onClick={() => void scanProject(projectId)}
          disabled={!project?.dirHandle || scan.running}
        >
          {scan.running ? 'Scanning…' : 'Scan photos'}
        </Button>
        {scan.running ? (
          <>
            <Button type="button" variant="outline" onClick={pauseScan}>
              {scan.paused ? 'Resume' : 'Pause'}
            </Button>
            <Button type="button" variant="outline" onClick={cancelScan}>
              Cancel
            </Button>
          </>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        {scan.done} / {scan.total} {scan.current ? `· ${scan.current}` : ''}
      </p>
      {scan.total > 0 ? <Progress value={(scan.done / scan.total) * 100} /> : null}
      {showEta ? (
        <p className="text-sm text-muted-foreground">
          {scan.etaMs == null ? 'Time left appears after the first photo.' : formatEta(scan.etaMs)}
        </p>
      ) : null}
      {scan.message ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{scan.message}</AlertDescription>
        </Alert>
      ) : null}
      <h3 className="font-heading text-base font-medium">Needs attention</h3>
      {problems.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No problems. When the scan finishes, continue and name each group.
        </p>
      ) : (
        <div className="h-[360px]">
          <VirtualRows items={problems} rowHeight={72} height={360}>
            {(photo) => (
              <div className="flex h-full flex-wrap items-center gap-2 pr-2">
                <span className="text-sm">
                  {photo.relPath} — {photo.status}. {photo.error}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void db.photos.update(photo.id, { status: 'pending', error: null })
                  }
                >
                  Retry
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    void db.transaction('rw', db.photos, db.faces, async () => {
                      await db.faces.where('photoId').equals(photo.id).delete();
                      await db.photos.delete(photo.id);
                    })
                  }
                >
                  Remove from project
                </Button>
              </div>
            )}
          </VirtualRows>
        </div>
      )}
    </section>
  );
}
