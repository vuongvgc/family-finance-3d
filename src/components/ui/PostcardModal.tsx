import { Download, Share2, X } from 'lucide-react';

interface PostcardModalProps {
  dataUrl: string | null;
  blob: Blob | null;
  fileName: string;
  onClose: () => void;
}

export function PostcardModal({ dataUrl, blob, fileName, onClose }: PostcardModalProps) {
  if (!dataUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    a.click();
  };

  const handleShare = async () => {
    try {
      if (blob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Bưu thiếp Đảo Chi Tiêu Gia Đình 3D',
            text: 'Khoe hòn đảo tiết kiệm của nhà mình nè! 🏡🐷',
            files: [file],
          });
          return;
        }
      }
    } catch {
      // Fallback to download if share canceled or unsupported
    }
    handleDownload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100">
          <div className="text-sm font-extrabold text-slate-900">📸 Bưu Thiếp Đảo Gia Đình</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bưu thiếp"
            className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 bg-slate-50 flex-1 overflow-y-auto flex items-center justify-center">
          <img
            src={dataUrl}
            alt="Bưu thiếp Đảo Gia Đình 3D"
            className="w-full rounded-2xl shadow-md object-contain max-h-[62dvh]"
          />
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Lưu ảnh PNG
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Share2 className="w-4 h-4" /> Gửi Zalo / Chia sẻ
          </button>
        </div>
      </div>
    </div>
  );
}
