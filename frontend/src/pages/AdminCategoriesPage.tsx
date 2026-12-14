import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, CheckCircle2, Edit3, FolderTree, Plus, Trash2 } from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse } from '../types/api';
import type { AdminCategoryRequest } from '../types/admin';
import type { Category } from '../types/product';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { AdminCategoryForm } from '../components/admin/AdminCategoryForm';

function extractApiError(
  err: unknown,
  fallback: string,
): { message: string; status?: number; validationErrors?: Record<string, string> } {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return {
      message: err.response?.data?.message || fallback,
      status: err.response?.status,
      validationErrors: err.response?.data?.validationErrors,
    };
  }
  return { message: fallback };
}

/**
 * Administrative category management page backed by GET/POST/PUT/DELETE /api/v1/admin/categories.
 */
export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveFieldErrors, setSaveFieldErrors] = useState<
    Partial<Record<keyof AdminCategoryRequest, string>>
  >({});

  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConflict, setDeleteConflict] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const tableCaptionId = useId();
  const deleteTitleId = useId();
  const deleteDescId = useId();

  useEffect(() => {
    document.title = 'Category Management — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await adminService.getAdminCategories();
      setCategories(list);
    } catch (err) {
      setLoadError(extractApiError(err, 'Unable to load catalog categories right now.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCategories();
  }, [fetchCategories]);

  const handleSaveCategory = async (payload: AdminCategoryRequest) => {
    if (saving) return;

    setSaving(true);
    setSaveError(null);
    setSaveFieldErrors({});
    setStatusMessage(null);
    setActionError(null);
    setDeleteConflict(false);

    try {
      if (formMode === 'edit' && editingCategory) {
        const updated = await adminService.updateCategory(editingCategory.id, payload);
        setStatusMessage(`Updated category "${updated.name}" (${updated.slug}).`);
      } else {
        const created = await adminService.createCategory(payload);
        setStatusMessage(`Created category "${created.name}" (${created.slug}).`);
      }
      setFormMode('closed');
      setEditingCategory(null);
      await fetchCategories();
    } catch (err) {
      const parsed = extractApiError(
        err,
        formMode === 'edit'
          ? 'Could not update this category. Review the details and try again.'
          : 'Could not create this category. Review the details and try again.',
      );
      setSaveError(parsed.message);
      if (parsed.validationErrors) {
        setSaveFieldErrors(
          parsed.validationErrors as Partial<Record<keyof AdminCategoryRequest, string>>,
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const openDeleteDialog = (category: Category) => {
    setActionError(null);
    setDeleteConflict(false);
    setStatusMessage(null);
    setPendingDelete(category);
    const dialog = deleteDialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
  };

  const closeDeleteDialog = () => {
    const dialog = deleteDialogRef.current;
    if (dialog && dialog.open) {
      dialog.close('');
    }
    setPendingDelete(null);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || isDeleting) return;

    const target = pendingDelete;
    setIsDeleting(true);
    setActionError(null);
    setDeleteConflict(false);
    setStatusMessage(null);

    try {
      await adminService.deleteCategory(target.id);
      closeDeleteDialog();
      setStatusMessage(`Removed category "${target.name}" (${target.slug}).`);
      if (editingCategory?.id === target.id) {
        setFormMode('closed');
        setEditingCategory(null);
      }
      await fetchCategories();
    } catch (err) {
      closeDeleteDialog();
      const parsed = extractApiError(
        err,
        `Could not delete category "${target.name}". Please try again.`,
      );
      setActionError(parsed.message);
      setDeleteConflict(parsed.status === 409);
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading && categories.length === 0 && !loadError) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message="Loading catalog categories…" />
      </div>
    );
  }

  if (loadError && categories.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load categories
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{loadError}</p>
          <button type="button" onClick={() => void fetchCategories()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Catalog Taxonomy</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1">
            Category Management
          </h1>
          <p className="mt-1 text-sm text-forest/75">
            {categories.length} {categories.length === 1 ? 'category' : 'categories'} available for
            storefront merchandising and product assignment.
          </p>
        </div>

        {formMode === 'closed' && (
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setSaveError(null);
              setSaveFieldErrors({});
              setActionError(null);
              setStatusMessage(null);
              setFormMode('create');
            }}
            className="mm-btn-terracotta self-start sm:self-auto px-5 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New category
          </button>
        )}
      </header>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-sage/60 bg-sage/20 px-4 py-3 flex items-center gap-2.5 text-sm text-forest"
        >
          <CheckCircle2 className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-forest"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
          {deleteConflict && (
            <Link to="/admin/products" className="mm-btn-secondary px-4 py-1.5 text-xs">
              Review products
            </Link>
          )}
        </div>
      )}

      {formMode !== 'closed' && (
        <AdminCategoryForm
          initialCategory={formMode === 'edit' ? editingCategory : null}
          onSubmit={handleSaveCategory}
          onCancel={() => {
            setFormMode('closed');
            setEditingCategory(null);
            setSaveError(null);
            setSaveFieldErrors({});
          }}
          submitLabel={formMode === 'edit' ? 'Save category changes' : 'Create category'}
          submitting={saving}
          serverError={saveError}
          serverFieldErrors={saveFieldErrors}
        />
      )}

      {categories.length === 0 ? (
        <div className="py-8">
          <EmptyState
            title="No categories found"
            description="Create a category so products can be grouped and browsed on Morrow Market."
            actionLabel="Add Category"
            onAction={() => {
              setEditingCategory(null);
              setSaveError(null);
              setSaveFieldErrors({});
              setFormMode('create');
            }}
          />
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={tableCaptionId}
          className="mm-table-wrapper rounded-xl border border-forest/15 bg-sand/30 p-3 sm:p-5"
        >
          <table className="mm-admin-table text-sm">
            <caption id={tableCaptionId} className="sr-only">
              Catalog categories sorted alphabetically by name
            </caption>
            <thead>
              <tr className="border-b border-forest/15 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-forest/70">
                <th scope="col" className="py-3 pr-4">
                  Category
                </th>
                <th scope="col" className="py-3 px-4">
                  Slug
                </th>
                <th scope="col" className="py-3 px-4">
                  Description
                </th>
                <th scope="col" className="py-3 px-4">
                  ID
                </th>
                <th scope="col" className="py-3 pl-4 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-linen/60 transition-colors">
                  <th scope="row" className="py-3.5 pr-4 text-left font-medium text-forest">
                    <div className="flex items-center gap-2.5">
                      <FolderTree className="h-4 w-4 text-terracotta shrink-0" aria-hidden="true" />
                      <span className="font-serif text-lg font-semibold">{cat.name}</span>
                    </div>
                  </th>
                  <td data-label="Slug" className="py-3.5 px-4 font-mono text-xs text-forest/80">
                    /{cat.slug}
                  </td>
                  <td data-label="Description" className="py-3.5 px-4 text-forest/80 max-w-[42ch]">
                    {cat.description || <span className="text-forest/45">—</span>}
                  </td>
                  <td data-label="ID" className="py-3.5 px-4 tabular-nums text-xs text-forest/70">
                    #{cat.id}
                  </td>
                  <td data-label="Actions" className="py-3.5 pl-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(cat);
                          setSaveError(null);
                          setSaveFieldErrors({});
                          setActionError(null);
                          setStatusMessage(null);
                          setFormMode('edit');
                        }}
                        aria-label={`Edit ${cat.name}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-forest/20 bg-linen px-2.5 py-1.5 text-xs font-medium text-forest hover:bg-sand/70 transition-colors"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteDialog(cat)}
                        disabled={isDeleting}
                        aria-label={`Delete ${cat.name}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-terracotta/35 bg-linen px-2.5 py-1.5 text-xs font-medium text-terracotta hover:bg-terracotta/15 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Native <dialog> confirmation before category deletion */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby={deleteTitleId}
        aria-describedby={deleteDescId}
        onCancel={(e) => {
          if (isDeleting) {
            e.preventDefault();
          }
        }}
        onClose={() => {
          if (deleteDialogRef.current) {
            deleteDialogRef.current.returnValue = '';
          }
          setPendingDelete(null);
        }}
        className="w-full max-w-md rounded-2xl border border-forest/20 bg-linen p-6 sm:p-8 text-forest shadow-editorial"
      >
        {pendingDelete && (
          <div className="space-y-4">
            <h2 id={deleteTitleId} className="font-serif text-2xl sm:text-3xl font-semibold">
              Delete {pendingDelete.name}?
            </h2>
            <p id={deleteDescId} className="text-sm text-forest/80 leading-relaxed">
              This permanently removes category <span className="font-semibold">/{pendingDelete.slug}</span>{' '}
              if no products (active, inactive, or archived) are assigned to it. Assigned products
              will not be deleted or reassigned automatically.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeDeleteDialog}
                disabled={isDeleting}
                className="mm-btn-secondary px-5 py-2.5 text-sm"
              >
                Keep category
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="mm-btn-terracotta px-5 py-2.5 text-sm"
              >
                {isDeleting ? 'Deleting…' : 'Yes, delete category'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
