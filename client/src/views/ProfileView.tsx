import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { AppearanceSettingsView } from '../components/Settings/AppearanceSettingsView';
import { PushNotificationCard } from '../components/PushNotificationCard';
import { isValidUpi, isValidPhone } from '../utils/validation';
import {
  User,
  Mail,
  Phone,
  CreditCard,
  Lock,
  Eye,
  EyeOff,
  Save,
  CheckCircle2,
  AlertCircle,
  Camera,
  Trash2,
  Key,
  Copy,
  Check,
  Shield,
  Home,
  LogOut,
  ArrowLeft,
  Sparkles,
  Palette,
  Smartphone,
  Download
} from 'lucide-react';

interface ProfileViewProps {
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onBack }) => {
  const { user, family, refreshProfile, logout } = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [upiId, setUpiId] = useState<string>('');
  const [whatsAppNo, setWhatsAppNo] = useState<string>('');
  const [photo, setPhoto] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhoneNumber(user.phoneNumber || '');
      setUpiId(user.upiId || '');
      setWhatsAppNo(user.whatsAppNo || user.phoneNumber || '');
      setPhoto(user.photo || '');
      setNewPassword('');
    }
  }, [user]);

  // Handle Photo selection and client-side compression to lightweight JPEG data URI + immediate DB save as raw binary
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setSaveError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        // Create canvas to scale down to max 360x360
        const canvas = document.createElement('canvas');
        const maxDim = 360;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setPhoto(compressedDataUrl);

          // Auto-save photo to database as Raw Binary Data (BYTEA)
          try {
            setIsSaving(true);
            await api.updateProfile({ photo: compressedDataUrl });
            await refreshProfile();
            setSaveSuccess('Profile photo uploaded and saved successfully!');
            setTimeout(() => setSaveSuccess(null), 3500);
          } catch (err: any) {
            console.error('Failed to save photo:', err);
            setSaveError(err.message || 'Failed to save photo to database.');
          } finally {
            setIsSaving(false);
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    setPhoto('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    try {
      setIsSaving(true);
      await api.updateProfile({ photo: '' });
      await refreshProfile();
      setSaveSuccess('Profile photo removed.');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to remove photo.');
    } finally {
      setIsSaving(false);
    }
  };

  const copyHouseholdCode = () => {
    if (family?.refKey) {
      navigator.clipboard.writeText(family.refKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    setIsSaving(true);

    try {
      await api.updateProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: phoneNumber.trim(),
        upiId: upiId.trim(),
        whatsAppNo: whatsAppNo.trim(),
        photo: photo || '',
        password: newPassword ? newPassword : undefined
      });

      await refreshProfile();
      setSaveSuccess('Profile changes saved successfully!');
      setNewPassword('');
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ padding: '16px 16px 100px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Bar with Back Button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>

        <div style={{ textAlign: 'right' }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            User Profile
          </h2>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {user?.name} · {user?.isAdmin ? 'Administrator' : 'Roommate'}
          </span>
        </div>
      </div>

      {/* Dynamic Notifications */}
      {saveSuccess && (
        <div
          style={{
            background: 'var(--success-bg)',
            color: 'var(--success-text)',
            padding: '12px 16px',
            borderRadius: 12,
            fontSize: 13,
            border: '1px solid var(--success-border)',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'loaderFadeIn 0.2s ease-out'
          }}
        >
          <CheckCircle2 size={16} />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div
          style={{
            background: 'var(--error-bg)',
            color: 'var(--error-text)',
            padding: '12px 16px',
            borderRadius: 12,
            fontSize: 13,
            border: '1px solid var(--error-border)',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'loaderFadeIn 0.2s ease-out'
          }}
        >
          <AlertCircle size={16} />
          <span>{saveError}</span>
        </div>
      )}

      {/* Profile Form Card */}
      <form onSubmit={handleSaveProfile} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: 22 }}>
        {/* Section 1: Avatar / Photo Upload */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 18 }}>
          <div style={{ position: 'relative', width: 96, height: 96 }}>
            {photo ? (
              <img
                src={photo}
                alt={user?.name || 'Profile Avatar'}
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '3px solid var(--primary)',
                  boxShadow: '0 4px 16px rgba(124, 58, 237, 0.25)'
                }}
              />
            ) : (
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #7C3AED 0%, #4C1D95 100%)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 36,
                  fontWeight: 800,
                  boxShadow: '0 4px 16px rgba(124, 58, 237, 0.25)'
                }}
              >
                {user?.name ? user.name.charAt(0).toUpperCase() : 'H'}
              </div>
            )}

            {/* Quick Camera Overlay Badge */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: 'var(--primary)',
                color: '#FFFFFF',
                border: '2px solid #FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
              }}
              title="Upload new photo"
            >
              <Camera size={16} />
            </button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePhotoUpload}
          />

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary"
              style={{ padding: '6px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Camera size={14} />
              <span>{photo ? 'Change Photo' : 'Upload Photo'}</span>
            </button>

            {photo && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: 12, color: 'var(--error)', borderColor: 'var(--error-border)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <Trash2 size={14} />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Section 2: Personal Information */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Personal Details
          </h3>

          <div className="input-group">
            <label className="input-label">Full Name *</label>
            <div style={{ position: 'relative' }}>
              <User size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                className="input-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                required
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Email Address (Login ID) *</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type="email"
                className="input-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@domain.com"
                required
                style={{ paddingLeft: 38 }}
              />
            </div>
            <span className="input-helper">Used to sign in. Roommates can also send notifications to this address.</span>
          </div>

          <div className="input-group">
            <label className="input-label">Mobile Phone Number *</label>
            <div style={{ position: 'relative' }}>
              <Phone size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type="tel"
                inputMode="numeric"
                className="input-control"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="9876543210"
                required
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Financial Settlements UPI & WhatsApp */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Settlement Payment Credentials
          </h3>

          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="input-label">UPI ID (For Receiving Roommate Payments) *</label>
              {upiId && (
                isValidUpi(upiId) ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> Valid UPI Format
                  </span>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--error)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <AlertCircle size={12} /> Enter e.g. name@bank
                  </span>
                )
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <CreditCard size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--primary)' }} />
              <input
                type="text"
                className="input-control"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. 7618725751@ybl or yourname@oksbi"
                style={{ paddingLeft: 38 }}
              />
            </div>
            <span className="input-helper">Roommates will scan or copy this UPI ID to settle balances with you directly.</span>
          </div>

          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="input-label">WhatsApp Number (For Instant Settle Reminders)</label>
              {whatsAppNo && (
                isValidPhone(whatsAppNo) ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> Valid 10-digit Number
                  </span>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--error)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <AlertCircle size={12} /> Enter 10-digit mobile
                  </span>
                )
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <Phone size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type="tel"
                inputMode="numeric"
                className="input-control"
                value={whatsAppNo}
                onChange={(e) => setWhatsAppNo(e.target.value)}
                placeholder="e.g. 9876543210"
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>
        </div>

        {/* Section 4: Security & Password */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Password & Security
          </h3>

          <div className="input-group">
            <label className="input-label">Change Password (leave blank to keep current)</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type={showPassword ? 'text' : 'password'}
                className="input-control"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter at least 6 characters"
                style={{ paddingLeft: 38, paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: 12, top: 14, background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        {/* Section 5: App Appearance & Theming (FinTracker Architecture) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={18} color="var(--primary)" />
            <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              App Theme & Appearance
            </h3>
          </div>
          <AppearanceSettingsView />
        </div>

        {/* Section 5B: Web Push Notifications */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
          <PushNotificationCard />
        </div>

        {/* Section 6: Household Group Details */}
        <div
          style={{
            background: 'var(--bg-app)',
            border: '1.5px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Home size={18} color="var(--primary)" />
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>
                  Household Group
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {family?.name || 'Sri Raam Nilaya'}
                </div>
              </div>
            </div>

            {user?.isAdmin && (
              <span className="badge badge-primary" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Shield size={12} />
                <span>Admin</span>
              </span>
            )}
          </div>

          {family?.refKey && (
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Key size={16} color="var(--primary)" />
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Household Referral Code</div>
                  <code style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '1px' }}>
                    {family.refKey}
                  </code>
                </div>
              </div>
              <button
                type="button"
                onClick={copyHouseholdCode}
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}
              >
                {copiedKey ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                <span>{copiedKey ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Submit Save Button */}
        <button
          type="submit"
          className="btn-primary"
          disabled={isSaving}
          style={{ width: '100%', minHeight: 48, fontSize: 15, marginTop: 4 }}
        >
          <Save size={18} />
          <span>{isSaving ? 'Saving Profile...' : 'Save Profile Changes'}</span>
        </button>

        {/* Android Standalone App & APK Card */}
        <div
          style={{
            background: 'var(--card-bg)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  backgroundColor: '#5F259F',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF'
                }}
              >
                <Smartphone size={20} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Namma Mane Android App
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  v1.0.0 (Release) • Standalone APK
                </div>
              </div>
            </div>
            <span
              className="badge badge-primary"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                color: '#10B981',
                border: '1px solid rgba(16, 185, 129, 0.4)'
              }}
            >
              APK READY
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <a
              href="/download/namma-mane-karchu.apk"
              download="namma-mane-karchu.apk"
              className="btn-primary"
              style={{
                flex: 1,
                minHeight: 40,
                fontSize: 13,
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: '#10B981',
                borderColor: '#10B981'
              }}
            >
              <Download size={15} />
              <span>Download APK</span>
            </a>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-install-apk-modal'))}
              className="btn-secondary"
              style={{
                flex: 1,
                minHeight: 40,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              <Smartphone size={15} />
              <span>Install Sheet</span>
            </button>
          </div>
        </div>

        {/* Logout Action */}
        <div style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            type="button"
            onClick={logout}
            className="btn-secondary"
            style={{ width: '100%', minHeight: 44, color: 'var(--error)', borderColor: 'var(--error-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            <LogOut size={16} />
            <span>Log Out of Account</span>
          </button>
        </div>
      </form>
    </div>
  );
};
