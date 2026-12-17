import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  donationRequests,
  donations,
  ngoProfiles,
  users,
  volunteerPickups,
} from './schema.ts';
import type {
  DonationItem,
  DonationRequestItem,
  DonationStatus,
  NgoProfile,
  PickupStatus,
  PublicStats,
  RequestStatus,
  UserProfile,
  UserRole,
  VolunteerPickupItem,
} from '../shared/types.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database operation failed. Please try again shortly.', {
    cause: error,
  });
}

function serializeNgo(row: typeof ngoProfiles.$inferSelect): NgoProfile {
  return {
    id: row.id,
    userId: row.userId,
    organizationName: row.organizationName,
    registrationNumber: row.registrationNumber,
    serviceAreas: row.serviceAreas,
    preferredCategories: row.preferredCategories,
    capacityServings: row.capacityServings,
    contactPhone: row.contactPhone,
    address: row.address,
    description: row.description,
    isSample: row.isSample,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeUser(
  row: typeof users.$inferSelect,
  ngo: typeof ngoProfiles.$inferSelect | null = null,
): UserProfile {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    fullName: row.fullName,
    role: row.role as UserRole,
    organizationName: row.organizationName,
    phone: row.phone,
    location: row.location,
    onboardingComplete: row.onboardingComplete,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ngoProfile: ngo ? serializeNgo(ngo) : null,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
): Promise<UserProfile> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    let userRow = existing[0];
    if (!userRow) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          fullName: displayName?.trim() || email.split('@')[0] || 'FoodBridge Member',
          role: 'donor',
          onboardingComplete: false,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, updatedAt: new Date() },
        })
        .returning();
      userRow = inserted[0];
    } else if (email && userRow.email !== email) {
      const updated = await db
        .update(users)
        .set({ email, updatedAt: new Date() })
        .where(eq(users.id, userRow.id))
        .returning();
      userRow = updated[0];
    }

    const ngo = await db
      .select()
      .from(ngoProfiles)
      .where(eq(ngoProfiles.userId, userRow.id))
      .limit(1);

    return serializeUser(userRow, ngo[0] ?? null);
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function getUserByUid(uid: string): Promise<UserProfile | null> {
  try {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    if (!found[0]) return null;
    const ngo = await db
      .select()
      .from(ngoProfiles)
      .where(eq(ngoProfiles.userId, found[0].id))
      .limit(1);
    return serializeUser(found[0], ngo[0] ?? null);
  } catch (error) {
    wrapDbError('getUserByUid', error);
  }
}

export interface UpdateUserInput {
  fullName: string;
  role: UserRole;
  organizationName: string;
  phone: string;
  location: string;
  ngoProfile?: {
    organizationName: string;
    registrationNumber?: string;
    serviceAreas: string;
    preferredCategories: string;
    capacityServings: number;
    contactPhone?: string;
    address: string;
    description?: string;
  };
}

