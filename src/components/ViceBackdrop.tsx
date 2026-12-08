import React from 'react';
import { motion } from 'framer-motion';

export type BackdropVariant = 'home' | 'login' | 'dashboard' | 'result' | 'admin';

interface ViceBackdropProps {
  intense?: boolean;
  variant?: BackdropVariant;
}

const VARIANT_IMAGES: Record<BackdropVariant, string> = {
  home: '/assets/vice-bg.jpg',
  login: '/assets/vice-bg-login.jpg',
  dashboard: '/assets/vice-bg-dashboard.jpg',
  result: '/assets/vice-bg-result.jpg',
  admin: '/assets/vice-bg-admin.jpg',
};

export const ViceBackdrop: React.FC<ViceBackdropProps> = ({
  intense = false,
  variant = 'home',
}) => {
  const imageUrl = VARIANT_IMAGES[variant];

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#090414]">
      {/* Page-specific GTA 6 Vice City Theme Wallpaper with subtle Ken Burns motion on intense scenes */}
      <motion.div
        initial={intense ? { scale: 1.11 } : { scale: 1.03 }}
        animate={intense ? { scale: 1.03 } : { scale: 1.03 }}
        transition={{ duration: 14, ease: 'easeOut' }}
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('${imageUrl}')`,
          filter: intense
            ? 'saturate(1.18) contrast(1.06) brightness(0.88)'
            : 'saturate(1.08) contrast(1.06) brightness(0.55) blur(2px)',
        }}
      />

      {/* Atmospheric Vice City Sunset & Vignette Gradient for readability */}
      <div
        className="absolute inset-0"
        style={{
          background: intense
            ? 'linear-gradient(180deg, rgba(20,5,36,0.45) 0%, rgba(16,4,30,0.22) 42%, rgba(9,4,20,0.82) 100%)'
            : 'radial-gradient(circle at 50% 35%, rgba(28,8,48,0.48) 0%, rgba(11,4,24,0.8) 70%, rgba(7,3,16,0.92) 100%)',
        }}
      />

      {/* Subtle Neon Scanlines */}
      <div className="absolute inset-0 scanlines opacity-30" />
    </div>
  );
};
