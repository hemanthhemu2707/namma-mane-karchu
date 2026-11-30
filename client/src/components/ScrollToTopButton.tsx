import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

export const ScrollToTopButton: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 280) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  if (!isVisible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Move to top"
      style={{
        position: 'fixed',
        bottom: 88,
        right: 18,
        width: 44,
        height: 44,
        borderRadius: '50%',
        background: 'var(--primary)',
        color: '#FFFFFF',
        border: '2px solid rgba(255, 255, 255, 0.25)',
        boxShadow: '0 6px 20px rgba(95, 37, 159, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        zIndex: 99,
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        backdropFilter: 'blur(8px)',
        animation: 'overlayFadeIn 0.25s ease-out'
      }}
    >
      <ArrowUp size={20} strokeWidth={2.6} />
    </button>
  );
};
