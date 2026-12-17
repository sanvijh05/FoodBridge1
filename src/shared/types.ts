export type UserRole = 'donor' | 'ngo' | 'volunteer';

export type DonationStatus =
  | 'Available'
  | 'Requested'
  | 'Accepted'
  | 'Collected'
  | 'Completed';

export type RequestStatus = 'Pending' | 'Accepted' | 'Declined' | 'Cancelled';

export type PickupStatus = 'Assigned' | 'Collected' | 'Completed';

export const FOOD_CATEGORIES = [
  'Prepared Meals',
  'Fresh Produce',
  'Bakery & Bread',
  'Dry Groceries',
  'Dairy & Chilled',
  'Beverages',
] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export const QUANTITY_UNITS = [
  'servings',
  'kg',
  'trays',
  'boxes',
  'loaves',
  'liters',
] as const;

export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export const DONATION_STATUSES: DonationStatus[] = [
  'Available',
  'Requested',
  'Accepted',
  'Collected',
  'Completed',
];

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_food_rescue_1797522036139.jpg',
  impact: '/src/assets/images/impact_community_table_1797522036978.jpg',
  preparedMeals: '/src/assets/images/food_prepared_meals_1797522038375.jpg',
  freshProduce: '/src/assets/images/food_fresh_produce_1797522037466.jpg',
  bakery: '/src/assets/images/food_bakery_bread_1797522038142.jpg',
  dryGroceries: '/src/assets/images/food_dry_groceries_1797522040217.jpg',
} as const;

export function getDefaultCategoryImage(category: string): string {
  switch (category) {
    case 'Prepared Meals':
      return GENERATED_IMAGES.preparedMeals;
    case 'Fresh Produce':
      return GENERATED_IMAGES.freshProduce;
    case 'Bakery & Bread':
      return GENERATED_IMAGES.bakery;
    case 'Dry Groceries':
      return GENERATED_IMAGES.dryGroceries;
    default:
      return '';
  }
}

export interface NgoProfile {
  id: number;
  userId: number;
  organizationName: string;
  registrationNumber: string;
  serviceAreas: string;
  preferredCategories: string;
  capacityServings: number;
  contactPhone: string;
  address: string;
  description: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  organizationName: string;
  phone: string;
  location: string;
  onboardingComplete: boolean;
  createdAt: string;
  updatedAt: string;
  ngoProfile: NgoProfile | null;
}

export interface DonationRequestItem {
  id: number;
  donationId: number;
  ngoUserId: number;
  ngoName: string;
  ngoLocation?: string;
  ngoPhone?: string;
  message: string;
  status: RequestStatus;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerPickupItem {
  id: number;
  donationId: number;
  volunteerUserId: number;
  volunteerName: string;
  volunteerPhone?: string;
  dropoffLocation: string;
  notes: string;
  status: PickupStatus;
  acceptedAt: string;
  collectedAt: string | null;
  completedAt: string | null;
  isSample: boolean;
}

export interface DonationItem {
  id: number;
  donorId: number;
  donorName: string;
  donorOrganization: string;
  foodName: string;
  category: string;
  quantityServings: number;
  quantityUnit: string;
  description: string;
  dietaryTags: string;
  storageNotes: string;
  preparedAt: string;
  collectionDeadline: string;
  pickupLocation: string;
  contactInfo?: string;
  imageUrl: string;
  status: DonationStatus;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  requestCount: number;
  myRequest?: DonationRequestItem | null;
  requests?: DonationRequestItem[];
  acceptedRequest?: DonationRequestItem | null;
  pickup?: VolunteerPickupItem | null;
}

export interface PublicStats {
  totalDonations: number;
  totalServings: number;
  servingsCompleted: number;
  availableDonations: number;
  completedPickups: number;
  partnerNgos: number;
  sampleCount: number;
  liveCount: number;
}

export interface AiDonationDraft {
  suggestedTitle: string;
  description: string;
  category: FoodCategory;
  dietaryTags: string;
  storageNotes: string;
  estimatedShelfLifeHours: number;
  handlingChecklist: string[];
}

export interface AiNgoMatch {
  ngoId: number;
  organizationName: string;
  fitLevel: 'Strong fit' | 'Good fit' | 'Partial fit';
  reason: string;
  serviceAreas: string;
  preferredCategories: string;
  capacityServings: number;
  address: string;
  isSample: boolean;
}

export interface AiImpactSummary {
  headline: string;
  summary: string;
  insights: string[];
  nextAction: string;
  generatedAt: string;
}

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return true;
  }
  if (trimmed.startsWith('/api/uploads/') && !trimmed.includes('..')) {
    return true;
  }
  return false;
}
