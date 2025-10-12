'use client';

import React, { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, Download, Edit, Trash2, ListChecks } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { repositoryApi, exportApi, Documentation, PendingDoc } from '@/lib/api';
import { useSocket, useSocketEvent } from '@/hooks/useSocket';
import useAppStore from '@/lib/store';
import { useRouter } from 'next/navigation';
import { formatDocumentationType } from '@/lib/utils';

export default function DocumentationPage() {
  const { isAuthenticated } = useAppStore();
  const router = useRouter();
  const [docs, setDocs] = useState<Documentation[]>([]);
  const [pending, setPending] = useState<PendingDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editDoc, setEditDoc] = useState<Documentation | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [docToDelete, setDocToDelete] = useState<Documentation | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    fetchDocs();
  }, [isAuthenticated]);

  // Realtime status updates
  const { connect, connected } = useSocket();
  useEffect(() => {
    connect();
  }, [connect]);
  useSocketEvent<any>('docs:picked', () => {
    fetchDocs();
  });
  useSocketEvent<any>('docs:status', () => {
    fetchDocs();
  });

  async function fetchDocs() {
    setLoading(true);
    setError(null);
    try {
      const repoResponse = await repositoryApi.getAll();
      if (!repoResponse.data.success)
        throw new Error(
          repoResponse.data.error || 'Failed to fetch repositories'
        );

      const allDocs: Documentation[] = [];
      const allPending: PendingDoc[] = [];
      for (const repo of repoResponse.data.data) {
        try {
          const docsResponse = await repositoryApi.getDocs(repo.id);
          if (docsResponse.data.success) {
            allDocs.push(...docsResponse.data.data.docs);
            allPending.push(...docsResponse.data.data.pending);
          }
        } catch (docErr) {
          console.warn(`Failed to fetch docs for repo ${repo.id}:`, docErr);
        }
      }
      setDocs(allDocs);
      setPending(allPending);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch documentation');
    } finally {
      setLoading(false);
    }
  }

  function handleEdit(doc: Documentation) {
    setEditDoc(doc);
    setEditContent(doc.content);
  }

  async function handleSaveEdit() {
    if (!editDoc) return;
    setEditLoading(true);
    try {
      const response = await repositoryApi.updateDoc(
        editDoc.repositoryId,
        editDoc.id,
        { content: editContent }
      );
      if (response.data.success) {
        setDocs((prev) =>
          prev.map((d) =>
            d.id === editDoc.id ? { ...d, content: editContent } : d
          )
        );
        setEditDoc(null);
      } else {
        alert(response.data.error || 'Failed to update documentation');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update documentation');
    } finally {
      setEditLoading(false);
    }
  }

  function showDeleteConfirmation(doc: Documentation) {
    setDocToDelete(doc);
  }

  async function confirmDelete() {
    if (!docToDelete) return;

    setDeleteId(docToDelete.id);
    setDeleteLoading(true);
    try {
      const response = await repositoryApi.deleteDoc(
        docToDelete.repositoryId,
        docToDelete.id
      );
      if (response.data.success) {
        setDocs((prev) => prev.filter((d) => d.id !== docToDelete.id));
        setDocToDelete(null);
      } else {
        alert(response.data.error || 'Failed to delete documentation');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to delete documentation');
    } finally {
      setDeleteId(null);
      setDeleteLoading(false);
    }
  }

  async function handleExport(doc: Documentation, format: 'md' | 'pdf') {
    try {
      // First, request the export to generate the file and get download token
      const exportResponse =
        format === 'md'
          ? await exportApi.exportMarkdown(doc.id, {
              includeMetadata: true,
              includeToc: true,
              template: 'default',
            })
          : await exportApi.exportPDF(doc.id, {
              includeMetadata: true,
              includeToc: true,
              template: 'default',
            });

      if (exportResponse.data.success) {
        // Use the download token to get the file
        const downloadResponse = await exportApi.download(
          exportResponse.data.data.downloadToken
        );

        // downloadResponse.data is the file content (blob)
        const blob = new Blob([downloadResponse.data], {
          type: format === 'pdf' ? 'application/pdf' : 'text/markdown',
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download =
          exportResponse.data.data.fileName ||
          `${formatDocumentationType(doc.type)}.${format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        throw new Error(exportResponse.data.error || 'Export failed');
      }
    } catch (err: any) {
      console.error('Export failed:', err);
      alert(
        err.response?.data?.error ||
          err.message ||
          'Failed to export documentation'
      );
    }
  }

  const activePending = pending.filter(
    (p) => p.status === 'pending' || p.status === 'in-progress'
  );

  return (
    <div className="container mx-auto py-8 px-4 md:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Documentation</h1>
        <div className="flex items-center justify-between mt-2">
          <p className="text-muted-foreground">
            View and manage your generated documentation.
          </p>
          {/* History modal trigger */}
          <HistoryModalTrigger pending={pending} />
        </div>
      </div>
      {/* Active Documentation Jobs (hide done/failed) */}
      {activePending.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-2">
            Active Documentation Jobs
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activePending.map((p) => (
              <Card key={p.id}>
                <CardHeader>
                  <CardTitle className="text-base flex items-center justify-between">
                    <span>{formatDocumentationType(p.type)}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        p.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-800'
                          : p.status === 'in-progress'
                            ? 'bg-blue-100 text-blue-800'
                            : p.status === 'done'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {p.status}
                    </span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Repo: {p.repositoryId}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {p.status === 'pending' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        console.log(
                          'Triggering processing for repo',
                          p.repositoryId
                        );
                        try {
                          await repositoryApi.processPending(p.repositoryId);
                          console.log(
                            'Triggered successfully for repo',
                            p.repositoryId
                          );
                          await fetchDocs();
                        } catch (e) {
                          console.error('Trigger processing failed', e);
                          alert('Failed to trigger processing');
                        }
                      }}
                    >
                      Trigger Processing
                    </Button>
                  ) : p.status === 'in-progress' ? (
                    <Button size="sm" variant="outline" disabled>
                      Processing...
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
      {loading ? (
        <div>Loading...</div>
      ) : error ? (
        <div className="text-red-600">{error}</div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  {formatDocumentationType(doc.type)} Documentation
                </CardTitle>
                <CardDescription>
                  <span className="block text-xs text-muted-foreground mb-1">
                    Repo: {doc.repositoryId}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Last updated: {new Date(doc.updatedAt).toLocaleString()}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(doc)}
                    className="flex-1 min-w-fit"
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleExport(doc, 'md')}
                    className="flex-1 min-w-fit"
                  >
                    <Download className="h-4 w-4 mr-1" />
                    MD
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleExport(doc, 'pdf')}
                    className="flex-1 min-w-fit"
                  >
                    <Download className="h-4 w-4 mr-1" />
                    PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => showDeleteConfirmation(doc)}
                    disabled={deleteId === doc.id && deleteLoading}
                    className="flex-1 min-w-fit"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    {deleteId === doc.id && deleteLoading
                      ? 'Deleting...'
                      : 'Delete'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      <Dialog
        open={!!editDoc}
        onOpenChange={(open) => !open && setEditDoc(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Documentation</DialogTitle>
          </DialogHeader>
          <Textarea
            className="min-h-[200px]"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            disabled={editLoading}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditDoc(null)}
              disabled={editLoading}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={editLoading}>
              {editLoading ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Documentation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "
              {docToDelete?.type
                ? formatDocumentationType(docToDelete.type)
                : ''}
              " documentation? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function HistoryModalTrigger({ pending }: { pending: PendingDoc[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <ListChecks className="h-4 w-4 mr-2" /> History
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Documentation Jobs</DialogTitle>
          <DialogDescription>
            Executed and active jobs with status
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <HistoryJobsTable pending={pending} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function HistoryJobsTable({ pending }: { pending: PendingDoc[] }) {
  if (!pending || pending.length === 0) {
    return <p className="text-sm text-muted-foreground">No jobs found.</p>;
  }
  const sorted = [...pending].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Repository</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Updated</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((j) => (
          <TableRow key={j.id}>
            <TableCell className="font-medium">
              {formatDocumentationType(j.type)}
            </TableCell>
            <TableCell>
              <span
                className={`text-xs px-2 py-0.5 rounded ${
                  j.status === 'pending'
                    ? 'bg-yellow-100 text-yellow-800'
                    : j.status === 'in-progress'
                      ? 'bg-blue-100 text-blue-800'
                      : j.status === 'done'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                }`}
              >
                {j.status}
              </span>
            </TableCell>
            <TableCell className="text-xs">{j.repositoryId}</TableCell>
            <TableCell className="text-xs">
              {new Date(j.createdAt).toLocaleString()}
            </TableCell>
            <TableCell className="text-xs">
              {new Date(j.updatedAt).toLocaleString()}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// Documents table removed per requirement; history shows only jobs
