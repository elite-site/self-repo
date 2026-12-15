import React from 'react';

export interface BrandLogoProps {
  alt?: string;
  size?: number;
  className?: string;
  hideOnError?: boolean;
}

/**
 * Renders the transparent ELITE emblem with automatic light/dark asset pairing
 * so dark ink never vanishes on dark surfaces and no white box sits behind it.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  alt = 'ELITE',
  size = 32,
  className = 'size-8 object-contain',
  hideOnError = false,
}) => {
  const handleError = hideOnError
    ? (e: React.SyntheticEvent<HTMLImageElement>) => {
        (e.target as HTMLElement).style.display = 'none';
      }
    : undefined;

  return (
    <>
      <picture className="flex shrink-0 items-center dark:hidden">
        <source srcSet="/elite-logo.webp" type="image/webp" />
        <img
          src="/elite-logo.png"
          alt={alt}
          width={size}
          height={size}
          decoding="async"
          className={className}
          onError={handleError}
        />
      </picture>
      <picture className="hidden shrink-0 items-center dark:flex">
        <source srcSet="/elite-logo-dark.webp" type="image/webp" />
        <img
          src="/elite-logo-dark.png"
          alt={alt}
          width={size}
          height={size}
          decoding="async"
          className={className}
          onError={handleError}
        />
      </picture>
    </>
  );
};
