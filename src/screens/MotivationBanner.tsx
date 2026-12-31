import { useEffect, useState } from 'react';
import { backend } from '../backend/index.ts';
import { captions, captionText, nextMotivation } from '../motivation.ts';
import type { BannerHistory, Caption } from '../motivation.ts';

const volatileHistory = new Map<string, BannerHistory>();
const storageKey = (member: string) => `gymtega-motivation-v1:${member}`;

function historyFor(member: string): BannerHistory {
  const volatile = volatileHistory.get(member);
  if (volatile) return volatile;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(member)) ?? 'null');
    if (Array.isArray(saved?.seen)) {
      return {
        seen: [...new Set<number>(saved.seen.filter((index: unknown) =>
          typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < captions.length))],
        lastCaption: typeof saved.lastCaption === 'number' ? saved.lastCaption : undefined,
        lastImage: typeof saved.lastImage === 'string' ? saved.lastImage : undefined,
      };
    }
  } catch {
    // Rotation still works when the browser blocks storage.
  }
  return { seen: [] };
}

function remember(member: string, history: BannerHistory) {
  try {
    localStorage.setItem(storageKey(member), JSON.stringify(history));
    volatileHistory.delete(member);
  } catch {
    volatileHistory.set(member, history);
  }
}

export function MotivationBanner({ member, displayName }: { member: string; displayName?: string }) {
  const [banner, setBanner] = useState<{ url: string; caption: Caption } | null>(null);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    const load = async () => {
      const images = await backend.motivationImages(member);
      if (!active) return;
      const selection = nextMotivation(images, historyFor(member));
      if (!selection) return;

      const artwork = await backend.motivationImage(member, selection.image);
      if (!active || !artwork?.size) return;
      url = URL.createObjectURL(artwork);
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!active) return;
      remember(member, selection.history);
      setBanner({ url, caption: selection.caption });
    };
    void load().catch(() => {
      if (active && url) URL.revokeObjectURL(url);
    });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [member]);

  if (!banner) return null;
  return (
    <figure className="motivation">
      <img src={banner.url} alt="" width={1672} height={941} onError={() => setBanner(null)} />
      <figcaption>
        <p className="motivation-label">Motivação do treino</p>
        <p>{captionText(banner.caption, displayName)}</p>
        <p className="motivation-parody">Paródia · <cite>{banner.caption[1]}</cite></p>
      </figcaption>
    </figure>
  );
}
