'use client';

import type { FormEvent } from 'react';
import { usePortalAccess } from '@/components/portal/PortalAccess';
import { Badge, Card, Details, Field, inputClass, Notice, PageHeader, primaryClass, text } from '@/components/portal/ui';
import { useRemote, useSubmit } from '@/hook/useRemote';
import { api, type Business } from '@/libs/api';
import { useBranding } from '@/providers/BrandingProvider';
import { Loading } from '@/components/ui/States';

export default function BusinessSettingsPage() {
  const { business, reload: reloadWorkspace } = usePortalAccess();
  const record = useRemote<Business>(business && `/businesses/${business.id}`);
  const { refresh: refreshBranding } = useBranding();
  const { submit, busy } = useSubmit();
  const data = record.data;
  const days = data?.settings?.returnWindowDays;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data) return;
    const form = new FormData(event.currentTarget);
    const name = text(form, 'name');
    const slug = text(form, 'slug');
    const saved = await submit(async () => {
      // PATCH replaces the whole settings object, so start from the newest copy.
      const latest = await api<Business>(`/businesses/${data.id}`);
      await api(`/businesses/${data.id}`, 'PATCH', {
        name,
        ...(slug !== data.slug ? { slug } : {}),
        settings: { ...latest.settings, returnWindowDays: Number(form.get('returnWindowDays')) },
      });
    }, 'Business settings saved.');
    if (!saved) return;
    void refreshBranding();
    if (name !== data.name) reloadWorkspace();
    else record.reload();
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader eyebrow="Admin management" title="Business settings" description="These details apply to every branch and to the online store." />
      <Notice error={record.error} />
      {record.loading && <Loading label="Loading settings…" />}
      {data && (
        <>
          <Card title="Details">
            <form key={`${data.name}:${data.slug}`} onSubmit={(event) => void save(event)} className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Business name"><input name="name" required maxLength={160} defaultValue={data.name} className={inputClass} /></Field>
              <Field label="Store address (slug)"><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Lowercase letters, numbers and single hyphens" defaultValue={data.slug} className={inputClass} /></Field>
              <Field label="Return window (days)"><input name="returnWindowDays" type="number" required min={0} max={365} step={1} defaultValue={typeof days === 'number' ? days : 30} className={inputClass} /></Field>
              <div className="sm:col-span-2"><button type="submit" disabled={busy} className={primaryClass}>{busy ? 'Saving…' : 'Save settings'}</button></div>
            </form>
          </Card>
          <Card title="Account"><Details items={[['Status', <Badge key="status" value={data.status} />], ['Business ID', data.id]]} /></Card>
        </>
      )}
    </div>
  );
}
