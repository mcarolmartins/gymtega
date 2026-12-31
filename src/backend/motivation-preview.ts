export function previewArtwork(first: boolean): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 832;
  canvas.height = 468;
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);

  context.fillStyle = first ? '#212a17' : '#172a2c';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = first ? '#c6f24e' : '#84ddd5';
  context.fillRect(170, 215, 492, 38);
  for (const x of [200, 594]) {
    context.fillRect(x, 121, 38, 226);
    context.fillRect(x - 34, 158, 106, 152);
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp'));
}
