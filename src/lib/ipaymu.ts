/**
 * Helper integrasi frontend dengan iPaymu Redirect Payment.
 * Pembayaran asli dilakukan dengan mengarahkan browser ke halaman checkout
 * iPaymu. Saat kredensial belum diisi, tersedia dialog simulasi lokal.
 */

export interface CheckoutSession {
  url: string | null;
  referenceId: string;
  sessionId?: string | null;
  isSimulated?: boolean;
  warning?: string;
}

export interface PaymentCallbacks {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
}

export async function startIpaymuCheckout(
  session: CheckoutSession,
  callbacks: PaymentCallbacks = {},
): Promise<void> {
  if (!session.isSimulated && session.url) {
    window.location.assign(session.url);
    return;
  }
  showSimulatedIpaymuModal(session.referenceId, callbacks);
}

function showSimulatedIpaymuModal(referenceId: string, callbacks: PaymentCallbacks) {
  document.getElementById("sagara-ipaymu-sim-modal")?.remove();

  const container = document.createElement("div");
  container.id = "sagara-ipaymu-sim-modal";
  container.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    display: flex; align-items: center; justify-content: center;
    background: rgba(12, 17, 13, 0.75); backdrop-filter: blur(8px);
    padding: 16px; font-family: var(--font-sans, system-ui, sans-serif);
  `;

  container.innerHTML = `
    <div style="
      background: var(--surface, #ffffff); border-radius: 18px; max-width: 440px; width: 100%;
      border: 1px solid var(--line, #e2e8f0); box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
      overflow: hidden; text-align: left; color: var(--text, #1e293b);
    ">
      <div style="background: linear-gradient(135deg, #0b4f6c, #01baef); color: white; padding: 20px 24px;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.85; font-weight: 600;">iPaymu Payment Simulator</div>
        <div style="font-size: 18px; font-weight: 700; margin-top: 2px;">Checkout Dialog</div>
      </div>
      <div style="padding: 22px 24px;">
        <div style="background: #f1f5f9; padding: 12px 14px; border-radius: 10px; margin-bottom: 18px; font-size: 13px; line-height: 1.5; color: #475569;">
          <strong>Mode Simulator:</strong> kredensial iPaymu di <code>.env</code> belum diisi.
          <div style="margin-top: 6px; font-family: monospace; font-size: 11px; color: #0284c7;">Reference: ${referenceId}</div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <button id="ipaymu-sim-success" style="background: #10b981; color: white; border: none; padding: 12px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;">✓ Simulasikan Bayar Sukses</button>
          <button id="ipaymu-sim-pending" style="background: #f59e0b; color: white; border: none; padding: 12px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;">⌛ Simulasikan Pending</button>
          <button id="ipaymu-sim-fail" style="background: #ef4444; color: white; border: none; padding: 12px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;">✕ Simulasikan Gagal</button>
          <button id="ipaymu-sim-close" style="margin-top: 6px; width: 100%; background: transparent; border: 1px solid #cbd5e1; color: #64748b; padding: 10px; border-radius: 10px; font-size: 13px; font-weight: 500; cursor: pointer;">Tutup</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  const cleanup = () => container.remove();

  document.getElementById("ipaymu-sim-close")?.addEventListener("click", () => {
    cleanup();
    callbacks.onClose?.();
  });

  document.getElementById("ipaymu-sim-success")?.addEventListener("click", async () => {
    cleanup();
    try {
      await fetch("/api/webhooks/ipaymu/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referenceId, status: "berhasil", via: "qris" }),
      });
    } catch (error) {
      console.warn("Gagal memanggil simulator callback iPaymu:", error);
    }
    callbacks.onSuccess?.();
  });

  document.getElementById("ipaymu-sim-pending")?.addEventListener("click", () => {
    cleanup();
    callbacks.onPending?.();
  });

  document.getElementById("ipaymu-sim-fail")?.addEventListener("click", () => {
    cleanup();
    callbacks.onError?.();
  });
}
