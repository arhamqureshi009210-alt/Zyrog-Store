import { prisma } from './prisma';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_LIQUID_STOCK,
  DEFAULT_ML_MIX_FORMULAS,
  DEFAULT_ML_SIZES,
} from '../data/initialData';
import {
  DEFAULT_WEBSITE_CONFIG,
  OFFICIAL_ZYROG_PRODUCTS,
  OFFICIAL_FRAGRANCE_STOCK_SEEDS,
  OFFICIAL_ML_18_SEED,
} from '../data/officialCatalog';
import { isFirestoreConfigured } from '../server/firebase';

let seedRunPromise: Promise<void> | null = null;
let lastSeedAttemptAuthenticated = false;

export async function seedDatabaseIfEmpty(forceRetry = false) {
  if (seedRunPromise && (!forceRetry || lastSeedAttemptAuthenticated)) {
    return seedRunPromise;
  }
  const { getActiveFirebaseToken, isAdminSdkActive } = await import('../server/firebase');
  lastSeedAttemptAuthenticated = Boolean(isAdminSdkActive || getActiveFirebaseToken());
  seedRunPromise = runSeedInternal();
  return seedRunPromise;
}

async function runSeedInternal() {
  try {
    // 1. Ensure default admin & owner accounts exist (only if missing)
    if (isFirestoreConfigured) {
      await seedDefaultAdminIfNoUsers();
    }

    // 2. Ensure business settings record exists & migrate legacy placeholder email only if untouched
    try {
      const existingSettings = await prisma.setting.findUnique({
        where: { key: 'business_settings' },
      });
      if (!existingSettings) {
        await prisma.setting.upsert({
          where: { key: 'business_settings' },
          update: {},
          create: {
            key: 'business_settings',
            value: JSON.stringify(DEFAULT_BUSINESS_SETTINGS),
          },
        });
      } else if (existingSettings.value) {
        try {
          const parsed = JSON.parse(existingSettings.value);
          if (parsed?.email === 'info@zyrogfragrance.com') {
            parsed.email = 'zyrog.fragrance@gmail.com';
            await prisma.setting.upsert({
              where: { key: 'business_settings' },
              update: { value: JSON.stringify(parsed) },
              create: { key: 'business_settings', value: JSON.stringify(parsed) },
            });
          }
        } catch {}
      }
    } catch (err: any) {
      console.warn('[Seed Settings Notice]:', err.message);
    }

    // 3. Ensure website_config record exists & migrate legacy placeholder email only if untouched
    try {
      const existingWeb = await prisma.setting.findUnique({
        where: { key: 'website_config' },
      });
      if (!existingWeb) {
        await prisma.setting.upsert({
          where: { key: 'website_config' },
          update: {},
          create: {
            key: 'website_config',
            value: JSON.stringify(DEFAULT_WEBSITE_CONFIG),
          },
        });
        console.log('[Seed]: Initialized luxury storefront website configuration.');
      } else if (existingWeb.value) {
        try {
          const parsed = JSON.parse(existingWeb.value);
          if (parsed?.contactEmail === 'info@zyrogfragrance.com') {
            parsed.contactEmail = 'zyrog.fragrance@gmail.com';
            await prisma.setting.upsert({
              where: { key: 'website_config' },
              update: { value: JSON.stringify(parsed) },
              create: { key: 'website_config', value: JSON.stringify(parsed) },
            });
          }
        } catch {}
      }
    } catch (err: any) {
      console.warn('[Seed Website Config Notice]:', err.message);
    }

    // 3b. Ensure base liquid stock & ML mixing formulas exist
    try {
      const [existingLiquid, existingFormulas] = await Promise.all([
        prisma.setting.findUnique({ where: { key: 'liquid_stock' } }),
        prisma.setting.findUnique({ where: { key: 'ml_mix_formulas' } }),
      ]);
      if (!existingLiquid) {
        await prisma.setting.upsert({
          where: { key: 'liquid_stock' },
          update: {},
          create: {
            key: 'liquid_stock',
            value: JSON.stringify({ ...DEFAULT_LIQUID_STOCK, updatedAt: new Date().toISOString() }),
          },
        });
      }
      if (!existingFormulas) {
        await prisma.setting.upsert({
          where: { key: 'ml_mix_formulas' },
          update: {},
          create: {
            key: 'ml_mix_formulas',
            value: JSON.stringify(DEFAULT_ML_MIX_FORMULAS),
          },
        });
      }
    } catch (err: any) {
      console.warn('[Seed Liquid/Formulas Notice]:', err.message);
    }

    // 4. Ensure standard ML decanting sizes + 18ML size exist
    try {
      const existingSizes = (await prisma.mlSize.findMany()) || [];
      if (existingSizes.length === 0) {
        await prisma.mlSize.create({ data: OFFICIAL_ML_18_SEED });
        for (const size of DEFAULT_ML_SIZES) {
          await prisma.mlSize.create({
            data: {
              id: size.id,
              ml: size.ml,
              label: size.label,
              isActive: size.isActive,
              sortOrder: size.sortOrder,
            },
          });
        }
      } else if (!existingSizes.some((s: any) => Number(s.ml) === 18)) {
        await prisma.mlSize.create({ data: OFFICIAL_ML_18_SEED });
      }
    } catch (err: any) {
      console.warn('[Seed ML Sizes Notice]:', err.message);
    }

    // 5. Seed official fragrances only if not previously deleted by Admin
    try {
      const deletedSetting = await prisma.setting.findUnique({
        where: { key: 'deleted_seed_fragrance_ids' },
      });
      let deletedSeedIds = new Set<string>();
      if (deletedSetting?.value) {
        try {
          deletedSeedIds = new Set(JSON.parse(deletedSetting.value));
        } catch {}
      }

      const existingFrags = (await prisma.fragrance.findMany()) || [];
      const existingFragIds = new Set(existingFrags.map((f: any) => f.id));
      let addedFrags = 0;
      for (const seed of OFFICIAL_FRAGRANCE_STOCK_SEEDS) {
        if (!existingFragIds.has(seed.id) && !deletedSeedIds.has(seed.id)) {
          await prisma.fragrance.create({ data: seed });
          addedFrags++;
        }
      }
      if (addedFrags > 0) {
        console.log(`[Seed]: Added ${addedFrags} official ZYROG fragrance oil records safely.`);
      }
    } catch (err: any) {
      console.warn('[Seed Official Fragrances Notice]:', err.message);
    }

    // 6. Seed official storefront products ONCE only (respects Admin deletions & edits)
    try {
      const seededFlag = await prisma.setting.findUnique({
        where: { key: 'official_storefront_seeded' },
      });
      const existingProducts = (await prisma.storefrontProduct.findMany()) || [];
      if (existingProducts.length === 0 && seededFlag?.value !== 'true') {
        for (const prod of OFFICIAL_ZYROG_PRODUCTS) {
          await prisma.storefrontProduct.create({ data: prod });
        }
        await prisma.setting.upsert({
          where: { key: 'official_storefront_seeded' },
          update: { value: 'true' },
          create: { key: 'official_storefront_seeded', value: 'true' },
        });
        console.log('[Seed]: Seeded 8 official ZYROG perfumes into storefront catalog.');
      } else if (existingProducts.length > 0 && seededFlag?.value !== 'true') {
        await prisma.setting.upsert({
          where: { key: 'official_storefront_seeded' },
          update: { value: 'true' },
          create: { key: 'official_storefront_seeded', value: 'true' },
        });
      }
    } catch (err: any) {
      console.warn('[Seed Storefront Products Notice]:', err.message);
    }
  } catch (err: any) {
    console.error('[Seed Error]:', err.message);
  }
}

export async function seedDefaultAdminIfNoUsers() {
  try {
    const existingOwner = await prisma.user.findFirst({
      where: { email: 'arhamqureshi009210@gmail.com' },
    });

    if (existingOwner) {
      return;
    }

    await prisma.user.create({
      data: {
        id: 'usr-owner-1',
        fullName: 'Arham Qureshi',
        email: 'arhamqureshi009210@gmail.com',
        username: 'arhamqureshi',
        passwordHash: '$2b$12$jeD6Z4R/IZoTq3NsYWSTQ.NzthyS9DgYUoZVFIkCM1kRr0K6SzzDq',
        role: 'ADMIN',
        isActive: true,
        mustChangePassword: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error('[Auth Init Error]:', err.message);
  }
}

