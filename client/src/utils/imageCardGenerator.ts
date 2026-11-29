/**
 * High-Definition Image Card Generator for Reminders & Receipts
 * Produces crisp, beautiful PhonePe-styled branded PNG images using HTML5 Canvas.
 * Supports native Web Share API (sends image directly to WhatsApp/Apps) and 1-tap download.
 */

export interface ReminderImageParams {
  debtorName: string;
  creditorName: string;
  creditorUpi?: string;
  amount: number;
  cycleLabel?: string;
  familyName?: string;
}

export interface ReceiptImageParams {
  payerName: string;
  receiverName: string;
  amount: number;
  status: string;
  paymentMode?: string;
  transactionRef?: string;
  settledAt?: string;
  confirmedAt?: string;
  confirmedByName?: string;
  notes?: string;
  familyName?: string;
}

// Helper to load an image into an HTMLImageElement
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Generate a PhonePe-themed Settlement Reminder Card Image
 */
export async function generateReminderCard(params: ReminderImageParams): Promise<HTMLCanvasElement> {
  const width = 800;
  const height = 980;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d canvas context');

  // 1. Background Gradient (Signature Deep PhonePe Purple)
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#2D0A4E');
  bgGrad.addColorStop(0.4, '#4A1B80');
  bgGrad.addColorStop(1, '#1A0630');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Decorative Ambient Radial Orbs
  const orb1 = ctx.createRadialGradient(120, 100, 10, 120, 100, 240);
  orb1.addColorStop(0, 'rgba(124, 58, 237, 0.45)');
  orb1.addColorStop(1, 'transparent');
  ctx.fillStyle = orb1;
  ctx.beginPath();
  ctx.arc(120, 100, 240, 0, Math.PI * 2);
  ctx.fill();

  const orb2 = ctx.createRadialGradient(width - 100, height - 120, 10, width - 100, height - 120, 260);
  orb2.addColorStop(0, 'rgba(95, 37, 159, 0.4)');
  orb2.addColorStop(1, 'transparent');
  ctx.fillStyle = orb2;
  ctx.beginPath();
  ctx.arc(width - 100, height - 120, 260, 0, Math.PI * 2);
  ctx.fill();

  // 2. Header Branding
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ನಮ್ಮ ಮನೆ ಖರ್ಚು', 50, 75);

  ctx.fillStyle = '#E9D5FF';
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`NAMMA MANE KARCHU • ${params.familyName || 'Sri Raam Nilaya'}`, 50, 104);

  // Status Badge Pill
  ctx.fillStyle = 'rgba(255, 152, 0, 0.2)';
  ctx.roundRect(width - 240, 50, 190, 36, 18);
  ctx.fill();
  ctx.strokeStyle = '#FF9800';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFA726';
  ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('⚡ PAYMENT REMINDER', width - 225, 73);

  // 3. Central Reminder Card (White surface for ultra-contrast & readability)
  const cardX = 40;
  const cardY = 140;
  const cardW = width - 80;
  const cardH = 740;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 15;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.restore();

  // Top Card Accent Strip
  const stripGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  stripGrad.addColorStop(0, '#5F259F');
  stripGrad.addColorStop(1, '#8B5CF6');
  ctx.fillStyle = stripGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, 12, [24, 24, 0, 0]);
  ctx.fill();

  // Greeting
  ctx.fillStyle = '#64748B';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('HELLO,', cardX + 36, cardY + 54);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`${params.debtorName}`, cardX + 36, cardY + 88);

  ctx.fillStyle = '#475569';
  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `Friendly reminder for your pending split in ${params.cycleLabel || 'this billing cycle'}:`,
    cardX + 36,
    cardY + 120
  );

  // Big Amount Display Box
  const amtBoxY = cardY + 146;
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.roundRect(cardX + 36, amtBoxY, cardW - 72, 110, 16);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TOTAL DUE AMOUNT', cardX + 56, amtBoxY + 34);

  ctx.fillStyle = '#5F259F';
  ctx.font = 'bold 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`₹${params.amount.toFixed(2)}`, cardX + 54, amtBoxY + 84);

  // Creditor details
  const credY = amtBoxY + 140;
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Payable to: ${params.creditorName}`, cardX + 36, credY);

  const cleanUpi = params.creditorUpi && params.creditorUpi !== 'NA' ? params.creditorUpi : '7618725751@ybl';
  ctx.fillStyle = '#6D28D9';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`UPI ID: ${cleanUpi}`, cardX + 36, credY + 28);

  // Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + 36, credY + 48);
  ctx.lineTo(cardX + cardW - 36, credY + 48);
  ctx.stroke();

  // Dynamic QR Code Embedding
  const qrY = credY + 68;
  const qrSize = 190;
  const qrX = cardX + (cardW - qrSize) / 2;

  try {
    const upiLink = `upi://pay?pa=${cleanUpi}&pn=${encodeURIComponent(params.creditorName)}&am=${params.amount}&cu=INR&tn=NMK Settlement`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;
    const qrImg = await loadImage(qrUrl);

    // QR Border Card
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(95, 37, 159, 0.15)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24, 16);
    ctx.fill();
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowColor = 'transparent';

    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } catch (err) {
    console.warn('QR Code load fallback:', err);
  }

  // Scan instructions
  ctx.fillStyle = '#64748B';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Scan with PhonePe, Google Pay, or Paytm', width / 2, qrY + qrSize + 36);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Please upload payment receipt screenshot after transfer.', width / 2, qrY + qrSize + 58);
  ctx.textAlign = 'left';

  // 4. Footer
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Generated securely by Namma Mane Karchu (ನಮ್ಮ ಮನೆ ಖರ್ಚು)', width / 2, height - 32);

  return canvas;
}

