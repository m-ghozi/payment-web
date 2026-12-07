export type TransactionDirection = "in" | "out";
export type TransactionStatus = "berhasil" | "menunggu" | "gagal";

export interface UserSettings {
  emailReceipts: boolean;
  transferAlerts: boolean;
  weeklySummary: boolean;
  productUpdates: boolean;
  twoFactor: boolean;
  language: string;
  timezone: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  role: string;
  avatarColor: string;
  createdAt: string;
  settings: UserSettings;
}

export interface Account {
  userId: string;
  balance: number;
  pending: number;
  target: number;
  targetLabel: string;
}

export interface Transaction {
  id: string;
  userId: string;
  type: string;
  direction: TransactionDirection;
  title: string;
  counterparty: string;
  category: string;
  method: string;
  amount: number;
  status: TransactionStatus;
  note: string;
  reference: string;
  createdAt: string;
  meta?: Record<string, unknown>;
}

export interface Contact {
  id: string;
  userId: string;
  name: string;
  bank: string;
  accountNumber: string;
  avatarColor: string;
  lastTransferAt?: string;
}

export interface Bill {
  id: string;
  userId: string;
  provider: string;
  providerKey: string;
  accountNumber: string;
  amount: number;
  dueDate: string;
  status: "belum dibayar" | "terlambat" | "lunas";
  category: string;
  period: string;
  paidAt?: string;
}

export type InvoiceStatus =
  | "menunggu"
  | "jatuh tempo"
  | "lunas"
  | "dibatalkan"
  | "refund";

export interface Invoice {
  id: string;
  userId: string;
  code: string;
  /** Token acak untuk URL publik; jangan gunakan `code` sebagai kunci publik. */
  publicToken?: string;
  clientName: string;
  clientEmail: string;
  description: string;
  amount: number;
  status: InvoiceStatus;
  dueDate: string;
  createdAt: string;
  paidAt?: string;
  paymentMethod?: string;
  lastReminderAt?: string;
  refundedAmount?: number;
}

export interface Card {
  id: string;
  userId: string;
  brand: string;
  last4: string;
  holder: string;
  expiry: string;
  type: "virtual" | "physical" | string;
  frozen: boolean;
  monthlyLimit: number;
  spentThisMonth: number;
  gradient: "forest" | "lime" | string;
  createdAt: string;
}

export interface Topup {
  id: string;
  userId: string;
  amount: number;
  method: string;
  methodLabel: string;
  vaNumber: string | null;
  status: "menunggu" | "berhasil" | "kedaluwarsa" | "refund";
  paymentReference?: string;
  paymentUrl?: string | null;
  paymentSessionId?: string | null;
  paymentMethod?: string;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
  refundedAmount?: number;
}

export type NotificationType = "success" | "warning" | "info" | "security";

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  read: boolean;
  href: string;
  createdAt: string;
}

export interface CashflowPoint {
  label: string;
  key?: string;
  income: number;
  expense: number;
  net: number;
}

export interface WeeklyPoint {
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface Overview {
  account: Account;
  user: { name: string };
  currentMonth: {
    label: string;
    income: number;
    expense: number;
    net: number;
    incomeDelta: number;
    expenseDelta: number;
    count: number;
  };
  pending: { count: number; amount: number };
  cashflow: CashflowPoint[];
  sparkline: WeeklyPoint[];
  recent: Transaction[];
  categories: { key: string; amount: number }[];
  insight: {
    category: string;
    amount: number;
    share: number;
    expenseDelta: number;
  } | null;
  billsDue: Bill[];
  card: Card | null;
  notificationsUnread: number;
  successRate: number;
}

export interface TransactionsResponse {
  items: Transaction[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  summary: {
    income: number;
    expense: number;
    net: number;
    count: number;
  };
  categories: string[];
}

export interface AnalyticsTotals {
  income: number;
  expense: number;
  net: number;
  incomeDelta: number;
  expenseDelta: number;
  netDelta: number;
  averageTicket: number;
  transactionCount: number;
  successRate: number;
}

export interface Analytics {
  range: "30d" | "90d" | "6m" | "12m";
  totals: AnalyticsTotals;
  series: (CashflowPoint & { fullLabel?: string })[];
  categories: { key: string; amount: number; share: number }[];
  topTransactions: Transaction[];
  busiest: { label: string; income: number } | null;
  insights: { tone: "positive" | "warning" | "neutral"; title: string; body: string }[];
  days: number;
}

export interface InvoicesResponse {
  items: Invoice[];
  summary: {
    outstanding: number;
    paid: number;
    total: number;
    unpaidCount: number;
  };
}

export interface NotificationsResponse {
  items: AppNotification[];
  unread: number;
}

export interface AuthSession {
  user: User;
  account: Account;
}

export interface PublicInvoice {
  invoice: {
    code: string;
    clientName: string;
    description: string;
    amount: number;
    status: InvoiceStatus;
    dueDate: string;
    createdAt: string;
    paidAt: string | null;
    paymentMethod: string | null;
  };
  merchant: {
    name: string;
    ownerName: string;
  };
  paymentGateway?: PaymentGatewayConfig;
}

export interface PaymentGatewayConfig {
  provider: string;
  configured: boolean;
  isProduction: boolean;
}

export interface AppConfig {
  simulatorEnabled: boolean;
}

export interface CheckoutSessionResponse {
  url: string | null;
  referenceId: string;
  sessionId?: string | null;
  isSimulated?: boolean;
  warning?: string;
  paymentGateway?: PaymentGatewayConfig;
}

export interface GatewaySettingsInfo {
  provider: string;
  isConfigured: boolean;
  isProduction: boolean;
  vaMasked: string;
  apiKeyMasked: string;
  webhookUrl: string;
  supportedMethods: string[];
}

export interface GatewayTestResult {
  ok: boolean;
  status: string;
  statusCode?: number;
  message: string;
  environment?: string;
}

