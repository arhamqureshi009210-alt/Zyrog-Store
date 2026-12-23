import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { DEFAULT_BUSINESS_SETTINGS, DEFAULT_ML_SIZES } from '../../data/initialData';
import { DEFAULT_WEBSITE_CONFIG } from '../../data/officialCatalog';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';
import { realtimeHub } from '../realtimeHub';

export const settingsRouter = Router();

// GET /api/settings - Public or authenticated
settingsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const [settingsRecord, mlSizes] = await Promise.all([
      prisma.setting.findUnique({ where: { key: 'business_settings' } }),
      prisma.mlSize.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);

    let businessSettings = DEFAULT_BUSINESS_SETTINGS;
    if (settingsRecord) {
      try {
        businessSettings = JSON.parse(settingsRecord.value);
      } catch {}
    }

    const formattedSizes = mlSizes.map((s) => ({
      ...s,
      ml: Number(s.ml),
    }));

    res.json({
      success: true,
      data: {
        businessSettings,
        mlSizes: formattedSizes.length > 0 ? formattedSizes : DEFAULT_ML_SIZES,
      },
    });
  } catch (error: any) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch settings' });
  }
});

// PUT / PATCH /api/settings - Strictly ADMIN ONLY
settingsRouter.patch('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const updateData = req.body;

    const existing = await prisma.setting.findUnique({ where: { key: 'business_settings' } });
    let current = DEFAULT_BUSINESS_SETTINGS;
    if (existing) {
      try {
        current = JSON.parse(existing.value);
      } catch {}
    }

    const merged = { ...current, ...updateData };

    await prisma.setting.upsert({
      where: { key: 'business_settings' },
      update: { value: JSON.stringify(merged) },
      create: { key: 'business_settings', value: JSON.stringify(merged) },
    });

    // Sync contact fields back to website_config and broadcast live update
    if (updateData?.phone !== undefined || updateData?.email !== undefined || updateData?.address !== undefined) {
      try {
        const webRec = await prisma.setting.findUnique({ where: { key: 'website_config' } });
        const webCurrent = webRec?.value
          ? { ...DEFAULT_WEBSITE_CONFIG, ...JSON.parse(webRec.value) }
          : { ...DEFAULT_WEBSITE_CONFIG };
        const webUpdated = {
          ...webCurrent,
          ...(updateData.phone !== undefined ? { contactPhone: merged.phone } : {}),
          ...(updateData.email !== undefined ? { contactEmail: merged.email } : {}),
          ...(updateData.address !== undefined ? { contactAddress: merged.address } : {}),
          updatedAt: new Date().toISOString(),
        };
        await prisma.setting.upsert({
          where: { key: 'website_config' },
          update: { value: JSON.stringify(webUpdated) },
          create: { key: 'website_config', value: JSON.stringify(webUpdated) },
        });
        realtimeHub.broadcastPublic('website:updated', { config: webUpdated });
      } catch {}
    }

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.username || 'admin',
      action: 'SETTINGS_UPDATE',
      entity: 'SETTINGS',
      previousValue: current,
      newValue: merged,
      notes: 'Business and tax settings updated by Admin.',
      ipAddress: req.ip,
    });

    res.json({ success: true, data: merged });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    res.status(500).json({ success: false, message: 'Failed to update settings' });
  }
});

// POST /api/settings/ml-sizes - ADMIN ONLY
settingsRouter.post('/ml-sizes', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { ml, label, isActive = true } = req.body;
    if (!ml) {
      return res.status(400).json({ success: false, message: 'ml value is required' });
    }

    const mlNum = Number(ml);
    const count = await prisma.mlSize.count();

    const created = await prisma.mlSize.create({
      data: {
        ml: mlNum,
        label: label?.trim() || `${mlNum} ML`,
        isActive: Boolean(isActive),
        sortOrder: count + 1,
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.username || 'admin',
      action: 'ML_SIZE_CREATED',
      entity: 'SETTINGS',
      entityId: created.id,
      newValue: { ml: mlNum, label: created.label },
      notes: `New ML size ${mlNum} ML created.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        ml: Number(created.ml),
      },
    });
  } catch (error: any) {
    console.error('Error adding ML size:', error);
    res.status(500).json({ success: false, message: 'Failed to add ML size' });
  }
});

// PATCH /api/settings/ml-sizes/:id - ADMIN ONLY
settingsRouter.patch('/ml-sizes/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { ml, label, isActive, sortOrder } = req.body;

    const updated = await prisma.mlSize.update({
      where: { id },
      data: {
        ...(ml !== undefined && { ml: Number(ml) }),
        ...(label !== undefined && { label: label.trim() }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
      },
    });

    res.json({
      success: true,
      data: {
        ...updated,
        ml: Number(updated.ml),
      },
    });
  } catch (error: any) {
    console.error('Error updating ML size:', error);
    res.status(500).json({ success: false, message: 'Failed to update ML size' });
  }
});
