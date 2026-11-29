import React, { useRef, useState } from 'react';
import { BottomSheet } from './BottomSheet';
import { Download, Share2, CheckCircle2, Image as ImageIcon, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';

interface ReceiptShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  expense: any;
  familyName?: string;
}

export const ReceiptShareModal: React.FC<ReceiptShareModalProps> = ({
  isOpen,
  onClose,
  expense,
  familyName
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!expense) return null;

  const generateCanvasBlob = async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    const canvas = await html2canvas(cardRef.current, {
      scale: 3, // Retina 3x high-DPI quality
      useCORS: true,
      backgroundColor: '#F7F8FA',
      logging: false
    });
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadImage = async () => {
    try {
      setIsProcessing(true);
      setStatusMessage('Generating high-res image...');
      const blob = await generateCanvasBlob();
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `NMK_Receipt_${expense.id}_${expense.name.replace(/[^a-zA-Z0-9]/g, '_')}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMessage('Receipt image downloaded successfully!');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      console.error('Download image error:', err);
      setStatusMessage('Failed to generate image. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleShareImage = async () => {
    try {
      setIsProcessing(true);
      setStatusMessage('Preparing receipt image for sharing...');
      const blob = await generateCanvasBlob();
      if (!blob) return;

      const filename = `NMK_Receipt_${expense.id}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      // Mobile native share sheet with file support (WhatsApp, AirDrop, Telegram, etc.)
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `NMK Receipt - ${expense.name}`,
          text: `Expense Receipt for "${expense.name}" (₹${parseFloat(expense.price).toFixed(2)}) • Namma Mane Karchu`
        });
        setStatusMessage('Receipt image shared successfully!');
        setTimeout(() => setStatusMessage(null), 3000);
      } else {
        // Fallback for desktop / unsupported browsers:
        // Trigger image file download and inform user
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        setStatusMessage('Image downloaded! You can now send this image directly on WhatsApp.');
        
        // Open WhatsApp Web with contextual text
        setTimeout(() => {
          const text = `Attached Receipt Image for ${expense.name} (₹${parseFloat(expense.price).toFixed(2)}) from Namma Mane Karchu.`;
          window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
        }, 1200);
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Share image error:', err);
        setStatusMessage('Could not share image. Please use Download Image instead.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Expense Receipt"
      subtitle="Export & share as high-resolution image"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {statusMessage && (
          <div
            style={{
              background: 'var(--primary-subtle)',
              color: 'var(--primary)',
              padding: '10px 14px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <CheckCircle2 size={16} />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Infographic Printable Card Preview */}
        <div
          ref={cardRef}
          style={{
            background: '#FFFFFF',
            borderRadius: 20,
            overflow: 'hidden',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 8px 30px rgba(95, 37, 159, 0.08)'
          }}
        >
          {/* Top Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #4A1B80 0%, #5F259F 100%)',
              color: '#FFFFFF',
              padding: '20px',
              textAlign: 'center'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 4 }}>
              <div
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 6,
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 800
                }}
              >
                ₹
              </div>
              <span style={{ fontSize: 11, letterSpacing: '1px', opacity: 0.9, textTransform: 'uppercase', fontWeight: 700 }}>
                {familyName || 'Household Expense'}
              </span>
            </div>
            <h3 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.3px', margin: 0 }}>
              Namma Mane Karchu
            </h3>
            <span style={{ fontSize: 11, opacity: 0.8, letterSpacing: '0.5px' }}>
              DIGITAL EXPENSE RECEIPT #{expense.id}
            </span>
          </div>

          {/* Details Body */}
          <div style={{ padding: '20px' }}>
            {/* Amount */}
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                Total Amount Paid
              </span>
              <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.5px', marginTop: 2 }}>
                ₹{parseFloat(expense.price).toFixed(2)}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
                {expense.name}
              </div>
            </div>

            {/* Meta Table */}
            <div style={{ background: '#F8F9FB', padding: 14, borderRadius: 14, fontSize: 13, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Paid By</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{expense.userName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Category</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{expense.categoryName || 'General'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Date</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{new Date(expense.date).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Splits Breakdown */}
            <div style={{ marginBottom: 18 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>
                Split Breakdown
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(expense.splits || []).map((s: any) => (
                  <div
                    key={s.id || s.userId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      background: '#F9FAFB',
                      borderRadius: 10,
                      fontSize: 13,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.userName}</span>
                    <span style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      ₹{parseFloat(s.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Verification Footer */}
            <div style={{ textAlign: 'center', borderTop: '1px dashed var(--border-subtle)', paddingTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--success)' }}>
                <CheckCircle2 size={13} />
                <span style={{ fontSize: 11, fontWeight: 600 }}>Verified Digital Record</span>
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)', display: 'block', marginTop: 2 }}>
                Generated via Namma Mane Karchu Suite
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons: Strictly Image Export */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            onClick={handleDownloadImage}
            disabled={isProcessing}
            className="btn-secondary"
            style={{ minHeight: 46 }}
          >
            {isProcessing ? <Loader2 size={16} className="spinner" /> : <Download size={16} />}
            <span>Download PNG</span>
          </button>

          <button
            onClick={handleShareImage}
            disabled={isProcessing}
            style={{
              minHeight: 46,
              background: 'linear-gradient(135deg, #25D366 0%, #128C7E 100%)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              padding: '0 16px',
              fontWeight: 600,
              fontSize: 'var(--font-button)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: isProcessing ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.3)'
            }}
          >
            {isProcessing ? (
              <Loader2 size={16} className="spinner" />
            ) : (
              <Share2 size={16} />
            )}
            <span>Share Image</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
