'use client';

import { ChevronRight, Network, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar } from '@/core/ui/list';
import { useSaveArea, useSaveLevel, useTerritoryTree } from '../api';
import { StatusBadge, useNameOf } from '../shared/display';
import { RowActions } from '../shared/row-actions';
import { ListSkeleton, LoadError, Notice } from '../shared/states';
import type { TerritoryLevel, TerritoryTree, TreeNode } from '../types';
import { LevelDialog } from './level-dialog';
import { CHILD, areasOf, marketsOf, routesOf, territoriesOf } from './tree';

/** URL param of the customer list for each level (see shared/list-params.ts). */
const CUSTOMER_PARAM: Record<TerritoryLevel, string> = {
  zone: 'zone',
  territory: 'territory',
  area: 'area',
  route: 'route',
  market: 'market',
};

type Editing =
  | { level: TerritoryLevel; node: TreeNode }
  | { level: TerritoryLevel; node: null; parentId: string | null };

/**
 * The territory tree: Zone → Territory → Area → Route → Market (docs/API.md §9). Each node shows
 * its active customers (a link to the customer list filtered there), its status and an Actions
 * menu: add the level below, Edit (`territory.manage`), Deactivate/Activate (`customer.deactivate`,
 * reason required). Territories with no zone and areas with no territory sit in their own groups.
 * A small read (the whole tree, not paged); no blur on the list.
 */
