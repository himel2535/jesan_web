import type {
  TerritoryLevel,
  TerritoryTree,
  TreeArea,
  TreeMarket,
  TreeNode,
  TreeRoute,
  TreeTerritory,
  TreeZone,
} from '../types';

/** The level above each level, and the field on a node (or request body) that names it. */
export const PARENT: Record<
  TerritoryLevel,
  { level: TerritoryLevel; field: 'zoneId' | 'territoryId' | 'areaId' | 'routeId' } | null
> = {
  zone: null,
  territory: { level: 'zone', field: 'zoneId' },
  area: { level: 'territory', field: 'territoryId' },
  route: { level: 'area', field: 'areaId' },
  market: { level: 'route', field: 'routeId' },
};

/** A route needs its area and a market its route; a territory's zone and an area's territory may be empty. */
export const PARENT_REQUIRED: Record<TerritoryLevel, boolean> = {
  zone: false,
  territory: false,
  area: false,
  route: true,
  market: true,
};

/** The level below, for "add a … here" on a node. */
export const CHILD: Record<TerritoryLevel, TerritoryLevel | null> = {
  zone: 'territory',
  territory: 'area',
  area: 'route',
  route: 'market',
  market: null,
};

/** The list of one level in a tree. */
export function nodesOf(tree: TerritoryTree, level: TerritoryLevel): TreeNode[] {
  switch (level) {
    case 'zone':
      return tree.zones;
    case 'territory':
      return tree.territories;
    case 'area':
      return tree.areas;
    case 'route':
      return tree.routes;
    case 'market':
      return tree.markets;
  }
}

/** The parent id a node has (null for a zone, or for a territory/area left unplaced). */
export function parentIdOf(node: TreeNode, level: TerritoryLevel): string | null {
  const parent = PARENT[level];
  if (!parent) return null;
  return (node as unknown as Record<string, string | null | undefined>)[parent.field] ?? null;
}

/** The nodes of `level` under `parentId` (null: those with no parent), in the API's order. */
export function childrenOf(
  tree: TerritoryTree,
  level: TerritoryLevel,
  parentId: string | null,
): TreeNode[] {
  return nodesOf(tree, level).filter((node) => parentIdOf(node, level) === parentId);
}

export const territoriesOf = (tree: TerritoryTree, zoneId: string | null) =>
  childrenOf(tree, 'territory', zoneId) as TreeTerritory[];
export const areasOf = (tree: TerritoryTree, territoryId: string | null) =>
  childrenOf(tree, 'area', territoryId) as TreeArea[];
export const routesOf = (tree: TerritoryTree, areaId: string | null) =>
  childrenOf(tree, 'route', areaId) as TreeRoute[];
export const marketsOf = (tree: TerritoryTree, routeId: string | null) =>
  childrenOf(tree, 'market', routeId) as TreeMarket[];

/** Zones in order (they have no parent). */
export const zonesOf = (tree: TerritoryTree): TreeZone[] => tree.zones;

/**
 * The areas a zone or territory filter covers, for narrowing the area choices in a list's
 * filter (the API does the real filtering by the same rule).
 */
export function areasUnder(
  tree: TerritoryTree,
  filter: { zoneId?: string | undefined; territoryId?: string | undefined },
): TreeArea[] {
  if (filter.territoryId) return areasOf(tree, filter.territoryId);
  if (filter.zoneId) {
    const territories = new Set(territoriesOf(tree, filter.zoneId).map((t) => t.id));
    return tree.areas.filter((area) => area.territoryId && territories.has(area.territoryId));
  }
  return tree.areas;
}
