import { prisma } from './prisma';
import { DEFAULT_BUSINESS_SETTINGS, DEFAULT_ML_SIZES } from '../data/initialData';
import {
  DEFAULT_WEBSITE_CONFIG,
  OFFICIAL_ZYROG_PRODUCTS,
  OFFICIAL_FRAGRANCE_STOCK_SEEDS,
  OFFICIAL_ML_18_SEED,
} from '../data/officialCatalog';
import { isFirestoreConfigured } from '../server/firebase';

export async function seedDatabaseIfEmpty() {
  try {
    // 1. Ensure default admin & owner accounts exist (only if missing)
    if (isFirestoreConfigured) {
      await seedDefaultAdminIfNoUsers();
    }

    // 2. Ensure business settings record exists (never overwrites existing)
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
      }
    } catch (err: any) {
      console.warn('[Seed Settings Notice]:', err.message);
    }

    // 3. Ensure website_config record exists (never overwrites Admin CMS edits)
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
      }
    } catch (err: any) {
      console.warn('[Seed Website Config Notice]:', err.message);
    }

    // 4. Ensure standard ML decanting sizes + 18ML size exist (never deletes/overwrites existing)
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
        console.log('[Seed]: Added 18 ML decanting size non-destructively.');
      }
    } catch (err: any) {
      console.warn('[Seed ML Sizes Notice]:', err.message);
    }

    // 5. Ensure the 8 Official ZYROG Fragrance oil stock records exist (non-destructive insert only)
    try {
      const existingFrags = (await prisma.fragrance.findMany()) || [];
      const existingFragIds = new Set(existingFrags.map((f: any) => f.id));
      let addedFrags = 0;
      for (const seed of OFFICIAL_FRAGRANCE_STOCK_SEEDS) {
        if (!existingFragIds.has(seed.id)) {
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

    // 6. Ensure the 8 Official ZYROG Storefront products exist (only seeds if missing, never overwrites edits)
    try {
      const existingProducts = (await prisma.storefrontProduct.findMany()) || [];
      if (existingProducts.length === 0) {
        for (const prod of OFFICIAL_ZYROG_PRODUCTS) {
          await prisma.storefrontProduct.create({ data: prod });
        }
        console.log('[Seed]: Seeded 8 official ZYROG perfumes into storefront catalog.');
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

