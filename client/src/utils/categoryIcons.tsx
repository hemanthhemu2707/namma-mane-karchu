import React from 'react';
import {
  ShoppingBag,
  Leaf,
  Milk,
  Home,
  Zap,
  Droplet,
  ShoppingCart,
  Car,
  Package,
  Layers,
  Utensils,
  Receipt,
  Sparkles,
  Wifi,
  Tv,
  Coffee,
  HelpCircle
} from 'lucide-react';

export interface CategoryIconConfig {
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}

export function getCategoryConfig(categoryName?: string, size = 18): CategoryIconConfig {
  const norm = (categoryName || '').toLowerCase().trim();

  if (norm.includes('grocer') || norm.includes('market') || norm.includes('supermarket') || norm.includes('dmart')) {
    return {
      icon: <ShoppingCart size={size} strokeWidth={2} />,
      color: '#059669',
      bgColor: 'rgba(5, 150, 105, 0.12)'
    };
  }

  if (norm.includes('vegit') || norm.includes('veget') || norm.includes('tomato') || norm.includes('onion') || norm.includes('banana') || norm.includes('fruit')) {
    return {
      icon: <Leaf size={size} strokeWidth={2} />,
      color: '#10B981',
      bgColor: 'rgba(16, 185, 129, 0.12)'
    };
  }

  if (norm.includes('milk') || norm.includes('dairy') || norm.includes('curd') || norm.includes('butter') || norm.includes('dosa') || norm.includes('ittu')) {
    return {
      icon: <Utensils size={size} strokeWidth={2} />,
      color: '#3B82F6',
      bgColor: 'rgba(59, 130, 246, 0.12)'
    };
  }

  if (norm.includes('rent') || norm.includes('house') || norm.includes('maintenance')) {
    return {
      icon: <Home size={size} strokeWidth={2} />,
      color: '#7C3AED',
      bgColor: 'rgba(124, 58, 237, 0.12)'
    };
  }

  if (norm.includes('elect') || norm.includes('current') || norm.includes('power') || norm.includes('bescom')) {
    return {
      icon: <Zap size={size} strokeWidth={2} />,
      color: '#F59E0B',
      bgColor: 'rgba(245, 158, 11, 0.12)'
    };
  }

  if (norm.includes('water') || norm.includes('can') || norm.includes('bwssb')) {
    return {
      icon: <Droplet size={size} strokeWidth={2} />,
      color: '#06B6D4',
      bgColor: 'rgba(6, 182, 212, 0.12)'
    };
  }

  if (norm.includes('wifi') || norm.includes('internet') || norm.includes('broadband')) {
    return {
      icon: <Wifi size={size} strokeWidth={2} />,
      color: '#6366F1',
      bgColor: 'rgba(99, 102, 241, 0.12)'
    };
  }

  if (norm.includes('travel') || norm.includes('auto') || norm.includes('cab') || norm.includes('fuel') || norm.includes('petrol')) {
    return {
      icon: <Car size={size} strokeWidth={2} />,
      color: '#EC4899',
      bgColor: 'rgba(236, 72, 153, 0.12)'
    };
  }

  if (norm.includes('snack') || norm.includes('tea') || norm.includes('coffee') || norm.includes('food')) {
    return {
      icon: <Coffee size={size} strokeWidth={2} />,
      color: '#D97706',
      bgColor: 'rgba(217, 119, 6, 0.12)'
    };
  }

  // Default fallback icon
  return {
    icon: <Sparkles size={size} strokeWidth={2} />,
    color: 'var(--primary)',
    bgColor: 'var(--primary-subtle)'
  };
}

export const CategoryIconBadge: React.FC<{
  categoryName?: string;
  size?: number;
  badgeSize?: number;
}> = ({ categoryName, size = 18, badgeSize = 40 }) => {
  const config = getCategoryConfig(categoryName, size);

  return (
    <div
      style={{
        width: badgeSize,
        height: badgeSize,
        borderRadius: 12,
        background: config.bgColor,
        color: config.color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}
    >
      {config.icon}
    </div>
  );
};
