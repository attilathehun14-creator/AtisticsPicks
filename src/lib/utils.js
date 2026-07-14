import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"
 
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function truncateText(text, lines = 2) {
  if (!text) return '';
  
  const lineArray = text.split('\n');
  const truncated = lineArray.slice(0, lines).join('\n');
  
  if (lineArray.length > lines) {
    return truncated;
  }
  
  return text;
}

// Display-only rename: kullanıcıya "Whatsapp Special" hiç görünmesin, ama DB'deki
// gerçek category değeri (admin form / filtreleme / temalar) aynı kalsın.
const CATEGORY_DISPLAY_OVERRIDES = {
  'Whatsapp Special': 'Atilla Özel',
  'Whatsapp Special Roll': 'Atilla Özel Roll',
  'NBA Whatsapp Special': 'NBA Atilla Özel',
};

export function getCategoryDisplayLabel(category) {
  if (!category) return category;
  return CATEGORY_DISPLAY_OVERRIDES[category] || category;
}

// Merged from slugUtils.js — Turkish character-aware slug generator
export function generateSlug(text) {
  if (!text) return '';
  const trMap = {
    'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g',
    'ş': 's', 'Ş': 's', 'ü': 'u', 'Ü': 'u',
    'ı': 'i', 'İ': 'i', 'ö': 'o', 'Ö': 'o',
  };
  return text
    .split('')
    .map(char => trMap[char] || char)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}