export async function updateUserProfile(
  uid: string,
  email: string,
  input: UpdateUserInput,
): Promise<UserProfile> {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(users)
        .where(eq(users.uid, uid))
        .limit(1);

      let userRow: typeof users.$inferSelect;
      if (!existing[0]) {
        const inserted = await tx
          .insert(users)
          .values({
            uid,
            email,
            fullName: input.fullName,
            role: input.role,
            organizationName: input.organizationName,
            phone: input.phone,
            location: input.location,
            onboardingComplete: true,
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email,
              fullName: input.fullName,
              role: input.role,
              organizationName: input.organizationName,
              phone: input.phone,
              location: input.location,
              onboardingComplete: true,
              updatedAt: new Date(),
            },
          })
          .returning();
        userRow = inserted[0];
      } else {
        const updated = await tx
          .update(users)
          .set({
            fullName: input.fullName,
            role: input.role,
            organizationName: input.organizationName,
            phone: input.phone,
            location: input.location,
            onboardingComplete: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, existing[0].id))
          .returning();
        userRow = updated[0];
      }

      let ngoRow: typeof ngoProfiles.$inferSelect | null = null;
      if (input.role === 'ngo' && input.ngoProfile) {
        const upserted = await tx
          .insert(ngoProfiles)
          .values({
            userId: userRow.id,
            organizationName:
              input.ngoProfile.organizationName || input.organizationName || input.fullName,
            registrationNumber: input.ngoProfile.registrationNumber ?? '',
            serviceAreas: input.ngoProfile.serviceAreas,
            preferredCategories: input.ngoProfile.preferredCategories,
            capacityServings: input.ngoProfile.capacityServings,
            contactPhone: input.ngoProfile.contactPhone || input.phone,
            address: input.ngoProfile.address || input.location,
            description: input.ngoProfile.description ?? '',
            isSample: false,
          })
          .onConflictDoUpdate({
            target: ngoProfiles.userId,
            set: {
              organizationName:
                input.ngoProfile.organizationName || input.organizationName || input.fullName,
              registrationNumber: input.ngoProfile.registrationNumber ?? '',
              serviceAreas: input.ngoProfile.serviceAreas,
              preferredCategories: input.ngoProfile.preferredCategories,
              capacityServings: input.ngoProfile.capacityServings,
              contactPhone: input.ngoProfile.contactPhone || input.phone,
              address: input.ngoProfile.address || input.location,
              description: input.ngoProfile.description ?? '',
              isSample: false,
              updatedAt: new Date(),
            },
          })
          .returning();
        ngoRow = upserted[0];
      } else {
        const existingNgo = await tx
          .select()
          .from(ngoProfiles)
          .where(eq(ngoProfiles.userId, userRow.id))
          .limit(1);
        ngoRow = existingNgo[0] ?? null;
      }

      return serializeUser(userRow, ngoRow);
    });
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function getAllNgoProfiles(): Promise<NgoProfile[]> {
  try {
    const rows = await db
      .select()
      .from(ngoProfiles)
      .orderBy(ngoProfiles.isSample, desc(ngoProfiles.createdAt));
    return rows.map(serializeNgo);
  } catch (error) {
    wrapDbError('getAllNgoProfiles', error);
  }
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const allDonations = await db
      .select({
        status: donations.status,
        quantityServings: donations.quantityServings,
        isSample: donations.isSample,
      })
      .from(donations);

    const ngoCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ngoProfiles);

    let totalServings = 0;
    let servingsCompleted = 0;
    let availableDonations = 0;
    let completedPickups = 0;
    let sampleCount = 0;
    let liveCount = 0;

    for (const d of allDonations) {
      totalServings += d.quantityServings;
      if (d.status === 'Available') availableDonations += 1;
      if (d.status === 'Completed') {
        completedPickups += 1;
        servingsCompleted += d.quantityServings;
      }
      if (d.isSample) sampleCount += 1;
      else liveCount += 1;
    }

    return {
      totalDonations: allDonations.length,
      totalServings,
      servingsCompleted,
      availableDonations,
      completedPickups,
      partnerNgos: ngoCountRows[0]?.count ?? 0,
      sampleCount,
      liveCount,
    };
  } catch (error) {
    wrapDbError('getPublicStats', error);
  }
}

export interface DonationFilterOptions {
  search?: string;
  category?: string;
  location?: string;
  status?: string;
  minQuantity?: number;
  donorId?: number;
  recordType?: 'all' | 'live' | 'sample';
  limit?: number;
}

