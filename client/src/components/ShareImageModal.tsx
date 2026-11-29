import React, { useState, useEffect } from 'react';
import { BottomSheet } from './BottomSheet';
import { Share2, Download, Copy, Check, MessageCircle, AlertCircle } from 'lucide-react';
import { shareOrDownloadImage } from '../utils/imageCardGenerator';

interface ShareImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  canvas: HTMLCanvasElement | null;
  title?: string;
  subtitle?: string;
  filename?: string;
  shareTitle?: string;
  shareText?: string;
}

export const ShareImageModal: React.FC<ShareImageModalProps> = ({
  isOpen,
  onClose,
  canvas,
  title = 'Share Image Card',
  subtitle = 'Preview and share generated image card',
  filename = 'nmk_card.png',
  shareTitle = 'Namma Mane Karchu Card',
  shareText = 'Here is the payment/settlement details from Namma Mane Karchu.'
}) => {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isSharing, setIsSharing] = useState<boolean>(false);

  useEffect(() => {
    if (canvas) {
      const url = canvas.toDataURL('image/png');
      setImageUrl(url);
    } else {
      setImageUrl('');
    }
  }, [canvas]);

  const handleShare = async () => {
    if (!canvas) return;
    try {
      setIsSharing(true);
      await shareOrDownloadImage(canvas, filename, shareTitle, shareText);
    } catch (err) {
      console.error('Share error:', err);
    } finally {
      setIsSharing(false);
    }
  };

  const handleDownload = () => {
    if (!canvas || !imageUrl) return;
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyImage = async () => {
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && (window as any).ClipboardItem) {
        await navigator.clipboard.write([
          new (window as any).ClipboardItem({ 'image/png': blob })
        ]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        handleDownload();
      }
    } catch (err) {
      console.warn('Clipboard write fallback to download:', err);
      handleDownload();
    }
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', padding: '4px 0' }}>
        {/* Preview of Generated Image Card */}
        {imageUrl ? (
          <div
            style={{
              width: '100%',
              maxHeight: '52vh',
              overflowY: 'auto',
              borderRadius: 16,
              border: '2px solid var(--border-subtle)',
              background: 'var(--bg-app)',
              display: 'flex',
              justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)'
            }}
          >
            <img
              src={imageUrl}
              alt="Generated Card"
              style={{
                width: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
                display: 'block',
                borderRadius: 14
              }}
            />
          </div>
        ) : (
          <div style={{ padding: 40, color: 'var(--text-secondary)' }}>Generating card image...</div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
          {/* Main Action: Share Image Directly to WhatsApp / Apps */}
          <button
            onClick={handleShare}
            disabled={!canvas || isSharing}
            style={{
              width: '100%',
              minHeight: 46,
              background: '#25D366',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 12,
              padding: '0 16px',
              fontSize: 14,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.35)'
            }}
          >
            <MessageCircle size={18} />
            <span>{isSharing ? 'Opening Apps...' : 'Share Image to WhatsApp'}</span>
          </button>

          <div style={{ display: 'flex', gap: 10, width: '100%' }}>
            {/* Download Button */}
            <button
              onClick={handleDownload}
              disabled={!canvas}
              className="btn-secondary"
              style={{
                flex: 1,
                minHeight: 42,
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              <Download size={15} />
              <span>Save Image</span>
            </button>

            {/* Copy Image Button */}
            <button
              onClick={handleCopyImage}
              disabled={!canvas}
              className="btn-secondary"
              style={{
                flex: 1,
                minHeight: 42,
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              {copied ? <Check size={15} color="var(--success)" /> : <Copy size={15} />}
              <span>{copied ? 'Copied Image!' : 'Copy Image'}</span>
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
};
