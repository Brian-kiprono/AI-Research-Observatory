import React, { useEffect, useState } from 'react';
import { Download, FileUp, FolderPlus, Plus, Trash2 } from 'lucide-react';
import { AuthPromptPanel } from '../../components/auth/AuthPromptPanel.tsx';
import { EmptyState } from '../../components/feedback/States.tsx';
import { ExternalLink } from '../../components/ui/ExternalLink.tsx';
import { useAuth } from '../../features/authentication/AuthContext.tsx';
import { workspaceProjectFormSchema } from '../../schemas/research.ts';
import {
  createResearchProject,
  deleteResearchProject,
  getAttachmentDownloadUrl,
  listProjectAttachments,
  updateResearchProject,
  uploadProjectAttachment,
} from '../../services/firebase/workspaceService.ts';
import type { ProjectAttachmentRecord, ResearchProjectRecord } from '../../types/workspace.ts';

export default function WorkspacePage() {
  const { user, projects, loading } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editFindings, setEditFindings] = useState('');
  const [editQuestions, setEditQuestions] = useState<string[]>([]);
  const [questionDraft, setQuestionDraft] = useState('');
  const [attachments, setAttachments] = useState<ProjectAttachmentRecord[]>([]);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const activeProject: ResearchProjectRecord | null =
    projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  useEffect(() => {
    if (!activeProject) return;
    setEditFindings(activeProject.findings);
    setEditQuestions(activeProject.researchQuestions);

    if (user && user.emailVerified) {
      listProjectAttachments(user.uid, activeProject.id)
        .then(setAttachments)
        .catch(() => setAttachments([]));
    }
  }, [activeProject, user]);

  if (loading) {
    return <p className="text-sm text-slate-500">Checking researcher session...</p>;
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Research Workspace</h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Create structured investigation projects, track research questions, attach papers and
            models, and archive findings in Cloud Firestore.
          </p>
        </div>
        <AuthPromptPanel />
      </div>
    );
  }

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = workspaceProjectFormSchema.safeParse({
      title: newTitle,
      description: newDesc,
      status: 'active',
      researchQuestions: newQuestion.trim() ? [newQuestion.trim()] : [],
      findings: '',
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid project fields.');
      return;
    }
    const id = await createResearchProject(user.uid, {
      title: parsed.data.title,
      description: parsed.data.description,
      researchQuestions: parsed.data.researchQuestions,
    });
    setSelectedId(id);
    setNewTitle('');
    setNewDesc('');
    setNewQuestion('');
  };

  const handleSaveProject = async () => {
    if (!activeProject || activeProject.status === 'archived') return;
    setSaveNotice(null);
    await updateResearchProject(user.uid, activeProject.id, {
      findings: editFindings,
      researchQuestions: editQuestions,
    });
    setSaveNotice('Project findings saved to Cloud Firestore.');
    setTimeout(() => setSaveNotice(null), 2500);
  };

  const handleStatusChange = async (nextStatus: 'active' | 'review' | 'archived') => {
    if (!activeProject || activeProject.status === 'archived') return;
    await updateResearchProject(user.uid, activeProject.id, { status: nextStatus });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProject) return;
    setUploadError(null);
    setUploading(true);
    try {
      const record = await uploadProjectAttachment(user.uid, activeProject.id, file);
      setAttachments((prev) => [record, ...prev]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRevealDownloadUrl = async (att: ProjectAttachmentRecord) => {
    const url = await getAttachmentDownloadUrl(att.storagePath);
    setAttachmentUrls((prev) => ({ ...prev, [att.id]: url }));
  };

  const handleExportProject = (project: ResearchProjectRecord) => {
    const markdown = [
      `# ${project.title}`,
      `Status: ${project.status}`,
      '',
      '## Description',
      project.description || 'None',
      '',
      '## Research Questions',
      ...(project.researchQuestions.length
        ? project.researchQuestions.map((q) => `- ${q}`)
        : ['- None']),
      '',
      '## Attached Papers',
      ...(project.attachedPaperIds.length
        ? project.attachedPaperIds.map((id) => `- ${id}`)
        : ['- None']),
      '',
      '## Attached Models',
      ...(project.attachedModelIds.length
        ? project.attachedModelIds.map((id) => `- ${id}`)
        : ['- None']),
      '',
      '## Findings & Notes',
      project.findings || 'No findings recorded.',
    ].join('\n');

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Research Workspace
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Organize research questions, synthesize findings, attach papers/models, and store
          validated project files.
        </p>
      </div>

      {/* Create Project Bar */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <FolderPlus className="w-4 h-4 text-cyan-500" />
          New Research Project
        </h2>
        <form onSubmit={handleCreateProject} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Project title (e.g. Sparse MoE Scaling)"
            aria-label="Project title"
            className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short scope description"
            aria-label="Project description"
            className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Initial research question"
              aria-label="Initial research question"
              className="flex-1 h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
            />
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              Create
            </button>
          </div>
        </form>
        {formError && <p className="text-xs text-rose-500">{formError}</p>}
      </section>

      {projects.length === 0 ? (
        <EmptyState
          title="No research projects created yet"
          description="Create your first research project above to track questions, findings, and literature attachments."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Project List */}
          <div className="lg:col-span-4 space-y-2">
            {projects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => setSelectedId(proj.id)}
                className={`w-full text-left border rounded-lg p-4 transition-colors ${
                  activeProject?.id === proj.id
                    ? 'border-cyan-500 bg-cyan-500/5 dark:bg-cyan-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-mono text-slate-500 uppercase">{proj.status}</p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {proj.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {proj.attachedPaperIds.length} papers · {proj.attachedModelIds.length} models ·{' '}
                  {proj.researchQuestions.length} questions
                </p>
              </button>
            ))}
          </div>

          {/* Active Project Workspace */}
          {activeProject && (
            <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D111A] rounded-lg p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400">
                    Status: {activeProject.status}
                  </p>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                    {activeProject.title}
                  </h2>
                  {activeProject.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {activeProject.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={activeProject.status}
                    disabled={activeProject.status === 'archived'}
                    onChange={(e) =>
                      void handleStatusChange(e.target.value as 'active' | 'review' | 'archived')
                    }
                    aria-label="Project status"
                    className="h-8 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] disabled:opacity-50"
                  >
                    <option value="active">Active</option>
                    <option value="review">In Review</option>
                    <option value="archived">Archived (Locked)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleExportProject(activeProject)}
                    className="h-8 px-3 inline-flex items-center gap-1 text-xs rounded-md border border-slate-300 dark:border-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export MD
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteResearchProject(user.uid, activeProject.id)}
                    aria-label="Delete project"
                    className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Research Questions */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Research Questions</h3>
                <ul className="space-y-1.5 text-sm">
                  {editQuestions.map((q, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <span>{q}</span>
                      {activeProject.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                {activeProject.status !== 'archived' && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={questionDraft}
                      onChange={(e) => setQuestionDraft(e.target.value)}
                      placeholder="Add a research question..."
                      className="flex-1 h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!questionDraft.trim() || editQuestions.length >= 15) return;
                        setEditQuestions((prev) => [...prev, questionDraft.trim()]);
                        setQuestionDraft('');
                      }}
                      className="h-9 px-3 inline-flex items-center gap-1 text-xs rounded-md border border-slate-300 dark:border-slate-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                )}
              </div>

              {/* Findings */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Structured Findings & Synthesis</h3>
                <textarea
                  rows={6}
                  disabled={activeProject.status === 'archived'}
                  value={editFindings}
                  onChange={(e) => setEditFindings(e.target.value)}
                  placeholder="Record methodological notes, experimental comparisons, and verified citations..."
                  className="w-full p-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#07090E] font-mono disabled:opacity-60"
                />
                {activeProject.status !== 'archived' && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleSaveProject()}
                      className="px-4 py-2 text-xs font-medium rounded-md bg-cyan-600 text-white hover:bg-cyan-500"
                    >
                      Save Findings
                    </button>
                    {saveNotice && (
                      <span className="text-xs text-cyan-600 dark:text-cyan-400">{saveNotice}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Attached Papers & Models Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Attached Papers ({activeProject.attachedPaperIds.length})
                  </h4>
                  <p className="font-mono text-slate-500">
                    {activeProject.attachedPaperIds.join(', ') || 'Attach from any Paper Detail view'}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Attached Models ({activeProject.attachedModelIds.length})
                  </h4>
                  <p className="font-mono text-slate-500">
                    {activeProject.attachedModelIds.join(', ') || 'Attach from any Model Detail view'}
                  </p>
                </div>
              </div>

              {/* Validated Attachments (Firebase Storage) */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Research Notes & Attachments</h3>
                    <p className="text-xs text-slate-500">
                      Max 5 MB · Allowed: PDF, Markdown, Plain Text, JSON, PNG, JPEG, WebP
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 cursor-pointer hover:border-cyan-500">
                    <FileUp className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Upload file'}
                    <input
                      type="file"
                      accept=".pdf,.md,.txt,.json,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => void handleFileUpload(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
                {uploadError && <p className="text-xs text-rose-500">{uploadError}</p>}

                {attachments.length > 0 && (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md text-xs">
                    {attachments.map((att) => (
                      <li key={att.id} className="p-3 flex items-center justify-between gap-3">
                        <span className="truncate font-mono">
                          {att.fileName} ({Math.round(att.sizeBytes / 1024)} KB)
                        </span>
                        {attachmentUrls[att.id] ? (
                          <ExternalLink
                            href={attachmentUrls[att.id]}
                            className="text-cyan-600 dark:text-cyan-400 hover:underline shrink-0"
                          >
                            Download
                          </ExternalLink>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleRevealDownloadUrl(att)}
                            className="text-cyan-600 dark:text-cyan-400 hover:underline shrink-0"
                          >
                            Get link
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
