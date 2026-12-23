import { useState, useRef, useLayoutEffect } from 'react';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

import styles from './SkeletonImage.module.css';

interface ISkeletonImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  skeletonHeight?: string | number;
  height?: string | number;
  width?: string | number;
  onClick?: () => void;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  style?: React.CSSProperties;
  imgProps?: React.ImgHTMLAttributes<HTMLImageElement>;
  isLoading?: boolean;
}

export const SkeletonImage = ({
  src,
  alt,
  className,
  wrapperClassName,
  skeletonHeight = '100%',
  height,
  width,
  onClick,
  objectFit = 'cover',
  style,
  imgProps,
  isLoading = false,
}: ISkeletonImageProps) => {
  // Addresses, not flags: a new picture starts as not loaded by itself.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [cachedSrc, setCachedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const hasError = failedSrc === src;
  const isLoaded = hasError || loadedSrc === src;
  const isCached = cachedSrc === src;

  useLayoutEffect(() => {
    // A broken picture is complete too, but it has no size.
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      queueMicrotask(() => {
        setLoadedSrc(src);
        setCachedSrc(src);
      });
    }
  }, [src]);

  const handleLoad = () => setLoadedSrc(src);
  const handleError = () => setFailedSrc(src);

  return (
    <div
      className={`${styles.wrapper} ${wrapperClassName || ''}`}
      style={{ height, width }}
    >
      {(isLoading || !isLoaded) && (
        <div className={styles.skeletonWrapper}>
          <Skeleton height={skeletonHeight} className={styles.skeleton} />
        </div>
      )}
      {!hasError ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          className={`${className || ''} ${styles.image} ${
            isLoaded && !isLoading
              ? isCached
                ? styles.imageVisibleCached
                : styles.imageVisible
              : styles.imageHidden
          }`}
          style={{
            ...style,
            objectFit,
            height: height || '100%',
          }}
          onLoad={handleLoad}
          onError={handleError}
          onClick={onClick}
          {...imgProps}
        />
      ) : (
        <div className={styles.errorPlaceholder} role="img" aria-label={alt}>
          <svg
            viewBox="0 0 24 24"
            width="28"
            height="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5L5 20" />
          </svg>
        </div>
      )}
    </div>
  );
};
