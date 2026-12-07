import { Download, FileText, X } from 'lucide-react';
import { useEffect } from 'react';
import type { LoadedAttachment } from '../lib/files';

interface AttachmentModalProps {
  attachment: LoadedAttachment | null;
  onClose: () => void;
}

export function AttachmentModal({ attachment, onClose }: AttachmentModalProps) {
  useEffect(() => {
    return () => {
      if (attachment?.blobUrl) {
        URL.revokeObjectURL(attachment.blobUrl);
      }
    };
  }, [attachment]);

  if (!attachment) return null;

  const isImage = attachment.mimeType.startsWith('image/');
  const isPdf = attachment.mimeType === 'application/pdf';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label="Supporting Document Preview"
    >
      <div className="bg-[#1E293B] border border-slate-700 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-700 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
            <h2 className="font-display font-semibold text-sm text-white truncate">
              {attachment.filename}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={attachment.blobUrl}
              download={attachment.filename}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#6366F1] hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#0F172A] overflow-auto p-4 flex items-center justify-center min-h-[360px]">
          {isImage ? (
            <img
              src={attachment.blobUrl}
              alt={attachment.filename}
              className="max-w-full max-h-[70vh] object-contain rounded border border-slate-700 bg-slate-900"
            />
          ) : isPdf ? (
            <iframe
              src={attachment.blobUrl}
              title={attachment.filename}
              className="w-full h-[68vh] rounded border border-slate-700 bg-white"
            />
          ) : (
            <div className="text-center p-8 bg-[#1E293B] border border-slate-700 rounded-lg">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-white">{attachment.filename}</p>
              <p className="text-xs text-slate-400 mt-1">
                Preview unavailable for this format. Use Download above to save the file.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
