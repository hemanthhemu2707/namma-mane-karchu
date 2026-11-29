import QRCode from 'qrcode';
import { pathToFileURL } from 'url';
import { query } from '../config/db';

let baileysModule: any = null;
async function getBaileys() {
  if (!baileysModule) {
    try {
      const baileysPath = pathToFileURL(require.resolve('@whiskeysockets/baileys')).href;
      const dynamicImport = new Function('specifier', 'return import(specifier)');
      baileysModule = await dynamicImport(baileysPath);
    } catch (err) {
      console.warn('Path resolution fallback for baileys:', err);
      const dynamicImport = new Function('specifier', 'return import(specifier)');
      baileysModule = await dynamicImport('@whiskeysockets/baileys');
    }
  }
  return baileysModule;
}

// In-memory runtime state per family
const activeSockets = new Map<number, any>();
const activeQrs = new Map<number, { qrDataUrl: string; generatedAt: number }>();
const connectingPromises = new Map<number, Promise<any | null>>();

// Helper: Format INR Currency
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amount);
}

// 1. PostgreSQL Auth State Adapter for Baileys
async function usePostgresAuthState(familyId: number) {
  const { initAuthCreds, BufferJSON } = await getBaileys();

  // Ensure household row exists in expance.tbl_whatsapp_session
  try {
    await query(`
      INSERT INTO expance.tbl_whatsapp_session (fam_id, updated_at)
      VALUES ($1, NOW())
      ON CONFLICT (fam_id) DO NOTHING
    `, [familyId]);
  } catch (e) {
    console.error('Error ensuring whatsapp session row:', e);
  }

  const res = await query(
    'SELECT creds, keys FROM expance.tbl_whatsapp_session WHERE fam_id = $1',
    [familyId]
  );

  let creds: any;
  let keysData: Record<string, any> = {};

  if (res.rows.length > 0 && res.rows[0].creds) {
    try {
      creds = JSON.parse(JSON.stringify(res.rows[0].creds), BufferJSON.reviver);
      if (res.rows[0].keys) {
        keysData = JSON.parse(JSON.stringify(res.rows[0].keys), BufferJSON.reviver);
      }
    } catch (e) {
      console.error('Failed to parse saved WhatsApp creds from DB, reinitializing:', e);
      creds = initAuthCreds();
    }
  } else {
    creds = initAuthCreds();
  }

  const saveCreds = async () => {
    try {
      const credsJson = JSON.parse(JSON.stringify(creds, BufferJSON.replacer));
      const keysJson = JSON.parse(JSON.stringify(keysData, BufferJSON.replacer));
      await query(`
        INSERT INTO expance.tbl_whatsapp_session (fam_id, creds, keys, updated_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (fam_id) DO UPDATE SET creds = $2, keys = $3, updated_at = NOW()
      `, [familyId, credsJson, keysJson]);
    } catch (err) {
      console.error('Error saving WhatsApp credentials to PostgreSQL:', err);
    }
  };

  const state = {
    creds,
    keys: {
      get: (type: string, ids: string[]) => {
        const data: Record<string, any> = {};
        for (const id of ids) {
          const val = keysData[`${type}-${id}`];
          if (val) {
            data[id] = val;
          }
        }
        return data;
      },
      set: async (data: any) => {
        for (const category in data) {
          for (const id in data[category]) {
            const val = data[category][id];
            const key = `${category}-${id}`;
            if (val) {
              keysData[key] = val;
            } else {
              delete keysData[key];
            }
          }
        }
        await saveCreds();
      }
    }
  };

  return { state, saveCreds };
}

