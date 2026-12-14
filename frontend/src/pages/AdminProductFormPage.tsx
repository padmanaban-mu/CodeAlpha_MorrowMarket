import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { adminService } from '../services/adminService';
import type { ApiErrorResponse } from '../types/api';
import type { AdminProductRequest } from '../types/admin';
import type { Category, Product } from '../types/product';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { AdminProductForm } from '../components/admin/AdminProductForm';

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
 * Wrapper page for /admin/products/new (create) and /admin/products/:id/edit (edit).
 */
export function AdminProductFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const numericId = Number(id);
  const validEditId = !isEdit || Boolean(id && Number.isInteger(numericId) && numericId > 0);

  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(validEditId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadStatus, setLoadStatus] = useState<number | undefined>(undefined);

  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveFieldErrors, setSaveFieldErrors] = useState<
    Partial<Record<keyof AdminProductRequest, string>>
  >({});

  useEffect(() => {
    document.title = isEdit
      ? 'Edit Product — Morrow Market Admin'
      : 'Add Product — Morrow Market Admin';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, [isEdit]);

  const loadData = useCallback(async () => {
    if (!validEditId) return;

    setLoading(true);
    setLoadError(null);
    setLoadStatus(undefined);

    try {
      if (isEdit) {
        const [cats, existingProduct] = await Promise.all([
          adminService.getAdminCategories(),
          adminService.getProductById(numericId),
        ]);
        setCategories(cats);
        setProduct(existingProduct);
      } else {
        const cats = await adminService.getAdminCategories();
        setCategories(cats);
      }
    } catch (err) {
      const parsed = extractApiError(err, 'Unable to load product setup data.');
      setLoadError(parsed.message);
      setLoadStatus(parsed.status);
    } finally {
      setLoading(false);
    }
  }, [isEdit, numericId, validEditId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (payload: AdminProductRequest) => {
    if (submitting) return;

    setSubmitting(true);
    setSaveError(null);
    setSaveFieldErrors({});

    try {
      if (isEdit) {
        const updated = await adminService.updateProduct(numericId, payload);
        navigate('/admin/products', {
          replace: true,
          state: { statusMessage: `Updated "${updated.name}" (${updated.sku}).` },
        });
      } else {
        const created = await adminService.createProduct(payload);
        navigate('/admin/products', {
          replace: true,
          state: { statusMessage: `Created "${created.name}" (${created.sku}).` },
        });
      }
    } catch (err) {
      const parsed = extractApiError(
        err,
        isEdit
          ? 'Could not update product. Please review the form details.'
          : 'Could not create product. Please review the form details.',
      );
      setSaveError(parsed.message);
      if (parsed.validationErrors) {
        setSaveFieldErrors(
          parsed.validationErrors as Partial<Record<keyof AdminProductRequest, string>>,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!validEditId) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Invalid product identifier"
          description="The requested product ID could not be resolved."
          actionLabel="Back to Products"
          actionTo="/admin/products"
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingScreen message={isEdit ? 'Loading product details…' : 'Loading catalog setup…'} />
      </div>
    );
  }

  if (loadError) {
    if (loadStatus === 404) {
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <EmptyState
            title="Product not found"
            description={loadError}
            actionLabel="Back to Products"
            actionTo="/admin/products"
          />
        </div>
      );
    }

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div
          role="alert"
          className="mm-surface-card max-w-xl mx-auto px-6 py-10 text-center space-y-4"
        >
          <AlertCircle className="h-8 w-8 text-terracotta mx-auto" aria-hidden="true" />
          <h1 className="font-serif text-3xl font-semibold text-forest">
            Unable to load product form
          </h1>
          <p className="text-sm sm:text-base text-forest/75">{loadError}</p>
          <button type="button" onClick={() => void loadData()} className="mm-btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">{isEdit ? 'Catalog Update' : 'New Catalog Entry'}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1">
            {isEdit ? `Edit ${product?.name ?? 'Product'}` : 'Add Product'}
          </h1>
        </div>

        <Link to="/admin/products" className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Products
        </Link>
      </div>

      <AdminProductForm
        initialProduct={product}
        categories={categories}
        onSubmit={handleSubmit}
        cancelTo="/admin/products"
        submitLabel={isEdit ? 'Save product changes' : 'Create product'}
        submitting={submitting}
        serverError={saveError}
        serverFieldErrors={saveFieldErrors}
      />
    </section>
  );
}