export function TerritoryPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const nameOf = useNameOf();
  const canManage = useCan('territory.manage');
  const canDeactivate = useCan('customer.deactivate');
  const query = useTerritoryTree(slug, businessId, 'all');
  const saveArea = useSaveArea(slug, businessId);
  const saveZone = useSaveLevel(slug, businessId, 'zone');
  const saveTerritory = useSaveLevel(slug, businessId, 'territory');
  const saveRoute = useSaveLevel(slug, businessId, 'route');
  const saveMarket = useSaveLevel(slug, businessId, 'market');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(true);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const customersBase = `/b/${encodeURIComponent(slug)}/customers`;
  const level = (l: TerritoryLevel) => t('territory.level', { level: l });

  const toggle = (l: TerritoryLevel, node: TreeNode, reason: string) => {
    const body = { isActive: !node.isActive, reason };
    switch (l) {
      case 'area':
        return saveArea.mutateAsync({ id: node.id, body });
      case 'zone':
        return saveZone.mutateAsync({ id: node.id, body });
      case 'territory':
        return saveTerritory.mutateAsync({ id: node.id, body });
      case 'route':
        return saveRoute.mutateAsync({ id: node.id, body });
      case 'market':
        return saveMarket.mutateAsync({ id: node.id, body });
    }
  };

  const open = (next: Editing) => {
    setNotice(null);
    setEditing(next);
  };

  const row = (l: TerritoryLevel, node: TreeNode) => {
    const child = CHILD[l];
    const name = nameOf(node);
    return (
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5',
          !node.isActive && 'text-fg-muted',
        )}
      >
        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-fg-muted">
          {level(l)}
        </span>
        <span className="min-w-0 font-medium">{name}</span>
        {node.isActive ? null : <StatusBadge active={false} />}
        <span className="ms-auto flex items-center gap-1">
          <Link
            href={`${customersBase}?${CUSTOMER_PARAM[l]}=${encodeURIComponent(node.id)}`}
            prefetch={false}
            aria-label={t('territory.customersOf', { name, count: node.customerCount })}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm hover:bg-surface-muted"
          >
            <Users aria-hidden className="size-4" />
            <span className="tabular-nums">{format.number(node.customerCount)}</span>
          </Link>
          <RowActions
            name={name}
            isActive={node.isActive}
            onEdit={canManage ? () => open({ level: l, node }) : undefined}
            canDeactivate={canDeactivate}
            onToggleActive={async (reason) => {
              await toggle(l, node, reason);
              setNotice(t('common.statusChanged'));
            }}
            extraItems={
              canManage && child && node.isActive
                ? [
                    {
                      label: t('territory.addChild', { level: child }),
                      onClick: () => open({ level: child, node: null, parentId: node.id }),
                    },
                  ]
                : []
            }
          />
        </span>
      </div>
    );
  };

  const visible = (nodes: TreeNode[]) => (showInactive ? nodes : nodes.filter((n) => n.isActive));

  /** One node and everything under it, as a disclosure; leaves are plain rows. */
  const branch = (tree: TerritoryTree, l: TerritoryLevel, node: TreeNode): ReactNode => {
    const kids = childrenNodes(tree, l, node.id);
    const child = CHILD[l];
    if (!child || kids.length === 0) {
      return (
        <li key={node.id} className="border-b border-border ps-11 last:border-b-0">
          {row(l, node)}
        </li>
      );
    }
    const isOpen = !collapsed.has(node.id);
    return (
      <li key={node.id} className="border-b border-border last:border-b-0">
        <div className="flex items-start gap-1">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={t('territory.toggle', { name: nameOf(node) })}
            onClick={() =>
              setCollapsed((set) => {
                const next = new Set(set);
                if (next.has(node.id)) next.delete(node.id);
                else next.add(node.id);
                return next;
              })
            }
            className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-surface-muted"
          >
            <ChevronRight
              aria-hidden
              className={cn('size-4 transition-transform', isOpen && 'rotate-90')}
            />
          </button>
          <div className="min-w-0 flex-1">{row(l, node)}</div>
        </div>
        {isOpen ? (
          <ul className="ms-5 border-s border-border ps-3">
            {kids.map((kid) => branch(tree, child, kid))}
          </ul>
        ) : null}
      </li>
    );
  };

  const childrenNodes = (tree: TerritoryTree, l: TerritoryLevel, id: string): TreeNode[] => {
    switch (l) {
      case 'zone':
        return visible(territoriesOf(tree, id));
      case 'territory':
        return visible(areasOf(tree, id));
      case 'area':
        return visible(routesOf(tree, id));
      case 'route':
        return visible(marketsOf(tree, id));
      case 'market':
        return [];
    }
  };

  const group = (title: string, nodes: ReactNode[]) =>
    nodes.length === 0 ? null : (
      <section className="rounded-card border border-border bg-surface p-2">
        <h2 className="mb-1 text-sm font-semibold">{title}</h2>
        <ul>{nodes}</ul>
      </section>
    );

  const tree = query.data;
  const empty =
    tree && tree.zones.length === 0 && tree.territories.length === 0 && tree.areas.length === 0;

  return (
    <div className="space-y-2">
      <FilterBar
        action={
          canManage ? (
            <div className="flex flex-wrap gap-1.5">
              <Button onClick={() => open({ level: 'zone', node: null, parentId: null })}>
                {t('territory.newTitle', { level: 'zone' })}
              </Button>
              <Button
                variant="secondary"
                onClick={() => open({ level: 'territory', node: null, parentId: null })}
              >
                {t('territory.newTitle', { level: 'territory' })}
              </Button>
              <Button
                variant="secondary"
                onClick={() => open({ level: 'area', node: null, parentId: null })}
              >
                {t('territory.newTitle', { level: 'area' })}
              </Button>
            </div>
          ) : null
        }
      >
        <p className="min-w-0 self-center text-sm text-fg-muted">{t('territory.intro')}</p>
        <label className="flex min-h-10 items-center gap-2 self-end text-sm font-medium">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="size-5 accent-primary"
          />
          {t('territory.showInactive')}
        </label>
      </FilterBar>
      <Notice>{notice}</Notice>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : empty || !tree ? (
        <EmptyState
          icon={Network}
          title={t('territory.emptyTitle')}
          description={t('territory.emptyDescription')}
        />
      ) : (
        <>
          {tree.customersWithoutArea > 0 ? (
            <p className="rounded-card border border-border bg-surface-muted p-2 text-sm">
              {t('territory.withoutArea', { count: tree.customersWithoutArea })}{' '}
              <Link
                href={`${customersBase}?hasArea=false`}
                prefetch={false}
                className="font-medium underline"
              >
                {t('territory.showThem')}
              </Link>
            </p>
          ) : null}
          {group(
            t('territory.zonesTitle'),
            visible(tree.zones).map((zone) => branch(tree, 'zone', zone)),
          )}
          {group(
            t('territory.withoutZone'),
            visible(territoriesOf(tree, null)).map((node) => branch(tree, 'territory', node)),
          )}
          {group(
            t('territory.withoutTerritory'),
            visible(areasOf(tree, null)).map((node) => branch(tree, 'area', node)),
          )}
        </>
      )}

      {editing ? (
        <LevelDialog
          level={editing.level}
          node={editing.node}
          parentId={editing.node ? undefined : editing.parentId}
          tree={tree}
          onClose={() => setEditing(null)}
          onSaved={(message) => setNotice(message)}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </div>
  );
}