export async function listDonations(
  options: DonationFilterOptions,
  viewer: UserProfile | null,
): Promise<DonationItem[]> {
  try {
    const conditions = [];
    if (options.category && options.category !== 'All') {
      conditions.push(eq(donations.category, options.category));
    }
    if (options.status && options.status !== 'All') {
      conditions.push(eq(donations.status, options.status));
    }
    if (options.donorId !== undefined) {
      conditions.push(eq(donations.donorId, options.donorId));
    }
    if (options.recordType === 'live') {
      conditions.push(eq(donations.isSample, false));
    } else if (options.recordType === 'sample') {
      conditions.push(eq(donations.isSample, true));
    }

    const baseQuery = db
      .select({
        donation: donations,
        donorName: users.fullName,
        donorOrganization: users.organizationName,
      })
      .from(donations)
      .innerJoin(users, eq(donations.donorId, users.id));

    const rows =
      conditions.length > 0
        ? await baseQuery
            .where(and(...conditions))
            .orderBy(desc(donations.createdAt))
        : await baseQuery.orderBy(desc(donations.createdAt));

    const searchLower = options.search?.trim().toLowerCase() ?? '';
    const locationLower = options.location?.trim().toLowerCase() ?? '';
    const minQty =
      typeof options.minQuantity === 'number' && Number.isFinite(options.minQuantity)
        ? options.minQuantity
        : 0;

    let filtered = rows.filter(({ donation, donorOrganization, donorName }) => {
      if (minQty > 0 && donation.quantityServings < minQty) return false;
      if (
        locationLower &&
        !donation.pickupLocation.toLowerCase().includes(locationLower)
      ) {
        return false;
      }
      if (searchLower) {
        const haystack = [
          donation.foodName,
          donation.description,
          donation.category,
          donation.pickupLocation,
          donation.dietaryTags,
          donorOrganization,
          donorName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }
      return true;
    });

    if (options.limit && options.limit > 0) {
      filtered = filtered.slice(0, options.limit);
    }

    if (filtered.length === 0) return [];

    const donationIds = filtered.map((r) => r.donation.id);

    const requestRows = await db
      .select({
        request: donationRequests,
        ngoLocation: users.location,
        ngoPhone: users.phone,
        ngoAddress: ngoProfiles.address,
      })
      .from(donationRequests)
      .innerJoin(users, eq(donationRequests.ngoUserId, users.id))
      .leftJoin(ngoProfiles, eq(ngoProfiles.userId, users.id))
      .where(
        and(
          inArray(donationRequests.donationId, donationIds),
          ne(donationRequests.status, 'Cancelled'),
        ),
      )
      .orderBy(desc(donationRequests.createdAt));

    const pickupRows = await db
      .select({
        pickup: volunteerPickups,
        volunteerPhone: users.phone,
      })
      .from(volunteerPickups)
      .innerJoin(users, eq(volunteerPickups.volunteerUserId, users.id))
      .where(inArray(volunteerPickups.donationId, donationIds));

    const requestsByDonation = new Map<number, typeof requestRows>();
    for (const r of requestRows) {
      const list = requestsByDonation.get(r.request.donationId) ?? [];
      list.push(r);
      requestsByDonation.set(r.request.donationId, list);
    }

    const pickupByDonation = new Map<number, (typeof pickupRows)[number]>();
    for (const p of pickupRows) {
      pickupByDonation.set(p.pickup.donationId, p);
    }

    return filtered.map(({ donation, donorName, donorOrganization }) => {
      const isOwner = viewer?.id === donation.donorId;
      const reqs = requestsByDonation.get(donation.id) ?? [];
      const myReqRow = viewer
        ? reqs.find((r) => r.request.ngoUserId === viewer.id)
        : undefined;
      const acceptedReqRow = reqs.find((r) => r.request.status === 'Accepted');
      const pickupRow = pickupByDonation.get(donation.id);

      const isParticipant = Boolean(
        viewer &&
          (isOwner ||
            acceptedReqRow?.request.ngoUserId === viewer.id ||
            pickupRow?.pickup.volunteerUserId === viewer.id),
      );

      const includeContact = Boolean(viewer && (isParticipant || viewer.role === 'ngo' || viewer.role === 'volunteer'));

      const mapReq = (r: (typeof requestRows)[number], includePhone: boolean): DonationRequestItem => ({
        id: r.request.id,
        donationId: r.request.donationId,
        ngoUserId: r.request.ngoUserId,
        ngoName: r.request.ngoName,
        ngoLocation: r.ngoAddress || r.ngoLocation || '',
        ngoPhone: includePhone ? r.ngoPhone || '' : undefined,
        message: r.request.message,
        status: r.request.status as RequestStatus,
        isSample: r.request.isSample,
        createdAt: r.request.createdAt.toISOString(),
        updatedAt: r.request.updatedAt.toISOString(),
      });

      const mappedPickup: VolunteerPickupItem | null = pickupRow
        ? {
            id: pickupRow.pickup.id,
            donationId: pickupRow.pickup.donationId,
            volunteerUserId: pickupRow.pickup.volunteerUserId,
            volunteerName: pickupRow.pickup.volunteerName,
            volunteerPhone: isParticipant ? pickupRow.volunteerPhone || '' : undefined,
            dropoffLocation: pickupRow.pickup.dropoffLocation,
            notes: pickupRow.pickup.notes,
            status: pickupRow.pickup.status as PickupStatus,
            acceptedAt: pickupRow.pickup.acceptedAt.toISOString(),
            collectedAt: pickupRow.pickup.collectedAt
              ? pickupRow.pickup.collectedAt.toISOString()
              : null,
            completedAt: pickupRow.pickup.completedAt
              ? pickupRow.pickup.completedAt.toISOString()
              : null,
            isSample: pickupRow.pickup.isSample,
          }
        : null;

      return {
        id: donation.id,
        donorId: donation.donorId,
        donorName: donorOrganization || donorName || 'Verified Donor',
        donorOrganization: donorOrganization || '',
        foodName: donation.foodName,
        category: donation.category,
        quantityServings: donation.quantityServings,
        quantityUnit: donation.quantityUnit,
        description: donation.description,
        dietaryTags: donation.dietaryTags,
        storageNotes: donation.storageNotes,
        preparedAt: donation.preparedAt,
        collectionDeadline: donation.collectionDeadline,
        pickupLocation: donation.pickupLocation,
        contactInfo: includeContact ? donation.contactInfo : undefined,
        imageUrl: donation.imageUrl,
        status: donation.status as DonationStatus,
        isSample: donation.isSample,
        createdAt: donation.createdAt.toISOString(),
        updatedAt: donation.updatedAt.toISOString(),
        requestCount: reqs.filter((r) => r.request.status === 'Pending').length,
        myRequest: myReqRow ? mapReq(myReqRow, true) : null,
        requests: isOwner ? reqs.map((r) => mapReq(r, true)) : undefined,
        acceptedRequest: acceptedReqRow ? mapReq(acceptedReqRow, isParticipant || viewer?.role === 'volunteer') : null,
        pickup: mappedPickup,
      };
    });
  } catch (error) {
    wrapDbError('listDonations', error);
  }
}

export async function getDonationById(
  id: number,
  viewer: UserProfile | null,
): Promise<DonationItem | null> {
  try {
    const all = await listDonations({}, viewer);
    return all.find((d) => d.id === id) ?? null;
  } catch (error) {
    wrapDbError('getDonationById', error);
  }
}

export interface DonationWriteInput {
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
  contactInfo: string;
  imageUrl: string;
}

export async function createDonation(
  donor: UserProfile,
  input: DonationWriteInput,
): Promise<DonationItem> {
  try {
    const inserted = await db
      .insert(donations)
      .values({
        donorId: donor.id,
        foodName: input.foodName,
        category: input.category,
        quantityServings: input.quantityServings,
        quantityUnit: input.quantityUnit,
        description: input.description,
        dietaryTags: input.dietaryTags,
        storageNotes: input.storageNotes,
        preparedAt: input.preparedAt,
        collectionDeadline: input.collectionDeadline,
        pickupLocation: input.pickupLocation,
        contactInfo: input.contactInfo,
        imageUrl: input.imageUrl,
        status: 'Available',
        isSample: false,
      })
      .returning();

    const item = await getDonationById(inserted[0].id, donor);
    if (!item) throw new Error('Created donation could not be reloaded.');
    return item;
  } catch (error) {
    wrapDbError('createDonation', error);
  }
}

export async function updateDonation(
  id: number,
  donor: UserProfile,
  input: DonationWriteInput,
): Promise<{ status: number; error?: string; donation?: DonationItem }> {
  try {
    const existing = await db
      .select()
      .from(donations)
      .where(eq(donations.id, id))
      .limit(1);

    if (!existing[0]) {
      return { status: 404, error: 'Donation not found.' };
    }
    if (existing[0].donorId !== donor.id) {
      return { status: 403, error: 'You can only edit your own donations.' };
    }
    if (existing[0].status === 'Collected' || existing[0].status === 'Completed') {
      return {
        status: 400,
        error: 'Donations that have already been collected or completed cannot be edited.',
      };
    }

    await db
      .update(donations)
      .set({
        foodName: input.foodName,
        category: input.category,
        quantityServings: input.quantityServings,
        quantityUnit: input.quantityUnit,
        description: input.description,
        dietaryTags: input.dietaryTags,
        storageNotes: input.storageNotes,
        preparedAt: input.preparedAt,
        collectionDeadline: input.collectionDeadline,
        pickupLocation: input.pickupLocation,
        contactInfo: input.contactInfo,
        imageUrl: input.imageUrl,
        updatedAt: new Date(),
      })
      .where(eq(donations.id, id));

    const updated = await getDonationById(id, donor);
    return { status: 200, donation: updated ?? undefined };
  } catch (error) {
    wrapDbError('updateDonation', error);
  }
}

export async function deleteDonation(
  id: number,
  donor: UserProfile,
): Promise<{ status: number; error?: string }> {
  try {
    const existing = await db
      .select()
      .from(donations)
      .where(eq(donations.id, id))
      .limit(1);

    if (!existing[0]) {
      return { status: 404, error: 'Donation not found.' };
    }
    if (existing[0].donorId !== donor.id) {
      return { status: 403, error: 'You can only delete your own donations.' };
    }
    if (existing[0].status === 'Collected' || existing[0].status === 'Completed') {
      return {
        status: 400,
        error: 'Collected or completed donations cannot be removed.',
      };
    }

    await db.delete(donations).where(eq(donations.id, id));
    return { status: 200 };
  } catch (error) {
    wrapDbError('deleteDonation', error);
  }
}

export async function requestDonation(
  donationId: number,
  ngoUser: UserProfile,
  message: string,
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const found = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, donationId))
        .limit(1);

      if (!found[0]) {
        return { status: 404, error: 'Donation not found.' };
      }
      if (found[0].status !== 'Available' && found[0].status !== 'Requested') {
        return {
          status: 400,
          error: 'This donation has already been accepted or collected.',
        };
      }
      if (found[0].donorId === ngoUser.id) {
        return { status: 400, error: 'You cannot request your own donation.' };
      }

      const duplicate = await tx
        .select()
        .from(donationRequests)
        .where(
          and(
            eq(donationRequests.donationId, donationId),
            eq(donationRequests.ngoUserId, ngoUser.id),
            ne(donationRequests.status, 'Cancelled'),
            ne(donationRequests.status, 'Declined'),
          ),
        )
        .limit(1);

      if (duplicate[0]) {
        return { status: 400, error: 'Your organization already has an active request for this donation.' };
      }

      const ngoName =
        ngoUser.ngoProfile?.organizationName ||
        ngoUser.organizationName ||
        ngoUser.fullName;

      await tx.insert(donationRequests).values({
        donationId,
        ngoUserId: ngoUser.id,
        ngoName,
        message: message.trim(),
        status: 'Pending',
        isSample: false,
      });

      if (found[0].status === 'Available') {
        await tx
          .update(donations)
          .set({ status: 'Requested', updatedAt: new Date() })
          .where(eq(donations.id, donationId));
      }

      return { status: 201 };
    });
  } catch (error) {
    wrapDbError('requestDonation', error);
  }
}

