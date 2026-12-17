import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  acceptPickupTask,
  advanceDonationStatusDirectly,
  cancelRequest,
  createDonation,
  deleteDonation,
  getAllNgoProfiles,
  getDonationById,
  getImpactMetricsForScope,
  getNgoRequestsForUser,
  getOrCreateUser,
  getPublicStats,
  getVolunteerWorkspace,
  listDonations,
  requestDonation,
  respondToRequest,
  updateDonation,
  updatePickupStatus,
  updateUserProfile,
} from './src/db/queries.ts';
import {
  formatGeminiError,
  GEMINI_MODEL,
  getGeminiClient,
  runWithRetry,
} from './src/lib/gemini.ts';
import {
  optionalAuth,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  FOOD_CATEGORIES,
  isSafeImageUrl,
  QUANTITY_UNITS,
  type AiDonationDraft,
  type AiNgoMatch,
} from './src/shared/types.ts';

const PORT = 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SAFE_FILENAME_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/;

function detectImageType(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function parsePositiveInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Please check the submitted fields and try again.';
}

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  role: z.enum(['donor', 'ngo', 'volunteer']),
  organizationName: z.string().trim().max(150).default(''),
  phone: z.string().trim().min(6, 'Please enter a valid contact phone number.').max(40),
  location: z.string().trim().min(2, 'Please enter your neighborhood or city.').max(200),
  ngoProfile: z
    .object({
      organizationName: z.string().trim().min(2, 'Organization name is required.').max(150),
      registrationNumber: z.string().trim().max(80).optional().default(''),
      serviceAreas: z.string().trim().min(2, 'List at least one service area.').max(400),
      preferredCategories: z.string().trim().min(2, 'Select at least one food category.').max(400),
      capacityServings: z.coerce.number().int().min(5, 'Daily capacity must be at least 5.').max(50000),
      contactPhone: z.string().trim().max(40).optional().default(''),
      address: z.string().trim().min(3, 'Enter the NGO drop-off address.').max(300),
      description: z.string().trim().max(800).optional().default(''),
    })
    .optional(),
});

