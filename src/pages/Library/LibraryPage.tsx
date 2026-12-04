import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FolderPlus, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { useBookmarks } from '../../hooks/useBookmarks.ts';
import { bookmarkFormSchema, collectionFormSchema } from '../../schemas/research.ts';
import {
  createCollection,
  deleteCollection,
  removeBookmark,
  updateBookmarkDetails,
} from '../../services/firebase/workspaceService.ts';
import { useObservatoryStore } from '../../stores/observatoryStore.ts';
import type { BookmarkItemType, ResearchBookmarkRecord } from '../../types/workspace.ts';

export default function LibraryPage() {
  const { user, collections, signInWithGoogle } = useAuth();
  const { bookmarks, isCloudSynced } = useBookmarks();
  const { toggleLocalBookmark, updateLocalBookmarkNote } = useObservatoryStore();

  const [typeFilter, setTypeFilter] = useState<'all' | BookmarkItemType>('all');
  const [collectionFilter, setCollectionFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [colError, setColError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editColId, setEditColId] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const filtered = bookmarks.filter((b) => {
    if (typeFilter !== 'all' && b.itemType !== typeFilter) return false;
    if (collectionFilter !== 'all' && b.collectionId !== collectionFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        b.title.toLowerCase().includes(q) ||
        b.notes.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    setColError(null);
    const parsed = collectionFormSchema.safeParse({ name: newColName, description: newColDesc });
    if (!parsed.success) {
      setColError(parsed.error.issues[0]?.message ?? 'Invalid collection.');
      return;
    }
    await createCollection(user.uid, parsed.data);
    setNewColName('');
    setNewColDesc('');
  };

  const startEditing = (b: ResearchBookmarkRecord) => {
    setEditingId(b.id);
    setEditNotes(b.notes);
    setEditTags(b.tags.join(', '));
    setEditColId(b.collectionId || '');
    setEditError(null);
  };

  const saveEdit = async (b: ResearchBookmarkRecord) => {
    const tags = editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const parsed = bookmarkFormSchema.safeParse({
      notes: editNotes,
      tags,
      collectionId: editColId,
    });
    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'Invalid bookmark fields.');
      return;
    }

    if (isCloudSynced && user) {
      await updateBookmarkDetails(user.uid, b.id, parsed.data);
    } else {
      updateLocalBookmarkNote(b.id, parsed.data.notes, parsed.data.tags);
    }
    setEditingId(null);
  };

  const handleDelete = async (b: ResearchBookmarkRecord) => {
    if (isCloudSynced && user) {
      await removeBookmark(user.uid, b.id);
    } else {
      toggleLocalBookmark({
        itemId: b.itemId,
        itemType: b.itemType,
        title: b.title,
        subtitle: b.subtitle,
        sourceProvider: b.sourceProvider,
        sourceUrl: b.sourceUrl,
      });
    }
  };

  const handleExportBibtex = () => {
    const content = filtered
      .map((b, idx) => {
        const key = b.itemId.replace(/[^a-zA-Z0-9]/g, '_') || `ref_${idx + 1}`;
        return `@misc{${key},\n  title = {${b.title.replace(/[{}]/g, '')}},\n  howpublished = {\\url{${b.sourceUrl}}},\n  note = {Indexed via ${b.sourceProvider}}\n}`;
      })
      .join('\n\n');
    const blob = new Blob([content], { type: 'application/x-bibtex' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'observatory-references.bib';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Personal Research Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Organize saved publications, models, datasets, and personal research notes.
          </p>
        </div>

        {filtered.length > 0 && (
          <button
            type="button"
            onClick={handleExportBibtex}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:border-cyan-500 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export BibTeX ({filtered.length})
          </button>
        )}
      </div>

      {/* Sync Mode Banner */}
      <div className="border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-slate-600 dark:text-slate-400">
          {isCloudSynced
            ? `Synced to Cloud Firestore (${user?.email})`
            : 'Local Browser Session — Sign in with a verified account to sync collections and notes across devices.'}
        </span>
        {!isCloudSynced && (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {/* Collections Management (Cloud Synced) */}
      {isCloudSynced && (
        <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-cyan-500" />
            Research Collections
          </h2>
          <form onSubmit={handleCreateCollection} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="Collection name (e.g. Diffusion Biology)"
              aria-label="New collection name"
              className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
            <input
              type="text"
              value={newColDesc}
              onChange={(e) => setNewColDesc(e.target.value)}
              placeholder="Optional description"
              aria-label="New collection description"
              className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500"
            >
              Create Collection
            </button>
          </form>
          {colError && <p className="text-xs text-rose-500">{colError}</p>}

          {collections.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCollectionFilter('all')}
                className={`px-3 py-1 text-xs rounded-md border ${
                  collectionFilter === 'all'
                    ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                All Collections
              </button>
              {collections.map((c) => (
                <div key={c.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCollectionFilter(c.id)}
                    className={`px-3 py-1 text-xs rounded-md border ${
                      collectionFilter === c.id
                        ? 'border-cyan-500 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {c.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => user && void deleteCollection(user.uid, c.id)}
                    aria-label={`Delete collection ${c.name}`}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Search & Type Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved titles, notes, or tags..."
            aria-label="Search library"
            className="w-full h-10 pl-9 pr-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D111A]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'paper', 'model', 'dataset', 'discovery'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-2 text-xs font-medium rounded-md capitalize ${
                typeFilter === t
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {t === 'all' ? 'All' : `${t}s`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No saved research items yet"
          description="Bookmark papers, AI models, datasets, or scientific developments from any discovery view to build your reference library."
          actionLabel="Browse papers"
          onAction={() => {
            window.location.href = '/research';
          }}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-mono text-slate-500">
                  {item.itemType.toUpperCase()} · {item.sourceProvider}
                  {item.tags.length > 0 ? ` · Tags: ${item.tags.join(', ')}` : ''}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(item)}
                    className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    {editingId === item.id ? 'Editing' : 'Edit notes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    aria-label="Remove from library"
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {item.itemType === 'paper' ? (
                  <Link
                    to={`/research/paper?id=${encodeURIComponent(item.itemId)}`}
                    className="hover:text-cyan-500"
                  >
                    {item.title}
                  </Link>
                ) : (
                  item.title
                )}
              </h2>

              {item.subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
              )}

              {editingId === item.id ? (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Personal research annotations..."
                    className="w-full p-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder="Comma-separated tags (max 10)"
                      className="h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
                    />
                    {isCloudSynced && (
                      <select
                        value={editColId}
                        onChange={(e) => setEditColId(e.target.value)}
                        className="h-9 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
                      >
                        <option value="">No collection</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  {editError && <p className="text-xs text-rose-500">{editError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void saveEdit(item)}
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-cyan-600 text-white"
                    >
                      Save Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                item.notes && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-[#07090E] rounded p-3 border border-slate-200 dark:border-slate-800 whitespace-pre-line">
                    {item.notes}
                  </p>
                )
              )}

              <div className="pt-1 text-xs">
                <ExternalLink
                  href={item.sourceUrl}
                  className="text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Open original source
                </ExternalLink>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