export async function respondToRequest(
  requestId: number,
  donor: UserProfile,
  action: 'accept' | 'decline',
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const reqRows = await tx
        .select()
        .from(donationRequests)
        .where(eq(donationRequests.id, requestId))
        .limit(1);

      if (!reqRows[0]) {
        return { status: 404, error: 'Request not found.' };
      }
      const reqRow = reqRows[0];

      const donationRows = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, reqRow.donationId))
        .limit(1);

      if (!donationRows[0]) {
        return { status: 404, error: 'Donation not found.' };
      }
      if (donationRows[0].donorId !== donor.id) {
        return { status: 403, error: 'Only the donor who posted this listing can respond to requests.' };
      }
      if (reqRow.status !== 'Pending') {
        return { status: 400, error: 'This request has already been processed.' };
      }

      if (action === 'accept') {
        if (donationRows[0].status !== 'Available' && donationRows[0].status !== 'Requested') {
          return { status: 400, error: 'Another request has already been accepted for this donation.' };
        }
        await tx
          .update(donationRequests)
          .set({ status: 'Accepted', updatedAt: new Date() })
          .where(eq(donationRequests.id, requestId));

        await tx
          .update(donationRequests)
          .set({ status: 'Declined', updatedAt: new Date() })
          .where(
            and(
              eq(donationRequests.donationId, reqRow.donationId),
              ne(donationRequests.id, requestId),
              eq(donationRequests.status, 'Pending'),
            ),
          );

        await tx
          .update(donations)
          .set({ status: 'Accepted', updatedAt: new Date() })
          .where(eq(donations.id, reqRow.donationId));
      } else {
        await tx
          .update(donationRequests)
          .set({ status: 'Declined', updatedAt: new Date() })
          .where(eq(donationRequests.id, requestId));

        const remaining = await tx
          .select({ id: donationRequests.id })
          .from(donationRequests)
          .where(
            and(
              eq(donationRequests.donationId, reqRow.donationId),
              eq(donationRequests.status, 'Pending'),
            ),
          )
          .limit(1);

        if (remaining.length === 0 && donationRows[0].status === 'Requested') {
          await tx
            .update(donations)
            .set({ status: 'Available', updatedAt: new Date() })
            .where(eq(donations.id, reqRow.donationId));
        }
      }

      return { status: 200 };
    });
  } catch (error) {
    wrapDbError('respondToRequest', error);
  }
}

