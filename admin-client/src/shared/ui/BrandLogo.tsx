import React from 'react';

export interface BrandLogoProps {
  alt?: string;
  size?: number;
  className?: string;
}

/**
 * Renders the transparent ELITE emblem with light/dark asset variants and
 * falls back from `/admin/elite-logo*` to `/elite-logo*` when served at root.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  alt = 'ELITE',
  size = 32,
  className = 'w-8 h-8 object-contain',
}) => {
  const handleError = (fallbackPath: string) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const target = e.currentTarget;
    if (!target.src.endsWith(fallbackPath)) {
      target.src = fallbackPath;
    } else {
      target.style.display = 'none';
    }
  };

  return (
    <>
      <picture className="flex items-center justify-center dark:hidden">
        <source srcSet="/admin/elite-logo.webp" type="image/webp" />
        <img
          src="/admin/elite-logo.png"
          alt={alt}
          width={size}
          height={size}
          decoding="async"
          className={className}
          onError={handleError('/elite-logo.png')}
        />
      </picture>
      <picture className="hidden items-center justify-center dark:flex">
        <source srcSet="/admin/elite-logo-dark.webp" type="image/webp" />
        <img
          src="/admin/elite-logo-dark.png"
          alt={alt}
          width={size}
          height={size}
          decoding="async"
          className={className}
          onError={handleError('/elite-logo-dark.png')}
        />
      </picture>
    </>
  );
};
