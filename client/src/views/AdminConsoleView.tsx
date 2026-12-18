import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import {
  Shield,
  Home,
  Calendar,
  Users,
  Tags,
  Mail,
  Bell,
  Check,
  X,
  UserCheck,
  UserX,
  ShieldCheck,
  ShieldAlert,
  Save,
  Send,
  Plus,
  RefreshCw,
  Phone,
  Smartphone,
  QrCode,
  MessageCircle,
  CreditCard,
  MapPin,
  Zap,
  Info,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Search,
  Sliders,
  Copy,
  Eye,
  EyeOff,
  Wifi,
  Droplet,
  Flame,
  Key,
  FileText,
  ExternalLink,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import { AppLoader } from '../components/AppLoader';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { AdminFormTab } from '../components/AdminNavigationDock';
import { CategoryIconBadge } from '../utils/categoryIcons';
import { openWhatsAppReminder } from '../utils/whatsappReminder';
import { PushNotificationCard } from '../components/PushNotificationCard';
import { isValidUpi, isValidPhone } from '../utils/validation';

interface AdminConsoleViewProps {
  activeForm?: AdminFormTab;
  setActiveForm?: (form: AdminFormTab) => void;
  onPendingCountChange?: (count: number) => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  activeForm: externalActiveForm,
  setActiveForm: externalSetActiveForm,
  onPendingCountChange
}) => {
  const { family, members, refreshProfile, user } = useAuth();
  const [internalActiveForm, setInternalActiveForm] = useState<AdminFormTab>('HOUSEHOLD');
  const activeForm = externalActiveForm || internalActiveForm;
  const setActiveForm = externalSetActiveForm || setInternalActiveForm;

  const [loading, setLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    type?: 'danger' | 'warning' | 'info' | 'primary';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Form 1: Household Profile Fields (Pre-populated from family context)
  const [famName, setFamName] = useState<string>(() => family?.name || '');
  const [homeName, setHomeName] = useState<string>(() => family?.homeName || family?.name || '');
  const [homeLocation, setHomeLocation] = useState<string>(() => family?.homeLocation || '');
  const [electricBillNumber, setElectricBillNumber] = useState<string>(() =>
    family?.electricBillNumber ? String(family.electricBillNumber) : '696897'
  );
  const [ownerName, setOwnerName] = useState<string>(() => family?.ownerName || 'Jayalaxmi');
  const [ownerMobile, setOwnerMobile] = useState<string>(() =>
    family?.ownerMobile && family?.ownerMobile !== 'NA' ? family.ownerMobile : ''
  );
  const [doorNo, setDoorNo] = useState<string>(() => (family?.doorNo ? String(family.doorNo) : '206'));
  const [floorNo, setFloorNo] = useState<string>(() => (family?.floorNo ? String(family.floorNo) : '2'));
  const [monthlyBudget, setMonthlyBudget] = useState<string>('20000');

  // Form 2: Bill Cycle Fields
  const [billCycleStartDay, setBillCycleStartDay] = useState<number>(() => family?.billCycleStartDay || 10);

  // Form 3: Members & Roster
  const [householdMembers, setHouseholdMembers] = useState<any[]>(members);
  const [pendingMembers, setPendingMembers] = useState<any[]>([]);

  // Keep form in sync whenever family context updates
  useEffect(() => {
    if (family) {
      if (family.name) setFamName((prev) => prev || family.name || '');
      if (family.homeName || family.name) setHomeName((prev) => prev || family.homeName || family.name || '');
      if (family.homeLocation) setHomeLocation((prev) => prev || family.homeLocation || '');
      if (family.electricBillNumber) setElectricBillNumber((prev) => prev || String(family.electricBillNumber));
      if (family.ownerName) setOwnerName((prev) => prev || family.ownerName || '');
      if (family.ownerMobile && family.ownerMobile !== 'NA') setOwnerMobile((prev) => prev || family.ownerMobile || '');
      if (family.doorNo) setDoorNo((prev) => prev || String(family.doorNo));
      if (family.floorNo) setFloorNo((prev) => prev || String(family.floorNo));
      if (family.billCycleStartDay) setBillCycleStartDay(family.billCycleStartDay);
    }
  }, [family]);

  // Form 4: Customizable Household Info & Utilities (To-Do & Custom Details)
  const [householdInfoItems, setHouseholdInfoItems] = useState<any[]>([]);
  const [infoSearch, setInfoSearch] = useState<string>('');
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);
  const [editingInfoItem, setEditingInfoItem] = useState<any | null>(null);
  const [infoTitle, setInfoTitle] = useState<string>('');
  const [infoValue, setInfoValue] = useState<string>('');
  const [infoTag, setInfoTag] = useState<string>('GENERAL');
  const [infoIcon, setInfoIcon] = useState<string>('zap');
  const [infoHasCopy, setInfoHasCopy] = useState<boolean>(true);
  const [infoActionType, setInfoActionType] = useState<string>('NONE');
  const [infoActionValue, setInfoActionValue] = useState<string>('');
  const [infoIsActive, setInfoIsActive] = useState<boolean>(true);

  // Form 5: Categories (Full CRUD: Create, Read, Update, Delete)
  const [categories, setCategories] = useState<any[]>([]);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatDesc, setNewCatDesc] = useState<string>('');
  const [newCatBudget, setNewCatBudget] = useState<string>('');
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [editCatName, setEditCatName] = useState<string>('');
  const [editCatDesc, setEditCatDesc] = useState<string>('');
  const [editCatBudget, setEditCatBudget] = useState<string>('');

  // Form 5: Alerts - Sub Tabs (Web Push, WhatsApp Web Bot, Email SMTP, Settlement Reminders)
  const [alertsSubTab, setAlertsSubTab] = useState<'PUSH' | 'WHATSAPP' | 'SMTP' | 'REMINDERS'>('PUSH');

  // WhatsApp Web Bot State
  const [waConnected, setWaConnected] = useState<boolean>(false);
  const [waPhone, setWaPhone] = useState<string>('');
  const [waUserName, setWaUserName] = useState<string>('');
  const [waQrDataUrl, setWaQrDataUrl] = useState<string | null>(null);
  const [waLoadingQr, setWaLoadingQr] = useState<boolean>(false);
  const [waGroupJid, setWaGroupJid] = useState<string>('');
  const [waGroupName, setWaGroupName] = useState<string>('');
  const [waAutoDaily, setWaAutoDaily] = useState<boolean>(true);
  const [waAutoInstant, setWaAutoInstant] = useState<boolean>(true);
  const [waSendTarget, setWaSendTarget] = useState<'GROUP' | 'INDIVIDUAL' | 'BOTH'>('BOTH');
  const [waGroupsList, setWaGroupsList] = useState<Array<{ id: string; name: string; participantsCount: number }>>([]);
  const [waLoadingGroups, setWaLoadingGroups] = useState<boolean>(false);
  const [isSendingWaTest, setIsSendingWaTest] = useState<boolean>(false);

  // WhatsApp Pairing Mode & Live Stream State
  const [waPairingMode, setWaPairingMode] = useState<'CODE' | 'QR'>('CODE');
  const [waPairingPhone, setWaPairingPhone] = useState<string>('');
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waPairingStatus, setWaPairingStatus] = useState<string>('');
  const [waCopiedCode, setWaCopiedCode] = useState<boolean>(false);
  const waStreamCancelRef = React.useRef<(() => void) | null>(null);

  // Email SMTP Configuration & Reminders
  const [smtpHost, setSmtpHost] = useState<string>('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState<number>(587);
  const [smtpUser, setSmtpUser] = useState<string>('');
  const [smtpPass, setSmtpPass] = useState<string>('');
  const [hasConfiguredPassword, setHasConfiguredPassword] = useState<boolean>(false);
  const [showSmtpPass, setShowSmtpPass] = useState<boolean>(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState<string>('nammamanekarchu@gmail.com');
  const [reminderDayOfMonth, setReminderDayOfMonth] = useState<number>(1);
  const [autoRemindersEnabled, setAutoRemindersEnabled] = useState<boolean>(false);
  const [dailyDigestEnabled, setDailyDigestEnabled] = useState<boolean>(true);
  const [instantExpenseEmailEnabled, setInstantExpenseEmailEnabled] = useState<boolean>(true);
  const [morningDigestTime, setMorningDigestTime] = useState<string>('08:00');
  const [eveningDigestTime, setEveningDigestTime] = useState<string>('20:00');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState<boolean>(false);

  // Settlement Reminder Dispatch
  const [selectedDebtorId, setSelectedDebtorId] = useState<number>(0);
  const [customReminderMsg, setCustomReminderMsg] = useState<string>(
    'Please settle your monthly household balance via UPI before the current bill cycle ends.'
  );

  const displayMembers = householdMembers.length > 0 ? householdMembers : members;

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [settingsResSettled, pendingResSettled, catResSettled, meResSettled, infoResSettled] =
        await Promise.allSettled([
          api.getAdminSettings(),
          api.getPendingMembers(),
          api.getCategories(),
          api.getMe(),
          api.getHouseholdInfo(false)
        ]);

      if (infoResSettled.status === 'fulfilled' && infoResSettled.value.success) {
        setHouseholdInfoItems(infoResSettled.value.items || []);
      }

      if (settingsResSettled.status === 'fulfilled' && settingsResSettled.value.success && settingsResSettled.value.household) {
        const h = settingsResSettled.value.household;
        if (h.famName) setFamName(h.famName);
        if (h.homeName) setHomeName(h.homeName);
        if (h.homeLocation) setHomeLocation(h.homeLocation);
        if (h.electricBillNumber) setElectricBillNumber(String(h.electricBillNumber));
        if (h.ownerName) setOwnerName(h.ownerName);
        if (h.ownerMobile && h.ownerMobile !== 'NA') setOwnerMobile(h.ownerMobile);
        if (h.doorNo) setDoorNo(String(h.doorNo));
        if (h.floorNo) setFloorNo(String(h.floorNo));
        if (h.billCycleStartDay) setBillCycleStartDay(h.billCycleStartDay);
        if (h.monthlyBudget !== undefined && h.monthlyBudget !== null) setMonthlyBudget(String(h.monthlyBudget));

        if (settingsResSettled.value.members && Array.isArray(settingsResSettled.value.members) && settingsResSettled.value.members.length > 0) {
          setHouseholdMembers(settingsResSettled.value.members);
        } else if (meResSettled.status === 'fulfilled' && meResSettled.value.success && Array.isArray(meResSettled.value.members) && meResSettled.value.members.length > 0) {
          setHouseholdMembers(meResSettled.value.members);
        }

        if (settingsResSettled.value.emailConfig) {
          const e = settingsResSettled.value.emailConfig;
          setSmtpHost(e.smtpHost || 'smtp.gmail.com');
          setSmtpPort(e.smtpPort || 587);
          setSmtpUser(e.smtpUser || '');
          setSmtpFromEmail(e.smtpFromEmail || 'nammamanekarchu@gmail.com');
          setReminderDayOfMonth(e.reminderDayOfMonth || 1);
          setAutoRemindersEnabled(e.autoRemindersEnabled || false);
          setDailyDigestEnabled(e.dailyDigestEnabled !== false);
          setInstantExpenseEmailEnabled(e.instantExpenseEmailEnabled !== false);
          setMorningDigestTime(e.morningDigestTime || '08:00');
          setEveningDigestTime(e.eveningDigestTime || '20:00');
          if (e.hasConfiguredPassword) {
            setHasConfiguredPassword(true);
          }
        }
      } else if (meResSettled.status === 'fulfilled' && meResSettled.value.success && Array.isArray(meResSettled.value.members) && meResSettled.value.members.length > 0) {
        setHouseholdMembers(meResSettled.value.members);
      }

      if (pendingResSettled.status === 'fulfilled' && pendingResSettled.value.success) {
        const pList = pendingResSettled.value.pendingMembers || [];
        setPendingMembers(pList);
        if (onPendingCountChange) {
          onPendingCountChange(pList.length);
        }
      }

      if (catResSettled.status === 'fulfilled' && catResSettled.value.categories) {
        setCategories(catResSettled.value.categories);
      }
    } catch (err: any) {
      console.error('Failed to load admin settings:', err);
      showNotification(err.message || 'Failed to load admin data.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  useEffect(() => {
    if (members && members.length > 0) {
      setHouseholdMembers(members);
    }
  }, [members]);

  useEffect(() => {
    if (members.length > 0 && (!selectedDebtorId || !members.some(m => m.id === selectedDebtorId))) {
      setSelectedDebtorId(members[0].id);
    }
  }, [members]);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 4000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  // --- FORM 1: Save Household Profile ---
  const handleSaveHouseholdProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await api.updateAdminSettings({
        famName: famName.trim(),
        homeName: homeName.trim(),
        homeLocation: homeLocation.trim(),
        electricBillNumber: Number(electricBillNumber) || 0,
        ownerName: ownerName.trim(),
        ownerMobile: ownerMobile.trim(),
        doorNo: Number(doorNo) || 0,
        floorNo: Number(floorNo) || 0,
        monthlyBudget: Number(monthlyBudget) || 20000
      });
      showNotification('Household profile updated successfully!');
      refreshProfile();
    } catch (err: any) {
      showNotification(err.message || 'Failed to update household profile.', true);
    } finally {
      setIsSaving(false);
    }
  };

  // --- FORM 2: Save Bill Cycle ---
  const handleSaveBillCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await api.updateAdminSettings({
        billCycleStartDay: Number(billCycleStartDay)
      });
      showNotification(`Billing cycle updated! Window now starts on day ${billCycleStartDay} of each month.`);
      refreshProfile();
    } catch (err: any) {
      showNotification(err.message || 'Failed to update bill cycle.', true);
    } finally {
      setIsSaving(false);
    }
  };

  // --- FORM 4: Household Info & Utilities Handlers ---
  const handleToggleInfoActive = async (item: any) => {
    try {
      const nextActive = !item.isActive;
      setHouseholdInfoItems((prev) =>
        prev.map((i) => (i.itemId === item.itemId ? { ...i, isActive: nextActive } : i))
      );
      await api.updateHouseholdInfo(item.itemId, { isActive: nextActive });
      showNotification(`"${item.title}" is now ${nextActive ? 'Active on Dashboard' : 'Inactive'}.`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to update status.', true);
      loadAdminData();
    }
  };

  const handleToggleInfoCopy = async (item: any) => {
    try {
      const nextCopy = !item.hasCopyButton;
      setHouseholdInfoItems((prev) =>
        prev.map((i) => (i.itemId === item.itemId ? { ...i, hasCopyButton: nextCopy } : i))
      );
      await api.updateHouseholdInfo(item.itemId, { hasCopyButton: nextCopy });
      showNotification(`1-Tap copy for "${item.title}" ${nextCopy ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to update copy option.', true);
      loadAdminData();
    }
  };

  const handleDeleteInfoItem = (itemId: number) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Household Detail?',
      message: 'Are you sure you want to continue? This utility or note will be removed from the dashboard.',
      type: 'danger',
      onConfirm: async () => {
        try {
          await api.deleteHouseholdInfo(itemId);
          showNotification('Household detail deleted successfully.');
          setHouseholdInfoItems((prev) => prev.filter((i) => i.itemId !== itemId));
        } catch (err: any) {
          showNotification(err.message || 'Failed to delete detail.', true);
        } finally {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const handleOpenAddInfo = () => {
    setEditingInfoItem(null);
    setInfoTitle('');
    setInfoValue('');
    setInfoTag('GENERAL');
    setInfoIcon('zap');
    setInfoHasCopy(true);
    setInfoActionType('NONE');
    setInfoActionValue('');
    setInfoIsActive(true);
    setShowInfoModal(true);
  };

  const handleOpenEditInfo = (item: any) => {
    setEditingInfoItem(item);
    setInfoTitle(item.title);
    setInfoValue(item.itemValue);
    setInfoTag(item.tag || 'GENERAL');
    setInfoIcon(item.iconType || 'zap');
    setInfoHasCopy(item.hasCopyButton !== false);
    setInfoActionType(item.actionType || 'NONE');
    setInfoActionValue(item.actionValue || '');
    setInfoIsActive(item.isActive !== false);
    setShowInfoModal(true);
  };

  const handleSaveInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoTitle.trim() || !infoValue.trim()) return;

    try {
      setIsSaving(true);
      const payload = {
        title: infoTitle.trim(),
        itemValue: infoValue.trim(),
        tag: infoTag,
        iconType: infoIcon,
        hasCopyButton: infoHasCopy,
        actionType: infoActionType,
        actionValue: infoActionValue.trim() || null,
        isActive: infoIsActive ? 1 : 0
      };

      if (editingInfoItem) {
        await api.updateHouseholdInfo(editingInfoItem.itemId, payload);
        showNotification(`"${infoTitle}" updated successfully!`);
      } else {
        await api.createHouseholdInfo(payload);
        showNotification(`"${infoTitle}" added to household details!`);
      }

      setShowInfoModal(false);
      const res = await api.getHouseholdInfo(false);
      if (res.success) setHouseholdInfoItems(res.items || []);
    } catch (err: any) {
      showNotification(err.message || 'Failed to save household detail.', true);
    } finally {
      setIsSaving(false);
    }
  };

  // --- FORM 3: Member Approval / Reject / Role / Status Actions ---
  const handleApproveMember = async (userId: number) => {
    try {
      await api.approveMember(userId);
      showNotification('Member request approved! Roommate can now sign in.');
      await loadAdminData();
      await refreshProfile();
    } catch (err: any) {
      showNotification(err.message || 'Failed to approve member.', true);
    }
  };

  const handleRejectMember = async (userId: number) => {
    if (!window.confirm('Are you sure you want to decline this registration request?')) return;
    try {
      await api.rejectMember(userId);
      showNotification('Member registration request declined.');
      await loadAdminData();
      await refreshProfile();
    } catch (err: any) {
      showNotification(err.message || 'Failed to reject member.', true);
    }
  };

  const handleToggleActiveStatus = async (userId: number, currentActive: boolean) => {
    try {
      setHouseholdMembers((prev) =>
        prev.map((m) => (m.id === userId ? { ...m, isActive: !currentActive } : m))
      );
      await api.updateMemberRoleOrStatus(userId, { isActive: !currentActive });
      showNotification(`Member marked as ${!currentActive ? 'Active' : 'Inactive'}!`);
      await refreshProfile();
      await loadAdminData();
    } catch (err: any) {
      showNotification(err.message || 'Failed to toggle member active status.', true);
      await loadAdminData();
    }
  };

  const handleToggleAdminRole = async (userId: number, currentAdmin: boolean) => {
    if (userId === user?.id && currentAdmin) {
      if (!window.confirm('Warning: You are revoking your own Administrator access. Continue?')) {
        return;
      }
    }
    try {
      setHouseholdMembers((prev) =>
        prev.map((m) => (m.id === userId ? { ...m, isAdmin: !currentAdmin } : m))
      );
      await api.updateMemberRoleOrStatus(userId, { isAdmin: !currentAdmin });
      showNotification(`Member role updated to ${!currentAdmin ? 'Administrator' : 'Standard Member'}!`);
      await refreshProfile();
      await loadAdminData();
    } catch (err: any) {
      showNotification(err.message || 'Failed to toggle admin role.', true);
      await loadAdminData();
    }
  };

  // --- FORM 4: Create Category ---
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      setIsSaving(true);
      await api.createCategory({
        name: newCatName.trim(),
        description: newCatDesc.trim(),
        budgetCeiling: parseFloat(newCatBudget) || 0
      });
      setNewCatName('');
      setNewCatDesc('');
      setNewCatBudget('');
      showNotification('Category added successfully!');
      loadAdminData();
    } catch (err: any) {
      showNotification(err.message || 'Failed to create category.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCatName.trim()) return;
    try {
      setIsSaving(true);
      await api.updateCategory(editingCategory.id, {
        name: editCatName.trim(),
        description: editCatDesc.trim(),
        budgetCeiling: parseFloat(editCatBudget) || 0
      });
      showNotification(`Category "${editCatName.trim()}" updated successfully!`);
      setEditingCategory(null);
      loadAdminData();
    } catch (err: any) {
      showNotification(err.message || 'Failed to update category.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategory = (catId: number, catName: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Category?',
      message: `Are you sure you want to continue? Category "${catName}" will be deleted. Any existing expenses assigned to it must be reassigned.`,
      type: 'danger',
      onConfirm: async () => {
        try {
          setIsSaving(true);
          const res = await api.deleteCategory(catId);
          if (res.success) {
            showNotification(`Category "${catName}" deleted successfully!`);
            loadAdminData();
          } else {
            showNotification(res.message || 'Failed to delete category.', true);
          }
        } catch (err: any) {
          showNotification(err.message || 'Failed to delete category. It may be used in active expenses.', true);
        } finally {
          setIsSaving(false);
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return categories;
    const q = categorySearch.toLowerCase().trim();
    return categories.filter((c: any) =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.description && c.description.toLowerCase().includes(q))
    );
  }, [categories, categorySearch]);

  const filteredInfoItems = useMemo(() => {
    if (!infoSearch.trim()) return householdInfoItems;
    const q = infoSearch.toLowerCase().trim();
    return householdInfoItems.filter((i: any) =>
      (i.title && i.title.toLowerCase().includes(q)) ||
      (i.itemValue && i.itemValue.toLowerCase().includes(q)) ||
      (i.tag && i.tag.toLowerCase().includes(q))
    );
  }, [householdInfoItems, infoSearch]);

  const renderInfoIcon = (iconType: string) => {
    switch (iconType?.toLowerCase()) {
      case 'zap': return <Zap size={18} />;
      case 'wifi': return <Wifi size={18} />;
      case 'phone': return <Phone size={18} />;
      case 'droplet': return <Droplet size={18} />;
      case 'flame': return <Flame size={18} />;
      case 'key': return <Key size={18} />;
      case 'home': return <Home size={18} />;
      case 'file-text': return <FileText size={18} />;
      default: return <Info size={18} />;
    }
  };

  // --- FORM 5: Save SMTP Config ---
  const handleSaveSmtpConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const cleanPass = smtpPass ? smtpPass.trim().replace(/\s+/g, '') : '';
      const portNum = Number(smtpPort) || 587;
      const isSecure = portNum === 465;

      await api.saveEmailConfig({
        smtpHost: smtpHost.trim(),
        smtpPort: portNum,
        smtpUser: smtpUser.trim(),
        smtpPass: cleanPass,
        smtpFromEmail: smtpFromEmail.trim() || smtpUser.trim(),
        smtpSecure: isSecure,
        reminderDayOfMonth: Number(reminderDayOfMonth) || 1,
        autoRemindersEnabled,
        dailyDigestEnabled,
        instantExpenseEmailEnabled,
        morningDigestTime: morningDigestTime.trim(),
        eveningDigestTime: eveningDigestTime.trim()
      });

      if (cleanPass) {
        setHasConfiguredPassword(true);
        setSmtpPass('');
      }
      showNotification('Email SMTP, Schedule & Reminder settings saved successfully!');
    } catch (err: any) {
      showNotification(err.message || 'Failed to save SMTP configuration.', true);
    } finally {
      setIsSaving(false);
    }
  };

  // Dispatch Test Email to All Household Members
  const handleSendTestEmailToAll = async () => {
    try {
      setIsSendingTestEmail(true);
      const res = await api.sendTestEmailToAllMembers();
      showNotification(res.message || 'Test financial statement email dispatched to all members!');
    } catch (err: any) {
      showNotification(err.message || 'Failed to dispatch test email.', true);
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  // --- FORM 5B: WhatsApp Bot Handlers ---
  const loadWhatsAppStatus = async () => {
    try {
      const res = await api.getWhatsAppStatus();
      if (res && res.success) {
        setWaConnected(Boolean(res.isConnected));
        setWaPhone(res.phoneNumber || '');
        setWaUserName(res.userName || '');
        setWaGroupJid(res.groupJid || '');
        setWaGroupName(res.groupName || '');
        setWaAutoDaily(res.autoSendDaily !== false);
        setWaAutoInstant(res.autoSendInstant !== false);
        setWaSendTarget(res.sendTarget || 'BOTH');
        if (res.qrCodeDataUrl) {
          setWaQrDataUrl(res.qrCodeDataUrl);
        }
      }
    } catch (e) {
      console.error('Failed to load WhatsApp status:', e);
    }
  };

  useEffect(() => {
    if (user && !waPairingPhone) {
      const ph = user.whatsAppNo || user.phoneNumber || '';
      const clean = ph.replace(/\D/g, '').slice(-10);
      if (clean) setWaPairingPhone(clean);
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (waStreamCancelRef.current) {
        waStreamCancelRef.current();
        waStreamCancelRef.current = null;
      }
    };
  }, []);

  const handleStartWaPairing = (mode: 'CODE' | 'QR') => {
    if (waStreamCancelRef.current) {
      waStreamCancelRef.current();
      waStreamCancelRef.current = null;
    }

    setWaLoadingQr(true);
    setWaPairingCode(null);
    setWaQrDataUrl(null);

    if (mode === 'CODE') {
      const clean = waPairingPhone.replace(/\D/g, '').slice(-10);
      if (clean.length !== 10) {
        showNotification('Please enter a valid 10-digit WhatsApp number.', true);
        setWaLoadingQr(false);
        return;
      }

      setWaPairingStatus('Starting secure pairing session...');
      const cancel = api.createWhatsAppLiveStream({
        phoneNumber: clean,
        onMessage: (data) => {
          if (data.type === 'status') {
            setWaPairingStatus(data.message);
          } else if (data.type === 'pairing_code') {
            setWaPairingCode(data.code);
            setWaPairingStatus('Pairing code generated! Enter this 8-digit code in WhatsApp.');
            setWaLoadingQr(false);
          } else if (data.type === 'connected') {
            setWaConnected(true);
            setWaPhone(data.phoneNumber || clean);
            setWaUserName(data.userName || '');
            setWaPairingCode(null);
            setWaPairingStatus('');
            setWaLoadingQr(false);
            showNotification('WhatsApp Web successfully linked and active!');
          } else if (data.type === 'timeout') {
            setWaLoadingQr(false);
            setWaPairingStatus('Session timed out. Tap button to generate new code.');
          } else if (data.type === 'error') {
            setWaLoadingQr(false);
            showNotification(data.message || 'WhatsApp connection error.', true);
          }
        },
        onError: (err) => {
          console.error('WhatsApp live stream error:', err);
          setWaLoadingQr(false);
          setWaPairingStatus('Connection lost. Please tap to retry.');
        }
      });
      waStreamCancelRef.current = cancel;
    } else {
      setWaPairingStatus('Starting live QR stream...');
      const cancel = api.createWhatsAppLiveStream({
        onMessage: (data) => {
          if (data.type === 'status') {
            setWaPairingStatus(data.message);
          } else if (data.type === 'qr') {
            setWaQrDataUrl(data.qrDataUrl);
            setWaPairingStatus('Live QR active! Scan with phone now.');
            setWaLoadingQr(false);
          } else if (data.type === 'connected') {
            setWaConnected(true);
            setWaPhone(data.phoneNumber || '');
            setWaUserName(data.userName || '');
            setWaQrDataUrl(null);
            setWaPairingStatus('');
            setWaLoadingQr(false);
            showNotification('WhatsApp Web successfully linked and active!');
          } else if (data.type === 'timeout') {
            setWaLoadingQr(false);
            setWaPairingStatus('QR session expired. Tap to refresh.');
          } else if (data.type === 'error') {
            setWaLoadingQr(false);
            showNotification(data.message || 'WhatsApp connection error.', true);
          }
        },
        onError: (err) => {
          console.error('WhatsApp live stream QR error:', err);
          setWaLoadingQr(false);
          setWaPairingStatus('Connection lost. Please tap to retry.');
        }
      });
      waStreamCancelRef.current = cancel;
    }
  };

  const handleCopyPairingCode = () => {
    if (!waPairingCode) return;
    const clean = waPairingCode.replace('-', '');
    navigator.clipboard?.writeText(clean);
    setWaCopiedCode(true);
    setTimeout(() => setWaCopiedCode(false), 2000);
    showNotification('Code copied to clipboard!');
  };

  const handleRequestWaPairing = async () => {
    handleStartWaPairing(waPairingMode);
  };

  const handleLoadWaGroups = async () => {
    try {
      setWaLoadingGroups(true);
      const res = await api.getWhatsAppGroups();
      if (res && res.success && Array.isArray(res.groups)) {
        setWaGroupsList(res.groups);
        showNotification(`Found ${res.groups.length} participating WhatsApp groups.`);
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to fetch WhatsApp groups.', true);
    } finally {
      setWaLoadingGroups(false);
    }
  };

  const handleSaveWaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await api.saveWhatsAppConfig({
        groupJid: waGroupJid,
        groupName: waGroupName,
        autoSendDaily: waAutoDaily,
        autoSendInstant: waAutoInstant,
        sendTarget: waSendTarget
      });
      showNotification('WhatsApp automation settings saved successfully!');
    } catch (err: any) {
      showNotification(err.message || 'Failed to save WhatsApp preferences.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTestWaStatement = async () => {
    try {
      setIsSendingWaTest(true);
      const res = await api.sendTestWhatsAppStatement();
      if (res && res.success) {
        showNotification(res.message || 'Test statement sent to WhatsApp!');
      } else {
        showNotification(res.message || 'Failed to send WhatsApp statement.', true);
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to send WhatsApp test statement.', true);
    } finally {
      setIsSendingWaTest(false);
    }
  };

  const handleDisconnectWa = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Unlink WhatsApp Account?',
      message: 'This will disconnect your WhatsApp Web session. Automated WhatsApp statements and alerts will stop until you reconnect.',
      type: 'danger',
      onConfirm: async () => {
        try {
          setIsSaving(true);
          await api.disconnectWhatsApp();
          setWaConnected(false);
          setWaPhone('');
          setWaQrDataUrl(null);
          showNotification('WhatsApp session unlinked successfully.');
        } catch (err: any) {
          showNotification(err.message || 'Failed to disconnect WhatsApp.', true);
        } finally {
          setIsSaving(false);
        }
      }
    });
  };

  // Poll for QR scan / connection when in WhatsApp subtab
  useEffect(() => {
    let interval: any = null;
    if (alertsSubTab === 'WHATSAPP') {
      loadWhatsAppStatus();
      if (!waConnected) {
        interval = setInterval(async () => {
          try {
            const res = await api.getWhatsAppStatus();
            if (res && res.success) {
              if (res.isConnected) {
                setWaConnected(true);
                setWaPhone(res.phoneNumber || '');
                setWaQrDataUrl(null);
              } else if (res.qrCodeDataUrl) {
                setWaQrDataUrl(res.qrCodeDataUrl);
              }
            }
          } catch (e) {}
        }, 3000);
      }
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [alertsSubTab, waConnected]);

  // --- FORM 6: Send Reminder Alert ---
  const handleSendReminderAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtorId) return;
    try {
      setIsSaving(true);
      await api.sendSettlementReminder(selectedDebtorId, customReminderMsg);
      showNotification('Settlement reminder dispatched successfully!');
    } catch (err: any) {
      showNotification(err.message || 'Failed to send reminder alert.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendWhatsAppReminder = () => {
    if (!selectedDebtorId) return;
    const targetMember = householdMembers.find((m) => m.id === selectedDebtorId);
    if (!targetMember) return;
    openWhatsAppReminder({
      memberName: targetMember.name,
      memberPhone: targetMember.phoneNumber,
      amount: 0,
      householdName: family?.name,
      payeeName: user?.name,
      payeeUpiId: user?.upiId
    });
  };

  const billCycleOptions: ReachableOption[] = [
    {
      value: 1,
      label: '1st of each month',
      subtitle: '1st – 30th/31st (Standard Calendar Month)',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Calendar size={16} />
        </div>
      )
    },
    {
      value: 5,
      label: '5th of each month',
      subtitle: '5th – 4th of next month (Post-Payday Cycle)',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Calendar size={16} />
        </div>
      )
    },
    {
      value: 10,
      label: '10th of each month',
      subtitle: '10th – 9th of next month (Rent & Utilities Cycle)',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Calendar size={16} />
        </div>
      )
    },
    {
      value: 15,
      label: '15th of each month',
      subtitle: '15th – 14th of next month (Mid-Month Cycle)',
      icon: (
        <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Calendar size={16} />
        </div>
      )
    }
  ];

  const reminderMemberOptions: ReachableOption[] = useMemo(() => {
    return displayMembers.map((m) => ({
      value: m.id,
      label: `${m.name} ${m.id === user?.id ? '(You)' : ''} ${!m.isActive ? '(Inactive)' : ''}`,
      subtitle: m.phoneNumber && m.phoneNumber !== 'NA' ? m.phoneNumber : m.email,
      icon: (
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            overflow: 'hidden',
            background: m.isActive ? 'var(--primary-subtle)' : 'var(--bg-subtle)',
            color: m.isActive ? 'var(--primary)' : 'var(--text-tertiary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: 12
          }}
        >
          {m.photo ? (
            <img src={m.photo} alt={m.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            m.name.charAt(0).toUpperCase()
          )}
        </div>
      )
    }));
  }, [displayMembers, user]);

  const activeMembersCount = useMemo(() => displayMembers.filter((m) => m.isActive).length, [displayMembers]);
  const inactiveMembersCount = useMemo(() => displayMembers.filter((m) => !m.isActive).length, [displayMembers]);

  if (loading && !famName) {
    return <AppLoader message="Loading household administration..." compact />;
  }

  return (
    <div style={{ padding: '16px 16px 140px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Dynamic Feedback Banner */}
      {successMsg && (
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
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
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
          <span>{errorMsg}</span>
        </div>
      )}

      {/* =========================================================================
          FORM 1: HOUSEHOLD PROFILE FORM
          ========================================================================= */}
      {activeForm === 'HOUSEHOLD' && (
        <form onSubmit={handleSaveHouseholdProfile} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Home size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Household Profile & Address Form
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Configure building address, owner contacts, and BESCOM electricity meter.
              </span>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Household Group Name</label>
            <input
              type="text"
              className="input-control"
              value={famName}
              onChange={(e) => setFamName(e.target.value)}
              placeholder="e.g. Sri Raam Nilaya"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Building / Flat Name</label>
            <input
              type="text"
              className="input-control"
              value={homeName}
              onChange={(e) => setHomeName(e.target.value)}
              placeholder="e.g. Sri Raam Nilaya"
            />
          </div>

          <div className="form-row-2col-compact">
            <div className="input-group">
              <label className="input-label">Door / Flat No.</label>
              <input
                type="number"
                inputMode="numeric"
                className="input-control"
                value={doorNo}
                onChange={(e) => setDoorNo(e.target.value)}
                placeholder="160"
              />
            </div>
            <div className="input-group">
              <label className="input-label">Floor No.</label>
              <input
                type="number"
                inputMode="numeric"
                className="input-control"
                value={floorNo}
                onChange={(e) => setFloorNo(e.target.value)}
                placeholder="2"
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">BESCOM / Electric Consumer ID</label>
            <div style={{ position: 'relative' }}>
              <Zap size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--primary)' }} />
              <input
                type="number"
                inputMode="numeric"
                className="input-control"
                value={electricBillNumber}
                onChange={(e) => setElectricBillNumber(e.target.value)}
                placeholder="696897"
                style={{ paddingLeft: 38 }}
              />
            </div>
            <span className="input-helper">Stored safely for reference when electricity bills arrive.</span>
          </div>

          <div className="responsive-form-grid">
            <div className="input-group">
              <label className="input-label">House Owner / Landlord</label>
              <input
                type="text"
                className="input-control"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Jayalaxmi"
              />
            </div>
            <div className="input-group">
              <label className="input-label">Owner Contact Mobile</label>
              <input
                type="tel"
                inputMode="numeric"
                className="input-control"
                value={ownerMobile}
                onChange={(e) => setOwnerMobile(e.target.value)}
                placeholder="9876543210"
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Google Maps Location Link</label>
            <div style={{ position: 'relative' }}>
              <MapPin size={16} style={{ position: 'absolute', left: 14, top: 16, color: 'var(--text-tertiary)' }} />
              <input
                type="url"
                className="input-control"
                value={homeLocation}
                onChange={(e) => setHomeLocation(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Monthly Household Budget (₹)</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 14, top: 14, fontWeight: 700, color: 'var(--primary)' }}>₹</span>
              <input
                type="number"
                inputMode="numeric"
                className="input-control"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="20000"
                style={{ paddingLeft: 34 }}
              />
            </div>
            <span className="input-helper">Used to compute spending burn rate and overrun warnings on the Dashboard.</span>
          </div>

          <button
            type="submit"
            className="btn-primary"
            aria-busy={isSaving} disabled={isSaving}
            style={{ width: '100%', minHeight: 48, marginTop: 8 }}
          >
            <Save size={16} />
            <span>{isSaving ? 'Saving Profile...' : 'Save Household Profile'}</span>
          </button>
        </form>
      )}

      {/* =========================================================================
          FORM 2: BILL CYCLE FORM (ANY DATE WINDOW: 1 TO 30/31, 10 TO 9, 11 TO 10, ETC.)
          ========================================================================= */}
      {activeForm === 'BILL_CYCLE' && (
        <form onSubmit={handleSaveBillCycle} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Bill Cycle & Accounting Window
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Customize your monthly accounting start and closing dates.
              </span>
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
            Choose any start day from 1 to 28. All roommate balances, personal vs family charts, and bill reports will calculate automatically within this exact monthly window.
          </p>

          {/* Quick Preset Chips */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>
              Quick Presets
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { day: 1, label: '1st – End of Month (1 to 30/31)' },
                { day: 5, label: '5th – 4th (5 to 4)' },
                { day: 10, label: '10th – 9th (10 to 9)' },
                { day: 11, label: '11th – 10th (11 to 10)' },
                { day: 15, label: '15th – 14th (15 to 14)' },
                { day: 20, label: '20th – 19th (20 to 19)' },
                { day: 25, label: '25th – 24th (25 to 24)' }
              ].map((p) => {
                const active = billCycleStartDay === p.day;
                return (
                  <button
                    key={p.day}
                    type="button"
                    onClick={() => setBillCycleStartDay(p.day)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 16,
                      fontSize: 12,
                      fontWeight: 600,
                      border: active ? '1.5px solid var(--primary)' : '1px solid var(--border-subtle)',
                      background: active ? 'var(--primary-subtle)' : 'var(--bg-app)',
                      color: active ? 'var(--primary)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Stepper & Day Selector */}
          <div style={{ background: 'var(--bg-app)', padding: 16, borderRadius: 14, border: '1.5px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Selected Start Day of Month: <span style={{ color: 'var(--primary)', fontSize: 18 }}>Day {billCycleStartDay}</span>
            </label>

            {/* Stepper controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                type="button"
                onClick={() => setBillCycleStartDay(Math.max(1, billCycleStartDay - 1))}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-card)',
                  fontSize: 18,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  cursor: 'pointer'
                }}
              >
                -
              </button>

              <input
                type="range"
                min="1"
                max="28"
                value={billCycleStartDay}
                onChange={(e) => setBillCycleStartDay(Number(e.target.value))}
                style={{ flex: 1, accentColor: 'var(--primary)', height: 6 }}
              />

              <button
                type="button"
                onClick={() => setBillCycleStartDay(Math.min(28, billCycleStartDay + 1))}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-card)',
                  fontSize: 18,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  cursor: 'pointer'
                }}
              >
                +
              </button>
            </div>

            {/* Active Cycle Window Card */}
            <div style={{ padding: 12, background: 'var(--primary-subtle)', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--primary)', fontSize: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <Info size={16} />
                <span>Active Cycle Window:</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, paddingLeft: 24 }}>
                {billCycleStartDay === 1
                  ? '1st to 30th/31st of each month'
                  : `${billCycleStartDay}th of month ➔ ${billCycleStartDay - 1}th of following month`}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', paddingLeft: 24 }}>
                Expenses between {billCycleStartDay}th and {billCycleStartDay === 1 ? 'last day' : `${billCycleStartDay - 1}th`} are aggregated into that single billing statement.
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary"
            aria-busy={isSaving} disabled={isSaving}
            style={{ width: '100%', minHeight: 48, marginTop: 4 }}
          >
            <Save size={16} />
            <span>{isSaving ? 'Updating Cycle...' : 'Save Bill Cycle Setting'}</span>
          </button>
        </form>
      )}

      {/* =========================================================================
          FORM 3: MEMBERS ROSTER & ROLE / STATUS MANAGEMENT FORM
          ========================================================================= */}
      {activeForm === 'MEMBERS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Members Stats Banner */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div className="fintech-card" style={{ padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--success)' }}>{activeMembersCount}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>Active Members</div>
            </div>
            <div className="fintech-card" style={{ padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-tertiary)' }}>{inactiveMembersCount}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>Inactive Members</div>
            </div>
            <div className="fintech-card" style={{ padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: pendingMembers.length > 0 ? 'var(--warning)' : 'var(--text-secondary)' }}>
                {pendingMembers.length}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>Pending Requests</div>
            </div>
          </div>

          {/* Section A: Pending Registration Requests */}
          <div className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <UserCheck size={18} color="var(--warning)" />
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Pending Membership Approvals ({pendingMembers.length})
                </h3>
              </div>
            </div>

            {pendingMembers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px 12px', color: 'var(--text-secondary)', fontSize: 13 }}>
                ✓ No pending membership requests. All roommates are approved!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pendingMembers.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      padding: 14,
                      background: 'var(--warning-bg)',
                      borderRadius: 14,
                      border: '1px solid var(--warning-border)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            overflow: 'hidden',
                            background: 'var(--warning-border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            color: 'var(--warning-text)',
                            flexShrink: 0
                          }}
                        >
                          {p.photo ? (
                            <img src={p.photo} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            p.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <strong style={{ fontSize: 15, color: 'var(--warning-text)' }}>{p.name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {p.email} • {p.phoneNumber}
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-warning">Pending Review</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => handleApproveMember(p.id)}
                        className="btn-primary"
                        style={{ minHeight: 38, fontSize: 12, background: 'var(--success)', gap: 4 }}
                      >
                        <Check size={14} />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectMember(p.id)}
                        className="btn-secondary"
                        style={{ minHeight: 38, fontSize: 12, color: 'var(--error)', borderColor: 'var(--error-border)', gap: 4 }}
                      >
                        <X size={14} />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section B: Household Members Form (Active AND Inactive Roster) */}
          <div className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 12 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Household Members & Permissions ({displayMembers.length})
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  All members remain in the roster and historical splits even when Inactive.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {displayMembers.map((m) => {
                const isCurrentAdmin = Boolean(m.isAdmin);
                const isCurrentActive = Boolean(m.isActive);
                const isSelf = m.id === user?.id;

                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      padding: 14,
                      background: isCurrentActive ? 'var(--bg-app)' : 'rgba(100, 116, 139, 0.06)',
                      borderRadius: 14,
                      border: isCurrentActive ? '1px solid var(--border-subtle)' : '1px dashed var(--border-subtle)',
                      opacity: isCurrentActive ? 1 : 0.85
                    }}
                  >
                    {/* Member Profile Head */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            overflow: 'hidden',
                            background: isCurrentActive
                              ? isCurrentAdmin ? 'var(--primary)' : 'var(--border-subtle)'
                              : 'var(--border-subtle)',
                            color: isCurrentActive && isCurrentAdmin ? '#FFFFFF' : 'var(--text-primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 15
                          }}
                        >
                          {m.photo ? (
                            <img src={m.photo} alt={m.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            m.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 15, color: isCurrentActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                              {m.name}
                            </strong>
                            {isSelf && (
                              <span style={{ fontSize: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>
                                YOU
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginTop: 1 }}>
                            {m.phoneNumber && m.phoneNumber !== 'NA' ? m.phoneNumber : m.email}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            {!isValidUpi(m.upiId) && (
                              <span style={{ fontSize: 10, background: 'rgba(239, 68, 68, 0.12)', color: '#DC2626', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '1px 6px', borderRadius: 6, fontWeight: 700 }}>
                                ⚠️ UPI Missing
                              </span>
                            )}
                            {!isValidPhone(m.phoneNumber || m.whatsAppNo) && (
                              <span style={{ fontSize: 10, background: 'rgba(239, 68, 68, 0.12)', color: '#DC2626', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '1px 6px', borderRadius: 6, fontWeight: 700 }}>
                                ⚠️ WhatsApp Missing
                              </span>
                            )}
                            {isValidUpi(m.upiId) && (
                              <span style={{ fontSize: 10.5, color: 'var(--text-tertiary)', fontWeight: 500 }}>
                                UPI: {m.upiId}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status Badges */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 700,
                            background: isCurrentActive ? 'var(--success-bg)' : 'rgba(148, 163, 184, 0.2)',
                            color: isCurrentActive ? 'var(--success-text)' : 'var(--text-tertiary)',
                            border: `1px solid ${isCurrentActive ? 'var(--success-border)' : 'var(--border-subtle)'}`
                          }}
                        >
                          {isCurrentActive ? '● Active' : '○ Inactive'}
                        </span>
                        {isCurrentAdmin && (
                          <span className="badge badge-primary">
                            Admin
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Member Management Action Buttons */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 8, borderTop: '1px dashed var(--border-subtle)' }}>
                      {/* 1. Admin Role Toggle */}
                      <button
                        type="button"
                        onClick={() => handleToggleAdminRole(m.id, isCurrentAdmin)}
                        className="btn-secondary"
                        style={{
                          minHeight: 38,
                          fontSize: 12,
                          gap: 6,
                          color: isCurrentAdmin ? 'var(--primary)' : 'var(--text-secondary)',
                          borderColor: isCurrentAdmin ? 'var(--primary)' : 'var(--border-subtle)'
                        }}
                      >
                        {isCurrentAdmin ? <ShieldCheck size={14} color="var(--primary)" /> : <ShieldAlert size={14} />}
                        <span>{isCurrentAdmin ? 'Revoke Admin' : 'Make Admin'}</span>
                      </button>

                      {/* 2. Active / Inactive Toggle */}
                      <button
                        type="button"
                        onClick={() => handleToggleActiveStatus(m.id, isCurrentActive)}
                        className="btn-secondary"
                        style={{
                          minHeight: 38,
                          fontSize: 12,
                          gap: 6,
                          color: isCurrentActive ? 'var(--error)' : 'var(--success)',
                          borderColor: isCurrentActive ? 'var(--error-border)' : 'var(--success-border)',
                          fontWeight: 600
                        }}
                      >
                        {isCurrentActive ? <UserX size={14} /> : <UserCheck size={14} />}
                        <span>{isCurrentActive ? 'Set Inactive' : 'Set Active'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          FORM 4: CUSTOMIZABLE HOUSEHOLD INFO & UTILITIES (TO-DO & DETAILS)
          ========================================================================= */}
      {activeForm === 'UTILITIES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Header Card with Add Button */}
          <div className="fintech-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'nowrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Sliders size={18} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Household Details & Utilities
                  </h2>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Customizable details displayed on Dashboard
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenAddInfo}
                className="btn-primary"
                style={{
                  height: 36,
                  minHeight: 36,
                  padding: '0 12px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  borderRadius: 18,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <Plus size={15} />
                <span style={{ whiteSpace: 'nowrap' }}>Add Detail</span>
              </button>
            </div>

            {/* Search Input */}
            <div style={{ marginTop: 14, position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                placeholder="Search detail, RR meter, WiFi, contacts..."
                value={infoSearch}
                onChange={(e) => setInfoSearch(e.target.value)}
                className="input-control"
                style={{ height: 38, paddingLeft: 34, fontSize: 13 }}
              />
            </div>
          </div>

          {/* List of Custom Info Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredInfoItems.length === 0 ? (
              <div className="fintech-card" style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-secondary)' }}>
                <Zap size={32} color="var(--text-tertiary)" style={{ margin: '0 auto 8px auto', display: 'block' }} />
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>No details found</div>
                <span style={{ fontSize: 12 }}>Tap "+ Add Detail" above to configure Electric RR Meter, WiFi password, contacts, or notes.</span>
              </div>
            ) : (
              filteredInfoItems.map((item) => (
                <div
                  key={item.itemId}
                  className="fintech-card"
                  style={{
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    opacity: item.isActive ? 1 : 0.65,
                    border: item.isActive ? '1px solid var(--border-subtle)' : '1px dashed var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: item.isActive ? 'var(--primary-subtle)' : 'var(--bg-app)',
                          color: item.isActive ? 'var(--primary)' : 'var(--text-tertiary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {renderInfoIcon(item.iconType)}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {item.title}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: 10,
                              background: 'var(--bg-app)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border-subtle)'
                            }}
                          >
                            {item.tag || 'GENERAL'}
                          </span>
                        </div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2, letterSpacing: '-0.2px' }}>
                          {item.itemValue}
                        </div>
                      </div>
                    </div>

                    {/* Active / Inactive Badge + Toggle */}
                    <button
                      type="button"
                      onClick={() => handleToggleInfoActive(item)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 14,
                        fontSize: 11,
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                        background: item.isActive ? 'var(--success-bg)' : 'var(--bg-app)',
                        color: item.isActive ? 'var(--success-text)' : 'var(--text-tertiary)'
                      }}
                      title="Toggle visibility on dashboard"
                    >
                      {item.isActive ? '● Active' : '○ Inactive'}
                    </button>
                  </div>

                  {/* Settings Strip: 1-Tap Copy Toggle & Action config */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 8,
                      borderTop: '1px solid var(--border-subtle)',
                      fontSize: 12
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleInfoCopy(item)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        background: 'none',
                        border: 'none',
                        color: item.hasCopyButton ? 'var(--primary)' : 'var(--text-tertiary)',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontSize: 11
                      }}
                    >
                      <Copy size={13} />
                      <span>{item.hasCopyButton ? 'Copy Option: Enabled' : 'Copy Option: Disabled'}</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => handleOpenEditInfo(item)}
                        style={{
                          background: 'var(--bg-app)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8,
                          padding: '5px 8px',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 600
                        }}
                      >
                        <Edit2 size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInfoItem(item.itemId)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.2)',
                          borderRadius: 8,
                          padding: '5px 8px',
                          color: 'var(--error)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 600
                        }}
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          FORM 5: EXPENSE CATEGORIES FORM
          ========================================================================= */}
      {activeForm === 'CATEGORIES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Add Category Form */}
          <form onSubmit={handleCreateCategory} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Tags size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Create New Category Form
                </h2>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Add custom categories for household grocery, utilities, or maintenance.
                </span>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Category Name</label>
              <input
                type="text"
                className="input-control"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Snacks, Milk, Broadband, Repairs"
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label">Description (Optional)</label>
              <input
                type="text"
                className="input-control"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Brief notes on what belongs in this category"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Monthly Budget Ceiling (₹) (Optional)</label>
              <input
                type="number"
                step="50"
                className="input-control"
                value={newCatBudget}
                onChange={(e) => setNewCatBudget(e.target.value)}
                placeholder="e.g. 5000 (leaves blank or 0 for no limit)"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              aria-busy={isSaving} disabled={isSaving || !newCatName.trim()}
              style={{ width: '100%', minHeight: 48, marginTop: 6 }}
            >
              <Plus size={16} />
              <span>{isSaving ? 'Creating Category...' : 'Save New Category'}</span>
            </button>
          </form>

          {/* Categories Management with Search, Edit & Delete CRUD */}
          <div className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Household Categories ({categories.length})
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Manage, rename, or remove household expense categories
                </span>
              </div>
            </div>

            {/* Search Filter Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  className="input-control"
                  placeholder="Search categories..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  style={{ paddingLeft: 36, minHeight: 42 }}
                />
              </div>
              {categorySearch && (
                <button
                  type="button"
                  onClick={() => setCategorySearch('')}
                  className="filter-pill"
                  style={{ minHeight: 42, padding: '0 14px' }}
                >
                  Clear
                </button>
              )}
            </div>

            {/* List of Categories */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}>
              {filteredCategories.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-secondary)', fontSize: 13 }}>
                  No categories found matching &quot;{categorySearch}&quot;.
                </div>
              ) : (
                filteredCategories.map((c: any) => (
                  <div
                    key={c.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      background: 'var(--bg-app)',
                      borderRadius: 14,
                      border: '1px solid var(--border-subtle)',
                      transition: 'background var(--transition-fast)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <CategoryIconBadge categoryName={c.name} size={18} badgeSize={38} />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {c.name}
                        </div>
                        {c.description ? (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {c.description}
                          </div>
                        ) : (
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                            Standard category
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(c);
                          setEditCatName(c.name);
                          setEditCatDesc(c.description || '');
                          setEditCatBudget(c.budgetCeiling ? String(c.budgetCeiling) : '');
                        }}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: 'var(--primary-subtle)',
                          color: 'var(--primary)',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          transition: 'transform var(--transition-fast)'
                        }}
                        title="Edit Category"
                        aria-label={`Edit ${c.name}`}
                      >
                        <Edit2 size={16} />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c.id, c.name)}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: 'rgba(239, 68, 68, 0.12)',
                          color: '#EF4444',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          transition: 'transform var(--transition-fast)'
                        }}
                        title="Delete Category"
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* EDIT CATEGORY MODAL DIALOG */}
          {editingCategory && (
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.6)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: 16
              }}
            >
              <form
                onSubmit={handleUpdateCategory}
                className="fintech-card"
                style={{
                  width: '100%',
                  maxWidth: 420,
                  padding: 22,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  background: 'var(--bg-card)',
                  borderRadius: 20,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.3)',
                  border: '1.5px solid var(--border-subtle)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CategoryIconBadge categoryName={editCatName || editingCategory.name} size={18} badgeSize={36} />
                    <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                      Edit Category
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="input-group">
                  <label className="input-label">Category Name</label>
                  <input
                    type="text"
                    className="input-control"
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    placeholder="e.g. Groceries, Electricity, Fuel"
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Description (Optional)</label>
                  <input
                    type="text"
                    className="input-control"
                    value={editCatDesc}
                    onChange={(e) => setEditCatDesc(e.target.value)}
                    placeholder="Brief notes on what belongs in this category"
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Monthly Budget Ceiling (₹)</label>
                  <input
                    type="number"
                    step="50"
                    className="input-control"
                    value={editCatBudget}
                    onChange={(e) => setEditCatBudget(e.target.value)}
                    placeholder="0 for no limit"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    className="btn-secondary"
                    style={{ minHeight: 44, borderRadius: 12, fontWeight: 600 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    aria-busy={isSaving} disabled={isSaving || !editCatName.trim()}
                    style={{ minHeight: 44, borderRadius: 12, fontWeight: 700 }}
                  >
                    {isSaving ? 'Updating...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          FORM 5: ALERTS & REMINDERS (SMTP + DISPATCH)
          ========================================================================= */}
      {activeForm === 'ALERTS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Sub Tab Switcher */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            <button
              type="button"
              onClick={() => setAlertsSubTab('PUSH')}
              className={`filter-pill ${alertsSubTab === 'PUSH' ? 'active' : ''}`}
              style={{ minHeight: 42, justifyContent: 'center', fontWeight: 700, fontSize: 11.5, padding: '0 6px', whiteSpace: 'nowrap' }}
            >
              <Bell size={14} />
              <span>Web Push</span>
            </button>
            <button
              type="button"
              onClick={() => setAlertsSubTab('WHATSAPP')}
              className={`filter-pill ${alertsSubTab === 'WHATSAPP' ? 'active' : ''}`}
              style={{ minHeight: 42, justifyContent: 'center', fontWeight: 700, fontSize: 11.5, padding: '0 6px', whiteSpace: 'nowrap', position: 'relative' }}
            >
              <MessageCircle size={14} color={waConnected ? '#25D366' : undefined} />
              <span>WhatsApp</span>
              {waConnected && (
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#25D366', position: 'absolute', top: 6, right: 6 }} />
              )}
            </button>
            <button
              type="button"
              onClick={() => setAlertsSubTab('SMTP')}
              className={`filter-pill ${alertsSubTab === 'SMTP' ? 'active' : ''}`}
              style={{ minHeight: 42, justifyContent: 'center', fontWeight: 700, fontSize: 11.5, padding: '0 6px', whiteSpace: 'nowrap' }}
            >
              <Mail size={14} />
              <span>Email SMTP</span>
            </button>
            <button
              type="button"
              onClick={() => setAlertsSubTab('REMINDERS')}
              className={`filter-pill ${alertsSubTab === 'REMINDERS' ? 'active' : ''}`}
              style={{ minHeight: 42, justifyContent: 'center', fontWeight: 700, fontSize: 11.5, padding: '0 6px', whiteSpace: 'nowrap' }}
            >
              <Bell size={14} />
              <span>Settle Alert</span>
            </button>
          </div>

          {/* Sub Form A: Web Push Notifications */}
          {alertsSubTab === 'PUSH' && (
            <PushNotificationCard />
          )}

          {/* Sub Form B: WhatsApp Web Automation Bot */}
          {alertsSubTab === 'WHATSAPP' && (
            <div className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(37, 211, 102, 0.15)', color: '#25D366', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <MessageCircle size={22} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                      WhatsApp Web Automated Bot
                    </h2>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Autonomous daily statements & instant alerts directly to WhatsApp.
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {waConnected ? (
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--success-text)', background: 'var(--success-bg)', border: '1px solid var(--success-border)', padding: '3px 10px', borderRadius: 20, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle2 size={13} /> Linked (+{waPhone})
                    </span>
                  ) : (
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', background: 'var(--bg-app)', border: '1px solid var(--border-subtle)', padding: '3px 10px', borderRadius: 20 }}>
                      ○ Disconnected
                    </span>
                  )}
                </div>
              </div>

              {!waConnected ? (
                /* Pairing State: Show QR code or Pairing code tabs */
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, padding: '12px 0', textAlign: 'center', width: '100%' }}>
                  <div style={{ maxWidth: 440, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Connect your WhatsApp to send automated daily statements & bill reminders. Choose either 8-digit code or QR camera scan:
                  </div>

                  {/* Mode Selector Tabs */}
                  <div
                    style={{
                      display: 'flex',
                      background: 'var(--bg-elevated, rgba(213, 72, 16, 0.08))',
                      padding: 4,
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      gap: 6,
                      width: '100%',
                      maxWidth: 360
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWaPairingMode('CODE');
                        setWaPairingStatus('');
                        setWaPairingCode(null);
                        setWaQrDataUrl(null);
                      }}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        border: 'none',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        background: waPairingMode === 'CODE' ? '#25D366' : 'transparent',
                        color: waPairingMode === 'CODE' ? '#FFFFFF' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                        boxShadow: waPairingMode === 'CODE' ? '0 2px 8px rgba(37, 211, 102, 0.35)' : 'none'
                      }}
                    >
                      <Smartphone size={14} />
                      <span>Phone Code (Easy)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setWaPairingMode('QR');
                        setWaPairingStatus('');
                        setWaPairingCode(null);
                        setWaQrDataUrl(null);
                      }}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        border: 'none',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        background: waPairingMode === 'QR' ? '#25D366' : 'transparent',
                        color: waPairingMode === 'QR' ? '#FFFFFF' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                        boxShadow: waPairingMode === 'QR' ? '0 2px 8px rgba(37, 211, 102, 0.35)' : 'none'
                      }}
                    >
                      <QrCode size={14} />
                      <span>Scan QR Code</span>
                    </button>
                  </div>

                  {/* Mode 1: 8-Digit Pairing Code */}
                  {waPairingMode === 'CODE' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: '100%', maxWidth: 380 }}>
                      {!waPairingCode ? (
                        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--bg-card)', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                          <div style={{ textAlign: 'left' }}>
                            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                              Your WhatsApp Phone Number (10 digits)
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-tertiary)', padding: '10px 12px', background: 'var(--bg-app)', border: '1px solid var(--border-subtle)', borderRadius: 10 }}>
                                +91
                              </span>
                              <input
                                type="tel"
                                maxLength={10}
                                placeholder="e.g. 9876543210"
                                value={waPairingPhone}
                                onChange={(e) => setWaPairingPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                style={{
                                  flex: 1,
                                  padding: '10px 14px',
                                  borderRadius: 10,
                                  border: '1.5px solid var(--border-subtle)',
                                  background: 'var(--bg-app)',
                                  color: 'var(--text-primary)',
                                  fontSize: 14,
                                  fontWeight: 600,
                                  outline: 'none'
                                }}
                              />
                            </div>
                          </div>

                          {waPairingStatus && (
                            <div style={{ fontSize: 12, color: '#25D366', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                              <RefreshCw size={12} className="animate-spin" />
                              <span>{waPairingStatus}</span>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleStartWaPairing('CODE')}
                            disabled={waLoadingQr || waPairingPhone.length !== 10}
                            style={{
                              padding: '12px 20px',
                              borderRadius: 12,
                              border: 'none',
                              background: waLoadingQr || waPairingPhone.length !== 10 ? 'var(--border-subtle)' : '#25D366',
                              color: '#FFFFFF',
                              fontSize: 13.5,
                              fontWeight: 700,
                              cursor: waLoadingQr || waPairingPhone.length !== 10 ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              boxShadow: waPairingPhone.length === 10 ? '0 4px 14px rgba(37, 211, 102, 0.35)' : 'none'
                            }}
                          >
                            {waLoadingQr ? (
                              <>
                                <RefreshCw size={15} className="animate-spin" />
                                <span>Generating Code...</span>
                              </>
                            ) : (
                              <>
                                <Zap size={15} />
                                <span>Generate 8-Digit Pairing Code</span>
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, background: '#FFFFFF', padding: 20, borderRadius: 18, boxShadow: '0 8px 30px rgba(0, 0, 0, 0.1)', border: '1.5px solid #25D366', width: '100%' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', background: 'rgba(34, 197, 94, 0.12)', padding: '3px 10px', borderRadius: 20 }}>
                            ● Live Session Connected
                          </span>

                          <div style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
                            Enter this code on your WhatsApp:
                          </div>

                          {/* Code Display */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: '4px', fontFamily: 'monospace', color: '#0F172A', background: '#F1F5F9', padding: '8px 18px', borderRadius: 12, border: '1.5px dashed #94A3B8' }}>
                              {waPairingCode}
                            </div>
                            <button
                              type="button"
                              onClick={handleCopyPairingCode}
                              style={{
                                padding: '10px 14px',
                                borderRadius: 10,
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#334155',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                fontSize: 12,
                                fontWeight: 700
                              }}
                            >
                              {waCopiedCode ? <Check size={14} color="#16A34A" /> : <Copy size={14} />}
                              <span>{waCopiedCode ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>

                          {/* Instructions */}
                          <div style={{ textAlign: 'left', background: '#F8FAFC', padding: '12px 14px', borderRadius: 12, border: '1px solid #E2E8F0', width: '100%', fontSize: 12, color: '#334155', lineHeight: 1.6 }}>
                            <strong>Instructions on your phone:</strong>
                            <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                              <li>Open <strong>WhatsApp</strong> on your phone</li>
                              <li>Go to <strong>Settings ➔ Linked Devices ➔ Link a Device</strong></li>
                              <li>Tap <strong>"Link with phone number instead"</strong></li>
                              <li>Enter the 8-character code shown above</li>
                            </ol>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleStartWaPairing('CODE')}
                            disabled={waLoadingQr}
                            className="btn-ghost"
                            style={{ fontSize: 11.5, color: '#25D366', fontWeight: 700 }}
                          >
                            <RefreshCw size={12} className={waLoadingQr ? 'animate-spin' : ''} />
                            <span>Request New Code</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode 2: Live QR Camera Scan */}
                  {waPairingMode === 'QR' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                      {waQrDataUrl ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, background: '#FFFFFF', padding: 18, borderRadius: 18, boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)', border: '1.5px solid #25D366' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#16A34A', background: 'rgba(34, 197, 94, 0.12)', padding: '3px 10px', borderRadius: 20 }}>
                            ● Live Socket Active
                          </span>
                          <img
                            src={waQrDataUrl}
                            alt="WhatsApp Pairing QR Code"
                            style={{ width: 230, height: 230, borderRadius: 10, display: 'block' }}
                          />
                          <div style={{ fontSize: 12, color: '#334155', fontWeight: 600, maxWidth: 220 }}>
                            Scan using WhatsApp on your phone:
                            <div style={{ fontSize: 11, color: '#64748B', fontWeight: 400, marginTop: 4 }}>
                              Settings ➔ Linked Devices ➔ Link a Device
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStartWaPairing('QR')}
                            disabled={waLoadingQr}
                            className="btn-ghost"
                            style={{ minHeight: 32, fontSize: 11, color: '#25D366', fontWeight: 700 }}
                          >
                            <RefreshCw size={12} className={waLoadingQr ? 'animate-spin' : ''} />
                            <span>Refresh QR Code</span>
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                          {waPairingStatus && (
                            <div style={{ fontSize: 12, color: '#25D366', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <RefreshCw size={12} className="animate-spin" />
                              <span>{waPairingStatus}</span>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartWaPairing('QR')}
                            disabled={waLoadingQr}
                            className="btn-primary"
                            style={{
                              minHeight: 46,
                              padding: '0 24px',
                              background: '#25D366',
                              color: '#FFFFFF',
                              fontWeight: 700,
                              fontSize: 13.5,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              boxShadow: '0 4px 14px rgba(37, 211, 102, 0.35)'
                            }}
                          >
                            {waLoadingQr ? (
                              <>
                                <RefreshCw size={16} className="animate-spin" />
                                <span>Generating Live QR...</span>
                              </>
                            ) : (
                              <>
                                <QrCode size={16} />
                                <span>Generate Live Pairing QR Code</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Connected State: Preferences and Group Targeting Form */
                <form onSubmit={handleSaveWaConfig} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* Connected Account Banner */}
                  <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-subtle)', borderRadius: 14, padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(37, 211, 102, 0.15)', color: '#25D366', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CheckCircle2 size={18} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          Connected: +{waPhone} {waUserName ? `(${waUserName})` : ''}
                        </div>
                        <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          Session active & securely stored in cloud database
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnectWa}
                      className="btn-ghost"
                      style={{ color: 'var(--error)', fontSize: 12, fontWeight: 600, padding: '4px 10px' }}
                    >
                      Unlink
                    </button>
                  </div>

                  {/* Delivery Schedule Options */}
                  <div style={{ background: 'var(--bg-app)', padding: 16, borderRadius: 12, border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={15} color="var(--primary)" />
                      <span>Automated WhatsApp Dispatch</span>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={waAutoDaily}
                        onChange={(e) => setWaAutoDaily(e.target.checked)}
                        style={{ width: 18, height: 18, accentColor: '#25D366', marginTop: 2 }}
                      />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          Daily Morning (8 AM) & Evening (8 PM) Statements
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          Sends executive spending breakdown, cycle totals, and roommate net balances.
                        </div>
                      </div>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={waAutoInstant}
                        onChange={(e) => setWaAutoInstant(e.target.checked)}
                        style={{ width: 18, height: 18, accentColor: '#25D366', marginTop: 2 }}
                      />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                          Instant Expense Alerts
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          Sends an immediate alert when any roommate records or updates an expense.
                        </div>
                      </div>
                    </label>
                  </div>

                  {/* Dispatch Target (Group, Individual, or Both) */}
                  <div className="input-group">
                    <label className="input-label">Dispatch Target</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => setWaSendTarget('BOTH')}
                        className={`filter-pill ${waSendTarget === 'BOTH' ? 'active' : ''}`}
                        style={{ minHeight: 38, justifyContent: 'center', fontSize: 11.5, fontWeight: 600 }}
                      >
                        Group + Roommates
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaSendTarget('GROUP')}
                        className={`filter-pill ${waSendTarget === 'GROUP' ? 'active' : ''}`}
                        style={{ minHeight: 38, justifyContent: 'center', fontSize: 11.5, fontWeight: 600 }}
                      >
                        Group Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaSendTarget('INDIVIDUAL')}
                        className={`filter-pill ${waSendTarget === 'INDIVIDUAL' ? 'active' : ''}`}
                        style={{ minHeight: 38, justifyContent: 'center', fontSize: 11.5, fontWeight: 600 }}
                      >
                        Roommates Only
                      </button>
                    </div>
                  </div>

                  {/* Household WhatsApp Group Selector */}
                  <div className="input-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="input-label">Household WhatsApp Group</label>
                      <button
                        type="button"
                        onClick={handleLoadWaGroups}
                        disabled={waLoadingGroups}
                        style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <RefreshCw size={11} className={waLoadingGroups ? 'animate-spin' : ''} />
                        <span>{waLoadingGroups ? 'Loading...' : 'Scan My Groups'}</span>
                      </button>
                    </div>

                    {waGroupsList.length > 0 ? (
                      <select
                        className="input-control"
                        value={waGroupJid}
                        onChange={(e) => {
                          const selected = waGroupsList.find((g) => g.id === e.target.value);
                          setWaGroupJid(e.target.value);
                          if (selected) setWaGroupName(selected.name);
                        }}
                      >
                        <option value="">-- Select Roommates WhatsApp Group --</option>
                        {waGroupsList.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name} ({g.participantsCount} members)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        className="input-control"
                        value={waGroupJid}
                        onChange={(e) => setWaGroupJid(e.target.value)}
                        placeholder="e.g. 120363028374928374@g.us (or tap Scan My Groups above)"
                      />
                    )}
                    <span className="input-helper">
                      Tap "Scan My Groups" to automatically list all your WhatsApp groups and select your roommates chat.
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="btn-primary"
                    aria-busy={isSaving} disabled={isSaving}
                    style={{ width: '100%', minHeight: 46 }}
                  >
                    <Save size={16} />
                    <span>{isSaving ? 'Saving...' : 'Save WhatsApp Preferences'}</span>
                  </button>

                  {/* Test Dispatch Button */}
                  <div style={{ padding: 14, borderRadius: 12, background: 'var(--card-bg-secondary)', border: '1px dashed var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      💬 Test WhatsApp Statement Dispatch
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      Immediately sends the current cycle statement to your WhatsApp to preview formatting.
                    </span>
                    <button
                      type="button"
                      onClick={handleSendTestWaStatement}
                      aria-busy={isSendingWaTest} disabled={isSendingWaTest}
                      className="btn-secondary"
                      style={{ minHeight: 42, color: '#25D366', borderColor: '#25D366', fontWeight: 700, gap: 8 }}
                    >
                      <Send size={15} />
                      <span>{isSendingWaTest ? 'Sending to WhatsApp...' : 'Send Test WhatsApp Statement'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Sub Form B: SMTP Configuration */}
          {alertsSubTab === 'SMTP' && (
            <form onSubmit={handleSaveSmtpConfig} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Mail size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Email SMTP Configuration Form
                  </h2>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Set up mail server to dispatch automated monthly billing notices.
                  </span>
                </div>
              </div>

              <div className="responsive-form-grid-2-1">
                <div className="input-group">
                  <label className="input-label">SMTP Host</label>
                  <input
                    type="text"
                    className="input-control"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Port</label>
                  <input
                    type="number"
                    className="input-control"
                    inputMode="numeric"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(Number(e.target.value))}
                    placeholder="587"
                    required
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">SMTP Username / Email</label>
                <input
                  type="text"
                  className="input-control"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="nammamanekarchu@gmail.com"
                  required
                />
              </div>

              <div className="input-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="input-label">SMTP App Password</label>
                  {hasConfiguredPassword && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--success-text)', background: 'var(--success-bg)', padding: '2px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={12} /> Password Configured
                    </span>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showSmtpPass ? 'text' : 'password'}
                    className="input-control"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder={hasConfiguredPassword ? '•••••••••••••••• (Leave blank to keep configured password)' : 'Enter 16-character App Password'}
                    style={{ paddingRight: 42 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSmtpPass(!showSmtpPass)}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-tertiary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    aria-label={showSmtpPass ? 'Hide password' : 'Show password'}
                  >
                    {showSmtpPass ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <span className="input-helper">
                  For Gmail, use a 16-character App Password from Google Account Security. Spaces are automatically stripped.
                </span>
              </div>

              <div className="input-group">
                <label className="input-label">Sender Display Name / From Email</label>
                <input
                  type="text"
                  className="input-control"
                  value={smtpFromEmail}
                  onChange={(e) => setSmtpFromEmail(e.target.value)}
                  placeholder="Namma Mane Karchu <alerts@household.com>"
                />
              </div>

              {/* Automated Schedule & Instant Notifications */}
              <div style={{ background: 'var(--bg-app)', padding: 16, borderRadius: 12, border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-primary)', fontWeight: 700, fontSize: 14 }}>
                  <Sparkles size={16} style={{ color: 'var(--primary)' }} />
                  <span>Automated Emails & Statements</span>
                </div>

                {/* Instant Expense Email */}
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={instantExpenseEmailEnabled}
                    onChange={(e) => setInstantExpenseEmailEnabled(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: 'var(--primary)', marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Instant Expense Notifications
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Send email to all household members when an expense is added or modified (excluding creator).
                    </div>
                  </div>
                </label>

                {/* Daily Digest Statements */}
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={dailyDigestEnabled}
                    onChange={(e) => setDailyDigestEnabled(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: 'var(--primary)', marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Daily Morning & Evening Financial Statements
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Dispatches daily spend breakdown, category analysis, and roommate net balance standings.
                    </div>
                  </div>
                </label>

                {dailyDigestEnabled && (
                  <div className="responsive-form-grid-2-1" style={{ marginTop: 2, paddingLeft: 28 }}>
                    <div className="input-group">
                      <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={13} /> Morning Statement Time
                      </label>
                      <input
                        type="time"
                        className="input-control"
                        value={morningDigestTime}
                        onChange={(e) => setMorningDigestTime(e.target.value)}
                        required
                      />
                      <span className="input-helper">Default: 08:00 AM IST</span>
                    </div>
                    <div className="input-group">
                      <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={13} /> Evening Statement Time
                      </label>
                      <input
                        type="time"
                        className="input-control"
                        value={eveningDigestTime}
                        onChange={(e) => setEveningDigestTime(e.target.value)}
                        required
                      />
                      <span className="input-helper">Default: 20:00 (8:00 PM) IST</span>
                    </div>
                  </div>
                )}

                {/* Monthly Settlement Reminders */}
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={autoRemindersEnabled}
                    onChange={(e) => setAutoRemindersEnabled(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: 'var(--primary)', marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Monthly Settlement Auto-Reminders
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Send monthly reminder emails to roommates with pending debts.
                    </div>
                  </div>
                </label>

                {autoRemindersEnabled && (
                  <div className="input-group" style={{ paddingLeft: 28 }}>
                    <label className="input-label">Trigger on day of month</label>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      className="input-control"
                      value={reminderDayOfMonth}
                      onChange={(e) => setReminderDayOfMonth(Number(e.target.value))}
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-primary"
                aria-busy={isSaving} disabled={isSaving}
                style={{ width: '100%', minHeight: 48, marginTop: 4 }}
              >
                <Save size={16} />
                <span>{isSaving ? 'Saving Settings...' : 'Save Email SMTP & Schedule Settings'}</span>
              </button>

              {/* Test Email Section */}
              <div style={{ marginTop: 12, padding: 16, borderRadius: 12, background: 'var(--card-bg-secondary)', border: '1px dashed var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      📧 Test Statement Dispatch
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Send an immediate test of the Financial Statement email to all household members.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleSendTestEmailToAll}
                    aria-busy={isSendingTestEmail} disabled={isSendingTestEmail}
                    className="btn-secondary"
                    style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 700, color: 'var(--primary)', borderColor: 'var(--primary)' }}
                  >
                    <Send size={15} />
                    <span>{isSendingTestEmail ? 'Sending Test Statements...' : 'Send Test Statement to All Members'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setIsSendingTestEmail(true);
                        const res = await api.triggerManualDailyDigest('EVENING');
                        showNotification(res.message || 'Evening statement dispatched to all members!');
                      } catch (err: any) {
                        showNotification(err.message || 'Failed to dispatch evening digest.', true);
                      } finally {
                        setIsSendingTestEmail(false);
                      }
                    }}
                    aria-busy={isSendingTestEmail} disabled={isSendingTestEmail}
                    className="btn-ghost"
                    style={{ minHeight: 44, fontSize: 12, fontWeight: 600 }}
                  >
                    🌙 Test Evening Format
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Sub Form B: Dispatch Settlement Reminder */}
          {alertsSubTab === 'REMINDERS' && (
            <form onSubmit={handleSendReminderAlert} className="fintech-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-subtle)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Bell size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Dispatch Settlement Reminder Form
                  </h2>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Send an immediate payment reminder to any roommate.
                  </span>
                </div>
              </div>

              <ReachableSelect
                label="Select Household Member"
                title="Dispatch Reminder To"
                value={selectedDebtorId}
                onChange={(val) => setSelectedDebtorId(Number(val))}
                options={reminderMemberOptions}
                placeholder="Select a roommate"
              />

              <div className="input-group">
                <label className="input-label">Custom Reminder Message</label>
                <textarea
                  className="input-control"
                  rows={4}
                  value={customReminderMsg}
                  onChange={(e) => setCustomReminderMsg(e.target.value)}
                  placeholder="Enter custom reminder instructions..."
                  style={{ height: 'auto', padding: '12px 14px' }}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 6 }}>
                <button
                  type="submit"
                  className="btn-primary"
                  aria-busy={isSaving} disabled={isSaving || !selectedDebtorId}
                  style={{ minHeight: 46, fontSize: 13, gap: 6 }}
                >
                  <Send size={15} />
                  <span>{isSaving ? 'Sending...' : 'Email Reminder'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendWhatsAppReminder}
                  disabled={!selectedDebtorId}
                  style={{
                    minHeight: 46,
                    background: '#25D366',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: 'var(--radius-btn)',
                    padding: '0 14px',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(37, 211, 102, 0.3)'
                  }}
                >
                  <MessageCircle size={16} />
                  <span>WhatsApp</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Add / Edit Household Detail BottomSheet */}
      <BottomSheet
        isOpen={showInfoModal}
        onClose={() => setShowInfoModal(false)}
        title={editingInfoItem ? 'Edit Household Detail' : 'Add Household Detail / Utility'}
        subtitle="Configure information card to display on Dashboard"
      >
        <form onSubmit={handleSaveInfoSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label className="input-label">Title / Label *</label>
            <input
              type="text"
              className="input-control"
              value={infoTitle}
              onChange={(e) => setInfoTitle(e.target.value)}
              placeholder="e.g. Electric RR Meter, WiFi Password, BESCOM ID"
              required
            />
          </div>

          <div className="input-group">
            <label className="input-label">Value / Details *</label>
            <input
              type="text"
              className="input-control"
              value={infoValue}
              onChange={(e) => setInfoValue(e.target.value)}
              placeholder="e.g. #696897, mywifi_pass_5g, 9876543210"
              required
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Category Tag</label>
              <select
                className="input-control"
                value={infoTag}
                onChange={(e) => setInfoTag(e.target.value)}
              >
                <option value="ELECTRICITY">⚡ Electricity</option>
                <option value="WIFI">📶 WiFi / Internet</option>
                <option value="CONTACT">📞 Contact / Landlord</option>
                <option value="WATER">💧 Water / Tanker</option>
                <option value="GAS">🔥 Gas / Cylinder</option>
                <option value="GENERAL">ℹ️ General Info</option>
              </select>
            </div>

            <div className="input-group" style={{ flex: 1 }}>
              <label className="input-label">Icon Type</label>
              <select
                className="input-control"
                value={infoIcon}
                onChange={(e) => setInfoIcon(e.target.value)}
              >
                <option value="zap">⚡ Zap / Electricity</option>
                <option value="wifi">📶 WiFi</option>
                <option value="phone">📞 Phone / Contact</option>
                <option value="droplet">💧 Water</option>
                <option value="flame">🔥 Gas / Flame</option>
                <option value="key">🔑 Key / Lock</option>
                <option value="home">🏠 Home / Room</option>
                <option value="file-text">📄 Document / Bill</option>
                <option value="info">ℹ️ Info Note</option>
              </select>
            </div>
          </div>

          {/* Copy Button & Action Type */}
          <div style={{ background: 'var(--bg-app)', padding: 12, borderRadius: 12, border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={infoHasCopy}
                onChange={(e) => setInfoHasCopy(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
              />
              <span>Enable 1-Tap Copy Button on Dashboard</span>
            </label>

            <div className="input-group" style={{ margin: 0 }}>
              <label className="input-label" style={{ fontSize: 11 }}>Quick Action Button</label>
              <select
                className="input-control"
                value={infoActionType}
                onChange={(e) => setInfoActionType(e.target.value)}
                style={{ height: 36, fontSize: 12 }}
              >
                <option value="NONE">None (Display Only)</option>
                <option value="CALL">Call Phone Number</option>
                <option value="WHATSAPP">WhatsApp Message</option>
                <option value="LINK">Open Web Link</option>
              </select>
            </div>

            {infoActionType !== 'NONE' && (
              <div className="input-group" style={{ margin: 0 }}>
                <label className="input-label" style={{ fontSize: 11 }}>Action Target (Phone number or URL)</label>
                <input
                  type="text"
                  className="input-control"
                  value={infoActionValue}
                  onChange={(e) => setInfoActionValue(e.target.value)}
                  placeholder={infoActionType === 'LINK' ? 'https://...' : '9876543210'}
                  style={{ height: 36, fontSize: 12 }}
                />
              </div>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={infoIsActive}
                onChange={(e) => setInfoIsActive(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--success)' }}
              />
              <span>Active on Dashboard (Uncheck to hide)</span>
            </label>
          </div>

          <button
            type="submit"
            className="btn-primary"
            aria-busy={isSaving} disabled={isSaving}
            style={{ width: '100%', minHeight: 46, marginTop: 4 }}
          >
            <Save size={16} />
            <span>{isSaving ? 'Saving...' : editingInfoItem ? 'Update Detail' : 'Save New Detail'}</span>
          </button>
        </form>
      </BottomSheet>

      {/* Uniform Fintech Confirmation Dialog */}
      <ConfirmationModal
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type || 'danger'}
        isLoading={isSaving}
      />
    </div>
  );
};
