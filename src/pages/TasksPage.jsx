import { useEffect, useMemo, useState } from 'react';
import { clearAuth } from '../lib/auth';
import { ApiError, requestWithAuth } from '../lib/api';
import { useToasts } from '../components/Toasts';
import { useAuth } from '../lib/authContext';

export default function TasksPage() {
  const { accessToken, user, refreshFromStorage } = useAuth();
  const toasts = useToasts();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(1);
  const limit = 10;
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1, limit: 10 });
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [status, setStatus] = useState('all'); // all | pending | completed
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');

  const [createTitle, setCreateTitle] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const searchQuery = useMemo(() => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    params.set('status', status);
    if (search.trim()) params.set('search', search.trim());
    return params.toString();
  }, [page, status, search]);

  useEffect(() => {
    if (!accessToken) return;

    let isActive = true;
    async function load() {
      setLoading(true);
      setError(null);

      try {
        const data = await requestWithAuth(`/tasks?${searchQuery}`);
        if (!isActive) return;
        setTasks(Array.isArray(data?.tasks) ? data.tasks : []);
        const nextPagination = data?.pagination || {};
        setPagination({
          page: Number(nextPagination.page) || 1,
          limit: Number(nextPagination.limit) || limit,
          total: Number(nextPagination.total) || 0,
          totalPages: Number(nextPagination.totalPages) || 1,
        });
        setPage((p) => {
          // Keep user's current page if still valid.
          const totalPages = Number(nextPagination.totalPages) || 1;
          if (p > totalPages) return totalPages;
          return p;
        });
      } catch (e) {
        if (!isActive) return;
        const msg = e instanceof ApiError ? e.message : 'Failed to load tasks';
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          clearAuth();
          refreshFromStorage();
          toasts.push({ type: 'info', message: 'Session expired. Please log in again.' });
          return;
        }
        setError(msg);
      } finally {
        if (isActive) setLoading(false);
      }
    }

    load();
    return () => {
      isActive = false;
    };
  }, [accessToken, searchQuery, refreshNonce]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const title = createTitle.trim();
      if (!title) throw new ApiError('Title is required', 400, null);

      await requestWithAuth('/tasks', {
        method: 'POST',
        body: {
          title,
          description: createDescription.trim() || undefined,
        },
      });

      setCreateTitle('');
      setCreateDescription('');
      setPage(1);
      setStatus('all');
      setSearch('');
      setSearchDraft('');
      setRefreshNonce((n) => n + 1);
      toasts.push({ type: 'success', message: 'Task created' });
    } catch (e2) {
      setError(e2 instanceof ApiError ? e2.message : 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  const refreshTasksSoon = () => {
    setRefreshNonce((n) => n + 1);
  };

  const handleToggle = async (id) => {
    setError(null);
    try {
      await requestWithAuth(`/tasks/${id}/toggle`, { method: 'PATCH' });
      refreshTasksSoon();
      toasts.push({ type: 'success', message: 'Task updated' });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to update task');
    }
  };

  const handleDelete = async (id) => {
    const ok = window.confirm('Delete this task?');
    if (!ok) return;
    setError(null);
    try {
      await requestWithAuth(`/tasks/${id}`, { method: 'DELETE' });
      refreshTasksSoon();
      toasts.push({ type: 'success', message: 'Task deleted' });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to delete task');
    }
  };

  const startEdit = (task) => {
    setEditingId(task.id);
    setEditTitle(task.title || '');
    setEditDescription(task.description || '');
    setSavingEdit(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditDescription('');
  };

  const handleSaveEdit = async (id) => {
    setSavingEdit(true);
    setError(null);
    try {
      const title = editTitle.trim();
      if (!title) throw new ApiError('Title cannot be empty', 400, null);

      await requestWithAuth(`/tasks/${id}`, {
        method: 'PATCH',
        body: {
          title,
          description: editDescription.trim() || '',
        },
      });

      cancelEdit();
      refreshTasksSoon();
      toasts.push({ type: 'success', message: 'Task saved' });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to save task');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Tasks</h1>
            <p className="mt-1 text-sm text-slate-600">
              {user?.name ? `Welcome, ${user.name}.` : 'Manage your tasks.'}
            </p>
          </div>

          <div className="flex flex-wrap items-start justify-end gap-3">
            <div className="rounded-xl border bg-white p-3 text-right">
              <div className="text-xs text-slate-500">Filter</div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatus('all');
                    setPage(1);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${
                    status === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus('pending');
                    setPage(1);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${
                    status === 'pending'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Pending
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus('completed');
                    setPage(1);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${
                    status === 'completed'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Completed
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border p-6">
              <h2 className="text-lg font-semibold text-slate-900">Add task</h2>
              <form onSubmit={handleCreate} className="mt-4 space-y-3">
                <div>
                  <label className="text-sm font-medium text-slate-700">Title</label>
                  <input
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    placeholder="e.g. Finish project report"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Description (optional)</label>
                  <textarea
                    value={createDescription}
                    onChange={(e) => setCreateDescription(e.target.value)}
                    className="mt-1 w-full min-h-[88px] resize-y rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    placeholder="Details..."
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900">Your tasks</h2>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPage(1);
                    setSearch(searchDraft);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    value={searchDraft}
                    onChange={(e) => setSearchDraft(e.target.value)}
                    className="w-64 max-w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                    placeholder="Search by title..."
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Search
                  </button>
                </form>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="mt-5">
                {loading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="h-16 rounded-xl border bg-slate-50 animate-pulse" />
                    ))}
                  </div>
                ) : tasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-600">
                    No tasks found for this filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tasks.map((task) => {
                      const isCompleted = Boolean(task.status);
                      const isEditing = editingId === task.id;
                      return (
                        <div key={task.id} className="rounded-xl border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="truncate text-sm font-semibold text-slate-900">{task.title}</h3>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                    isCompleted ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {isCompleted ? 'Completed' : 'Pending'}
                                </span>
                              </div>
                              {task.description ? (
                                <p className="mt-2 text-sm text-slate-600 whitespace-pre-wrap">{task.description}</p>
                              ) : (
                                <p className="mt-2 text-sm text-slate-400">No description</p>
                              )}
                              <div className="mt-2 text-xs text-slate-500">
                                Updated: {task.updatedAt ? new Date(task.updatedAt).toLocaleString() : '—'}
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                              {!isEditing ? (
                                <div className="flex flex-wrap justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggle(task.id)}
                                    className={`rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50 ${
                                      isCompleted
                                        ? 'bg-white text-slate-700 border-slate-200'
                                        : 'bg-white text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {isCompleted ? 'Mark pending' : 'Mark completed'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(task)}
                                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(task.id)}
                                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                                  >
                                    Delete
                                  </button>
                                </div>
                              ) : (
                                <div className="w-full max-w-[320px] space-y-2">
                                  <input
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                  />
                                  <textarea
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    className="w-full min-h-[72px] resize-y rounded-lg border px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={cancelEdit}
                                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingEdit}
                                      onClick={() => handleSaveEdit(task.id)}
                                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                                    >
                                      {savingEdit ? 'Saving...' : 'Save'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1 || loading}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Previous
                </button>
                <div className="text-sm text-slate-600">
                  Page{' '}
                  <span className="font-medium text-slate-900">{pagination.page}</span>{' '}
                  <span className="text-xs text-slate-500">of {pagination.totalPages}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={loading || pagination.page >= pagination.totalPages}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Next
                </button>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Tip: Use search + status filters to narrow results.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