/**
 * Generate a PhonePe-themed Settlement Payment Receipt Image
 */
export async function generateReceiptCard(params: ReceiptImageParams): Promise<HTMLCanvasElement> {
  const width = 800;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d canvas context');

  const isConfirmed = params.status === 'CONFIRMED';

  // Background Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isConfirmed) {
    bgGrad.addColorStop(0, '#042F2E');
    bgGrad.addColorStop(0.5, '#065F46');
    bgGrad.addColorStop(1, '#064E3B');
  } else {
    bgGrad.addColorStop(0, '#2D0A4E');
    bgGrad.addColorStop(0.5, '#4A1B80');
    bgGrad.addColorStop(1, '#1A0630');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Header Branding
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ನಮ್ಮ ಮನೆ ಖರ್ಚು', 50, 75);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`OFFICIAL PAYMENT RECEIPT • ${params.familyName || 'Sri Raam Nilaya'}`, 50, 104);

  // White Voucher Card
  const cardX = 40;
  const cardY = 140;
  const cardW = width - 80;
  const cardH = 680;

  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 25;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Status Badge at top
  const statusBadgeY = cardY + 36;
  ctx.fillStyle = isConfirmed ? 'rgba(0, 179, 134, 0.12)' : 'rgba(245, 158, 11, 0.15)';
  ctx.beginPath();
  ctx.roundRect(cardX + 36, statusBadgeY, 180, 36, 18);
  ctx.fill();

  ctx.fillStyle = isConfirmed ? '#00B386' : '#D97706';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(isConfirmed ? '✓ CONFIRMED' : '⏱ PENDING', cardX + 54, statusBadgeY + 23);

  // Amount
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`₹${params.amount.toFixed(2)}`, cardX + 36, statusBadgeY + 95);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Household Settlement Transfer', cardX + 36, statusBadgeY + 124);

  // Details Ledger Table
  const rows = [
    { label: 'From (Payer)', value: params.payerName },
    { label: 'To (Recipient)', value: params.receiverName },
    { label: 'Payment Mode', value: params.paymentMode || 'UPI' },
    { label: 'UTR / Transaction Ref', value: params.transactionRef || 'N/A' },
    { label: 'Paid On', value: params.settledAt ? new Date(params.settledAt).toLocaleString('en-IN') : 'Just now' },
    {
      label: isConfirmed ? 'Confirmed By' : 'Verification Status',
      value: isConfirmed ? `${params.confirmedByName || params.receiverName} on ${params.confirmedAt ? new Date(params.confirmedAt).toLocaleDateString('en-IN') : 'Verified'}` : 'Awaiting confirmation'
    }
  ];

  if (params.notes) {
    rows.push({ label: 'Notes', value: params.notes });
  }

  let tableY = statusBadgeY + 165;
  rows.forEach((r, idx) => {
    // Row background
    if (idx % 2 === 0) {
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(cardX + 24, tableY - 18, cardW - 48, 44, 8);
      ctx.fill();
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(r.label, cardX + 40, tableY + 8);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(r.value, cardX + cardW - 40, tableY + 8);
    ctx.textAlign = 'left';

    tableY += 50;
  });

  // Footer inside card
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Verified transaction recorded on Namma Mane Karchu database.', width / 2, cardY + cardH - 24);

  return canvas;
}

/**
 * Universal Share or Download Utility
 * Tries native navigator.share() with image file first (opens WhatsApp directly on mobile).
 * Falls back to 1-tap PNG download.
 */
export async function shareOrDownloadImage(
  canvas: HTMLCanvasElement,
  filename: string,
  title: string,
  text: string
): Promise<{ shared: boolean; downloaded: boolean; error?: string }> {
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not convert canvas to image blob');

    const file = new File([blob], filename, { type: 'image/png' });

    // Try Native Share with File (Works on Android Chrome, iOS Safari, PWA)
    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title,
        text,
        files: [file]
      });
      return { shared: true, downloaded: false };
    }

    // Fallback: Trigger instant download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { shared: false, downloaded: true };
  } catch (err: any) {
    // If user cancelled native share, don't treat as error
    if (err?.name === 'AbortError') {
      return { shared: false, downloaded: false };
    }
    console.error('shareOrDownloadImage error:', err);
    return { shared: false, downloaded: false, error: err?.message || 'Failed to share image' };
  }
}
