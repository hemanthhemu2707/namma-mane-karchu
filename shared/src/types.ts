export interface User {
  id: number;
  name: string;
  email: string;
  phoneNumber: string;
  isAdmin: boolean;
  approveStatus: number; // 1 = Approved, 0 = Pending
  familyId: number;
  isActive: boolean;
  loginName?: string;
  upiId?: string;
  whatsAppNo?: string;
  photo?: string;
  createdAt?: string;
}

export interface Family {
  id: number;
  name: string;
  description?: string;
  entryDate: string;
  homeName?: string;
  homeLocation?: string;
  homePhoto?: string;
  electricBillNumber?: number;
  locationMap?: string;
  ownerName?: string;
  ownerMobile?: string;
  doorNo?: number;
  floorNo?: number;
  refKey: string; // 5-character referral key e.g. 'CV0GE'
  billCycleStartDay?: number; // 1 for calendar month, 10 for 10th-9th cycle
  memberCount?: number;
}

export interface ExpenseCategory {
  id: number;
  name: string;
  description?: string;
  icon?: string;
}

export interface ExpenseSplit {
  id?: number;
  expenseId?: number;
  userId: number; // The user who owes/shares
  userName?: string;
  amount: number;
  familyId?: number;
  entryDate?: string;
  toUserId?: number; // The user who paid
  toUserName?: string;
}

export interface Expense {
  id: number;
  date: string;
  price: number;
  userId: number; // User who paid
  userName?: string;
  categoryId: number;
  categoryName?: string;
  familyId: number;
  familyName?: string;
  name: string;
  description?: string;
  entryDate?: string;
  splits: ExpenseSplit[];
}

export interface UserSplitInput {
  userId: number;
  userName: string;
  amount: number;
  selected: boolean;
}

export interface CreateExpenseDTO {
  amount: number;
  categoryId: number;
  date: string;
  name: string;
  description?: string;
  splits: {
    userId: number;
    amount: number;
  }[];
}

export interface UpdateExpenseDTO extends CreateExpenseDTO {
  id: number;
}

export interface PairwiseDebt {
  debtorId: number;
  debtorName: string;
  debtorUpi?: string;
  debtorPhone?: string;
  debtorWhatsApp?: string;
  creditorId: number;
  creditorName: string;
  creditorUpi?: string;
  creditorPhone?: string;
  creditorWhatsApp?: string;
  amount: number;
  description: string;
}

export interface UserSettlementRow {
  userId: number;
  userName: string;
  amountPaid: number; // Total spent/paid by user
  amountOwed: number; // Total split shares owed by user
  netBalance: number; // amountPaid - amountOwed (positive = gets back, negative = owes)
}

export interface MonthlyBillReport {
  familyId: number;
  familyName: string;
  billMonth: string;
  fromDate: string;
  toDate: string;
  totalFamilyExpense: number;
  users: UserSettlementRow[];
  settlements: PairwiseDebt[];
}

export interface MonthlyTrend {
  month: string;
  personal: number;
  family: number;
}

export interface WeeklyTrend {
  week: string;
  label: string;
  amount: number;
}

export interface CategoryBreakdown {
  categoryId: number;
  categoryName: string;
  totalAmount: number;
  percentage: number;
  count: number;
}

export interface DashboardMetrics {
  userId: number;
  userName: string;
  familyId: number;
  familyName: string;
  isAdmin: boolean;
  familyMembersCount: number;
  personalSpentThisMonth: number;
  familySpentThisMonth: number;
  personalNetBalance: number; // net amount to receive or pay in family
  monthlyExpenses: MonthlyTrend[];
  weeklyExpenses?: WeeklyTrend[];
  recentExpenses: Expense[];
  categoryDistribution: CategoryBreakdown[];
  settlementAlerts: PairwiseDebt[];
}

export interface SettlementRecord {
  settleId: number;
  famId: number;
  fromUserId: number;
  fromUserName?: string;
  toUserId: number;
  toUserName?: string;
  amount: number;
  paymentMode: string;
  transactionRef?: string;
  notes?: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  receiptData?: string;
  receiptMimeType?: string;
  confirmedBy?: number;
  confirmedByName?: string;
  confirmedAt?: string;
  settledAt: string;
}

export interface HomeDocument {
  docId: number;
  famId: number;
  category: 'ELECTRICITY' | 'LEASE_AGREEMENT' | 'WATER_BILL' | 'WARRANTY_CARD' | 'OTHER';
  title: string;
  description?: string;
  accountOrIdentifier?: string;
  fileName?: string;
  mimeType?: string;
  fileData?: string;
  createdBy?: number;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEmailConfig {
  configId?: number;
  famId: number;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFromEmail: string;
  smtpSecure: boolean;
  reminderDayOfMonth: number;
  autoRemindersEnabled: boolean;
}

export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: User;
  family?: Family;
  message?: string;
}

export interface LoginDTO {
  userNameOrEmail: string;
  password: string;
  roleType?: number; // 1 = Admin, 0 = Member
}

export interface RegisterDTO {
  userName: string;
  email: string;
  phoneNumber: string;
  password: string;
  isAdmin?: boolean;
  accessKey?: string; // Family referral key for joining
  familyName?: string; // For admin creating a new family
  upiId?: string;
  whatsAppNo?: string;
}
