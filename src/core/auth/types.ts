/** Shapes of GET /auth/me (docs/API.md §7). */
export interface LocalizedName {
  nameEn: string;
  nameBn: string;
}

export interface MeUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  isPlatformOwner: boolean;
}

export interface MeRole extends LocalizedName {
  id: string;
  key: string;
}

export interface MeBusiness extends LocalizedName {
  id: string;
  slug: string;
  type: string;
  /** The manufacturer/principal this business line distributes for, when its Settings name one. */
  principalSupplier: LocalizedName | null;
  /** Overrides the Enterprise Dashboard card's generic heading for this one business. */
  cardHeading: LocalizedName | null;
  role: MeRole;
  /** Permission keys in this business, alphabetical. UI hint only — the API enforces them. */
  permissions: string[];
}

export interface Me {
  user: MeUser;
  businesses: MeBusiness[];
}

export function localizedName(item: LocalizedName, locale: string): string {
  return locale === 'bn' ? item.nameBn : item.nameEn;
}

/**
 * The company name under the heading of an Enterprise Dashboard card: the business's
 * `principalSupplier` when it names one (the manufacturer it distributes for), else its own name.
 * Anywhere that names the business itself (the topbar switcher) uses `localizedName`.
 */
export function businessDisplayName(business: MeBusiness, locale: string): string {
  return business.principalSupplier
    ? localizedName(business.principalSupplier, locale)
    : localizedName(business, locale);
}
