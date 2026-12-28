import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { ProfileForm } from './profile-form';

export async function generateMetadata() {
  const t = await getTranslations('profile');
  return { title: t('title') };
}

export default async function ProfilePage() {
  const t = await getTranslations('profile');
  return (
    <>
      <PageHeader title={t('title')} />
      <ProfileForm />
    </>
  );
}
