import {
  Boxes,
  ChartColumn,
  ClipboardCheck,
  House,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Package,
  Palette,
  Percent,
  Receipt,
  Scale,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * Icons that navigation items may name. Nav items are built on the server and passed to client
 * components, so they carry an icon *name* (serializable), resolved here on the client.
 * Generic names only (no business names). Import icons one by one: only these reach the bundle.
 */
export const navIcons = {
  home: House,
  palette: Palette,
  key: KeyRound,
  dashboard: LayoutDashboard,
  package: Package,
  users: Users,
  truck: Truck,
  cart: ShoppingCart,
  receipt: Receipt,
  boxes: Boxes,
  wallet: Wallet,
  landmark: Landmark,
  percent: Percent,
  scale: Scale,
  chart: ChartColumn,
  settings: Settings,
  approvals: ClipboardCheck,
} satisfies Record<string, LucideIcon>;

export type NavIconName = keyof typeof navIcons;
