import React, { useRef, useState } from 'react';
import {
  X,
  Share2,
  Download,
  Check,
  MessageCircle,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Calendar,
  Wallet,
  ShieldCheck
} from 'lucide-react';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import { shareOrDownloadImage } from '../utils/imageCardGenerator';

export interface AnalyticsShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: any;
  familyName?: string;
  userName?: string;
  timeframeLabel: string;
}

export const AnalyticsShareModal: React.FC<AnalyticsShareModalProps> = ({
  isOpen,
  onClose,
  metrics,
  familyName = 'Sri Raam Nilaya',
  userName = 'You',
  timeframeLabel
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isGeneratingImg, setIsGeneratingImg] = useState<boolean>(false);

  if (!isOpen || !metrics) return null;

  const totalHousehold = metrics.familySpentThisMonth || 0;
  const personalSpent = metrics.personalSpentThisMonth || 0;
  const personalPct = totalHousehold > 0 ? Math.round((personalSpent / totalHousehold) * 100) : 0;
  const comparison = metrics.comparison;
  const topCategories = (metrics.categoryDistribution || []).slice(0, 3);
  const contributions = metrics.memberContributions || [];

  // Generate High-Definition Report Canvas
  const generateReportCanvas = (): HTMLCanvasElement | null => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const scale = 2; // Retina sharpness
    const width = 440;
    const height = 620;
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    // Background Gradient (Deep modern slate purple)
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#1E173D');
    grad.addColorStop(1, '#0F0B21');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Card Header Banner
    const headerGrad = ctx.createLinearGradient(0, 0, width, 110);
    headerGrad.addColorStop(0, '#7C3AED');
    headerGrad.addColorStop(1, '#5F259F');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, width, 110);

    // Title & Subtitle
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('ನಮ್ಮ ಮನೆ ಖರ್ಚು', 24, 42);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText(`${familyName} • Spending Report`, 24, 68);

    ctx.fillStyle = '#E9D5FF';
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText(timeframeLabel, 24, 90);

    // Main Spend Box
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(24, 130, width - 48, 100, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('TOTAL HOUSEHOLD EXPENDITURE', 40, 158);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText(formatCurrencyINR(totalHousehold), 40, 196);

    ctx.fillStyle = '#10B981';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText(`Your Share: ${formatCurrencyINR(personalSpent)} (${personalPct}%)`, 40, 218);

    // Top Categories Section
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('Top Spending Categories', 24, 260);

    let catY = 285;
    topCategories.forEach((cat: any) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
      ctx.fillText(cat.categoryName, 24, catY);

      ctx.fillStyle = '#A78BFA';
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
      const amtText = `${formatCurrencyINR(cat.totalAmount)} (${cat.percentage}%)`;
      ctx.fillText(amtText, width - 24 - ctx.measureText(amtText).width, catY);

      // Progress bar background
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(24, catY + 6, width - 48, 6);

      // Progress bar fill
      ctx.fillStyle = '#8B5CF6';
      ctx.fillRect(24, catY + 6, Math.min((width - 48) * (cat.percentage / 100), width - 48), 6);

      catY += 34;
    });

    // Roommate Net Balance Summary
    catY += 10;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('Roommate Standings', 24, catY);

    catY += 24;
    contributions.slice(0, 4).forEach((m: any) => {
      const isPos = m.netBalance >= 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
      ctx.fillText(m.userName, 24, catY);

      ctx.fillStyle = isPos ? '#10B981' : '#EF4444';
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
      const balText = isPos ? `+${formatCurrencyINR(m.netBalance)}` : formatCurrencyINR(m.netBalance);
      ctx.fillText(balText, width - 24 - ctx.measureText(balText).width, catY);
      catY += 22;
    });

    // Footer Watermark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto';
    ctx.fillText('Generated by Namma Mane Karchu • namma-mane-karchu.vercel.app', 24, height - 16);

    return canvas;
  };

  // Share report directly as an image file (native Web Share or WhatsApp)
  const handleShareWhatsApp = async () => {
    try {
      setIsGeneratingImg(true);
      const canvas = generateReportCanvas();
      if (!canvas) return;

      const filename = `NMK_Report_${(familyName || 'Household').replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.png`;
      const shareTitle = `Household Financial Report • ${familyName}`;
      const shareText = `📊 Financial Report for ${familyName} (${timeframeLabel})\nTotal Spend: ${formatCurrencyINR(totalHousehold)}\nLive details: https://namma-mane-karchu.vercel.app`;

      const result = await shareOrDownloadImage(canvas, filename, shareTitle, shareText);

      // If downloaded (e.g., on Desktop where Web Share file API isn't present), open WhatsApp with caption
      if (result.downloaded) {
        const msg = `📊 *Household Financial Report • ${familyName}*\n📅 Period: ${timeframeLabel}\n💰 Total Spend: ${formatCurrencyINR(totalHousehold)}\n👤 Your Contribution: ${formatCurrencyINR(personalSpent)} (${personalPct}%)\n\n*(Report image card downloaded to your device — attach to share!)*\nhttps://namma-mane-karchu.vercel.app`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      console.error('Failed to share image to WhatsApp:', err);
    } finally {
      setIsGeneratingImg(false);
    }
  };

  const handleCopySummary = () => {
    let txt = `📊 Namma Mane Karchu • Spending Report\n${familyName} (${timeframeLabel})\nTotal: ${formatCurrencyINR(totalHousehold)}\nYour Share: ${formatCurrencyINR(personalSpent)} (${personalPct}%)\n`;
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadImage = () => {
    try {
      setIsGeneratingImg(true);
      const canvas = generateReportCanvas();
      if (!canvas) return;

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `Namma_Mane_Spending_${new Date().toISOString().split('T')[0]}.png`;
      a.click();
    } catch (err) {
      console.error('Failed to generate image:', err);
    } finally {
      setIsGeneratingImg(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(11, 7, 26, 0.82)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="fintech-card"
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: 0,
          background: 'var(--bg-card)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
          border: '1.5px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--primary-subtle)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Share2 size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Household Financial Report
              </h3>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Executive summary card & WhatsApp share
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: 'none',
              background: 'var(--bg-app)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Visual Report Card Preview */}
        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            ref={cardRef}
            style={{
              background: 'linear-gradient(135deg, #1E173D 0%, #0F0B21 100%)',
              color: '#FFFFFF',
              borderRadius: 20,
              padding: 20,
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}
          >
            {/* Top Branding Row */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#A78BFA', letterSpacing: '0.8px' }}>
                  ನಮ್ಮ ಮನೆ ಖರ್ಚು • FINANCIAL REPORT
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 18, fontWeight: 800 }}>{familyName}</div>
                <span
                  style={{
                    fontSize: 11,
                    padding: '3px 9px',
                    borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.14)',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    whiteSpace: 'nowrap'
                  }}
                >
                  {timeframeLabel}
                </span>
              </div>
            </div>

            {/* Total Spend KPI */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.07)',
                borderRadius: 14,
                padding: '12px 16px',
                border: '1px solid rgba(255, 255, 255, 0.1)'
              }}
            >
              <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', fontWeight: 600 }}>
                TOTAL HOUSEHOLD SPEND
              </span>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 2, letterSpacing: '-0.3px' }}>
                {formatCurrencyINR(totalHousehold)}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, fontSize: 11.5 }}>
                <span style={{ color: '#10B981', fontWeight: 600 }}>
                  Your Share: {formatCurrencyINR(personalSpent)} ({personalPct}%)
                </span>
                {comparison && comparison.familyGrowthPct !== undefined && (
                  <span
                    style={{
                      color: comparison.familyGrowthPct <= 0 ? '#10B981' : '#F59E0B',
                      fontWeight: 600
                    }}
                  >
                    {comparison.familyGrowthPct <= 0 ? '↓' : '↑'} {Math.abs(comparison.familyGrowthPct)}% MoM
                  </span>
                )}
              </div>
            </div>

            {/* Top Categories */}
            {topCategories.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255, 255, 255, 0.7)', marginBottom: 8 }}>
                  TOP EXPENSE CATEGORIES
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {topCategories.map((c: any) => (
                    <div key={c.categoryId} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span>{c.categoryName}</span>
                        <strong style={{ color: '#A78BFA' }}>
                          {formatCurrencyINR(c.totalAmount)} ({c.percentage}%)
                        </strong>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: 4,
                          background: 'rgba(255, 255, 255, 0.1)',
                          borderRadius: 2,
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(c.percentage, 100)}%`,
                            height: '100%',
                            background: '#8B5CF6'
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Roommate Net Balances */}
            {contributions.length > 0 && (
              <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255, 255, 255, 0.7)', marginBottom: 8 }}>
                  ROOMMATE STANDINGS
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  {contributions.slice(0, 4).map((m: any) => {
                    const isPos = m.netBalance >= 0;
                    return (
                      <div
                        key={m.userId}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 2,
                          background: 'rgba(255, 255, 255, 0.06)',
                          padding: '7px 10px',
                          borderRadius: 8,
                          border: '1px solid rgba(255, 255, 255, 0.08)'
                        }}
                      >
                        <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.75)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {m.userName}
                        </span>
                        <strong style={{ fontSize: 12.5, fontWeight: 700, color: isPos ? '#10B981' : '#EF4444', whiteSpace: 'nowrap' }}>
                          {isPos ? '+' : ''}{formatCurrencyINR(m.netBalance)}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
            {/* WhatsApp Share Button (Shares as actual Image!) */}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={isGeneratingImg}
              style={{
                width: '100%',
                minHeight: 46,
                background: '#25D366',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 'var(--radius-btn)',
                fontSize: 13.5,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: isGeneratingImg ? 'wait' : 'pointer',
                boxShadow: '0 4px 14px rgba(37, 211, 102, 0.35)',
                transition: 'all 0.15s ease'
              }}
            >
              <MessageCircle size={18} fill="#FFFFFF" />
              <span>{isGeneratingImg ? 'Preparing Report Image...' : 'Share Report Image to WhatsApp'}</span>
            </button>

            {/* Download Image & Copy Summary Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                onClick={handleDownloadImage}
                disabled={isGeneratingImg}
                className="btn-secondary"
                style={{
                  minHeight: 42,
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Download size={15} />
                <span>Save Image</span>
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="btn-secondary"
                style={{
                  minHeight: 42,
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                {copied ? <Check size={15} color="var(--success)" /> : <Share2 size={15} />}
                <span>{copied ? 'Copied!' : 'Copy Text'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
