import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('donor'), // 'donor' | 'ngo' | 'volunteer'
  organizationName: text('organization_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  location: text('location').notNull().default(''),
  onboardingComplete: boolean('onboarding_complete').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ngoProfiles = pgTable('ngo_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  organizationName: text('organization_name').notNull(),
  registrationNumber: text('registration_number').notNull().default(''),
  serviceAreas: text('service_areas').notNull(),
  preferredCategories: text('preferred_categories').notNull(),
  capacityServings: integer('capacity_servings').notNull().default(100),
  contactPhone: text('contact_phone').notNull().default(''),
  address: text('address').notNull().default(''),
  description: text('description').notNull().default(''),
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const donations = pgTable('donations', {
  id: serial('id').primaryKey(),
  donorId: integer('donor_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  foodName: text('food_name').notNull(),
  category: text('category').notNull(),
  quantityServings: integer('quantity_servings').notNull(),
  quantityUnit: text('quantity_unit').notNull().default('servings'),
  description: text('description').notNull(),
  dietaryTags: text('dietary_tags').notNull().default(''),
  storageNotes: text('storage_notes').notNull().default(''),
  preparedAt: text('prepared_at').notNull(),
  collectionDeadline: text('collection_deadline').notNull(),
  pickupLocation: text('pickup_location').notNull(),
  contactInfo: text('contact_info').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  status: text('status').notNull().default('Available'), // Available | Requested | Accepted | Collected | Completed
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const donationRequests = pgTable('donation_requests', {
  id: serial('id').primaryKey(),
  donationId: integer('donation_id')
    .references(() => donations.id, { onDelete: 'cascade' })
    .notNull(),
  ngoUserId: integer('ngo_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ngoName: text('ngo_name').notNull(),
  message: text('message').notNull().default(''),
  status: text('status').notNull().default('Pending'), // Pending | Accepted | Declined | Cancelled
  isSample: boolean('is_sample').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const volunteerPickups = pgTable('volunteer_pickups', {
  id: serial('id').primaryKey(),
  donationId: integer('donation_id')
    .references(() => donations.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  volunteerUserId: integer('volunteer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  volunteerName: text('volunteer_name').notNull(),
  dropoffLocation: text('dropoff_location').notNull().default(''),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('Assigned'), // Assigned | Collected | Completed
  acceptedAt: timestamp('accepted_at').defaultNow().notNull(),
  collectedAt: timestamp('collected_at'),
  completedAt: timestamp('completed_at'),
  isSample: boolean('is_sample').notNull().default(false),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  ngoProfile: one(ngoProfiles, {
    fields: [users.id],
    references: [ngoProfiles.userId],
  }),
  donations: many(donations),
  requests: many(donationRequests),
  pickups: many(volunteerPickups),
}));

export const ngoProfilesRelations = relations(ngoProfiles, ({ one }) => ({
  user: one(users, {
    fields: [ngoProfiles.userId],
    references: [users.id],
  }),
}));

export const donationsRelations = relations(donations, ({ one, many }) => ({
  donor: one(users, {
    fields: [donations.donorId],
    references: [users.id],
  }),
  requests: many(donationRequests),
  pickup: one(volunteerPickups, {
    fields: [donations.id],
    references: [volunteerPickups.donationId],
  }),
}));

export const donationRequestsRelations = relations(donationRequests, ({ one }) => ({
  donation: one(donations, {
    fields: [donationRequests.donationId],
    references: [donations.id],
  }),
  ngoUser: one(users, {
    fields: [donationRequests.ngoUserId],
    references: [users.id],
  }),
}));

export const volunteerPickupsRelations = relations(volunteerPickups, ({ one }) => ({
  donation: one(donations, {
    fields: [volunteerPickups.donationId],
    references: [donations.id],
  }),
  volunteer: one(users, {
    fields: [volunteerPickups.volunteerUserId],
    references: [users.id],
  }),
}));