// 2. Initialize or Retrieve Baileys Socket for a Family
export async function getOrInitWhatsAppSocket(familyId: number, forceNew: boolean = false): Promise<any | null> {
  if (!forceNew && activeSockets.has(familyId)) {
    return activeSockets.get(familyId)!;
  }

  if (connectingPromises.has(familyId)) {
    return connectingPromises.get(familyId)!;
  }

  const promise = (async () => {
    try {
      const baileys = await getBaileys();
      const makeWASocket = baileys.default || baileys;
      const { DisconnectReason, Browsers } = baileys;

      let logger: any;
      try {
        const dynamicImport = new Function('specifier', 'return import(specifier)');
        const pinoMod = await dynamicImport('pino');
        const pino = pinoMod.default || pinoMod;
        logger = pino({ level: 'silent' });
      } catch (e) {
        logger = undefined;
      }

      const { state, saveCreds } = await usePostgresAuthState(familyId);

      const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        logger,
        browser: Browsers ? Browsers.ubuntu('Chrome') : ['Ubuntu', 'Chrome', '22.04.4'],
        syncFullHistory: false,
        connectTimeoutMs: 30000,
        keepAliveIntervalMs: 25000
      });

      activeSockets.set(familyId, sock);

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update: any) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
            activeQrs.set(familyId, { qrDataUrl, generatedAt: Date.now() });

            // Persist to PostgreSQL so all serverless instances and client polling can access the QR code
            await query(`
              INSERT INTO expance.tbl_whatsapp_session (fam_id, qr_code_data_url, is_connected, updated_at)
              VALUES ($1, $2, false, NOW())
              ON CONFLICT (fam_id) DO UPDATE SET qr_code_data_url = $2, is_connected = false, updated_at = NOW()
            `, [familyId, qrDataUrl]);
          } catch (qrErr) {
            console.error('Failed to generate QR data URL:', qrErr);
          }
        }

        if (connection === 'open') {
          activeQrs.delete(familyId);
          const rawId = sock.user?.id || '';
          const phone = rawId.split(':')[0] || rawId.split('@')[0] || '';
          const name = sock.user?.name || 'Household Admin';

          console.log(`✓ WhatsApp connected for family ${familyId} as ${phone} (${name})`);

          await query(`
            INSERT INTO expance.tbl_whatsapp_session (fam_id, is_connected, phone_number, user_name, qr_code_data_url, updated_at)
            VALUES ($1, true, $2, $3, NULL, NOW())
            ON CONFLICT (fam_id) DO UPDATE SET is_connected = true, phone_number = $2, user_name = $3, qr_code_data_url = NULL, updated_at = NOW()
          `, [familyId, phone, name]);
        }

        if (connection === 'close') {
          activeSockets.delete(familyId);
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason?.loggedOut;

          console.log(`WhatsApp connection closed for family ${familyId}. Status code: ${statusCode}, Reconnect: ${shouldReconnect}`);

          if (statusCode === DisconnectReason?.loggedOut) {
            await query(`
              UPDATE expance.tbl_whatsapp_session
              SET is_connected = false, creds = NULL, keys = NULL, qr_code_data_url = NULL, updated_at = NOW()
              WHERE fam_id = $1
            `, [familyId]);
          } else if (shouldReconnect) {
            setTimeout(() => {
              getOrInitWhatsAppSocket(familyId, true).catch(console.error);
            }, 3000);
          }
        }
      });

      return sock;
    } catch (err) {
      console.error(`Failed to initialize WhatsApp socket for family ${familyId}:`, err);
      activeSockets.delete(familyId);
      return null;
    } finally {
      connectingPromises.delete(familyId);
    }
  })();

  connectingPromises.set(familyId, promise);
  return promise;
}

// 3. Get WhatsApp Status & Pairing QR Code
export async function getWhatsAppStatus(familyId: number) {
  const dbRes = await query(
    'SELECT is_connected, phone_number, user_name, group_jid, group_name, auto_send_daily, auto_send_instant, send_target, qr_code_data_url FROM expance.tbl_whatsapp_session WHERE fam_id = $1',
    [familyId]
  );

  const row = dbRes.rows[0] || {};
  const isConnected = Boolean(row.is_connected);

  let qrCodeDataUrl: string | null = null;
  const qrEntry = activeQrs.get(familyId);
  if (!isConnected) {
    if (qrEntry && Date.now() - qrEntry.generatedAt < 120000) {
      qrCodeDataUrl = qrEntry.qrDataUrl;
    } else if (row.qr_code_data_url) {
      qrCodeDataUrl = row.qr_code_data_url;
    }
  }

  return {
    isConnected: Boolean(row.is_connected),
    isSocketAlive: activeSockets.has(familyId),
    phoneNumber: row.phone_number || '',
    userName: row.user_name || '',
    groupJid: row.group_jid || '',
    groupName: row.group_name || '',
    autoSendDaily: row.auto_send_daily !== false,
    autoSendInstant: row.auto_send_instant !== false,
    sendTarget: (row.send_target || 'BOTH') as 'GROUP' | 'INDIVIDUAL' | 'BOTH',
    qrCodeDataUrl
  };
}