export async function cancelRequest(
  requestId: number,
  ngoUser: UserProfile,
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const found = await tx
        .select()
        .from(donationRequests)
        .where(eq(donationRequests.id, requestId))
        .limit(1);

      if (!found[0]) return { status: 404, error: 'Request not found.' };
      if (found[0].ngoUserId !== ngoUser.id) {
        return { status: 403, error: 'You can only cancel your own requests.' };
      }
      if (found[0].status !== 'Pending') {
        return { status: 400, error: 'Only pending requests can be cancelled.' };
      }

      await tx
        .update(donationRequests)
        .set({ status: 'Cancelled', updatedAt: new Date() })
        .where(eq(donationRequests.id, requestId));

      const remaining = await tx
        .select({ id: donationRequests.id })
        .from(donationRequests)
        .where(
          and(
            eq(donationRequests.donationId, found[0].donationId),
            eq(donationRequests.status, 'Pending'),
          ),
        )
        .limit(1);

      if (remaining.length === 0) {
        await tx
          .update(donations)
          .set({ status: 'Available', updatedAt: new Date() })
          .where(
            and(
              eq(donations.id, found[0].donationId),
              eq(donations.status, 'Requested'),
            ),
          );
      }

      return { status: 200 };
    });
  } catch (error) {
    wrapDbError('cancelRequest', error);
  }
}

