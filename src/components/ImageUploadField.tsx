import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { processImageUpload } from '../lib/imageUpload';
import type { IMAGE_UPLOAD_PROFILES } from '../lib/imageUpload';

interface ImageUploadFieldProps {
  label: string;
  helper?: string;
  value: string;
  fallbackPreview?: string;
  profile: keyof typeof IMAGE_UPLOAD_PROFILES;
  onChange: (value: string) => void;
  presets?: readonly { label: string; url: string }[];
  aspect?: 'square' | 'wide' | 'logo';
  compact?: boolean;
}

export function ImageUploadField({
  label,
  helper,
  value,
  fallbackPreview,
  profile,
  onChange,
  presets,
  aspect = 'wide',
  compact = false,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [sizeInfo, setSizeInfo] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setProcessing(true);
    try {
      const { dataUrl, approxKb } = await processImageUpload(file, profile);
      onChange(dataUrl);
      setSizeInfo(`${approxKb} KB otimizado`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const previewSizeClass =
    aspect === 'square'
      ? compact
        ? 'w-12 h-12 rounded-lg'
        : 'w-16 h-16 rounded-xl'
      : aspect === 'logo'
      ? 'w-24 h-12 rounded-lg'
      : compact
      ? 'w-20 h-12 rounded-lg'
      : 'w-28 h-16 rounded-lg';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        {sizeInfo && value.startsWith('data:image/') && (
          <span className="text-[11px] text-slate-400 tabular-nums">{sizeInfo}</span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={onInputChange}
        className="hidden"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex items-center gap-3 p-2.5 rounded-xl border border-dashed transition-colors ${
          dragging
            ? 'border-[#FF772E] bg-[#FF772E]/10'
            : 'border-white/15 bg-[#090D19] hover:border-white/25'
        }`}
      >
        <div
          className={`${previewSizeClass} shrink-0 overflow-hidden border border-white/10 bg-white/[0.03] flex items-center justify-center`}
        >
          {value || fallbackPreview ? (
            <img
              src={value || fallbackPreview}
              alt={label}
              referrerPolicy="no-referrer"
              className={`w-full h-full ${aspect === 'logo' ? 'object-contain p-1.5' : 'object-cover'}`}
            />
          ) : (
            <ImageIcon className="w-4 h-4 text-slate-500" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="min-h-[34px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>{processing ? 'Otimizando...' : value || fallbackPreview ? 'Trocar imagem' : 'Enviar imagem'}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setSizeInfo('');
                  setErrorMsg('');
                }}
                aria-label={`Remover ${label}`}
                className="min-h-[34px] px-2.5 py-1.5 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{fallbackPreview ? 'Restaurar padrão' : 'Remover'}</span>
              </button>
            )}
          </div>

          {helper && (
            <p className="text-[11px] text-slate-500 leading-snug">{helper}</p>
          )}
        </div>
      </div>

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 mr-0.5">Prontos:</span>
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onChange(preset.url);
                setSizeInfo('');
                setErrorMsg('');
              }}
              className={`px-2 py-0.5 text-[11px] rounded transition-colors cursor-pointer ${
                value === preset.url
                  ? 'bg-[#FF772E]/20 text-[#FFB486]'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <p className="text-[11px] text-rose-400" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
