'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Notice } from '../master-data/shared/states';

/** "Saved offline": shown once on a list the user lands on after a form was queued (`?saved=queued`). */
export function QueuedNotice() {
  const t = useTranslations('offline');
  const params = useSearchParams();
  const [text] = useState(() => (params.get('saved') === 'queued' ? t('queuedToast') : null));
  return <Notice>{text}</Notice>;
}
