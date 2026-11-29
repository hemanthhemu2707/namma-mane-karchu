import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { FolderLock, Plus, Zap, FileText, Droplet, ShieldCheck, Copy, Download, Trash2, Check, UploadCloud, Calendar, Tag, ArrowRight } from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import { AppLoader } from '../components/AppLoader';

export const VaultView: React.FC = () => {
  const { family } = useAuth();
  const [documents, setDocuments] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add Document State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('ELECTRICITY');
  const [newIdentifier, setNewIdentifier] = useState<string>('');
  const [newDocDate, setNewDocDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [newDescription, setNewDescription] = useState<string>('');
  const [newFileData, setNewFileData] = useState<string>('');
  const [newFileName, setNewFileName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Inspector State
  const [inspectedDoc, setInspectedDoc] = useState<any>(null);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.getDocuments({
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        search: search || undefined
      });
      if (res.success) {
        setDocuments(res.documents || []);
      }
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [categoryFilter]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setNewFileName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewFileData(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      setIsSubmitting(true);
      await api.createDocument({
        category: newCategory,
        title: newTitle.trim(),
        accountOrIdentifier: newIdentifier.trim(),
        description: newDescription.trim() ? `${newDescription.trim()} (Date: ${newDocDate})` : `Date: ${newDocDate}`,
        fileName: newFileName || null,
        mimeType: newFileData.startsWith('data:application/pdf') ? 'application/pdf' : 'image/jpeg',
        fileData: newFileData || null
      });

      setShowAddModal(false);
      setNewTitle('');
      setNewIdentifier('');
      setNewDescription('');
      setNewFileData('');
      setNewFileName('');
      loadDocuments();
    } catch (err) {
      console.error('Failed to create document:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDocument = async (docId: number) => {
    try {
      await api.deleteDocument(docId);
      setInspectedDoc(null);
      loadDocuments();
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  const copyToClipboard = (text: string, keyName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyName);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getDocCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'ELECTRICITY': return <Zap size={20} color="#F59E0B" />;
      case 'LEASE_AGREEMENT': return <FileText size={20} color="#3B82F6" />;
      case 'WATER_BILL': return <Droplet size={20} color="#06B6D4" />;
      case 'WARRANTY_CARD': return <ShieldCheck size={20} color="#10B981" />;
      default: return <FolderLock size={20} color="var(--primary)" />;
    }
  };

  const docCategoryOptions: ReachableOption[] = [
    {
      value: 'ELECTRICITY',
      label: 'Electricity Bill',
      subtitle: 'BESCOM, Power utility bills',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Zap size={16} />
        </div>
      )
    },
    {
      value: 'LEASE_AGREEMENT',
      label: 'Rental Agreement',
      subtitle: 'House agreement, lease deeds',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: '#EDE9FE', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FileText size={16} />
        </div>
      )
    },
    {
      value: 'WATER_BILL',
      label: 'Water Bill / Tanker',
      subtitle: 'BWSSB, water supply tanker',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: '#E0F2FE', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Droplet size={16} />
        </div>
      )
    },
    {
      value: 'WARRANTY_CARD',
      label: 'Appliance Warranty Card',
      subtitle: 'Fridge, Washing machine, TV warranty',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: '#D1FAE5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ShieldCheck size={16} />
        </div>
      )
    },
    {
      value: 'OTHER',
      label: 'Other Document',
      subtitle: 'Maintenance, society notices',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--bg-app)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Tag size={16} />
        </div>
      )
    }
  ];

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header & Add Button */}
      <div className="vault-heading-row">
        <div className="vault-heading-copy">
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.3px', margin: 0 }}>
            Home Vault & Documents
          </h2>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Electricity meter #696897, agreements, water, warranties
          </span>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary"
          style={{ minHeight: 38, padding: '0 14px', fontSize: 13, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          <Plus size={15} />
          <span>Add Document</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="mobile-scroll-row" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { id: 'ALL', label: 'All Documents' },
          { id: 'ELECTRICITY', label: '⚡ Electricity' },
          { id: 'LEASE_AGREEMENT', label: '📜 Lease Agreement' },
          { id: 'WATER_BILL', label: '💧 Water Bill' },
          { id: 'WARRANTY_CARD', label: '🛡️ Warranties' },
          { id: 'OTHER', label: '📋 Other' }
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => setCategoryFilter(c.id)}
            className={`filter-pill ${categoryFilter === c.id ? 'active' : ''}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Household Quick Info Banner */}
      <div className="fintech-card" style={{ background: 'var(--bg-card)' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>🏡</span>
          <span>Household & Utility Details</span>
        </div>
        <div className="vault-details-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
          <div style={{ background: 'var(--bg-app)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 11 }}>BESCOM Meter RR #</span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
              <strong style={{ color: 'var(--primary)', fontSize: 14 }}>
                #{family?.electricBillNumber || '696897'}
              </strong>
              <button
                onClick={() => copyToClipboard(String(family?.electricBillNumber || '696897'), 'meter')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                {copiedKey === 'meter' ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
              </button>
            </div>
          </div>

          <div style={{ background: 'var(--bg-app)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 11 }}>House Owner</span>
            <strong style={{ color: 'var(--text-primary)', fontSize: 14, marginTop: 2, display: 'block' }}>
              {family?.ownerName || 'Jayalaxmi'}
            </strong>
          </div>

          <div style={{ background: 'var(--bg-app)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 11 }}>Door / Floor</span>
            <strong style={{ color: 'var(--text-primary)', fontSize: 14, marginTop: 2, display: 'block' }}>
              Door #{family?.doorNo || 1}, Floor {family?.floorNo || 1}
            </strong>
          </div>

          <div style={{ background: 'var(--bg-app)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 11 }}>Referral Access Key</span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
              <strong style={{ color: 'var(--primary)', fontSize: 14 }}>
                {family?.refKey || 'CV0GE'}
              </strong>
              <button
                onClick={() => copyToClipboard(family?.refKey || 'CV0GE', 'refKey')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                {copiedKey === 'refKey' ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Documents List */}
      {loading ? (
        <AppLoader message="Retrieving household documents & bills..." compact />
      ) : documents.length === 0 ? (
        <div className="fintech-card" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-secondary)' }}>
          <FolderLock size={36} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto' }} />
          <p style={{ fontSize: 14 }}>No documents stored in this category yet.</p>
          <button
            onClick={() => setShowAddModal(true)}
            style={{
              marginTop: 10,
              color: 'var(--primary)',
              fontWeight: 600,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 13
            }}
          >
            + Upload New Document
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {documents.map((doc) => (
            <div
              key={doc.docId}
              onClick={() => setInspectedDoc(doc)}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: '14px 16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: 'var(--shadow-sm)',
                transition: 'transform var(--transition-fast)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: 'var(--bg-app)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--border-subtle)',
                    flexShrink: 0
                  }}
                >
                  {getDocCategoryIcon(doc.category)}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {doc.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {doc.accountOrIdentifier ? `#${doc.accountOrIdentifier} • ` : ''}
                    {doc.category.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {doc.fileData && (
                  <span className="badge badge-primary">
                    FILE
                  </span>
                )}
                <span style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
                  View ›
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Document Bottom Sheet with Mobile-Optimized Date Grid */}
      <BottomSheet
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Document"
        subtitle="Store electricity bill, rental agreement, or warranty cards"
      >
        <form onSubmit={handleCreateDocument} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <ReachableSelect
            label="Category"
            title="Select Document Category"
            value={newCategory}
            onChange={(val) => setNewCategory(val)}
            options={docCategoryOptions}
            placeholder="Select document category"
          />

          <div className="input-group">
            <label className="input-label">Document Title</label>
            <input
              type="text"
              className="input-control"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. BESCOM Electricity RR #696897, Rental Agreement 2026"
              required
            />
          </div>

          {/* Standardized Date and Identifier Grid */}
          <div className="date-field-grid">
            <div className="input-group">
              <label className="input-label">Document Date</label>
              <input
                type="date"
                className="input-control"
                value={newDocDate}
                onChange={(e) => setNewDocDate(e.target.value)}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">Account / Meter #</label>
              <input
                type="text"
                className="input-control"
                value={newIdentifier}
                onChange={(e) => setNewIdentifier(e.target.value)}
                placeholder="e.g. #696897"
              />
            </div>
          </div>

          {/* Custom File Upload Dropzone */}
          <div className="input-group">
            <label className="input-label">Upload File (Image or PDF)</label>
            <div
              style={{
                border: '2px dashed var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px',
                textAlign: 'center',
                background: 'var(--bg-app)',
                cursor: 'pointer',
                position: 'relative'
              }}
            >
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileUpload}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer'
                }}
              />
              <UploadCloud size={28} color="var(--primary)" style={{ margin: '0 auto 6px auto' }} />
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                {newFileName ? newFileName : 'Tap to select document file'}
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
                Supports PDF, JPG, PNG up to 10MB
              </span>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Notes & Instructions (Optional)</label>
            <textarea
              className="input-control"
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Important notes, customer care contact, guidelines..."
              style={{ height: 'auto', padding: '10px 14px' }}
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', marginTop: 6 }}
          >
            {isSubmitting ? 'Saving Document...' : 'Save to Vault'}
          </button>
        </form>
      </BottomSheet>

      {/* Document Inspector Bottom Sheet */}
      <BottomSheet
        isOpen={!!inspectedDoc}
        onClose={() => setInspectedDoc(null)}
        title={inspectedDoc?.title}
        subtitle={`Category: ${inspectedDoc?.category?.replace(/_/g, ' ')}`}
      >
        {inspectedDoc && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {inspectedDoc.accountOrIdentifier && (
              <div style={{ background: 'var(--bg-app)', padding: 14, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border-subtle)' }}>
                <div>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block' }}>Account / Identifier</span>
                  <strong style={{ fontSize: 16, color: 'var(--primary)' }}>{inspectedDoc.accountOrIdentifier}</strong>
                </div>
                <button
                  onClick={() => copyToClipboard(inspectedDoc.accountOrIdentifier, 'inspected')}
                  className="btn-secondary"
                  style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }}
                >
                  {copiedKey === 'inspected' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                  <span>{copiedKey === 'inspected' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            {inspectedDoc.description && (
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  Notes & Details
                </span>
                <p style={{ fontSize: 13, color: 'var(--text-primary)', background: 'var(--bg-app)', padding: 12, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  {inspectedDoc.description}
                </p>
              </div>
            )}

            {/* Attached File Preview / Download */}
            {inspectedDoc.fileData && (
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  Attached File
                </span>
                {inspectedDoc.fileData.startsWith('data:image') ? (
                  <div style={{ textAlign: 'center', background: 'var(--bg-app)', padding: 10, borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                    <img src={inspectedDoc.fileData} alt="Document" style={{ maxHeight: 220, borderRadius: 8, maxWidth: '100%' }} />
                  </div>
                ) : (
                  <a
                    href={inspectedDoc.fileData}
                    download={inspectedDoc.fileName || 'document.pdf'}
                    className="btn-secondary"
                    style={{ textDecoration: 'none', width: '100%' }}
                  >
                    <Download size={16} />
                    <span>Download PDF ({inspectedDoc.fileName || 'document.pdf'})</span>
                  </a>
                )}
              </div>
            )}

            <button
              onClick={() => handleDeleteDocument(inspectedDoc.docId)}
              style={{
                minHeight: 46,
                background: 'var(--error-bg)',
                color: 'var(--error-text)',
                border: '1.5px solid var(--error-border)',
                borderRadius: 'var(--radius-md)',
                padding: '0 16px',
                fontWeight: 600,
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer',
                marginTop: 8
              }}
            >
              <Trash2 size={16} />
              <span>Delete Document</span>
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
