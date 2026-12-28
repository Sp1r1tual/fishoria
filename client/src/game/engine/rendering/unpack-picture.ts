import type {
  IPictureAnswer,
  IPictureRequest,
} from '../workers/picture.worker';
import PictureWorker from '../workers/picture.worker?worker';

type AnswerHandlerType = (answer: IPictureAnswer) => void;

const waiting = new Map<number, AnswerHandlerType>();
let worker: Worker | null = null;
let lastId = 0;

function getWorker(): Worker {
  if (worker) return worker;
  worker = new PictureWorker();
  worker.onmessage = ({ data }: MessageEvent<IPictureAnswer>) => {
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
  };
  // It has not even started: nobody else will answer.
  worker.onerror = () => {
    for (const [id, answer] of waiting) answer({ id, error: 'no worker' });
    waiting.clear();
    worker = null;
  };
  return worker;
}

/** Loads a picture and makes it that big, without stopping the game. */
export const unpackPicture = (
  url: string,
  { width, height }: { width: number; height: number },
): Promise<ImageBitmap> =>
  new Promise((resolve, reject) => {
    const id = ++lastId;
    const request: IPictureRequest = {
      id,
      url: new URL(url, window.location.href).href,
      width,
      height,
    };
    getWorker().postMessage(request);
    waiting.set(id, ({ bitmap, error }) =>
      bitmap ? resolve(bitmap) : reject(new Error(error)),
    );
  });
