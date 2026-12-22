export interface ImageResizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  maxChars: number;
  preserveTransparency?: boolean;
}

export const IMAGE_UPLOAD_PROFILES: Record<'avatar' | 'cover' | 'logo' | 'card' | 'hero', ImageResizeOptions> = {
  avatar: {
    maxWidth: 400,
    maxHeight: 400,
    quality: 0.8,
    maxChars: 95000,
  },
  logo: {
    maxWidth: 420,
    maxHeight: 160,
    quality: 0.85,
    maxChars: 95000,
    preserveTransparency: true,
  },
  cover: {
    maxWidth: 1200,
    maxHeight: 500,
    quality: 0.72,
    maxChars: 220000,
  },
  card: {
    maxWidth: 800,
    maxHeight: 450,
    quality: 0.74,
    maxChars: 150000,
  },
  hero: {
    maxWidth: 1080,
    maxHeight: 1350,
    quality: 0.78,
    maxChars: 225000,
    preserveTransparency: true,
  },
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('O arquivo enviado não é uma imagem válida.'));
    img.src = src;
  });
}

export async function processImageUpload(
  file: File,
  profile: keyof typeof IMAGE_UPLOAD_PROFILES
): Promise<{ dataUrl: string; approxKb: number }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem (JPG, PNG ou WebP).');
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('A imagem é muito grande. Escolha um arquivo de até 15 MB.');
  }

  const options = IMAGE_UPLOAD_PROFILES[profile];
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  const scale = Math.min(1, options.maxWidth / width, options.maxHeight / height);
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Seu navegador não permitiu processar a imagem.');
  }

  const useWebp = true;
  let mime = options.preserveTransparency && file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  let quality = options.quality;

  if (useWebp && file.type !== 'image/gif') {
    const probe = canvas.toDataURL('image/webp', quality);
    if (probe.startsWith('data:image/webp')) {
      mime = 'image/webp';
    }
  }

  ctx.clearRect(0, 0, width, height);
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#0A0D12';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL(mime, quality);

  // Progressively lower quality/dimensions if needed to stay safely within Firestore doc limits
  let attempts = 0;
  while (dataUrl.length > options.maxChars && attempts < 6) {
    attempts += 1;
    if (quality > 0.45 && mime !== 'image/png') {
      quality = Math.max(0.4, quality - 0.12);
      dataUrl = canvas.toDataURL(mime, quality);
    } else {
      width = Math.max(160, Math.round(width * 0.8));
      height = Math.max(90, Math.round(height * 0.8));
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#0A0D12';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);
      mime = mime === 'image/png' ? 'image/webp' : mime;
      dataUrl = canvas.toDataURL(mime, quality);
      if (!dataUrl.startsWith('data:image/webp') && mime === 'image/webp') {
        mime = 'image/jpeg';
        dataUrl = canvas.toDataURL(mime, quality);
      }
    }
  }

  if (dataUrl.length > options.maxChars) {
    throw new Error('Não foi possível otimizar a imagem o suficiente. Tente outra foto.');
  }

  const approxKb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
  return { dataUrl, approxKb };
}
