import type {
  Account,
  Analytics,
  AppConfig,
  AppNotification,
  AuthSession,
  Bill,
  Card,
  Contact,
  DemoCredentials,
  GatewaySettingsInfo,
  GatewayTestResult,
  Invoice,
  InvoicesResponse,
  NotificationsResponse,
  Overview,
  CheckoutSessionResponse,
  PaymentGatewayConfig,
  PublicInvoice,
  Topup,
  Transaction,
  TransactionsResponse,
  User,
  UserSettings,
} from "./types";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      data?.message || `Permintaan gagal (${response.status}).`,
      response.status,
      data?.code,
    );
  }
  return data as T;
}

const json = (payload: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(payload),
});

const put = (payload: unknown): RequestInit => ({
  method: "PUT",
  body: JSON.stringify(payload),
});

const patch = (payload: unknown): RequestInit => ({
  method: "PATCH",
  body: JSON.stringify(payload),
});

function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export const api = {
  auth: {
    me: () => request<AuthSession>("/api/auth/me"),
    login: (payload: { email: string; password: string }) =>
      request<AuthSession>("/api/auth/login", json(payload)),
    register: (payload: {
      name: string;
      email: string;
      password: string;
      company?: string;
    }) => request<AuthSession>("/api/auth/register", json(payload)),
    demo: () => request<AuthSession>("/api/auth/demo", { method: "POST" }),
    logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),
    demoCredentials: () => request<DemoCredentials>("/api/auth/demo-credentials"),
  },
  overview: {
    get: () => request<Overview>("/api/overview"),
  },
  transactions: {
    list: (params: {
      q?: string;
      direction?: string;
      status?: string;
      category?: string;
      page?: number;
      limit?: number;
    } = {}) =>
      request<TransactionsResponse>(`/api/transactions${queryString(params)}`),
    get: (id: string) => request<Transaction>(`/api/transactions/${id}`),
    exportCsv: async () => {
      const response = await fetch("/api/transactions/export", {
        credentials: "include",
      });
      if (!response.ok) throw new ApiError("Gagal mengunduh transaksi.", response.status);
      return response.blob();
    },
  },
  contacts: {
    list: () => request<Contact[]>("/api/contacts"),
  },
  transfers: {
    create: (payload: {
      contactId?: string;
      name: string;
      bank: string;
      accountNumber: string;
      amount: number;
      note?: string;
      pin: string;
    }) =>
      request<{ transaction: Transaction; contact: Contact; balance: number }>(
        "/api/transfers",
        json(payload),
      ),
  },
  topups: {
    list: () => request<Topup[]>("/api/topups"),
    create: (payload: { amount: number; method: string }) =>
      request<{ topup: Topup; transaction: Transaction }>("/api/topups", json(payload)),
    simulate: (id: string) =>
      request<{ topup: Topup; transaction: Transaction; balance: number }>(
        `/api/topups/${id}/simulate`,
        { method: "POST" },
      ),
    checkout: (id: string) =>
      request<CheckoutSessionResponse>(`/api/topups/${id}/checkout`, { method: "POST" }),
    paymentStatus: (id: string) =>
      request<{ status: string; topup: Topup; gatewayStatus?: unknown }>(
        `/api/topups/${id}/payment-status`,
      ),
  },
  bills: {
    list: () => request<Bill[]>("/api/bills"),
    pay: (id: string) =>
      request<{ bill: Bill; transaction: Transaction; balance: number }>(
        `/api/bills/${id}/pay`,
        { method: "POST" },
      ),
  },
  invoices: {
    list: () => request<InvoicesResponse>("/api/invoices"),
    create: (payload: {
      clientName: string;
      clientEmail?: string;
      description: string;
      amount: number;
      dueDate: string;
    }) => request<Invoice>("/api/invoices", json(payload)),
    remind: (id: string) =>
      request<{ ok: boolean; invoice: Invoice }>(`/api/invoices/${id}/remind`, {
        method: "POST",
      }),
    cancel: (id: string) =>
      request<{ ok: boolean; invoice: Invoice }>(`/api/invoices/${id}/cancel`, {
        method: "POST",
      }),
  },
  analytics: {
    get: (range: string) =>
      request<Analytics>(`/api/analytics?range=${encodeURIComponent(range)}`),
  },
  cards: {
    list: () => request<Card[]>("/api/cards"),
    update: (id: string, payload: { frozen?: boolean; monthlyLimit?: number }) =>
      request<Card>(`/api/cards/${id}`, patch(payload)),
  },
  settings: {
    get: () => request<{ user: User; account: Account }>("/api/settings"),
    updateProfile: (payload: {
      name: string;
      email: string;
      phone?: string;
      company?: string;
    }) => request<{ user: User }>("/api/settings/profile", put(payload)),
    updateNotifications: (payload: Partial<UserSettings>) =>
      request<{ settings: UserSettings }>("/api/settings/notifications", put(payload)),
    updatePin: (payload: { currentPin: string; newPin: string }) =>
      request<{ ok: boolean }>("/api/settings/security/pin", put(payload)),
    updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
      request<{ ok: boolean }>("/api/settings/security/password", put(payload)),
    setTwoFactor: (enabled: boolean) =>
      request<{ settings: UserSettings }>("/api/settings/security/two-factor", put({ enabled })),
    gateway: () => request<GatewaySettingsInfo>("/api/settings/gateway"),
    testGateway: () => request<GatewayTestResult>("/api/settings/gateway/test", { method: "POST" }),
  },
  notifications: {
    list: () => request<NotificationsResponse>("/api/notifications"),
    read: (id: string) =>
      request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: "PATCH" }),
    readAll: () =>
      request<{ ok: boolean }>("/api/notifications/read-all", { method: "POST" }),
  },
  public: {
    appConfig: () => request<AppConfig>("/api/public/app-config"),
    paymentConfig: () => request<PaymentGatewayConfig>("/api/public/payment-config"),
    invoice: (code: string) => request<PublicInvoice>(`/api/public/invoices/${code}`),
    invoiceCheckout: (
      code: string,
      payload: {
        method: "qris" | "va" | "ewallet";
        payerName?: string;
        payerEmail?: string;
        payerPhone?: string;
      },
    ) => request<CheckoutSessionResponse>(`/api/public/invoices/${code}/checkout`, json(payload)),
    invoicePaymentStatus: (code: string) =>
      request<{ status: string; invoice: PublicInvoice["invoice"]; gatewayStatus?: unknown }>(
        `/api/public/invoices/${code}/payment-status`,
      ),
  },
};

export type { AppNotification };
