// ============================================================================
// In-memory test fixtures for the legacy Express API test double
// ----------------------------------------------------------------------------
// IMPORTANT: nothing here is ever written to the real database. These projects
// exist only inside `TransactionalDatabase` so the automated test suite has
// stable project ids to donate to. The real website reads its projects from
// `donation_projects` in PostgreSQL, and an admin creates them from the panel.
// ============================================================================

import type { ProjectCategory, ProjectStatus } from '../../../../packages/shared/src/types/index';

export interface ProjectFixture {
  id: string;
  name: string;
  slug: string;
  category: ProjectCategory;
  description: string;
  imageUrl: string;
  targetAmountBdt: number;
  status: ProjectStatus;
}

export const TEST_PROJECT_FIXTURES: ProjectFixture[] = [
  {
    id: 'proj_general',
    name: 'সাধারণ সাদাকা',
    slug: 'general-sadaqah',
    category: 'GENERAL_SADAQAH',
    description: 'প্রতিদিনের ছোট ছোট দান, যা প্রয়োজন অনুযায়ী সবচেয়ে জরুরি কল্যাণমূলক কাজে ব্যয় করা হয়।',
    imageUrl: '/assets/banner.jpg',
    targetAmountBdt: 500000,
    status: 'ACTIVE',
  },
  {
    id: 'proj_medical',
    name: 'চিকিৎসা সহায়তা',
    slug: 'medical-aid',
    category: 'MEDICAL',
    description: 'অসচ্ছল রোগীদের ওষুধ, পরীক্ষা ও হাসপাতালে চিকিৎসার খরচ বহন করা হয়।',
    imageUrl: '/assets/banner.jpg',
    targetAmountBdt: 400000,
    status: 'ACTIVE',
  },
  {
    id: 'proj_food',
    name: 'খাদ্য সহায়তা',
    slug: 'food-aid',
    category: 'FOOD',
    description: 'অসচ্ছল পরিবারের জন্য চাল, ডাল, তেলসহ নিত্যপ্রয়োজনীয় খাদ্য সহায়তা।',
    imageUrl: '/assets/banner.jpg',
    targetAmountBdt: 350000,
    status: 'ACTIVE',
  },
  {
    id: 'proj_water',
    name: 'বিশুদ্ধ পানি',
    slug: 'clean-water',
    category: 'CLEAN_WATER',
    description: 'প্রত্যন্ত ও চরাঞ্চলে সুপেয় পানির টিউবওয়েল স্থাপন।',
    imageUrl: '/assets/banner.jpg',
    targetAmountBdt: 300000,
    status: 'ACTIVE',
  },
];
