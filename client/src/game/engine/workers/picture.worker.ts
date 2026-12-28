export interface IPictureRequest {
  id: number;
  url: string;
  width: number;
  height: number;
}

export interface IPictureAnswer {
  id: number;
  bitmap?: ImageBitmap;
  error?: string;
}

/** A lake picture takes a phone a quarter of a second to unpack: not here. */
self.onmessage = async ({ data }: MessageEvent<IPictureRequest>) => {
  const { id, url, width, height } = data;
  const answer = (message: IPictureAnswer, transfer: Transferable[] = []) =>
    self.postMessage(message, { transfer });
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status}`);
    const bitmap = await createImageBitmap(await response.blob(), {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: 'high',
    });
    answer({ id, bitmap }, [bitmap]);
  } catch (error) {
    answer({ id, error: String(error) });
  }
};
