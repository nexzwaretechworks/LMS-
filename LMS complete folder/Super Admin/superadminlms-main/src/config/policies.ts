import type { Policies } from '@/types';

/**
 * Open business decisions. These are starting values only: a Super Admin can change them in
 * Settings > Roles and permissions, and the app reads the saved values, never these constants.
 */
export const DEFAULT_POLICIES: Policies = {
  studentAccountsBy: 'school_admin',
  publishing: 'per_creator',
  creatorLabel: 'Content Creator',
  pricePlaceholder: '[PRICE]',
  defaultSeatLimit: 500,
  defaultValidityMonths: 12,
};

/** A school shows "Expiring" this many days before its plan ends. */
export const SCHOOL_EXPIRING_DAYS = 14;
/** A subscription moves to the Expiring tab this many days before it ends. */
export const SUBSCRIPTION_EXPIRING_DAYS = 30;
/** Seat bars turn red from this share of the limit. */
export const SEAT_WARNING_RATIO = 0.95;

export const ACADEMIC_YEARS = ['2025–26', '2026–27', '2027–28'];
