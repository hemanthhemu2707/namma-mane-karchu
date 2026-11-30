import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import {
  FolderLock,
  Plus,
  Zap,
  FileText,
  Droplet,
  ShieldCheck,
  Copy,
  Download,
  Trash2,
  Check,
  UploadCloud,
  Tag,
  Paperclip,
  X,
  FileText as FileIcon,
  Eye,
  ExternalLink,
  ChevronRight,
  Maximize2,
  Share2,
  Search,
  RotateCw
} from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import { AppLoader } from '../components/AppLoader';

export interface VaultFileItem {
  name: string;
  mimeType: string;
  data: string;
  size?: number;
}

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
  const [newWarrantyExpiry, setNewWarrantyExpiry] = useState<string>('');
  const [newAmcDueDate, setNewAmcDueDate] = useState<string>('');
  const [newServiceContact, setNewServiceContact] = useState<string>('');
  const [newDescription, setNewDescription] = useState<string>('');
  const [newFiles, setNewFiles] = useState<VaultFileItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Inspector State
  const [inspectedDoc, setInspectedDoc] = useState<any>(null);
  const [isUpdatingFiles, setIsUpdatingFiles] = useState<boolean>(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

  const getExpiryBadge = (dateStr?: string, labelPrefix = 'Warranty') => {
    if (!dateStr) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const target = new Date(dateStr);
    const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return { text: `${labelPrefix} Expired`, color: '#EF4444', bg: '#FEE2E2', isUrgent: true };
    }
    if (diffDays <= 30) {
      return { text: `${labelPrefix}: ${diffDays}d left`, color: '#D97706', bg: '#FEF3C7', isUrgent: true };
    }
    return { text: `${labelPrefix}: ${diffDays}d left`, color: '#059669', bg: '#D1FAE5', isUrgent: false };
  };

  const urgentAlerts = React.useMemo(() => {
    return documents.filter((d) => {
      const wBadge = getExpiryBadge(d.warrantyExpiryDate, 'Warranty');
      const aBadge = getExpiryBadge(d.amcDueDate, 'AMC');
      return (wBadge && wBadge.isUrgent) || (aBadge && aBadge.isUrgent);
    });
  }, [documents]);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.getDocuments({
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        search: search.trim() || undefined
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

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const readFileAsVaultItem = (file: File): Promise<VaultFileItem> => {
    return new Promise((resolve) => {
      // Check PDF file size limit (3.5MB max for fast cloud storage)
      if (file.type === 'application/pdf' && file.size > 3.5 * 1024 * 1024) {
        alert(`"${file.name}" exceeds 3.5MB limit. Please select a smaller or compressed PDF.`);
        return;
      }

      const isImage = file.type.startsWith('image/');
      const reader = new FileReader();

      if (isImage) {
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            // Compress down to 1200px max dimension and 0.68 quality (approx 120-180KB each)
            const maxDim = 1200;
            let width = img.width;
            let height = img.height;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
              resolve({
                name: file.name,
                mimeType: 'image/jpeg',
                data: dataUrl,
                size: Math.round((dataUrl.length * 3) / 4)
              });
              return;
            }
            resolve({
              name: file.name,
              mimeType: file.type || 'image/jpeg',
              data: e.target?.result as string,
              size: file.size
            });
          };
          img.onerror = () => {
            resolve({
              name: file.name,
              mimeType: file.type || 'image/jpeg',
              data: e.target?.result as string,
              size: file.size
            });
          };
          img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = (e) => {
          resolve({
            name: file.name,
            mimeType: file.type || 'application/pdf',
            data: e.target?.result as string,
            size: file.size
          });
        };
        reader.readAsDataURL(file);
      }
    });
  };

  const shareVaultFile = async (file: VaultFileItem) => {
    try {
      const isPdf = file.mimeType?.includes('pdf') || file.data?.startsWith('data:application/pdf');
      const mime = isPdf ? 'application/pdf' : 'image/jpeg';
      const ext = isPdf ? '.pdf' : '.jpg';
      const cleanName = file.name ? (file.name.includes('.') ? file.name : `${file.name}${ext}`) : `document${ext}`;

      const res = await fetch(file.data);
      const blob = await res.blob();
      const fileObj = new window.File([blob], cleanName, { type: mime });

      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [fileObj] })) {
        await navigator.share({
          files: [fileObj],
          title: cleanName
        });
        return;
      }

      // Fallback: download
      const a = document.createElement('a');
      a.href = file.data;
      a.download = cleanName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Failed to share file:', err);
      }
    }
  };

  const handleMultipleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setSaveError(null);
    const filePromises: Promise<VaultFileItem>[] = [];
    for (let i = 0; i < selectedFiles.length; i++) {
      filePromises.push(readFileAsVaultItem(selectedFiles[i]));
    }

    const loaded = await Promise.all(filePromises);
    const valid = loaded.filter(Boolean);
    setNewFiles((prev) => [...prev, ...valid]);
    e.target.value = '';
  };

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setSaveError('Please enter a document title.');
      return;
    }

    try {
      setIsSubmitting(true);
      setSaveError(null);
      await api.createDocument({
        category: newCategory,
        title: newTitle.trim(),
        accountOrIdentifier: newIdentifier.trim(),
        description: newDescription.trim() ? `${newDescription.trim()} (Date: ${newDocDate})` : `Date: ${newDocDate}`,
        warrantyExpiryDate: newWarrantyExpiry || null,
        amcDueDate: newAmcDueDate || null,
        serviceContact: newServiceContact.trim() || null,
        files: newFiles,
        fileName: newFiles[0]?.name || null,
        mimeType: newFiles[0]?.mimeType || null,
        fileData: newFiles[0]?.data || null
      });

      setShowAddModal(false);
      setNewTitle('');
      setNewIdentifier('');
      setNewDescription('');
      setNewWarrantyExpiry('');
      setNewAmcDueDate('');
      setNewServiceContact('');
      setNewFiles([]);
      setSaveError(null);
      loadDocuments();
    } catch (err: any) {
      console.error('Failed to create document:', err);
      setSaveError(err.message || 'Failed to save document. Please check file sizes and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddFilesToExistingDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0 || !inspectedDoc) return;

    try {
      setIsUpdatingFiles(true);
      const filePromises: Promise<VaultFileItem>[] = [];
      for (let i = 0; i < selectedFiles.length; i++) {
        filePromises.push(readFileAsVaultItem(selectedFiles[i]));
      }
      const newItems = await Promise.all(filePromises);
      const existingFiles: VaultFileItem[] = inspectedDoc.files || [];
      const updatedFiles = [...existingFiles, ...newItems];

      await api.updateDocument(inspectedDoc.docId, {
        files: updatedFiles
      });

      const updatedDoc = { ...inspectedDoc, files: updatedFiles };
      setInspectedDoc(updatedDoc);
      loadDocuments();
    } catch (err) {
      console.error('Failed to attach files:', err);
    } finally {
      setIsUpdatingFiles(false);
      e.target.value = '';
    }
  };

  const handleRemoveFileFromExistingDoc = async (fileIndex: number) => {
    if (!inspectedDoc) return;
    const existingFiles: VaultFileItem[] = inspectedDoc.files || [];
    const updatedFiles = existingFiles.filter((_, i) => i !== fileIndex);

    try {
      setIsUpdatingFiles(true);
      await api.updateDocument(inspectedDoc.docId, {
        files: updatedFiles
      });
      const updatedDoc = { ...inspectedDoc, files: updatedFiles };
      setInspectedDoc(updatedDoc);
      loadDocuments();
    } catch (err) {
      console.error('Failed to remove file from document:', err);
    } finally {
      setIsUpdatingFiles(false);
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
          onClick={() => {
            setNewFiles([]);
            setShowAddModal(true);
          }}
          className="btn-primary"
          style={{ minHeight: 38, padding: '0 14px', fontSize: 13, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          <Plus size={15} />
          <span>Add Document</span>
        </button>
      </div>

      {/* Search Input Bar with Loading Spinner */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadDocuments();
        }}
        style={{ display: 'flex', gap: 8, width: '100%' }}
      >
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} color="var(--text-tertiary)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="input-control"
            placeholder="Search documents, meter #, bills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: 36, height: 40, fontSize: 13 }}
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
              }}
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}
            >
              <X size={15} />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="btn-primary"
          disabled={loading}
          style={{ height: 40, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, flexShrink: 0 }}
        >
          {loading ? (
            <>
              <RotateCw size={14} className="spin" />
              <span>Searching...</span>
            </>
          ) : (
            <>
              <Search size={14} />
              <span>Search</span>
            </>
          )}
        </button>
      </form>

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

      {/* Urgent Warranty & AMC Alerts Banner */}
      {urgentAlerts.length > 0 && (
        <div style={{ background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.12) 0%, rgba(245, 158, 11, 0.12) 100%)', border: '1.5px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-lg)', padding: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <span>⚠️</span>
            <span>Upcoming Warranty Expiry & Service Due ({urgentAlerts.length})</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {urgentAlerts.map((d) => {
              const wBadge = getExpiryBadge(d.warrantyExpiryDate, 'Warranty');
              const aBadge = getExpiryBadge(d.amcDueDate, 'AMC');
              return (
                <div
                  key={d.docId}
                  onClick={() => setInspectedDoc(d)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', background: 'var(--bg-card)', borderRadius: 8, cursor: 'pointer', fontSize: 12 }}
                >
                  <strong style={{ color: 'var(--text-primary)' }}>{d.title}</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {wBadge && (
                      <span style={{ background: wBadge.bg, color: wBadge.color, padding: '2px 6px', borderRadius: 6, fontWeight: 700, fontSize: 10 }}>
                        {wBadge.text}
                      </span>
                    )}
                    {aBadge && (
                      <span style={{ background: aBadge.bg, color: aBadge.color, padding: '2px 6px', borderRadius: 6, fontWeight: 700, fontSize: 10 }}>
                        {aBadge.text}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Documents List */}
      {loading ? (
        <AppLoader message="Retrieving household documents & bills..." compact />
      ) : documents.length === 0 ? (
        <div className="fintech-card" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-secondary)' }}>
          <FolderLock size={36} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto' }} />
          <p style={{ fontSize: 14 }}>No documents stored in this category yet.</p>
          <button
            onClick={() => {
              setNewFiles([]);
              setShowAddModal(true);
            }}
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
          {documents.map((doc) => {
            const filesCount = Array.isArray(doc.files) && doc.files.length > 0
              ? doc.files.length
              : (doc.fileData ? 1 : 0);

            return (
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

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {(() => {
                    const wBadge = getExpiryBadge(doc.warrantyExpiryDate, 'Warranty');
                    const aBadge = getExpiryBadge(doc.amcDueDate, 'AMC');
                    const badge = wBadge || aBadge;
                    if (!badge) return null;
                    return (
                      <span
                        style={{
                          background: badge.bg,
                          color: badge.color,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '3px 6px',
                          borderRadius: 6,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {badge.text}
                      </span>
                    );
                  })()}

                  {filesCount > 0 && (
                    <span
                      className="badge badge-primary"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        padding: '4px 8px'
                      }}
                    >
                      <Paperclip size={12} />
                      <span>{filesCount === 1 ? '1 File' : `${filesCount} Files`}</span>
                    </span>
                  )}
                  <span style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
                    View ›
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Document Bottom Sheet with Multi-File Upload Dropzone */}
      <BottomSheet
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Document"
        subtitle="Store electricity bill, rental agreement, or warranty cards"
      >
        <form onSubmit={handleCreateDocument} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {saveError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--error-bg)',
                color: 'var(--error-text)',
                fontSize: 13,
                border: '1px solid var(--error-border)'
              }}
            >
              <X size={16} style={{ flexShrink: 0 }} />
              <span>{saveError}</span>
            </div>
          )}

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

          {/* Date and Identifier Grid */}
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

          {/* Multi-File Upload Dropzone */}
          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="input-label" style={{ margin: 0 }}>
                Attach Files (Multiple Images or PDFs)
              </label>
              {newFiles.length > 0 && (
                <span style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>
                  {newFiles.length} {newFiles.length === 1 ? 'file' : 'files'} selected
                </span>
              )}
            </div>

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
                multiple
                accept="image/*,application/pdf"
                onChange={handleMultipleFilesUpload}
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
                {newFiles.length > 0 ? '+ Tap to add more files' : 'Tap to select document files'}
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
                Select multiple photos or PDFs (up to 10MB per file)
              </span>
            </div>

            {/* Staged Files Preview List */}
            {newFiles.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {newFiles.map((file, idx) => {
                  const isImg = file.mimeType.startsWith('image/');
                  return (
                    <div
                      key={`staged_${idx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 10,
                        fontSize: 12
                      }}
                    >
                      <div
                        onClick={() => {
                          if (isImg) {
                            setLightboxImage({ src: file.data, title: file.name });
                          } else {
                            window.open(file.data, '_blank');
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1, cursor: 'pointer' }}
                        title="Click to preview file"
                      >
                        {isImg ? (
                          <div style={{ position: 'relative', width: 36, height: 36, borderRadius: 6, overflow: 'hidden', flexShrink: 0 }}>
                            <img
                              src={file.data}
                              alt="preview"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Eye size={12} color="#fff" />
                            </div>
                          </div>
                        ) : (
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 6,
                              background: '#EF44441A',
                              color: '#EF4444',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <FileText size={18} />
                          </div>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {file.name}
                          </div>
                          <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
                            {isImg ? 'Photo • Tap to preview' : 'PDF • Tap to open'} {file.size ? `• ${formatFileSize(file.size)}` : ''}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveNewFile(idx)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-tertiary)',
                          cursor: 'pointer',
                          padding: 6,
                          borderRadius: 6,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        title="Remove file"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Warranty & AMC Expiry Tracker Fields */}
          <div style={{ background: 'var(--bg-app)', padding: 12, borderRadius: 12, border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={15} color="#10B981" />
              <span>Warranty & Service Tracker (Optional)</span>
            </div>
            <div className="date-field-grid">
              <div className="input-group">
                <label className="input-label" style={{ fontSize: 11 }}>Warranty Expiry Date</label>
                <input
                  type="date"
                  className="input-control"
                  value={newWarrantyExpiry}
                  onChange={(e) => setNewWarrantyExpiry(e.target.value)}
                />
              </div>
              <div className="input-group">
                <label className="input-label" style={{ fontSize: 11 }}>Next Service / AMC Due</label>
                <input
                  type="date"
                  className="input-control"
                  value={newAmcDueDate}
                  onChange={(e) => setNewAmcDueDate(e.target.value)}
                />
              </div>
            </div>
            <div className="input-group">
              <label className="input-label" style={{ fontSize: 11 }}>Customer Care / Service Contact</label>
              <input
                type="text"
                className="input-control"
                value={newServiceContact}
                onChange={(e) => setNewServiceContact(e.target.value)}
                placeholder="e.g. 1800-209-5511 (LG), Urban Company tech"
              />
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
            {isSubmitting
              ? 'Saving Document...'
              : `Save to Vault ${newFiles.length > 0 ? `(${newFiles.length} ${newFiles.length === 1 ? 'file' : 'files'})` : ''}`}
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

            {/* Warranty & Service Details */}
            {(inspectedDoc.warrantyExpiryDate || inspectedDoc.amcDueDate || inspectedDoc.serviceContact) && (
              <div style={{ background: 'var(--bg-app)', padding: 12, borderRadius: 12, border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={16} color="#10B981" />
                  <span>Warranty & AMC Information</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                  {inspectedDoc.warrantyExpiryDate && (
                    <div style={{ background: 'var(--bg-card)', padding: '8px 10px', borderRadius: 8 }}>
                      <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 10 }}>Warranty Expiry</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{new Date(inspectedDoc.warrantyExpiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                      {(() => {
                        const b = getExpiryBadge(inspectedDoc.warrantyExpiryDate, 'Warranty');
                        if (!b) return null;
                        return (
                          <span style={{ display: 'block', marginTop: 2, color: b.color, fontWeight: 700, fontSize: 10 }}>
                            {b.text}
                          </span>
                        );
                      })()}
                    </div>
                  )}

                  {inspectedDoc.amcDueDate && (
                    <div style={{ background: 'var(--bg-card)', padding: '8px 10px', borderRadius: 8 }}>
                      <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: 10 }}>Next AMC Service</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{new Date(inspectedDoc.amcDueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                      {(() => {
                        const b = getExpiryBadge(inspectedDoc.amcDueDate, 'AMC');
                        if (!b) return null;
                        return (
                          <span style={{ display: 'block', marginTop: 2, color: b.color, fontWeight: 700, fontSize: 10 }}>
                            {b.text}
                          </span>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {inspectedDoc.serviceContact && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--bg-card)', borderRadius: 8, fontSize: 12 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Service Phone: <strong>{inspectedDoc.serviceContact}</strong></span>
                    <a
                      href={`tel:${inspectedDoc.serviceContact.replace(/[^0-9+]/g, '')}`}
                      style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none', fontSize: 11 }}
                    >
                      Call Now 📞
                    </a>
                  </div>
                )}
              </div>
            )}

            {inspectedDoc.description && (
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  Notes & Details
                </span>
                <p style={{ fontSize: 13, color: 'var(--text-primary)', background: 'var(--bg-app)', padding: 12, borderRadius: 10, border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap', margin: 0 }}>
                  {inspectedDoc.description}
                </p>
              </div>
            )}

            {/* Attached Files Section (Multiple Files Supported) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Paperclip size={15} color="var(--primary)" />
                  <span>
                    Attached Files ({Array.isArray(inspectedDoc.files) ? inspectedDoc.files.length : (inspectedDoc.fileData ? 1 : 0)})
                  </span>
                </span>

                {/* Attach More Files Input Button */}
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12,
                    color: 'var(--primary)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: '4px 8px',
                    borderRadius: 8,
                    background: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <Plus size={13} />
                  <span>{isUpdatingFiles ? 'Attaching...' : 'Add File'}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={handleAddFilesToExistingDoc}
                    disabled={isUpdatingFiles}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {/* Files Cards */}
              {(() => {
                const filesList: VaultFileItem[] = Array.isArray(inspectedDoc.files) && inspectedDoc.files.length > 0
                  ? inspectedDoc.files
                  : (inspectedDoc.fileData ? [{
                      name: inspectedDoc.fileName || 'document',
                      mimeType: inspectedDoc.mimeType || 'image/jpeg',
                      data: inspectedDoc.fileData
                    }] : []);

                if (filesList.length === 0) {
                  return (
                    <div style={{ padding: '16px', background: 'var(--bg-app)', borderRadius: 12, textAlign: 'center', border: '1px dashed var(--border-subtle)' }}>
                      <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No files attached to this document yet.</span>
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {filesList.map((file, idx) => {
                      const isImg = file.mimeType?.startsWith('image/') || file.data?.startsWith('data:image');

                      return (
                        <div
                          key={`file_card_${idx}`}
                          style={{
                            background: 'var(--bg-app)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 12,
                            padding: 12,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 10
                          }}
                        >
                          {/* File header row */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)' }}>
                                #{idx + 1}
                              </span>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: 'var(--text-primary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {file.name || `File ${idx + 1}`}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {/* Direct Share button */}
                              <button
                                type="button"
                                onClick={() => shareVaultFile(file)}
                                className="btn-secondary"
                                style={{
                                  minHeight: 30,
                                  padding: '0 8px',
                                  fontSize: 11,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                                title="Share File directly"
                              >
                                <Share2 size={13} />
                                <span>Share</span>
                              </button>

                              {/* Download link */}
                              <a
                                href={file.data}
                                download={file.name || `document_${idx + 1}`}
                                className="btn-secondary"
                                style={{
                                  minHeight: 30,
                                  padding: '0 8px',
                                  fontSize: 11,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                                title="Download File"
                              >
                                <Download size={13} />
                                <span>Save</span>
                              </a>

                              {/* Remove individual file */}
                              {filesList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFileFromExistingDoc(idx)}
                                  disabled={isUpdatingFiles}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--error-text)',
                                    cursor: 'pointer',
                                    padding: 4,
                                    borderRadius: 6,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title="Remove this file"
                                >
                                  <X size={15} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Preview container */}
                          {isImg ? (
                            <div
                              onClick={() => setLightboxImage({ src: file.data, title: file.name || `Document ${idx + 1}` })}
                              style={{
                                textAlign: 'center',
                                background: 'var(--bg-card)',
                                padding: 8,
                                borderRadius: 8,
                                cursor: 'zoom-in',
                                position: 'relative'
                              }}
                            >
                              <img
                                src={file.data}
                                alt={file.name || 'document'}
                                style={{
                                  maxHeight: 200,
                                  borderRadius: 6,
                                  maxWidth: '100%',
                                  objectFit: 'contain'
                                }}
                              />
                              <div
                                style={{
                                  position: 'absolute',
                                  bottom: 12,
                                  right: 12,
                                  background: 'rgba(0,0,0,0.65)',
                                  color: '#fff',
                                  borderRadius: 6,
                                  padding: '3px 8px',
                                  fontSize: 11,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                              >
                                <Maximize2 size={11} />
                                <span>Tap to expand</span>
                              </div>
                            </div>
                          ) : (
                            <div
                              style={{
                                padding: 12,
                                background: 'var(--bg-card)',
                                borderRadius: 8,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{ width: 36, height: 36, borderRadius: 8, background: '#EF44441A', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <FileText size={18} />
                                </div>
                                <div>
                                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block' }}>PDF Document</span>
                                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Ready for view or download</span>
                                </div>
                              </div>

                              <a
                                href={file.data}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary"
                                style={{
                                  minHeight: 34,
                                  padding: '0 12px',
                                  fontSize: 12,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6
                                }}
                              >
                                <ExternalLink size={14} />
                                <span>Open PDF</span>
                              </a>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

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
              <span>Delete Entire Document</span>
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Lightbox / Full-Screen Image Preview Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.92)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              maxWidth: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
                color: '#fff'
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600 }}>{lightboxImage.title}</span>
              <button
                onClick={() => setLightboxImage(null)}
                style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  border: 'none',
                  color: '#fff',
                  borderRadius: '50%',
                  width: 32,
                  height: 32,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              style={{
                maxWidth: '100%',
                maxHeight: '80vh',
                borderRadius: 8,
                objectFit: 'contain'
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
