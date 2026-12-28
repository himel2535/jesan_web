'use client';

import { Camera, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { apiFetch } from '@/core/api/client';
import { fieldErrorsOf, useErrorMessage } from '@/core/api/field-errors';
import { useSession } from '@/core/auth/session-context';
import type { MeUser } from '@/core/auth/types';
import { Avatar } from '@/core/ui/avatar';
import { Button } from '@/core/ui/button';
import { ImageCropDialog } from '@/core/ui/image-crop-dialog';
import { useToast } from '@/core/ui/toast';

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function ProfileForm() {
  const t = useTranslations('profile');
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const { message: errorMessage } = useErrorMessage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email ?? '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [, startTransition] = useTransition();

  const refreshSession = () => startTransition(() => router.refresh());

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    if (!ACCEPTED_TYPES.has(file.type)) {
      toast.success(t('invalidFileType'));
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.success(t('fileTooLarge'));
      return;
    }
    setCropFile(file);
    setCropOpen(true);
  };

  const handleCrop = async (blob: Blob) => {
    setUploadingAvatar(true);
    try {
      const form = new FormData();
      form.append('avatar', blob, 'avatar.webp');
      await apiFetch<MeUser>('/auth/me/avatar', { method: 'POST', body: form });
      setCropOpen(false);
      setCropFile(null);
      toast.success(t('avatarUploaded'));
      refreshSession();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setRemovingAvatar(true);
    try {
      await apiFetch<MeUser>('/auth/me/avatar', { method: 'DELETE' });
      toast.success(t('avatarRemoved'));
      refreshSession();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const body: Record<string, string | null> = {};
    if (name !== user.name) body['name'] = name;
    if ((email || null) !== user.email) body['email'] = email || null;

    if (Object.keys(body).length === 0) {
      setSaving(false);
      return;
    }

    try {
      await apiFetch<MeUser>('/auth/me', { method: 'PATCH', body });
      toast.success(t('saved'));
      refreshSession();
    } catch (err) {
      const fields = fieldErrorsOf(err);
      if (Object.keys(fields).length > 0) {
        setFieldErrors(fields);
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="rounded-card border border-border bg-surface p-6 shadow-card">
        {/* Avatar section */}
        <div className="mb-6 flex flex-col items-center gap-3">
          <div className="relative">
            <Avatar src={user.avatarUrl} name={user.name} size="xl" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute right-1 bottom-1 flex size-9 items-center justify-center rounded-full bg-primary text-primary-fg shadow-md transition-transform hover:scale-110"
              aria-label={user.avatarUrl ? t('changePhoto') : t('uploadPhoto')}
            >
              <Camera className="size-4" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />
          {user.avatarUrl ? (
            <button
              type="button"
              onClick={handleRemoveAvatar}
              disabled={removingAvatar}
              className="flex items-center gap-1.5 text-sm text-danger hover:underline disabled:opacity-50"
            >
              <Trash2 className="size-3.5" />
              {t('removePhoto')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-sm text-primary hover:underline"
            >
              {t('uploadPhoto')}
            </button>
          )}
        </div>

        {/* Profile form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError ? (
            <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-name" className="text-sm font-medium">
              {t('name')}
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              className="rounded-lg border border-field-border bg-field px-3 py-2 text-fg outline-none focus:ring-2 focus:ring-focus"
            />
            {fieldErrors['name'] ? (
              <p className="text-sm text-danger">{fieldErrors['name']}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-email" className="text-sm font-medium">
              {t('email')}
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              className="rounded-lg border border-field-border bg-field px-3 py-2 text-fg outline-none focus:ring-2 focus:ring-focus"
            />
            {fieldErrors['email'] ? (
              <p className="text-sm text-danger">{fieldErrors['email']}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-phone" className="text-sm font-medium">
              {t('phone')}
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={user.phone ?? ''}
              disabled
              className="rounded-lg border border-field-border bg-surface-muted px-3 py-2 text-fg-muted"
            />
            <p className="text-xs text-fg-muted">{t('phoneLocked')}</p>
          </div>

          <Button type="submit" disabled={saving} className="mt-2">
            {saving ? t('uploading') : t('save')}
          </Button>
        </form>
      </div>

      <ImageCropDialog
        open={cropOpen}
        file={cropFile}
        onCrop={handleCrop}
        onCancel={() => {
          setCropOpen(false);
          setCropFile(null);
        }}
        pending={uploadingAvatar}
      />
    </div>
  );
}