// 4. Request New Pairing QR Code or Pairing Code (REST Fallback)
export async function requestWhatsAppPairingQr(familyId: number, phoneNumber?: string) {
  const current = await getWhatsAppStatus(familyId);
  if (current.isConnected) {
    return { isConnected: true, phoneNumber: current.phoneNumber, qrCodeDataUrl: null, pairingCode: null };
  }

  activeQrs.delete(familyId);
  await query('UPDATE expance.tbl_whatsapp_session SET qr_code_data_url = NULL WHERE fam_id = $1', [familyId]);

  const sock = await getOrInitWhatsAppSocket(familyId, true);
  if (!sock) {
    return { isConnected: false, qrCodeDataUrl: null, pairingCode: null, error: 'Could not initialize WhatsApp socket' };
  }

  if (phoneNumber) {
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    await new Promise((r) => setTimeout(r, 2200));
    try {
      const code = await sock.requestPairingCode(fullPhone);
      const formattedCode = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
      return { isConnected: false, pairingCode: formattedCode, qrCodeDataUrl: null };
    } catch (e: any) {
      console.error('Error generating pairing code in REST:', e);
    }
  }

  // Poll for QR generation (up to 12 seconds)
  for (let i = 0; i < 24; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const qrEntry = activeQrs.get(familyId);
    if (qrEntry) {
      return {
        isConnected: false,
        qrCodeDataUrl: qrEntry.qrDataUrl,
        pairingCode: null
      };
    }
    const status = await getWhatsAppStatus(familyId);
    if (status.isConnected) {
      return { isConnected: true, phoneNumber: status.phoneNumber, qrCodeDataUrl: null, pairingCode: null };
    }
    if (status.qrCodeDataUrl) {
      return {
        isConnected: false,
        qrCodeDataUrl: status.qrCodeDataUrl,
        pairingCode: null
      };
    }
  }

  const finalStatus = await getWhatsAppStatus(familyId);
  return {
    isConnected: finalStatus.isConnected,
    qrCodeDataUrl: finalStatus.qrCodeDataUrl,
    pairingCode: null
  };
}

