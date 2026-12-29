import type { GunmetalArmorId, GunmetalGlowId } from './fighterGunmetalCatalog';

export interface GlowPaletteSpec {
  deep: number;
  mid: number;
  hot: number;
  white: number;
  rim: number;
  soft: number;
  bladeEmissive: number;
  bounce: number;
}

export const GLOW_PALETTES: Record<GunmetalGlowId, GlowPaletteSpec> = {
  crimson_amber: {
    deep: 0xb80f05,
    mid: 0xff5a0c,
    hot: 0xffba3b,
    white: 0xfff0c2,
    rim: 0xc81c0a,
    soft: 0xff5a1f,
    bladeEmissive: 0xe63c0d,
    bounce: 0xff4c12,
  },
  plasma_cyan: {
    deep: 0x073b78,
    mid: 0x0ea5e9,
    hot: 0x7dd3fc,
    white: 0xe0f2fe,
    rim: 0x0ea5e9,
    soft: 0x38bdf8,
    bladeEmissive: 0x0284c7,
    bounce: 0x38bdf8,
  },
  solar_gold: {
    deep: 0x92400e,
    mid: 0xf59e0b,
    hot: 0xfde047,
    white: 0xfefce8,
    rim: 0xf59e0b,
    soft: 0xfbbf24,
    bladeEmissive: 0xd97706,
    bounce: 0xfbbf24,
  },
  quantum_violet: {
    deep: 0x4c1d95,
    mid: 0x9333ea,
    hot: 0xd8b4fe,
    white: 0xf5f3ff,
    rim: 0xa855f7,
    soft: 0xc084fc,
    bladeEmissive: 0x7e22ce,
    bounce: 0xa855f7,
  },
  emerald_ion: {
    deep: 0x064e3b,
    mid: 0x10b981,
    hot: 0x6ee7b7,
    white: 0xecfdf5,
    rim: 0x10b981,
    soft: 0x34d399,
    bladeEmissive: 0x059669,
    bounce: 0x34d399,
  },
  stealth_silver: {
    deep: 0x334155,
    mid: 0x94a3b8,
    hot: 0xe2e8f0,
    white: 0xffffff,
    rim: 0xcbd5e1,
    soft: 0xe2e8f0,
    bladeEmissive: 0x94a3b8,
    bounce: 0xcbd5e1,
  },
};

export interface ArmorSpec {
  atlas: 'pbr' | 'photo';
  main: number;
  dark: number;
  bevel: number;
  scorch: number;
  heat: number;
  metal: number;
  rough: number;
  coat: number;
  env: number;
  normalScale: number;
}

export const ARMOR_SPECS: Record<GunmetalArmorId, ArmorSpec> = {
  legendary: {
    atlas: 'pbr',
    main: 0xbac3d0,
    dark: 0x525a68,
    bevel: 0xe6ecf4,
    scorch: 0x3a3233,
    heat: 0x3b3f52,
    metal: 0.90,
    rough: 0.34,
    coat: 0.34,
    env: 1.34,
    normalScale: 1.05,
  },
  photo_extracted: {
    atlas: 'photo',
    main: 0xd2d8e0,
    dark: 0x626b76,
    bevel: 0xc8d0da,
    scorch: 0x453b38,
    heat: 0x404452,
    metal: 0.78,
    rough: 0.44,
    coat: 0.14,
    env: 1.02,
    normalScale: 0.90,
  },
  obsidian_stealth: {
    atlas: 'photo',
    main: 0x3b424c,
    dark: 0x1c2128,
    bevel: 0x646e7c,
    scorch: 0x181a1f,
    heat: 0x262d3a,
    metal: 0.64,
    rough: 0.56,
    coat: 0.12,
    env: 0.78,
    normalScale: 0.85,
  },
  arctic_titanium: {
    atlas: 'pbr',
    main: 0xdce4ec,
    dark: 0x7b8998,
    bevel: 0xf4f8fc,
    scorch: 0x545d68,
    heat: 0x5a6e82,
    metal: 0.88,
    rough: 0.28,
    coat: 0.48,
    env: 1.38,
    normalScale: 0.82,
  },
  vanguard_bronze: {
    atlas: 'pbr',
    main: 0xb0987e,
    dark: 0x54483d,
    bevel: 0xdcc2a0,
    scorch: 0x3c2e26,
    heat: 0x5c4230,
    metal: 0.86,
    rough: 0.34,
    coat: 0.36,
    env: 1.24,
    normalScale: 0.96,
  },
  crimson_carbon: {
    atlas: 'photo',
    main: 0x1c1d22,
    dark: 0x111216,
    bevel: 0x7f1d1d,
    scorch: 0x140e10,
    heat: 0x5c1a25,
    metal: 0.64,
    rough: 0.56,
    coat: 0.12,
    env: 0.78,
    normalScale: 0.85,
  },
};