export async function acceptPickupTask(
  donationId: number,
  volunteer: UserProfile,
  notes: string,
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const donationRows = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, donationId))
        .limit(1);

      if (!donationRows[0]) {
        return { status: 404, error: 'Donation not found.' };
      }
      if (donationRows[0].status !== 'Accepted') {
        return {
          status: 400,
          error: 'Only accepted donations awaiting pickup can be claimed by a volunteer.',
        };
      }

      const existingPickup = await tx
        .select()
        .from(volunteerPickups)
        .where(eq(volunteerPickups.donationId, donationId))
        .limit(1);

      if (existingPickup[0]) {
        return { status: 400, error: 'A volunteer has already accepted this pickup.' };
      }

      const acceptedReq = await tx
        .select({
          ngoName: donationRequests.ngoName,
          ngoUserId: donationRequests.ngoUserId,
          ngoAddress: ngoProfiles.address,
          ngoLocation: users.location,
        })
        .from(donationRequests)
        .innerJoin(users, eq(donationRequests.ngoUserId, users.id))
        .leftJoin(ngoProfiles, eq(ngoProfiles.userId, users.id))
        .where(
          and(
            eq(donationRequests.donationId, donationId),
            eq(donationRequests.status, 'Accepted'),
          ),
        )
        .limit(1);

      const dropoff = acceptedReq[0]
        ? `${acceptedReq[0].ngoName}${acceptedReq[0].ngoAddress ? ` — ${acceptedReq[0].ngoAddress}` : acceptedReq[0].ngoLocation ? ` — ${acceptedReq[0].ngoLocation}` : ''}`
        : 'Coordinate with receiving NGO';

      await tx.insert(volunteerPickups).values({
        donationId,
        volunteerUserId: volunteer.id,
        volunteerName: volunteer.fullName || volunteer.email,
        dropoffLocation: dropoff,
        notes: notes.trim(),
        status: 'Assigned',
        isSample: false,
      });

      return { status: 201 };
    });
  } catch (error) {
    wrapDbError('acceptPickupTask', error);
  }
}