const donationSchema = z.object({
  foodName: z.string().trim().min(2, 'Food name must be at least 2 characters.').max(140),
  category: z.enum(FOOD_CATEGORIES),
  quantityServings: z.coerce.number().int().min(1, 'Quantity must be at least 1.').max(100000),
  quantityUnit: z.enum(QUANTITY_UNITS).default('servings'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  dietaryTags: z.string().trim().max(300).optional().default(''),
  storageNotes: z.string().trim().max(300).optional().default(''),
  preparedAt: z.string().trim().min(8, 'Preparation date and time is required.').max(60),
  collectionDeadline: z.string().trim().min(8, 'Collection deadline is required.').max(60),
  pickupLocation: z.string().trim().min(3, 'Pickup location is required.').max(300),
  contactInfo: z.string().trim().min(5, 'Contact information is required.').max(200),
  imageUrl: z.string().trim().max(300).optional().default(''),
});

const assistSchema = z.object({
  foodName: z.string().trim().min(2, 'Enter a food name first.').max(140),
  roughNotes: z.string().trim().max(1000).optional().default(''),
  quantityServings: z.coerce.number().int().min(1).max(100000).optional(),
  quantityUnit: z.string().trim().max(40).optional(),
  pickupLocation: z.string().trim().max(250).optional(),
});

const matchNgosSchema = z.object({
  donationId: z.coerce.number().int().positive().optional(),
  foodName: z.string().trim().min(2).max(140).optional(),
  category: z.string().trim().max(80).optional(),
  quantityServings: z.coerce.number().int().min(1).max(100000).optional(),
  pickupLocation: z.string().trim().max(250).optional(),
  dietaryTags: z.string().trim().max(300).optional(),
});

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '4mb' }));

  // Health check (does not query DB eagerly)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public aggregated stats
  app.get('/api/public/stats', async (_req, res) => {
    try {
      const stats = await getPublicStats();
      res.json({ stats });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load statistics.';
      res.status(500).json({ error: msg });
    }
  });

  // Public list of partner NGOs (non-sensitive fields only)
  app.get('/api/public/ngos', async (_req, res) => {
    try {
      const profiles = await getAllNgoProfiles();
      res.json({
        ngos: profiles.map((p) => ({
          id: p.id,
          organizationName: p.organizationName,
          serviceAreas: p.serviceAreas,
          preferredCategories: p.preferredCategories,
          capacityServings: p.capacityServings,
          description: p.description,
          isSample: p.isSample,
        })),
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load partner NGOs.';
      res.status(500).json({ error: msg });
    }
  });

  // Current authenticated user profile
  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const profile = await getOrCreateUser(uid, email, name);
      res.json({ profile });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load profile.';
      res.status(500).json({ error: msg });
    }
  });

  app.put('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = profileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: firstZodMessage(parsed.error) });
        return;
      }
      if (parsed.data.role === 'ngo' && !parsed.data.ngoProfile) {
        res.status(400).json({ error: 'Please complete the NGO profile details.' });
        return;
      }
      const profile = await updateUserProfile(
        req.user!.uid,
        req.user!.email ?? '',
        parsed.data,
      );
      res.json({ profile });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to update profile.';
      res.status(500).json({ error: msg });
    }
  });

  // Safe image upload (JPEG, PNG, WebP only; magic-byte checked)
  app.post('/api/uploads', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
        return;
      }
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Image must be smaller than 2 MB.' });
        return;
      }
      const detected = detectImageType(buffer);
      if (!detected) {
        res.status(400).json({ error: 'File contents did not match a supported image format.' });
        return;
      }

      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      const filename = `${crypto.randomUUID()}.${detected.ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file destination.' });
        return;
      }
      await fs.writeFile(targetPath, buffer);
      res.status(201).json({ url: `/api/uploads/${filename}` });
    } catch (error) {
      console.error('Upload failed:', error);
      res.status(500).json({ error: 'Unable to save image right now.' });
    }
  });

  app.get('/api/uploads/:filename', async (req: Request, res: Response) => {
    try {
      const filename = String(req.params.filename ?? '');
      if (!SAFE_FILENAME_RE.test(filename)) {
        res.status(400).json({ error: 'Invalid file identifier.' });
        return;
      }
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }
      const data = await fs.readFile(targetPath);
      const ext = path.extname(filename).toLowerCase();
      const mime =
        ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(data);
    } catch {
      res.status(404).json({ error: 'Image not found.' });
    }
  });

  // List donations (public browse omits contactInfo; authenticated gets viewer context)
  app.get('/api/donations', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const viewer = req.user
        ? await getOrCreateUser(
            req.user.uid,
            req.user.email ?? '',
            typeof req.user.name === 'string' ? req.user.name : undefined,
          )
        : null;

      const mine = req.query.mine === 'true';
      if (mine && !viewer) {
        res.status(401).json({ error: 'Sign in to view your donations.' });
        return;
      }

      const minQtyRaw = typeof req.query.minQuantity === 'string' ? Number(req.query.minQuantity) : undefined;
      const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
      const recordTypeRaw = req.query.recordType;
      const recordType =
        recordTypeRaw === 'live' || recordTypeRaw === 'sample' ? recordTypeRaw : 'all';

      const items = await listDonations(
        {
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          category: typeof req.query.category === 'string' ? req.query.category : undefined,
          location: typeof req.query.location === 'string' ? req.query.location : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          minQuantity: Number.isFinite(minQtyRaw) ? minQtyRaw : undefined,
          donorId: mine && viewer ? viewer.id : undefined,
          recordType,
          limit: Number.isFinite(limitRaw) && (limitRaw ?? 0) > 0 ? Math.min(limitRaw!, 100) : undefined,
        },
        viewer,
      );

      res.json({ donations: items });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to fetch donations.';
      res.status(500).json({ error: msg });
    }
  });

  // Single donation detail
  app.get('/api/donations/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const viewer = req.user
        ? await getOrCreateUser(
            req.user.uid,
            req.user.email ?? '',
            typeof req.user.name === 'string' ? req.user.name : undefined,
          )
        : null;
      const item = await getDonationById(id, viewer);
      if (!item) {
        res.status(404).json({ error: 'Donation not found.' });
        return;
      }
      res.json({ donation: item });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load donation.';
      res.status(500).json({ error: msg });
    }
  });

  // Create donation (donor role)
  app.post('/api/donations', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      if (user.role !== 'donor') {
        res.status(403).json({ error: 'Only Food Donor accounts can post new donations.' });
        return;
      }
      const parsed = donationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: firstZodMessage(parsed.error) });
        return;
      }
      const imageUrl = parsed.data.imageUrl || '';
      if (imageUrl && !isSafeImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid image path.' });
        return;
      }
      const prepared = new Date(parsed.data.preparedAt);
      const deadline = new Date(parsed.data.collectionDeadline);
      if (!Number.isNaN(prepared.getTime()) && !Number.isNaN(deadline.getTime()) && deadline <= prepared) {
        res.status(400).json({ error: 'Collection deadline must be after the preparation time.' });
        return;
      }

      const created = await createDonation(user, { ...parsed.data, imageUrl });
      res.status(201).json({ donation: created });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to create donation.';
      res.status(500).json({ error: msg });
    }
  });

  // Update donation (owner only)
  app.put('/api/donations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const parsed = donationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: firstZodMessage(parsed.error) });
        return;
      }
      const imageUrl = parsed.data.imageUrl || '';
      if (imageUrl && !isSafeImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid image path.' });
        return;
      }
      const prepared = new Date(parsed.data.preparedAt);
      const deadline = new Date(parsed.data.collectionDeadline);
      if (!Number.isNaN(prepared.getTime()) && !Number.isNaN(deadline.getTime()) && deadline <= prepared) {
        res.status(400).json({ error: 'Collection deadline must be after the preparation time.' });
        return;
      }

      const result = await updateDonation(id, user, { ...parsed.data, imageUrl });
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ donation: result.donation });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to update donation.';
      res.status(500).json({ error: msg });
    }
  });

  // Delete donation (owner only)
  app.delete('/api/donations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const result = await deleteDonation(id, user);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to delete donation.';
      res.status(500).json({ error: msg });
    }
  });

  // Direct status advancement by donor or accepted NGO (for NGO self-pickup)
  app.post('/api/donations/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const nextStatus = req.body?.status;
      if (nextStatus !== 'Collected' && nextStatus !== 'Completed') {
        res.status(400).json({ error: 'Status must be Collected or Completed.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const result = await advanceDonationStatusDirectly(id, user, nextStatus);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const donation = await getDonationById(id, user);
      res.json({ donation });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to update status.';
      res.status(500).json({ error: msg });
    }
  });

  // NGO requests a donation
  app.post('/api/donations/:id/request', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      if (user.role !== 'ngo') {
        res.status(403).json({ error: 'Only NGO accounts can request food donations.' });
        return;
      }
      const message = typeof req.body?.message === 'string' ? req.body.message.slice(0, 600) : '';
      const result = await requestDonation(id, user, message);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const donation = await getDonationById(id, user);
      res.status(201).json({ donation });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to submit request.';
      res.status(500).json({ error: msg });
    }
  });

  // NGO's requested / accepted donations
  app.get('/api/requests/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const donationsList = await getNgoRequestsForUser(user);
      res.json({ donations: donationsList });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load your requests.';
      res.status(500).json({ error: msg });
    }
  });

  // Donor accepts/declines a request
  app.post('/api/requests/:id/respond', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }
      const action = req.body?.action;
      if (action !== 'accept' && action !== 'decline') {
        res.status(400).json({ error: 'Action must be accept or decline.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const result = await respondToRequest(id, user, action);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to process request.';
      res.status(500).json({ error: msg });
    }
  });

  // NGO cancels its own pending request
  app.delete('/api/requests/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const result = await cancelRequest(id, user);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to cancel request.';
      res.status(500).json({ error: msg });
    }
  });

  // Volunteer workspace
  app.get('/api/pickups', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const workspace = await getVolunteerWorkspace(user);
      res.json(workspace);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to load pickup tasks.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/pickups', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      if (user.role !== 'volunteer') {
        res.status(403).json({ error: 'Only Volunteer accounts can accept pickup tasks.' });
        return;
      }
      const donationId = Number(req.body?.donationId);
      if (!Number.isSafeInteger(donationId) || donationId <= 0) {
        res.status(400).json({ error: 'Invalid donation ID.' });
        return;
      }
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 500) : '';
      const result = await acceptPickupTask(donationId, user, notes);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to accept pickup.';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/pickups/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(String(req.params.id ?? ''));
      if (!id) {
        res.status(400).json({ error: 'Invalid pickup ID.' });
        return;
      }
      const nextStatus = req.body?.status;
      if (nextStatus !== 'Collected' && nextStatus !== 'Completed') {
        res.status(400).json({ error: 'Status must be Collected or Completed.' });
        return;
      }
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 500) : undefined;
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const result = await updatePickupStatus(id, user, nextStatus, notes);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unable to update pickup.';
      res.status(500).json({ error: msg });
    }
  });

  // ---------------------------------------------------------------------------
  // Gemini AI Routes (Server-side via Interactions API)
  // ---------------------------------------------------------------------------

  // AI Feature 1: Smart Donation Assistant
  app.post('/api/ai/assist-donation', requireAuth, async (req: AuthRequest, res: Response) => {
    const parsed = assistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: firstZodMessage(parsed.error) });
      return;
    }

    try {
      const ai = getGeminiClient();
      const { foodName, roughNotes, quantityServings, quantityUnit, pickupLocation } = parsed.data;
      const prompt = [
        'Draft a clear, practical, trustworthy food donation listing based on these donor inputs.',
        `Food name: ${foodName}`,
        roughNotes ? `Donor notes: ${roughNotes}` : 'Donor notes: none provided.',
        quantityServings ? `Quantity: ${quantityServings} ${quantityUnit ?? 'servings'}` : '',
        pickupLocation ? `Pickup area: ${pickupLocation}` : '',
        `Allowed categories (pick exactly one): ${FOOD_CATEGORIES.join(', ')}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: prompt,
          system_instruction:
            'You are a careful food rescue coordinator helping donors write accurate, factual surplus food listings for NGOs. ' +
            'Never invent allergens as absent unless stated by the donor. Keep the description crisp (2-3 plain sentences, no fluff or exclamation marks). ' +
            'Return strict JSON matching the requested schema.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                suggestedTitle: {
                  type: 'string',
                  description: 'Clean, concise title for the food listing (max 65 chars).',
                },
                description: {
                  type: 'string',
                  description: 'Clear 2-3 sentence factual description covering contents, condition, and serving suitability.',
                },
                category: {
                  type: 'string',
                  enum: [...FOOD_CATEGORIES],
                  description: 'Best matching category from the allowed list.',
                },
                dietaryTags: {
                  type: 'string',
                  description: 'Comma-separated factual labels extracted from donor notes (e.g. Vegetarian, Sealed containers). Never assume unstated allergen claims.',
                },
                storageNotes: {
                  type: 'string',
                  description: 'Short practical food-safety storage guidance for transport and pickup.',
                },
                estimatedShelfLifeHours: {
                  type: 'integer',
                  description: 'Conservative estimated safe pickup window in hours (between 1 and 720).',
                },
                handlingChecklist: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Up to 3 short, actionable checks for the donor before pickup.',
                },
              },
              required: [
                'suggestedTitle',
                'description',
                'category',
                'dietaryTags',
                'storageNotes',
                'estimatedShelfLifeHours',
                'handlingChecklist',
              ],
            },
          },
        }),
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }
      const draft = JSON.parse(raw) as AiDonationDraft;
      if (!FOOD_CATEGORIES.includes(draft.category)) {
        draft.category = 'Prepared Meals';
      }
      draft.handlingChecklist = Array.isArray(draft.handlingChecklist)
        ? draft.handlingChecklist.slice(0, 4).map(String)
        : [];
      draft.estimatedShelfLifeHours = Math.max(
        1,
        Math.min(720, Math.round(Number(draft.estimatedShelfLifeHours) || 6)),
      );

      res.json({ draft });
    } catch (error) {
      console.error('AI assist-donation failed:', error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // AI Feature 2: Intelligent NGO Matching (strictly grounded in real DB NGO profiles)
  app.post('/api/ai/match-ngos', requireAuth, async (req: AuthRequest, res: Response) => {
    const parsed = matchNgosSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: firstZodMessage(parsed.error) });
      return;
    }

    try {
      const viewer = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      let foodName = parsed.data.foodName ?? '';
      let category = parsed.data.category ?? '';
      let quantityServings = parsed.data.quantityServings ?? 0;
      let pickupLocation = parsed.data.pickupLocation ?? '';
      let dietaryTags = parsed.data.dietaryTags ?? '';

      if (parsed.data.donationId) {
        const donation = await getDonationById(parsed.data.donationId, viewer);
        if (!donation) {
          res.status(404).json({ error: 'Donation not found.' });
          return;
        }
        foodName = donation.foodName;
        category = donation.category;
        quantityServings = donation.quantityServings;
        pickupLocation = donation.pickupLocation;
        dietaryTags = donation.dietaryTags;
      }

      if (!foodName || !category || !pickupLocation) {
        res.status(400).json({
          error: 'Provide a food name, category, and pickup location to suggest NGOs.',
        });
        return;
      }

      const registeredNgos = await getAllNgoProfiles();
      if (registeredNgos.length === 0) {
        res.json({
          matches: [],
          note: 'No registered NGO profiles are available yet. Suggestions will appear once NGOs join.',
        });
        return;
      }

      const ngoDirectory = registeredNgos.map((n) => ({
        ngoId: n.id,
        organizationName: n.organizationName,
        serviceAreas: n.serviceAreas,
        preferredCategories: n.preferredCategories,
        capacityServings: n.capacityServings,
        address: n.address,
        description: n.description,
      }));

      const ai = getGeminiClient();
      const prompt = JSON.stringify({
        donation: {
          foodName,
          category,
          quantityServings,
          pickupLocation,
          dietaryTags,
        },
        registeredNgos: ngoDirectory,
      });

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: prompt,
          system_instruction:
            'You are matching a surplus food donation against a fixed directory of real registered NGOs. ' +
            'ONLY select NGOs from the provided registeredNgos array using their exact ngoId. ' +
            'NEVER invent NGOs, addresses, phone numbers, or capabilities, and NEVER claim a match or pickup is confirmed. ' +
            'Return up to 3 most suitable NGOs ranked from best fit to next best, explaining specifically how their stated category preference, service area, and daily serving capacity compare to this donation.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                matches: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      ngoId: { type: 'integer' },
                      fitLevel: {
                        type: 'string',
                        enum: ['Strong fit', 'Good fit', 'Partial fit'],
                      },
                      reason: {
                        type: 'string',
                        description: '1-2 concise sentences citing exact matching category, area proximity/overlap, and capacity.',
                      },
                    },
                    required: ['ngoId', 'fitLevel', 'reason'],
                  },
                },
                note: {
                  type: 'string',
                  description: 'One brief sentence reminding the donor these are unconfirmed suggestions based on stated NGO profiles.',
                },
              },
              required: ['matches', 'note'],
            },
          },
        }),
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const result = JSON.parse(raw) as {
        matches: Array<{ ngoId: number; fitLevel: AiNgoMatch['fitLevel']; reason: string }>;
        note?: string;
      };

      const byId = new Map(registeredNgos.map((n) => [n.id, n]));
      const verifiedMatches: AiNgoMatch[] = [];
      const seen = new Set<number>();

      for (const m of result.matches ?? []) {
        const real = byId.get(Number(m.ngoId));
        if (!real || seen.has(real.id)) continue;
        seen.add(real.id);
        verifiedMatches.push({
          ngoId: real.id,
          organizationName: real.organizationName,
          fitLevel:
            m.fitLevel === 'Strong fit' || m.fitLevel === 'Good fit' || m.fitLevel === 'Partial fit'
              ? m.fitLevel
              : 'Good fit',
          reason: String(m.reason ?? '').trim(),
          serviceAreas: real.serviceAreas,
          preferredCategories: real.preferredCategories,
          capacityServings: real.capacityServings,
          address: real.address,
          isSample: real.isSample,
        });
        if (verifiedMatches.length >= 3) break;
      }

      res.json({
        matches: verifiedMatches,
        note:
          result.note ||
          'Suggestions are based solely on stated NGO profiles and are not confirmed until an NGO requests and you accept.',
      });
    } catch (error) {
      console.error('AI match-ngos failed:', error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // AI Feature 3: AI Impact Summary
  app.post('/api/ai/impact-summary', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const metrics = await getImpactMetricsForScope(user);

      const ai = getGeminiClient();
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: JSON.stringify(metrics),
          system_instruction:
            'You are summarizing food redistribution impact strictly from the provided JSON metrics. ' +
            'Never invent numbers, percentages, or CO2 figures not present in the input. ' +
            'Note clearly when the user has 0 personal records yet and highlight the broader FoodBridge network figures alongside a practical next step for their role. ' +
            'Keep copy calm, plain, concrete, and concise (no exclamation marks or buzzwords).',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                headline: {
                  type: 'string',
                  description: 'Short factual headline (max 80 chars).',
                },
                summary: {
                  type: 'string',
                  description: '2-3 plain sentences summarizing the user and platform records.',
                },
                insights: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '2-3 concise factual observations based directly on the provided counts.',
                },
                nextAction: {
                  type: 'string',
                  description: 'One concrete, helpful next step suited to the user role.',
                },
              },
              required: ['headline', 'summary', 'insights', 'nextAction'],
            },
          },
        }),
      );

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty summary. Please try again.' });
        return;
      }
      const parsed = JSON.parse(raw) as {
        headline: string;
        summary: string;
        insights: string[];
        nextAction: string;
      };

      res.json({
        summary: {
          headline: String(parsed.headline ?? ''),
          summary: String(parsed.summary ?? ''),
          insights: Array.isArray(parsed.insights) ? parsed.insights.slice(0, 3).map(String) : [],
          nextAction: String(parsed.nextAction ?? ''),
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('AI impact-summary failed:', error);
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend serving (Vite dev middleware or built dist/)
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FoodBridge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FoodBridge server:', err);
  process.exit(1);
});
