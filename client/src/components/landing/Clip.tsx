import { useEffect, useRef, useState } from 'react';

import { isDataPrecious } from '@/common/utils/connection.util';

import styles from './Clip.module.css';

interface ClipProps {
  webm: string;
  mp4: string;
}

const canPlay = () =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !isDataPrecious();

/** A short scene over its own first frame. It plays only while it is seen. */
export const Clip = ({ webm, mp4 }: ClipProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isWanted] = useState(canPlay);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        // Refused in the power saving mode: the first frame stays.
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  if (!isWanted) return null;

  return (
    <video
      ref={videoRef}
      className={`${styles.clip} ${isPlaying ? styles.playing : ''}`}
      muted
      loop
      playsInline
      disablePictureInPicture
      preload="none"
      tabIndex={-1}
      aria-hidden="true"
      onPlaying={() => setIsPlaying(true)}
    >
      <source src={webm} type='video/webm; codecs="av01.0.05M.08"' />
      <source src={mp4} type="video/mp4" />
    </video>
  );
};
