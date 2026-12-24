import { getInMemoryGoogleAccessToken } from '../firebase/auth';
import { Invoice } from '../types/pos';
import { OnlineOrder } from '../types/storefront';
import { BackupMetadata } from '../api/backup';

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  autoSyncEnabled: boolean;
  connectedEmail?: string | null;
  lastSyncedAt?: string | null;
}

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const TAB_POS_SALES = 'POS Sales';
export const TAB_ONLINE_ORDERS = 'Online Orders';
export const TAB_PERIOD_CLOSURES = 'Period Closures';

const POS_SALES_HEADERS = [
  'Invoice #',
  'Date',
  'Customer',
  'Phone',
  'Items',
  'Payment Method',
  'Subtotal (PKR)',
  'Discount (PKR)',
  'Grand Total (PKR)',
  'Gross Profit (PKR)',
  'Status',
  'Staff',
];

const ONLINE_ORDERS_HEADERS = [
  'Order #',
  'Date',
  'Customer',
  'Phone',
  'City',
  'Address',
  'Items',
  'Payment Method',
  'Subtotal (PKR)',
  'Discount (PKR)',
  'Shipping (PKR)',
  'Grand Total (PKR)',
  'Status',
];

const PERIOD_CLOSURES_HEADERS = [
  'Archive ID',
  'Closed At',
  'Closed By',
  'Sales Count',
  'Revenue (PKR)',
  'Gross Profit (PKR)',
  'Expenses (PKR)',
  'Net Profit (PKR)',
  'Notes',
];

function extractSpreadsheetId(input: string): string {
  const trimmed = String(input || '').trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  throw new Error('Please enter a valid Google Sheet link or Spreadsheet ID.');
}

async function sheetsRequest<T = any>(
  accessToken: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${SHEETS_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      json?.error?.message ||
      (res.status === 401
        ? 'Google Sheets session expired. Please reconnect Google Sheets.'
        : `Google Sheets request failed (${res.status}).`);
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json as T;
}

function formatSaleRow(sale: Invoice | any): (string | number)[] {
  const itemsText = Array.isArray(sale.items)
    ? sale.items
        .map((it: any) => `${it.fragranceName || 'Item'} ${it.mlSize || ''}ML x${it.quantity || 1}`)
        .join(', ')
    : '';
  return [
    String(sale.invoiceNumber || sale.id || ''),
    sale.createdAt ? new Date(sale.createdAt).toLocaleString() : '',
    String(sale.customerName || 'Walk-in'),
    String(sale.customerPhone || ''),
    itemsText,
    String(sale.paymentMethod || ''),
    Number(sale.subtotal || 0),
    Number(sale.discountAmount || 0),
    Number(sale.grandTotal || 0),
    Number(sale.grossProfit || 0),
    String(sale.paymentStatus || 'paid'),
    String(sale.staffName || sale.soldBy || ''),
  ];
}

function formatOnlineOrderRow(order: OnlineOrder | any): (string | number)[] {
  const itemsText = Array.isArray(order.items)
    ? order.items
        .map((it: any) => `${it.fragranceName || 'Item'} ${it.mlSize || ''}ML x${it.quantity || 1}`)
        .join(', ')
    : '';
  return [
    String(order.orderNumber || order.id || ''),
    order.createdAt ? new Date(order.createdAt).toLocaleString() : '',
    String(order.customerName || ''),
    String(order.customerPhone || ''),
    String(order.city || ''),
    String(order.shippingAddress || ''),
    itemsText,
    String(order.paymentMethod || ''),
    Number(order.subtotal || 0),
    Number(order.discountAmount || 0),
    Number(order.shippingFee || 0),
    Number(order.grandTotal || 0),
    String(order.status || 'Pending'),
  ];
}

function formatClosureRow(meta: BackupMetadata): (string | number)[] {
  return [
    meta.id,
    meta.timestamp ? new Date(meta.timestamp).toLocaleString() : '',
    meta.createdBy || 'Admin',
    Number(meta.recordCounts?.sales || 0),
    Number(meta.financialSummary?.totalRevenue || 0),
    Number(meta.financialSummary?.totalGrossProfit || 0),
    Number(meta.financialSummary?.totalExpenses || 0),
    Number(meta.financialSummary?.totalNetProfit || 0),
    String(meta.notes || ''),
  ];
}

async function ensureTabsAndHeaders(accessToken: string, spreadsheetId: string): Promise<string> {
  // Always read metadata first (never assume "Sheet1" exists)
  const meta = await sheetsRequest<{
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    accessToken,
    `/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`
  );

  const existingTitles = new Set(
    (meta.sheets || []).map((s) => String(s.properties?.title || '')).filter(Boolean)
  );

  const requiredTabs: Array<{ title: string; headers: string[] }> = [
    { title: TAB_POS_SALES, headers: POS_SALES_HEADERS },
    { title: TAB_ONLINE_ORDERS, headers: ONLINE_ORDERS_HEADERS },
    { title: TAB_PERIOD_CLOSURES, headers: PERIOD_CLOSURES_HEADERS },
  ];

  const missingRequests = requiredTabs
    .filter((t) => !existingTitles.has(t.title))
    .map((t) => ({
      addSheet: {
        properties: {
          title: t.title,
        },
      },
    }));

  if (missingRequests.length > 0) {
    await sheetsRequest(accessToken, `/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ requests: missingRequests }),
    });
  }

  // Write header row into row 1 of any newly created or empty tab
  for (const t of requiredTabs) {
    const range = encodeURIComponent(`'${t.title}'!A1:Z1`);
    const existingRow = await sheetsRequest<{ values?: string[][] }>(
      accessToken,
      `/${encodeURIComponent(spreadsheetId)}/values/${range}`
    ).catch(() => ({ values: [] }));

    if (!existingRow?.values || existingRow.values.length === 0 || !existingRow.values[0]?.length) {
      await sheetsRequest(
        accessToken,
        `/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          body: JSON.stringify({ values: [t.headers] }),
        }
      );
    }
  }

  return meta.properties?.title || 'ZYROG Sales Ledger';
}

