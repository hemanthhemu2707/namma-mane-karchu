import { getHomePin } from './services/homeMap';
import express, { Application, Request, Response, Router } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

import { login, register, getMe, updateProfile, getUserPhoto } from './controllers/authController';
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getCategories,
  getDashboardMetrics,
  getCustomBill,
  getExpenseTrends
} from './controllers/expenseController';
import {
  getMonthlySettlementReport,
  recordSettlement,
  confirmSettlement,
  getSettlementHistory
} from './controllers/settlementController';
import {
  getDocuments,
  createDocument,
  updateDocument,
  deleteDocument
} from './controllers/vaultController';
import {
  getHouseholdSettings,
  updateHouseholdSettings,
  getPendingMembers,
  approveMember,
  rejectMember,
  toggleMemberStatus,
  createCategory,
  updateCategory,
  deleteCategory,
  saveEmailConfig,
  sendSettlementReminders,
  sendTestEmailToAll,
  triggerManualDailyDigest,
  handleCronDailyDigest,
  getWhatsAppBotStatus,
  requestWhatsAppPairing,
  handleWhatsAppPairLive,
  disconnectWhatsApp,
  getWhatsAppBotGroups,
  saveWhatsAppBotConfig,
  sendTestWhatsAppStatement,
  getHouseholdInfoItems,
  createHouseholdInfoItem,
  updateHouseholdInfoItem,
  deleteHouseholdInfoItem
} from './controllers/adminController';
import {
  getGroceryItems,
  createGroceryItem,
  toggleGroceryPurchased,
  updateGroceryItem,
  deleteGroceryItem,
  convertGroceryToExpense
} from './controllers/groceryController';
import {
  getPublicKey,
  subscribePush,
  unsubscribePush,
  checkSubscriptionStatus,
  setReminderPreferences,
  sendTestPush
} from './controllers/pushController';
import {
  getRecurringBills,
  createRecurringBill,
  updateRecurringBill,
  deleteRecurringBill,
  postRecurringBillNow
} from './controllers/recurringBillsController';
import {
  getSavingsPots,
  createSavingsPot,
  contributeToPot,
  deleteSavingsPot
} from './controllers/savingsPotController';
import {
  getTrips,
  createTrip,
  getTripDetails,
  settleTrip,
  deleteTrip
} from './controllers/tripController';
import {
  handleBlobUpload,
  uploadBase64ToBlobEndpoint
} from './controllers/blobController';
import { requireAuth, requireAdmin } from './middleware/authMiddleware';
import { requestPasswordReset, resetPassword } from './controllers/passwordResetController';
import { initEmailDigestScheduler } from './services/emailService';

dotenv.config();

export const app: Application = express();

// Middlewares
app.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Core API Router
const apiRouter = Router();

// Health Check
apiRouter.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    app: 'ನಮ್ಮ ಮನೆ ಖರ್ಚು (Namma Mane Karchu)',
    version: '2.0.0',
    timestamp: new Date().toISOString()
  });
});

// Authentication Routes
apiRouter.post('/auth/login', login);
apiRouter.post('/auth/register', register);
apiRouter.post('/auth/password-reset/request', requestPasswordReset);
apiRouter.post('/auth/password-reset/complete', resetPassword);
apiRouter.get('/auth/me', requireAuth, getMe);
apiRouter.put('/auth/profile', requireAuth, updateProfile);
apiRouter.get('/auth/users/:id/photo', getUserPhoto);
apiRouter.get('/users/:id/photo', getUserPhoto);

// Expense Routes
apiRouter.get('/expenses/categories', requireAuth, getCategories);
apiRouter.get('/expenses/metrics', requireAuth, getDashboardMetrics);
apiRouter.get('/expenses/trends', requireAuth, getExpenseTrends);
apiRouter.get('/expenses/custom-bill', requireAuth, getCustomBill);
apiRouter.get('/expenses', requireAuth, getExpenses);
apiRouter.post('/expenses', requireAuth, createExpense);
apiRouter.put('/expenses/:id', requireAuth, updateExpense);
apiRouter.delete('/expenses/:id', requireAuth, deleteExpense);

// Settlement Routes
apiRouter.get('/settlements/report', requireAuth, getMonthlySettlementReport);
apiRouter.post('/settlements', requireAuth, recordSettlement);
apiRouter.put('/settlements/:settleId/confirm', requireAuth, confirmSettlement);
apiRouter.get('/settlements/history', requireAuth, getSettlementHistory);

// Home Vault & Documents Routes
apiRouter.get('/vault', requireAuth, getDocuments);
apiRouter.post('/vault', requireAuth, createDocument);
apiRouter.put('/vault/:docId', requireAuth, updateDocument);
apiRouter.delete('/vault/:docId', requireAuth, deleteDocument);

// Admin Console Routes
apiRouter.get('/admin/settings', requireAuth, requireAdmin, getHouseholdSettings);
apiRouter.put('/admin/settings', requireAuth, requireAdmin, updateHouseholdSettings);
apiRouter.get('/admin/pending-members', requireAuth, requireAdmin, getPendingMembers);
apiRouter.post('/admin/approve-member/:userId', requireAuth, requireAdmin, approveMember);
apiRouter.delete('/admin/pending-members/:userId', requireAuth, requireAdmin, rejectMember);
apiRouter.put('/admin/member-status/:userId', requireAuth, requireAdmin, toggleMemberStatus);
apiRouter.post('/admin/categories', requireAuth, requireAdmin, createCategory);
apiRouter.put('/admin/categories/:id', requireAuth, requireAdmin, updateCategory);
apiRouter.delete('/admin/categories/:id', requireAuth, requireAdmin, deleteCategory);
apiRouter.post('/admin/email-config', requireAuth, requireAdmin, saveEmailConfig);
apiRouter.post('/admin/email-test-all', requireAuth, requireAdmin, sendTestEmailToAll);
apiRouter.post('/admin/trigger-daily-digest', requireAuth, requireAdmin, triggerManualDailyDigest);
apiRouter.get('/cron/daily-digest', handleCronDailyDigest);
apiRouter.post('/admin/send-reminder', requireAuth, requireAdmin, sendSettlementReminders);

