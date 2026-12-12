import type { IconName } from '../components/Icon';
import type { TransactionType } from '../storage/types';

export interface CategoryVisual {
  icon: IconName;
  lightFg: string;
  lightBg: string;
  darkFg: string;
  darkBg: string;
}

/**
 * Harmonious, desaturated editorial category palette (terracotta, moss, ochre,
 * slate, plum, and warm stone) so lists feel curated rather than neon.
 */
const RULES: ReadonlyArray<{ match: RegExp; visual: CategoryVisual }> = [
  {
    match: /food|dining|restaurant|lunch|dinner|eat|swiggy|zomato/i,
    visual: { icon: 'restaurant', lightFg: '#8F5022', lightBg: '#F4ECE4', darkFg: '#D6A47C', darkBg: '#241D17' },
  },
  {
    match: /coffee|cafe|tea|snack/i,
    visual: { icon: 'local_cafe', lightFg: '#7D4E32', lightBg: '#F2EBE6', darkFg: '#CCA286', darkBg: '#231D19' },
  },
  {
    match: /grocer|supermarket|mart|blinkit|zepto|veg/i,
    visual: { icon: 'shopping_basket', lightFg: '#2F6651', lightBg: '#E9F2EE', darkFg: '#7FB89F', darkBg: '#17231E' },
  },
  {
    match: /shop|cloth|fashion|amazon|flipkart|mall/i,
    visual: { icon: 'shopping_bag', lightFg: '#5E4B73', lightBg: '#F0ECF5', darkFg: '#B4A2CC', darkBg: '#201C26' },
  },
  {
    match: /fuel|petrol|diesel|gas|car|auto|cab|uber|ola|transport|commute|transit|metro/i,
    visual: { icon: 'local_gas_station', lightFg: '#2F5C73', lightBg: '#EAF0F4', darkFg: '#86B3C9', darkBg: '#172026' },
  },
  {
    match: /travel|flight|trip|vacation|hotel/i,
    visual: { icon: 'flight_takeoff', lightFg: '#2F5C73', lightBg: '#EAF0F4', darkFg: '#86B3C9', darkBg: '#172026' },
  },
  {
    match: /rent|housing|home|house|mortgage|maintenance/i,
    visual: { icon: 'home', lightFg: '#49516E', lightBg: '#ECEEF3', darkFg: '#9EA7C7', darkBg: '#1C1E26' },
  },
  {
    match: /bill|utilit|electric|water|internet|wifi|phone|mobile|broadband|recharge/i,
    visual: { icon: 'bolt', lightFg: '#8A601E', lightBg: '#F4EFE4', darkFg: '#D6B472', darkBg: '#242016' },
  },
  {
    match: /entertain|movie|netflix|spotify|music|game|subscrip/i,
    visual: { icon: 'movie', lightFg: '#7A4256', lightBg: '#F3EAEF', darkFg: '#C993A6', darkBg: '#241A1F' },
  },
  {
    match: /health|med|doctor|pharma|hospital|gym|fitness/i,
    visual: { icon: 'verified_user', lightFg: '#8C3F3B', lightBg: '#F5EAE9', darkFg: '#D4908C', darkBg: '#261A19' },
  },
  {
    match: /invest|stock|sip|mutual|equity|fd|saving/i,
    visual: { icon: 'show_chart', lightFg: '#147249', lightBg: '#E7F4EE', darkFg: '#52C98A', darkBg: '#12241B' },
  },
  {
    match: /salary|wage|freelance|client|bonus|dividend|refund|income/i,
    visual: { icon: 'payments', lightFg: '#147249', lightBg: '#E7F4EE', darkFg: '#52C98A', darkBg: '#12241B' },
  },
];

const FALLBACK_EXPENSE: CategoryVisual = {
  icon: 'receipt_long',
  lightFg: '#52524E',
  lightBg: '#ECECE8',
  darkFg: '#B0B0B8',
  darkBg: '#1E1E21',
};

const FALLBACK_INCOME: CategoryVisual = {
  icon: 'arrow_downward',
  lightFg: '#147249',
  lightBg: '#E7F4EE',
  darkFg: '#52C98A',
  darkBg: '#12241B',
};

export function getCategoryVisual(
  name: string | undefined,
  type: TransactionType = 'expense',
  isDark = false
): { icon: IconName; fg: string; bg: string } {
  const matched = name ? RULES.find((rule) => rule.match.test(name))?.visual : undefined;
  const visual = matched ?? (type === 'income' ? FALLBACK_INCOME : FALLBACK_EXPENSE);
  return {
    icon: visual.icon,
    fg: isDark ? visual.darkFg : visual.lightFg,
    bg: isDark ? visual.darkBg : visual.lightBg,
  };
}