export const googleSheetsService = {
  createSpreadsheet: async (
    accessToken: string,
    title = 'ZYROG FRAGRANCE - Live Sales & Backup Ledger'
  ): Promise<{ spreadsheetId: string; spreadsheetUrl: string; spreadsheetTitle: string }> => {
    const created = await sheetsRequest<{
      spreadsheetId: string;
      spreadsheetUrl: string;
      properties?: { title?: string };
    }>(accessToken, '', {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: [
          { properties: { title: TAB_POS_SALES } },
          { properties: { title: TAB_ONLINE_ORDERS } },
          { properties: { title: TAB_PERIOD_CLOSURES } },
        ],
      }),
    });

    await ensureTabsAndHeaders(accessToken, created.spreadsheetId);

    return {
      spreadsheetId: created.spreadsheetId,
      spreadsheetUrl:
        created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
      spreadsheetTitle: created.properties?.title || title,
    };
  },

  connectExistingSpreadsheet: async (
    accessToken: string,
    urlOrId: string
  ): Promise<{ spreadsheetId: string; spreadsheetUrl: string; spreadsheetTitle: string }> => {
    const spreadsheetId = extractSpreadsheetId(urlOrId);
    const title = await ensureTabsAndHeaders(accessToken, spreadsheetId);
    return {
      spreadsheetId,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      spreadsheetTitle: title,
    };
  },

  appendRows: async (
    accessToken: string,
    spreadsheetId: string,
    tabTitle: string,
    rows: (string | number)[][]
  ): Promise<void> => {
    if (!rows.length) return;
    const range = encodeURIComponent(`'${tabTitle}'!A:Z`);
    await sheetsRequest(
      accessToken,
      `/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        body: JSON.stringify({ values: rows }),
      }
    );
  },

  /**
   * Non-blocking helper: appends a POS sale row if Sheets auto-sync is enabled and token is in memory.
   */
  tryAutoAppendSale: async (
    config: GoogleSheetsConfig | null | undefined,
    sale: Invoice | any
  ): Promise<boolean> => {
    if (!config?.autoSyncEnabled || !config?.spreadsheetId) return false;
    const token = getInMemoryGoogleAccessToken();
    if (!token) return false;
    try {
      await googleSheetsService.appendRows(token, config.spreadsheetId, TAB_POS_SALES, [
        formatSaleRow(sale),
      ]);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Non-blocking helper: appends an online order row if Sheets auto-sync is enabled and token is in memory.
   */
  tryAutoAppendOrder: async (
    config: GoogleSheetsConfig | null | undefined,
    order: OnlineOrder | any
  ): Promise<boolean> => {
    if (!config?.autoSyncEnabled || !config?.spreadsheetId) return false;
    const token = getInMemoryGoogleAccessToken();
    if (!token) return false;
    try {
      await googleSheetsService.appendRows(token, config.spreadsheetId, TAB_ONLINE_ORDERS, [
        formatOnlineOrderRow(order),
      ]);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Non-blocking helper: appends a period closure archive summary row.
   */
  tryAutoAppendClosure: async (
    config: GoogleSheetsConfig | null | undefined,
    meta: BackupMetadata
  ): Promise<boolean> => {
    if (!config?.autoSyncEnabled || !config?.spreadsheetId) return false;
    const token = getInMemoryGoogleAccessToken();
    if (!token) return false;
    try {
      await googleSheetsService.appendRows(token, config.spreadsheetId, TAB_PERIOD_CLOSURES, [
        formatClosureRow(meta),
      ]);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Full sync of current POS sales, online orders, and period closure archives (replaces tab data cleanly).
   */
  syncAllCurrentRecords: async (
    accessToken: string,
    spreadsheetId: string,
    payload: { sales: any[]; onlineOrders: any[]; backups: BackupMetadata[] }
  ): Promise<{ salesRows: number; orderRows: number; archiveRows: number }> => {
    await ensureTabsAndHeaders(accessToken, spreadsheetId);

    const writeTab = async (tabTitle: string, headers: string[], rows: (string | number)[][]) => {
      const clearRange = encodeURIComponent(`'${tabTitle}'!A:Z`);
      await sheetsRequest(
        accessToken,
        `/${encodeURIComponent(spreadsheetId)}/values/${clearRange}:clear`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      const putRange = encodeURIComponent(`'${tabTitle}'!A1`);
      await sheetsRequest(
        accessToken,
        `/${encodeURIComponent(spreadsheetId)}/values/${putRange}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          body: JSON.stringify({ values: [headers, ...rows] }),
        }
      );
    };

    const saleRows = (payload.sales || []).map(formatSaleRow);
    const orderRows = (payload.onlineOrders || []).map(formatOnlineOrderRow);
    const closureRows = (payload.backups || []).map(formatClosureRow);

    await writeTab(TAB_POS_SALES, POS_SALES_HEADERS, saleRows);
    await writeTab(TAB_ONLINE_ORDERS, ONLINE_ORDERS_HEADERS, orderRows);
    await writeTab(TAB_PERIOD_CLOSURES, PERIOD_CLOSURES_HEADERS, closureRows);

    return {
      salesRows: saleRows.length,
      orderRows: orderRows.length,
      archiveRows: closureRows.length,
    };
  },
};