// WhatsApp Web Automation Endpoints
apiRouter.get('/admin/whatsapp/status', requireAuth, requireAdmin, getWhatsAppBotStatus);
apiRouter.post('/admin/whatsapp/pair', requireAuth, requireAdmin, requestWhatsAppPairing);
apiRouter.get('/admin/whatsapp/pair-live', requireAuth, requireAdmin, handleWhatsAppPairLive);
apiRouter.post('/admin/whatsapp/pair-live', requireAuth, requireAdmin, handleWhatsAppPairLive);
apiRouter.post('/admin/whatsapp/disconnect', requireAuth, requireAdmin, disconnectWhatsApp);
apiRouter.get('/admin/whatsapp/groups', requireAuth, requireAdmin, getWhatsAppBotGroups);
apiRouter.post('/admin/whatsapp/config', requireAuth, requireAdmin, saveWhatsAppBotConfig);
apiRouter.post('/admin/whatsapp/test', requireAuth, requireAdmin, sendTestWhatsAppStatement);

// Start background email digest scheduler only on non-serverless persistent environments
// (On Vercel, daily digests are triggered strictly via Vercel Cron at /api/cron/daily-digest to prevent duplicate triggers)
if (!process.env.VERCEL) {
  initEmailDigestScheduler();
}

// Customizable Household Info & Utility Items (Dashboard & Admin)
apiRouter.get('/household-map', requireAuth, getHomePin);
apiRouter.get('/household-info', requireAuth, getHouseholdInfoItems);
apiRouter.get('/admin/household-info', requireAuth, requireAdmin, getHouseholdInfoItems);
apiRouter.post('/admin/household-info', requireAuth, requireAdmin, createHouseholdInfoItem);
apiRouter.put('/admin/household-info/:id', requireAuth, requireAdmin, updateHouseholdInfoItem);
apiRouter.delete('/admin/household-info/:id', requireAuth, requireAdmin, deleteHouseholdInfoItem);

// Shared Household Grocery & Pantry Checklist
apiRouter.get('/grocery', requireAuth, getGroceryItems);
apiRouter.post('/grocery', requireAuth, createGroceryItem);
apiRouter.put('/grocery/:id/toggle', requireAuth, toggleGroceryPurchased);
apiRouter.put('/grocery/:id', requireAuth, updateGroceryItem);
apiRouter.delete('/grocery/:id', requireAuth, deleteGroceryItem);
apiRouter.post('/grocery/convert-to-expense', requireAuth, convertGroceryToExpense);

// Web Push Notification Endpoints
apiRouter.get('/push/public-key', getPublicKey);
apiRouter.post('/push/subscribe', requireAuth, subscribePush);
apiRouter.post('/push/unsubscribe', requireAuth, unsubscribePush);
apiRouter.post('/push/preferences', requireAuth, setReminderPreferences);
apiRouter.get('/push/status', requireAuth, checkSubscriptionStatus);
apiRouter.post('/push/test', requireAuth, sendTestPush);

// Recurring Standing Bills & Rent Auto-Scheduler
apiRouter.get('/recurring-bills', requireAuth, getRecurringBills);
apiRouter.post('/recurring-bills', requireAuth, createRecurringBill);
apiRouter.put('/recurring-bills/:id', requireAuth, updateRecurringBill);
apiRouter.delete('/recurring-bills/:id', requireAuth, deleteRecurringBill);
apiRouter.post('/recurring-bills/:id/post-now', requireAuth, postRecurringBillNow);

// Household Savings Pot (Gullak)
apiRouter.get('/savings-pots', requireAuth, getSavingsPots);
apiRouter.post('/savings-pots', requireAuth, createSavingsPot);
apiRouter.post('/savings-pots/:id/contribute', requireAuth, contributeToPot);
apiRouter.delete('/savings-pots/:id', requireAuth, deleteSavingsPot);

// Trips & Events Sub-Ledger
apiRouter.get('/trips', requireAuth, getTrips);
apiRouter.post('/trips', requireAuth, createTrip);
apiRouter.get('/trips/:id', requireAuth, getTripDetails);
apiRouter.post('/trips/:id/settle', requireAuth, settleTrip);
apiRouter.delete('/trips/:id', requireAuth, deleteTrip);

// Vercel Blob File Upload Endpoints
apiRouter.post(
  '/blob/upload',
  (req, res, next) =>
    req.body?.type === 'blob.upload-completed' ? next() : requireAuth(req, res, next),
  handleBlobUpload
);
apiRouter.post('/blob/upload-base64', requireAuth, uploadBase64ToBlobEndpoint);

// Direct Android Standalone APK Download Route
apiRouter.get('/download/apk', (req: Request, res: Response) => {
  const apkPath = path.resolve(__dirname, '../../client/public/download/namma-mane-karchu.apk');
  if (fs.existsSync(apkPath)) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="namma-mane-karchu.apk"');
    return res.sendFile(apkPath);
  }
  return res.redirect('/download/namma-mane-karchu.apk');
});

// Mount under both /api and root / for seamless Vercel serverless + standalone compatibility
app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
