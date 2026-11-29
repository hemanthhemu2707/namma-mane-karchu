import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Shield, Home, Lock, Mail, Phone, User, Key, Eye, EyeOff, AlertCircle, CheckCircle2, HelpCircle, X, Sparkles } from 'lucide-react';
import { AppLoader } from '../components/AppLoader';

export const AuthView: React.FC = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  // Login States
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  // 6-digit OTP States & Handlers
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleOtpPasteString = (pastedText: string, startIndex = 0) => {
    const digitsOnly = pastedText.replace(/[^0-9]/g, '').slice(0, 6);
    if (!digitsOnly) return;
    const newDigits = [...otpDigits];
    for (let i = 0; i < digitsOnly.length; i++) {
      if (startIndex + i < 6) {
        newDigits[startIndex + i] = digitsOnly[i];
      }
    }
    setOtpDigits(newDigits);
    setResetCode(newDigits.join(''));
    const nextFocusIndex = Math.min(startIndex + digitsOnly.length, 5);
    otpInputRefs.current[nextFocusIndex]?.focus();
  };

  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    if (cleaned.length > 1) {
      handleOtpPasteString(cleaned, index);
      return;
    }
    const newDigits = [...otpDigits];
    newDigits[index] = cleaned;
    setOtpDigits(newDigits);
    setResetCode(newDigits.join(''));

    if (cleaned && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!otpDigits[index] && index > 0) {
        const newDigits = [...otpDigits];
        newDigits[index - 1] = '';
        setOtpDigits(newDigits);
        setResetCode(newDigits.join(''));
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    handleOtpPasteString(pasted, 0);
  };

  // Register States
  const [regType, setRegType] = useState<'JOIN' | 'CREATE'>('JOIN');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAccessKey, setRegAccessKey] = useState('');
  const [regFamilyName, setRegFamilyName] = useState('');
  const [regUpiId, setRegUpiId] = useState('');

  // Status & Error
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      await login({
        userNameOrEmail: loginIdentifier.trim(),
        password: loginPassword
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetMessage('');
    setResetLoading(true);

    const code = otpDigits.join('');
    try {
      if (!resetCodeSent) {
        const result = await api.requestPasswordReset(resetEmail.trim());
        setResetMessage(result.message || 'If an active account exists, a verification code has been sent.');
        setResetCodeSent(true);
      } else {
        if (code.length !== 6) {
          setResetError('Please enter all 6 digits of your verification code.');
          setResetLoading(false);
          return;
        }
        if (!newPassword || newPassword.length === 0) {
          setResetError('Please enter a new password.');
          setResetLoading(false);
          return;
        }
        const result = await api.resetPassword({
          email: resetEmail.trim(),
          code,
          newPassword
        });
        setResetMessage(result.message || 'Password reset successfully. You can now sign in.');
        setSuccessMsg(result.message || 'Password reset successfully. You can now sign in.');
        setLoginIdentifier(resetEmail.trim());
        setShowForgotModal(false);
        setResetCodeSent(false);
        setOtpDigits(['', '', '', '', '', '']);
        setResetCode('');
        setNewPassword('');
      }
    } catch (err: any) {
      setResetError(err.message || 'Unable to reset your password right now.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    const isCreating = regType === 'CREATE';

    try {
      await register({
        userName: regName.trim(),
        email: regEmail.trim(),
        phoneNumber: regPhone.trim(),
        password: regPassword,
        isAdmin: isCreating,
        accessKey: !isCreating ? regAccessKey.trim().toUpperCase() : undefined,
        familyName: isCreating ? regFamilyName.trim() : undefined,
        upiId: regUpiId.trim()
      });
      setSuccessMsg(
        isCreating
          ? 'Household and admin account registered successfully!'
          : 'Registration request submitted! Please await approval from your household administrator.'
      );
      setMode('LOGIN');
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #4A1B80 0%, #5F259F 36%, var(--bg-app) 36%)',
        padding: '36px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif'
      }}
    >
      {/* Branded Loader when submitting auth */}
      {isLoading && (
        <AppLoader
          fullscreen
          message={mode === 'LOGIN' ? 'Signing into household...' : 'Setting up your account...'}
          showFooter={false}
        />
      )}

      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Brand Banner */}
        <div style={{ textAlign: 'center', color: '#FFFFFF', marginBottom: 24 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 18,
              background: '#FFFFFF',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 26,
              margin: '0 auto 12px auto',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)'
            }}
          >
            ₹
          </div>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '-0.5px',
              marginBottom: 4
            }}
          >
            Namma Mane Karchu
          </h1>
          <p style={{ fontSize: 13, opacity: 0.9, fontWeight: 500 }}>
            Manage your home. Together.
          </p>
        </div>

        {/* Auth Card */}
        <div
          style={{
            background: 'var(--bg-card)',
            borderRadius: 24,
            padding: '24px 20px',
            boxShadow: '0 12px 36px rgba(95, 37, 159, 0.12)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          {/* Segmented Control: Sign In / Register */}
          <div className="segmented-control" style={{ marginBottom: 20 }}>
            <button
              type="button"
              className={`segmented-option ${mode === 'LOGIN' ? 'active' : ''}`}
              onClick={() => { setMode('LOGIN'); setErrorMsg(null); }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`segmented-option ${mode === 'REGISTER' ? 'active' : ''}`}
              onClick={() => { setMode('REGISTER'); setErrorMsg(null); }}
            >
              Register
            </button>
          </div>

          {/* Messages */}
          {errorMsg && (
            <div style={{ background: 'var(--error-bg)', color: 'var(--error-text)', padding: 12, borderRadius: 12, fontSize: 13, border: '1px solid var(--error-border)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div style={{ background: 'var(--success-bg)', color: 'var(--success-text)', padding: 12, borderRadius: 12, fontSize: 13, border: '1px solid var(--success-border)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'LOGIN' && (
            <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="input-group">
                <label className="input-label">Username or Email</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                  <input
                    type="text"
                    className="input-control"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Enter username or email"
                    style={{ paddingLeft: 38 }}
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label className="input-label" style={{ marginBottom: 0 }}>Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginIdentifier.includes('@') ? loginIdentifier : '');
                      setResetCodeSent(false);
                      setResetMessage('');
                      setResetError('');
                      setShowForgotModal(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input-control"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    style={{ paddingLeft: 38, paddingRight: 40 }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ position: 'absolute', right: 14, top: 14, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isLoading}
                style={{ width: '100%', marginTop: 8 }}
              >
                {isLoading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {/* REGISTER FORM */}
          {mode === 'REGISTER' && (
            <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Segmented Sub-toggle: Join vs Create Household */}
              <div className="segmented-control" style={{ marginBottom: 4 }}>
                <button
                  type="button"
                  className={`segmented-option ${regType === 'JOIN' ? 'active' : ''}`}
                  onClick={() => setRegType('JOIN')}
                >
                  Join Household
                </button>
                <button
                  type="button"
                  className={`segmented-option ${regType === 'CREATE' ? 'active' : ''}`}
                  onClick={() => setRegType('CREATE')}
                >
                  Create Household
                </button>
              </div>

              {regType === 'JOIN' ? (
                <div className="input-group">
                  <label className="input-label">Household Referral Access Key</label>
                  <div style={{ position: 'relative' }}>
                    <Key size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                    <input
                      type="text"
                      className="input-control"
                      value={regAccessKey}
                      onChange={(e) => setRegAccessKey(e.target.value.toUpperCase())}
                      placeholder="e.g. CV0GE"
                      maxLength={5}
                      style={{ paddingLeft: 38, letterSpacing: '3px', fontWeight: 700 }}
                      required
                    />
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, display: 'block' }}>
                    Ask your household admin for their 5-character access code.
                  </span>
                </div>
              ) : (
                <div className="input-group">
                  <label className="input-label">Household Name</label>
                  <div style={{ position: 'relative' }}>
                    <Home size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                    <input
                      type="text"
                      className="input-control"
                      value={regFamilyName}
                      onChange={(e) => setRegFamilyName(e.target.value)}
                      placeholder="e.g. Sri Raam Nilaya"
                      style={{ paddingLeft: 38 }}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="input-group">
                <label className="input-label">Full Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                  <input
                    type="text"
                    className="input-control"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Sandeepa"
                    style={{ paddingLeft: 38 }}
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                  <input
                    type="email"
                    className="input-control"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@example.com"
                    style={{ paddingLeft: 38 }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="input-group">
                  <label className="input-label">Phone Number</label>
                  <div style={{ position: 'relative' }}>
                    <Phone size={14} style={{ position: 'absolute', left: 12, top: 17, color: 'var(--text-tertiary)' }} />
                    <input
                      type="tel"
                      className="input-control"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="9876543210"
                      style={{ paddingLeft: 32 }}
                      required
                    />
                  </div>
                </div>
                <div className="input-group">
                  <label className="input-label">UPI ID (Optional)</label>
                  <input
                    type="text"
                    className="input-control"
                    value={regUpiId}
                    onChange={(e) => setRegUpiId(e.target.value)}
                    placeholder="name@upi"
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                  <input
                    type="password"
                    className="input-control"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{ paddingLeft: 38 }}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={isLoading}
                style={{ width: '100%', marginTop: 8 }}
              >
                {isLoading
                  ? 'Creating Account...'
                  : regType === 'JOIN'
                  ? 'Join Household'
                  : 'Create Household'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 9999
          }}
          onClick={() => setShowForgotModal(false)}
        >
          <div
            style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--radius-xl)',
              padding: 24,
              maxWidth: 380,
              width: '100%',
              boxShadow: 'var(--shadow-xl)',
              border: '1px solid var(--border-subtle)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: 'var(--primary-subtle)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Lock size={16} />
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Reset Password
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 16 }}>
              {resetCodeSent
                ? 'Enter the six-digit verification code from your email and choose any new password.'
                : 'We will email a six-digit verification code to your registered email address.'}
            </p>
            {resetError && (
              <p
                role="alert"
                style={{
                  color: 'var(--error-text)',
                  fontSize: 13,
                  background: 'var(--error-bg, rgba(239, 68, 68, 0.1))',
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--error-border, rgba(239, 68, 68, 0.25))',
                  margin: '0 0 12px 0'
                }}
              >
                {resetError}
              </p>
            )}
            {resetMessage && (
              <p
                role="status"
                style={{
                  color: 'var(--success-text)',
                  fontSize: 13,
                  background: 'rgba(16, 185, 129, 0.1)',
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  margin: '0 0 12px 0'
                }}
              >
                {resetMessage}
              </p>
            )}

            <form onSubmit={handlePasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="input-label" style={{ fontSize: 12, marginBottom: 6, display: 'block' }}>
                  Registered Email Address
                </label>
                <input
                  className="input-control"
                  type="email"
                  required
                  maxLength={255}
                  placeholder="name@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  disabled={resetCodeSent}
                  style={{
                    opacity: resetCodeSent ? 0.75 : 1,
                    background: resetCodeSent ? 'rgba(255, 255, 255, 0.04)' : undefined
                  }}
                />
              </div>

              {resetCodeSent && (
                <>
                  {/* 6-Digit OTP Individual Box Inputs */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <label className="input-label" style={{ fontSize: 12, marginBottom: 0 }}>
                        6-Digit Verification Code (OTP)
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          setResetError('');
                          setResetMessage('Resending verification code to email...');
                          try {
                            const res = await api.requestPasswordReset(resetEmail.trim());
                            setResetMessage(res.message || 'New verification code sent to your email.');
                          } catch (err: any) {
                            setResetError(err.message || 'Failed to resend code.');
                          }
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: 11.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        Resend Code
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => (otpInputRefs.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                          pattern="[0-9]*"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          onPaste={handleOtpPaste}
                          style={{
                            width: '100%',
                            maxWidth: 46,
                            height: 52,
                            textAlign: 'center',
                            fontSize: 22,
                            fontWeight: 800,
                            borderRadius: 12,
                            border: digit ? '2px solid #7C3AED' : '1.5px solid var(--border-subtle)',
                            background: digit ? 'rgba(124, 58, 237, 0.14)' : 'var(--bg-input, rgba(255, 255, 255, 0.06))',
                            color: 'var(--text-primary)',
                            boxShadow: digit ? '0 0 10px rgba(124, 58, 237, 0.35)' : 'none',
                            outline: 'none',
                            transition: 'all 0.15s ease'
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Password with No Length Restriction */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label className="input-label" style={{ fontSize: 12, marginBottom: 0 }}>
                        New Password (no length restriction)
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: 11.5,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        {showResetPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <Lock size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
                      <input
                        className="input-control"
                        type={showResetPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        placeholder="Enter any password (single char or more)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        style={{ paddingLeft: 38 }}
                      />
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, display: 'block' }}>
                      ✓ Any password length allowed (single char, PIN, or full phrase)
                    </span>
                  </div>
                </>
              )}

              {!resetCodeSent && (
                <div style={{ textAlign: 'center', marginTop: 2 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setResetCodeSent(true);
                      setResetError('');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '4px 8px'
                    }}
                  >
                    Already received a 6-digit code? Enter code directly
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={resetLoading}
                style={{ width: '100%', minHeight: 46, fontSize: 14, fontWeight: 700, marginTop: 4 }}
              >
                {resetLoading ? 'Please wait…' : resetCodeSent ? 'Reset Password' : 'Send Verification Code'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