// 4b. Live Stream Pairing (Keeps Connection & Lambda Container Alive While Pairing)
export async function streamWhatsAppPairing(
  familyId: number,
  options: { phoneNumber?: string },
  res: any
): Promise<void> {
  // Set SSE Headers to keep serverless function connection open
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const sendEvent = (type: string, payload: any) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type, ...payload })}\n\n`);
    }
  };

  sendEvent('status', { message: 'Initializing live pairing channel...' });

  const currentStatus = await getWhatsAppStatus(familyId);
  if (currentStatus.isConnected) {
    sendEvent('connected', {
      phoneNumber: currentStatus.phoneNumber,
      userName: currentStatus.userName
    });
    res.end();
    return;
  }

  // Reset any previous dangling socket
  const existingSock = activeSockets.get(familyId);
  if (existingSock) {
    try {
      existingSock.end(undefined);
    } catch (_) {}
    activeSockets.delete(familyId);
  }
  activeQrs.delete(familyId);

  const sock = await getOrInitWhatsAppSocket(familyId, true);
  if (!sock) {
    sendEvent('error', { message: 'Failed to initialize WhatsApp connection. Please retry.' });
    res.end();
    return;
  }

  // Event listener for connection events
  const onConnectionUpdate = async (update: any) => {
    const { connection, qr } = update;

    if (qr && !options.phoneNumber) {
      try {
        const qrDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
        sendEvent('qr', { qrDataUrl });
      } catch (e) {
        console.error('Live QR rendering error:', e);
      }
    }

    if (connection === 'open') {
      const rawId = sock.user?.id || '';
      const phone = rawId.split(':')[0] || rawId.split('@')[0] || '';
      const name = sock.user?.name || 'Household Admin';

      sendEvent('connected', { phoneNumber: phone, userName: name });

      setTimeout(() => {
        if (!res.writableEnded) {
          res.end();
        }
      }, 1000);
    }
  };

  sock.ev.on('connection.update', onConnectionUpdate);

  // If phone number is requested, generate 8-character pairing code
  if (options.phoneNumber) {
    const cleanPhone = options.phoneNumber.replace(/\D/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    sendEvent('status', { message: 'Requesting pairing code from WhatsApp...' });

    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(fullPhone);
        const formattedCode = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
        sendEvent('pairing_code', { code: formattedCode, rawCode: code });
      } catch (codeErr: any) {
        console.error('Failed to request live pairing code:', codeErr);
        sendEvent('error', { message: codeErr?.message || 'Failed to request pairing code. Check phone number.' });
      }
    }, 2200);
  }

  // Periodic heartbeat to prevent proxies/Vercel timeouts
  const pingTimer = setInterval(() => {
    if (res.writableEnded) {
      clearInterval(pingTimer);
      return;
    }
    res.write(': heartbeat\n\n');
  }, 7000);

  // 52-second timeout (safely below Vercel 60s limit)
  const timeoutTimer = setTimeout(() => {
    clearInterval(pingTimer);
    if (!res.writableEnded) {
      sendEvent('timeout', { message: 'Pairing window expired. Tap refresh to continue.' });
      res.end();
    }
  }, 52000);

  res.on('close', () => {
    clearInterval(pingTimer);
    clearTimeout(timeoutTimer);
    try {
      sock.ev.off?.('connection.update', onConnectionUpdate);
    } catch (_) {}
  });
}

// 5. Disconnect & Clear WhatsApp Session
export async function disconnectWhatsAppSession(familyId: number) {
  const sock = activeSockets.get(familyId);
  if (sock) {
    try {
      await sock.logout();
    } catch (e) {
      sock.end(undefined);
    }
    activeSockets.delete(familyId);
  }

  activeQrs.delete(familyId);

  await query(`
    UPDATE expance.tbl_whatsapp_session
    SET is_connected = false, creds = NULL, keys = NULL, updated_at = NOW()
    WHERE fam_id = $1
  `, [familyId]);

  return { success: true, message: 'WhatsApp session unlinked successfully.' };
}

// 6. Fetch Participating WhatsApp Groups (for 1-click group selection)
export async function getWhatsAppGroups(familyId: number) {
  const sock = await getOrInitWhatsAppSocket(familyId);
  if (!sock) {
    return [];
  }

  try {
    const groupsMap = await sock.groupFetchAllParticipating();
    const groups = Object.values(groupsMap).map((g: any) => ({
      id: g.id,
      name: g.subject,
      participantsCount: g.participants?.length || 0
    }));

    return groups.sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.error('Failed to fetch WhatsApp groups:', err);
    return [];
  }
}

// 7. Save WhatsApp Settings (Group, Toggles, Target)
export async function saveWhatsAppConfig(
  familyId: number,
  config: {
    groupJid?: string;
    groupName?: string;
    autoSendDaily?: boolean;
    autoSendInstant?: boolean;
    sendTarget?: 'GROUP' | 'INDIVIDUAL' | 'BOTH';
  }
) {
  const { groupJid = '', groupName = '', autoSendDaily = true, autoSendInstant = true, sendTarget = 'BOTH' } = config;

  await query(`
    INSERT INTO expance.tbl_whatsapp_session (
      fam_id, group_jid, group_name, auto_send_daily, auto_send_instant, send_target, updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, NOW())
    ON CONFLICT (fam_id) DO UPDATE SET
      group_jid = $2,
      group_name = $3,
      auto_send_daily = $4,
      auto_send_instant = $5,
      send_target = $6,
      updated_at = NOW()
  `, [familyId, groupJid.trim(), groupName.trim(), autoSendDaily, autoSendInstant, sendTarget]);

  return { success: true, message: 'WhatsApp automation preferences saved successfully!' };
}

// 8. Dispatch Daily Statement to WhatsApp (Individual Roommates & Household Group)
export async function sendDailyStatementWhatsApp(params: {
  familyId: number;
  slot: 'MORNING' | 'EVENING';
  targetPhone?: string;
  targetGroupJid?: string;
}): Promise<{ success: boolean; sentCount: number; message: string }> {
  const { familyId, slot, targetPhone, targetGroupJid } = params;

  // 1. Fetch Session
  const sessionRes = await query('SELECT * FROM expance.tbl_whatsapp_session WHERE fam_id = $1', [familyId]);
  if (sessionRes.rows.length === 0 || !sessionRes.rows[0].is_connected) {
    return { success: false, sentCount: 0, message: 'WhatsApp is not connected for this household.' };
  }
  const session = sessionRes.rows[0];

  const sock = await getOrInitWhatsAppSocket(familyId);
  if (!sock) {
    return { success: false, sentCount: 0, message: 'Could not connect to WhatsApp socket.' };
  }

  // 2. Fetch Family Details & Current Cycle
  const famRes = await query('SELECT fam_name, bill_cycle_start_day, monthly_budget FROM expance.tblfamily WHERE fam_id = $1', [familyId]);
  const family = famRes.rows[0] || {};
  const familyName = family.fam_name || 'Sri Raam Nilaya';
  const startDay = Number(family.bill_cycle_start_day) || 10;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = (now.getDate() >= startDay) ? now.getMonth() + 1 : (now.getMonth() === 0 ? 12 : now.getMonth());
  const currentYearAdjusted = (now.getDate() < startDay && now.getMonth() === 0) ? currentYear - 1 : currentYear;

  let cycleFromDate: Date;
  let cycleToDate: Date;
  if (startDay === 1) {
    cycleFromDate = new Date(currentYearAdjusted, currentMonth - 1, 1, 0, 0, 0, 0);
    cycleToDate = new Date(currentYearAdjusted, currentMonth, 0, 23, 59, 59, 999);
  } else {
    cycleFromDate = new Date(currentYearAdjusted, currentMonth - 1, startDay, 0, 0, 0, 0);
    cycleToDate = new Date(currentYearAdjusted, currentMonth, startDay - 1, 23, 59, 59, 999);
  }

  const cycleLabel = `${cycleFromDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${cycleToDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  // 3. Fetch Spend Totals, Categories & Roommate Standings
  const [totalRes, catRes, membersRes] = await Promise.all([
    query(
      `SELECT COALESCE(SUM(e_price), 0) as "totalSpent", COUNT(*) as "expenseCount"
       FROM expance.tblexpencemaster
       WHERE e_fam_id = $1 AND is_active = 1
         AND e_date >= $2 AND e_date <= $3`,
      [familyId, cycleFromDate, cycleToDate]
    ),
    query(
      `SELECT c.exp_name as "categoryName", SUM(m.e_price) as "categoryTotal"
       FROM expance.tblexpencemaster m
       LEFT JOIN expance.tblexpencecategory c ON m.e_catergory_id = c.exp_id
       WHERE m.e_fam_id = $1 AND m.is_active = 1
         AND m.e_date >= $2 AND m.e_date <= $3
       GROUP BY c.exp_name
       ORDER BY "categoryTotal" DESC
       LIMIT 4`,
      [familyId, cycleFromDate, cycleToDate]
    ),
    query(
      `SELECT u.us_id as "userId", u.us_name as "userName", u.us_phone_number as "phone", u.us_whatsapp_no as "whatsapp",
              COALESCE(paid_tbl.total_paid, 0) as "totalPaid",
              COALESCE(share_tbl.total_share, 0) as "totalShare"
       FROM expance.tbluser u
       LEFT JOIN (
         SELECT e_us_id, SUM(e_price) as total_paid
         FROM expance.tblexpencemaster
         WHERE e_fam_id = $1 AND is_active = 1 AND e_date >= $2 AND e_date <= $3
         GROUP BY e_us_id
       ) paid_tbl ON u.us_id = paid_tbl.e_us_id
       LEFT JOIN (
         SELECT e_us_id, SUM(expd_exp_price) as total_share
         FROM expance.tblexpence_details
         WHERE expd_fam_id = $1 AND expd_entry_date >= $2 AND expd_entry_date <= $3
         GROUP BY e_us_id
       ) share_tbl ON u.us_id = share_tbl.e_us_id
       WHERE u.us_family_id = $1 AND u.us_isactive = 1 AND u.us_approve_status = 1
       ORDER BY u.us_id`,
      [familyId, cycleFromDate, cycleToDate]
    )
  ]);

  const totalSpent = parseFloat(totalRes.rows[0]?.totalSpent || '0');
  const expenseCount = parseInt(totalRes.rows[0]?.expenseCount || '0', 10);

  // Format Category Lines
  const categoryLines = catRes.rows.map((c: any) => {
    const amt = parseFloat(c.categoryTotal || '0');
    const pct = totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0;
    return `• ${c.categoryName || 'Other'}: *${formatINR(amt)}* (${pct}%)`;
  });

  const memberCount = membersRes.rows.length || 1;
  const avgPersonalShare = totalSpent / memberCount;

  // Format Personal Spending vs Team Spending Lines
  const personalVsTeamWaLines = membersRes.rows.map((m: any) => {
    const paid = parseFloat(m.totalPaid);
    const share = parseFloat(m.totalShare);
    const net = paid - share;
    const paidPct = totalSpent > 0 ? Math.round((paid / totalSpent) * 100) : 0;
    const isSettled = Math.abs(net) < 0.01;
    const isPositive = net >= 0.01;
    const status = isSettled ? 'Settled' : isPositive ? `Receives +${formatINR(net)}` : `Owes -${formatINR(Math.abs(net))}`;
    return `• *${m.userName}*: Paid *${formatINR(paid)}* (${paidPct}%) | Share: *${formatINR(share)}* ➔ ${status}`;
  });

  const slotHeader = slot === 'MORNING' ? '🌅 *DAILY MORNING STATEMENT*' : '🌙 *DAILY EVENING STATEMENT*';

  // Compose Full WhatsApp Message with Kannada branding & Personal vs Team Breakdown
  const messageLines = [
    `🏠 *ನಮ್ಮ ಮನೆ ಖರ್ಚು • HOUSEHOLD REPORT*`,
    slotHeader,
    `*${familyName}* • Active Cycle (${cycleLabel})`,
    ``,
    `💰 *Team Spending (Cycle):* *${formatINR(totalSpent)}* (${expenseCount} bills)`,
    `👤 *Avg Personal Share:* *${formatINR(avgPersonalShare)}* (${memberCount} roommates)`,
    ``,
    `📊 *Personal Spending vs Team Spending:*`,
    personalVsTeamWaLines.join('\n'),
    ``,
    `🏷️ *Top Expense Categories:*`,
    categoryLines.length > 0 ? categoryLines.join('\n') : '• No expenses recorded yet in this cycle.',
    ``,
    `📱 *Live Ledger & Settle via PhonePe / UPI:*`,
    `https://namma-mane-karchu.vercel.app/?tab=settlements`
  ];

  const fullMessage = messageLines.join('\n');

  let sentCount = 0;
  const targetType = session.send_target || 'BOTH';

  // 1. Send to Group if configured
  const groupJidToSend = targetGroupJid || session.group_jid;
  if ((targetType === 'GROUP' || targetType === 'BOTH' || targetGroupJid) && groupJidToSend) {
    try {
      await sock.sendMessage(groupJidToSend, { text: fullMessage });
      sentCount++;
      console.log(`✓ Daily WhatsApp statement sent to group: ${groupJidToSend}`);
    } catch (gErr) {
      console.error(`Failed to send WhatsApp statement to group ${groupJidToSend}:`, gErr);
    }
  }

  // 2. Send to Individual Roommates
  if (targetPhone) {
    const clean = targetPhone.replace(/\D/g, '').slice(-10);
    if (clean.length === 10) {
      try {
        const jid = `91${clean}@s.whatsapp.net`;
        await sock.sendMessage(jid, { text: fullMessage });
        sentCount++;
      } catch (err) {
        console.error(`Failed to send WhatsApp message to ${targetPhone}:`, err);
      }
    }
  } else if (targetType === 'INDIVIDUAL' || targetType === 'BOTH') {
    for (const m of membersRes.rows) {
      const rawPhone = m.whatsapp || m.phone || '';
      const clean = rawPhone.replace(/\D/g, '').slice(-10);
      if (clean.length === 10) {
        try {
          const jid = `91${clean}@s.whatsapp.net`;
          await sock.sendMessage(jid, { text: fullMessage });
          sentCount++;
        } catch (err) {
          console.error(`Failed to send WhatsApp message to ${m.userName}:`, err);
        }
      }
    }
  }

  return {
    success: true,
    sentCount,
    message: `Dispatched ${slot} WhatsApp statement to ${sentCount} recipient(s).`
  };
}

// 9. Instant WhatsApp Alert on Expense Added/Updated
export async function sendExpenseNotificationWhatsApp(params: {
  familyId: number;
  actorId: number;
  actorName: string;
  action: 'ADDED' | 'UPDATED';
  expense: {
    id: number | string;
    description: string;
    amount: number;
    categoryName?: string;
    date: string | Date;
    splits?: Array<{ userId: number; userName?: string; amount: number }>;
  };
}) {
  try {
    const { familyId, actorId, actorName, action, expense } = params;

    const sessionRes = await query(
      'SELECT is_connected, auto_send_instant, send_target, group_jid FROM expance.tbl_whatsapp_session WHERE fam_id = $1',
      [familyId]
    );

    if (sessionRes.rows.length === 0 || !sessionRes.rows[0].is_connected || sessionRes.rows[0].auto_send_instant === false) {
      return { sentCount: 0 };
    }

    const session = sessionRes.rows[0];
    const sock = await getOrInitWhatsAppSocket(familyId);
    if (!sock) return { sentCount: 0 };

    const actionText = action === 'ADDED' ? '✨ New Expense Added' : '✏️ Expense Updated';
    const splitCount = expense.splits?.length || 0;
    const splitEach = splitCount > 0 ? formatINR(expense.amount / splitCount) : '';

    const lines = [
      `🏠 *ನಮ್ಮ ಮನೆ ಖರ್ಚು • ${actionText}*`,
      ``,
      `*${expense.description}* • *${formatINR(expense.amount)}*`,
      `• Paid by: *${actorName}*`,
      `• Category: *${expense.categoryName || 'Household Expense'}*`,
      splitCount > 0 ? `• Split between: *${splitCount} roommates* (${splitEach} each)` : null,
      ``,
      `📊 View Ledger: https://namma-mane-karchu.vercel.app/?tab=ledger`
    ].filter(Boolean);

    const messageText = lines.join('\n');
    let sentCount = 0;

    // Send to group
    if ((session.send_target === 'GROUP' || session.send_target === 'BOTH') && session.group_jid) {
      try {
        await sock.sendMessage(session.group_jid, { text: messageText });
        sentCount++;
      } catch (err) {
        console.error('Failed to send WhatsApp expense alert to group:', err);
      }
    }

    // Send to other members
    if (session.send_target === 'INDIVIDUAL' || session.send_target === 'BOTH') {
      const usersRes = await query(
        `SELECT us_id, us_name, us_phone_number, us_whatsapp_no
         FROM expance.tbluser
         WHERE us_family_id = $1 AND us_id != $2 AND us_isactive = 1 AND us_approve_status = 1`,
        [familyId, actorId]
      );

      for (const u of usersRes.rows) {
        const rawPhone = u.us_whatsapp_no || u.us_phone_number || '';
        const clean = rawPhone.replace(/\D/g, '').slice(-10);
        if (clean.length === 10) {
          try {
            await sock.sendMessage(`91${clean}@s.whatsapp.net`, { text: messageText });
            sentCount++;
          } catch (e) {
            // ignore individual send failure
          }
        }
      }
    }

    return { sentCount };
  } catch (err) {
    console.error('Failed to send WhatsApp expense notification:', err);
    return { sentCount: 0 };
  }
}
