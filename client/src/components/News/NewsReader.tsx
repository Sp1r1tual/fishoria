import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';

import type { INews } from '@/services/news.service';

import { Modal } from '../UI/modals/Modal/Modal';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';

import { formatDate } from '@/common/utils/date.util';

import styles from './NewsReader.module.css';

interface INewsReaderProps {
  item: INews | undefined;
  onClose: () => void;
}

/** The whole text of the news in a window. */
export function NewsReader({ item, onClose }: INewsReaderProps) {
  const { t, i18n } = useTranslation();

  if (!item) return null;

  const renderPicture = (src: string, alt: string) => (
    <a href={src} target="_blank" rel="noreferrer" title={t('news.openImage')}>
      <SkeletonImage
        src={src}
        alt={alt}
        height="auto"
        width="100%"
        objectFit="contain"
        wrapperClassName={styles.picture}
      />
    </a>
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={item.title}
      maxWidth="780px"
      showCloseButton
    >
      <article className={styles.reader}>
        {item.imageUrl && renderPicture(item.imageUrl, item.title)}
        <p className={styles.date}>
          {formatDate(item.createdAt, 'date', i18n.language)}
        </p>
        <div className={styles.markdown}>
          <ReactMarkdown
            components={{
              // A picture is a block here, and a <p> cannot hold blocks.
              p: ({ node, children }) =>
                node?.children.some(
                  (child) =>
                    child.type === 'element' && child.tagName === 'img',
                ) ? (
                  <div>{children}</div>
                ) : (
                  <p>{children}</p>
                ),
              img: ({ src, alt }) =>
                renderPicture(src || '', alt || t('news.openImage')),
            }}
          >
            {item.content}
          </ReactMarkdown>
        </div>
      </article>
    </Modal>
  );
}