export async function updatePickupStatus(
  pickupId: number,
  actor: UserProfile,
  nextStatus: 'Collected' | 'Completed',
  notes?: string,
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const pickupRows = await tx
        .select()
        .from(volunteerPickups)
        .where(eq(volunteerPickups.id, pickupId))
        .limit(1);

      if (!pickupRows[0]) {
        return { status: 404, error: 'Pickup task not found.' };
      }
      const pickup = pickupRows[0];

      const donationRows = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, pickup.donationId))
        .limit(1);

      if (!donationRows[0]) {
        return { status: 404, error: 'Related donation not found.' };
      }

      const isAssignedVolunteer = pickup.volunteerUserId === actor.id;
      const isOwner = donationRows[0].donorId === actor.id;

      if (!isAssignedVolunteer && !(isOwner && nextStatus === 'Completed' && pickup.status === 'Collected')) {
        return { status: 403, error: 'Only the assigned volunteer can update this pickup.' };
      }

      if (nextStatus === 'Collected' && pickup.status !== 'Assigned') {
        return { status: 400, error: 'Pickup must be in Assigned state to mark as Collected.' };
      }
      if (nextStatus === 'Completed' && pickup.status !== 'Collected') {
        return { status: 400, error: 'Pickup must be Collected before marking as Completed.' };
      }

      await tx
        .update(volunteerPickups)
        .set({
          status: nextStatus,
          notes: notes !== undefined ? notes.trim() : pickup.notes,
          collectedAt: nextStatus === 'Collected' ? new Date() : pickup.collectedAt,
          completedAt: nextStatus === 'Completed' ? new Date() : pickup.completedAt,
        })
        .where(eq(volunteerPickups.id, pickupId));

      await tx
        .update(donations)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(donations.id, pickup.donationId));

      return { status: 200 };
    });
  } catch (error) {
    wrapDbError('updatePickupStatus', error);
  }
}

