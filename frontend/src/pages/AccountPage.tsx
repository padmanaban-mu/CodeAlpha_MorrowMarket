import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addressService } from '../services/addressService';
import type { ApiErrorResponse } from '../types/api';
import type { Address, AddressRequest } from '../types/address';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { AddressForm } from '../components/checkout/AddressForm';

function extractApiError(
  err: unknown,
  fallback: string,
): { message: string; validationErrors?: Record<string, string> } {
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    return {
      message: err.response?.data?.message || fallback,
      validationErrors: err.response?.data?.validationErrors,
    };
  }
  return { message: fallback };
}

/**
 * Customer account page displaying read-only identity details, navigation, logout, and saved address CRUD.
 */
export function AccountPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressSaveError, setAddressSaveError] = useState<string | null>(null);
  const [addressFieldErrors, setAddressFieldErrors] = useState<
    Partial<Record<keyof AddressRequest, string>>
  >({});

  const [pendingDelete, setPendingDelete] = useState<Address | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const deleteTitleId = useId();
  const deleteDescId = useId();

  useEffect(() => {
    document.title = 'My Account — Morrow Market';
    return () => {
      document.title = 'Morrow Market — Find your everyday, beautifully.';
    };
  }, []);

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    setAddressesError(null);
    try {
      const list = await addressService.listAddresses();
      setAddresses(list);
    } catch (err) {
      setAddressesError(extractApiError(err, 'Unable to load saved addresses.').message);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const handleSaveAddress = async (payload: AddressRequest) => {
    if (addressSaving) return;

    setAddressSaving(true);
    setAddressSaveError(null);
    setAddressFieldErrors({});
    setStatusMessage(null);
    setActionError(null);

    try {
      let saved: Address;
      if (formMode === 'edit' && editingAddress) {
        saved = await addressService.updateAddress(editingAddress.id, payload);
        setAddresses((prev) =>
          prev
            .map((item) => {
              if (item.id === saved.id) return saved;
              return saved.isDefault ? { ...item, isDefault: false } : item;
            })
            .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
        );
        setStatusMessage(`Updated delivery address for ${saved.recipientName}.`);
      } else {
        saved = await addressService.createAddress(payload);
        setAddresses((prev) => {
          const updated = saved.isDefault
            ? prev.map((item) => ({ ...item, isDefault: false }))
            : prev;
          return [saved, ...updated].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
        });
        setStatusMessage(`Added delivery address for ${saved.recipientName}.`);
      }
      setFormMode('closed');
      setEditingAddress(null);
    } catch (err) {
      const parsed = extractApiError(err, 'Could not save address. Please review the form fields.');
      setAddressSaveError(parsed.message);
      if (parsed.validationErrors) {
        setAddressFieldErrors(
          parsed.validationErrors as Partial<Record<keyof AddressRequest, string>>,
        );
      }
    } finally {
      setAddressSaving(false);
    }
  };

  const openDeleteDialog = (address: Address) => {
    setActionError(null);
    setStatusMessage(null);
    setPendingDelete(address);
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
    setStatusMessage(null);

    try {
      await addressService.deleteAddress(target.id);
      setAddresses((prev) => prev.filter((item) => item.id !== target.id));
      closeDeleteDialog();
      setStatusMessage(`Removed delivery address for ${target.recipientName}.`);
    } catch (err) {
      closeDeleteDialog();
      setActionError(
        extractApiError(
          err,
          `Could not remove address for ${target.recipientName}. Please try again.`,
        ).message,
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  if (!user) {
    return null;
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <nav aria-label="Breadcrumb" className="mm-breadcrumb">
        <ol>
          <li>
            <Link to="/" className="hover:text-forest transition-colors">
              Home
            </Link>
          </li>
          <li aria-current="page" className="text-forest font-medium">
            My Account
          </li>
        </ol>
      </nav>

      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-forest/15">
        <div>
          <p className="mm-eyebrow">Customer Profile</p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-forest mt-1">
            {user.fullName}
          </h1>
          <p className="mt-1.5 text-sm text-forest/75">
            Manage your saved shipping addresses and follow your Morrow Market orders.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mm-btn-secondary self-start sm:self-auto px-5 py-2.5 text-sm"
        >
          <LogOut className="h-4 w-4 text-terracotta" aria-hidden="true" />
          Sign out
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Account Profile & Shortcuts */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-forest/15 bg-sand/45 p-6 shadow-card space-y-4">
            <div className="flex items-center gap-2.5">
              <UserIcon className="h-5 w-5 text-terracotta" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-forest">Account Details</h2>
            </div>

            <dl className="space-y-3 text-sm text-forest border-t border-forest/15 pt-4">
              <div>
                <dt className="mm-eyebrow text-[11px]">Full Name</dt>
                <dd className="font-medium mt-0.5">{user.fullName}</dd>
              </div>
              <div>
                <dt className="mm-eyebrow text-[11px]">Email Address</dt>
                <dd className="font-medium mt-0.5 break-all">{user.email}</dd>
              </div>
              <div>
                <dt className="mm-eyebrow text-[11px]">Account Role</dt>
                <dd className="mt-1">
                  <span className="inline-flex items-center rounded-full border border-sage/60 bg-sage/20 px-3 py-0.5 text-xs font-medium text-forest">
                    {user.role}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="mm-eyebrow text-[11px]">Member ID</dt>
                <dd className="text-forest/80 tabular-nums mt-0.5">#{user.id}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-forest/15 bg-linen p-6 space-y-3">
            <p className="mm-eyebrow">Quick Navigation</p>
            <Link to="/orders" className="mm-btn-primary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Package className="h-4 w-4" aria-hidden="true" />
                Order History
              </span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link to="/cart" className="mm-btn-secondary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Shopping Bag
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </aside>

        {/* Right: Saved Addresses Management */}
        <div className="lg:col-span-8 rounded-2xl border border-forest/15 bg-sand/35 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5 text-terracotta" aria-hidden="true" />
              <div>
                <p className="mm-eyebrow text-[11px]">Delivery Destinations</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-forest">
                  Saved Addresses
                </h2>
              </div>
            </div>

            {formMode === 'closed' && (
              <button
                type="button"
                onClick={() => {
                  setEditingAddress(null);
                  setAddressSaveError(null);
                  setAddressFieldErrors({});
                  setFormMode('add');
                }}
                className="mm-btn-primary px-4 py-2 text-xs sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add new address
              </button>
            )}
          </div>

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
              className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-4 py-3 flex items-start gap-2.5 text-sm text-forest"
            >
              <AlertCircle className="h-4 w-4 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}

          {formMode !== 'closed' && (
            <AddressForm
              initialAddress={formMode === 'edit' ? editingAddress : null}
              onSubmit={handleSaveAddress}
              onCancel={() => {
                setFormMode('closed');
                setEditingAddress(null);
                setAddressSaveError(null);
                setAddressFieldErrors({});
              }}
              submitLabel={formMode === 'edit' ? 'Update address' : 'Save address'}
              submitting={addressSaving}
              serverError={addressSaveError}
              serverFieldErrors={addressFieldErrors}
            />
          )}

          {addressesLoading ? (
            <LoadingScreen message="Loading saved delivery addresses…" />
          ) : addressesError ? (
            <div
              role="alert"
              className="rounded-xl border border-terracotta/50 bg-terracotta/15 px-5 py-6 text-center space-y-3"
            >
              <p className="text-sm font-medium text-forest">{addressesError}</p>
              <button
                type="button"
                onClick={() => void loadAddresses()}
                className="mm-btn-secondary px-4 py-2 text-xs sm:text-sm"
              >
                Retry
              </button>
            </div>
          ) : addresses.length === 0 ? (
            <div className="rounded-xl border border-forest/15 bg-linen/80 px-6 py-10 text-center space-y-3">
              <p className="font-serif text-2xl font-semibold text-forest">
                No saved addresses yet
              </p>
              <p className="text-sm text-forest/75 max-w-md mx-auto">
                Add a shipping address to speed up your future Morrow Market checkouts.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <li
                  key={addr.id}
                  className="rounded-xl border border-forest/15 bg-linen p-5 flex flex-col justify-between gap-4"
                >
                  <div className="text-sm text-forest space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-base">{addr.recipientName}</p>
                      {addr.isDefault && (
                        <span className="rounded-full border border-sage/60 bg-sage/20 px-2.5 py-0.5 text-[11px] font-medium text-forest">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-forest/75">{addr.phone}</p>
                    <p>
                      {addr.streetLine1}
                      {addr.streetLine2 ? `, ${addr.streetLine2}` : ''}
                    </p>
                    <p className="text-forest/80">
                      {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-forest/10">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddress(addr);
                        setAddressSaveError(null);
                        setAddressFieldErrors({});
                        setFormMode('edit');
                      }}
                      aria-label={`Edit address for ${addr.recipientName}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:text-terracotta transition-colors"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => openDeleteDialog(addr)}
                      aria-label={`Delete address for ${addr.recipientName}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-forest/75 hover:text-terracotta transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Native <dialog> confirmation for address deletion */}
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
              Remove this saved address?
            </h2>
            <p id={deleteDescId} className="text-sm text-forest/80 leading-relaxed">
              Are you sure you want to delete the delivery address for{' '}
              <span className="font-semibold">{pendingDelete.recipientName}</span> (
              {pendingDelete.streetLine1}, {pendingDelete.city})? Existing placed orders preserve
              their historical delivery snapshot.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                autoFocus
                onClick={closeDeleteDialog}
                disabled={isDeleting}
                className="mm-btn-secondary px-5 py-2.5 text-sm"
              >
                Keep address
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="mm-btn-terracotta px-5 py-2.5 text-sm"
              >
                {isDeleting ? 'Removing…' : 'Yes, remove address'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