export async function advanceDonationStatusDirectly(
  donationId: number,
  actor: UserProfile,
  nextStatus: 'Collected' | 'Completed',
): Promise<{ status: number; error?: string }> {
  try {
    return await db.transaction(async (tx) => {
      const donationRows = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, donationId))
        .limit(1);
      if (!donationRows[0]) return { status: 404, error: 'Donation not found.' };
      const donation = donationRows[0];

      const acceptedReq = await tx
        .select()
        .from(donationRequests)
        .where(
          and(
            eq(donationRequests.donationId, donationId),
            eq(donationRequests.status, 'Accepted'),
          ),
        )
        .limit(1);

      const isDonor = donation.donorId === actor.id;
      const isAcceptedNgo = acceptedReq[0]?.ngoUserId === actor.id;

      if (!isDonor && !isAcceptedNgo) {
        return { status: 403, error: 'Only the donor or accepted NGO can confirm this handoff.' };
      }
      if (nextStatus === 'Collected' && donation.status !== 'Accepted') {
        return { status: 400, error: 'Donation must be Accepted before marking Collected.' };
      }
      if (nextStatus === 'Completed' && donation.status !== 'Collected') {
        return { status: 400, error: 'Donation must be Collected before marking Completed.' };
      }

      await tx
        .update(donations)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(donations.id, donationId));

      await tx
        .update(volunteerPickups)
        .set({
          status: nextStatus,
          collectedAt: nextStatus === 'Collected' ? new Date() : undefined,
          completedAt: nextStatus === 'Completed' ? new Date() : undefined,
        })
        .where(eq(volunteerPickups.donationId, donationId));

      return { status: 200 };
    });
  } catch (error) {
    wrapDbError('advanceDonationStatusDirectly', error);
  }
}

export async function getNgoRequestsForUser(ngoUser: UserProfile) {
  try {
    const all = await listDonations({}, ngoUser);
    return all.filter((d) => Boolean(d.myRequest));
  } catch (error) {
    wrapDbError('getNgoRequestsForUser', error);
  }
}

export async function getVolunteerWorkspace(volunteer: UserProfile) {
  try {
    const all = await listDonations({}, volunteer);
    const availablePickups = all.filter(
      (d) => d.status === 'Accepted' && !d.pickup,
    );
    const myPickups = all.filter(
      (d) => d.pickup && d.pickup.volunteerUserId === volunteer.id,
    );
    return { availablePickups, myPickups };
  } catch (error) {
    wrapDbError('getVolunteerWorkspace', error);
  }
}

export async function getImpactMetricsForScope(user: UserProfile) {
  try {
    const stats = await getPublicStats();
    const all = await listDonations({}, user);
    const mine =
      user.role === 'donor'
        ? all.filter((d) => d.donorId === user.id)
        : user.role === 'ngo'
          ? all.filter((d) => d.myRequest && d.myRequest.status !== 'Cancelled')
          : all.filter((d) => d.pickup?.volunteerUserId === user.id);

    const byCategory: Record<string, number> = {};
    const byStatus: Record<DonationStatus, number> = {
      Available: 0,
      Requested: 0,
      Accepted: 0,
      Collected: 0,
      Completed: 0,
    };
    let userServings = 0;

    for (const d of mine) {
      byCategory[d.category] = (byCategory[d.category] ?? 0) + 1;
      byStatus[d.status] = (byStatus[d.status] ?? 0) + 1;
      userServings += d.quantityServings;
    }

    const platformByCategory: Record<string, number> = {};
    for (const d of all) {
      platformByCategory[d.category] = (platformByCategory[d.category] ?? 0) + 1;
    }

    return {
      role: user.role,
      userName: user.organizationName || user.fullName,
      userRecordsCount: mine.length,
      userServings,
      userByStatus: byStatus,
      userByCategory: byCategory,
      platformStats: stats,
      platformByCategory,
    };
  } catch (error) {
    wrapDbError('getImpactMetricsForScope', error);
  }
}
