import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  CreditCard,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  Field,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Spinner,
} from "../../components/ui";
import { api } from "../../lib/api";
import { useToast } from "../../contexts/ToastContext";
import { formatIDR, maskAccount } from "../../lib/format";
import { usePageMeta } from "../../lib/hooks";
import type { Card } from "../../lib/types";

export function Cards() {
  usePageMeta("Kartu — Sagara");
  const toast = useToast();
  const queryClient = useQueryClient();
  const [limitCard, setLimitCard] = useState<Card | null>(null);
  const [limitValue, setLimitValue] = useState("");
  const [pin, setPin] = useState("");

  const { data: cards, isLoading } = useQuery({
    queryKey: ["cards"],
    queryFn: api.cards.list,
  });

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { frozen?: boolean; monthlyLimit?: number } }) =>
      api.cards.update(id, payload),
    onSuccess: (card, variables) => {
      queryClient.invalidateQueries({ queryKey: ["cards"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      setLimitCard(null);
      if (variables.payload.frozen !== undefined) {
        toast.info(card.frozen ? "Kartu dibekukan" : "Kartu diaktifkan", `${card.brand} •••• ${card.last4}`);
      } else {
        toast.success("Limit diperbarui", `Limit bulanan kini ${formatIDR(card.monthlyLimit)}.`);
      }
    },
    onError: (error) => toast.error("Gagal memperbarui kartu", (error as Error).message),
  });

  return (
    <div className="page-cards">
      <PageHeader
        eyebrow="Pengendalian"
        title="Kartu bisnis"
        description="Kelola kartu virtual dan fisik, termasuk limit serta status pembekuan."
      />

      {isLoading ? (
        <div className="card-grid">
          <Skeleton height={280} /><Skeleton height={280} />
        </div>
      ) : (
        <div className="card-grid">
          {(cards || []).map((card) => {
            const percent = Math.min(100, Math.round((card.spentThisMonth / card.monthlyLimit) * 100));
            return (
              <section className="card-item" key={card.id}>
                <div className={`bank-card bank-card--${card.gradient} ${card.frozen ? "is-frozen" : ""}`}>
                  <div className="bank-card__shine" aria-hidden="true" />
                  <div className="bank-card__top">
                    <span className="bank-card__brand">{card.brand}</span>
                    <span className="bank-card__type">{card.type === "virtual" ? "Virtual" : "Fisik"}</span>
                  </div>
                  <div className="bank-card__chip" aria-hidden="true" />
                  <div className="bank-card__number">•••• •••• •••• {card.last4}</div>
                  <div className="bank-card__foot">
                    <span>{card.holder}</span>
                    <span>{card.expiry}</span>
                  </div>
                  {card.frozen && (
                    <div className="bank-card__frozen"><Snowflake size={16} /> Dibekukan</div>
                  )}
                </div>

                <div className="card-item__body">
                  <div className="row row--between">
                    <div>
                      <strong>Kartu {card.brand}</strong>
                      <div className="muted" style={{ fontSize: 11 }}>Berakhir {maskAccount(card.last4)}</div>
                    </div>
                    <span className="badge badge--no-dot badge--neutral">{card.frozen ? "Nonaktif" : "Aktif"}</span>
                  </div>
                  <div className="card-progress">
                    <div className="row row--between">
                      <span>Pemakaian bulan ini</span>
                      <strong>{percent}%</strong>
                    </div>
                    <div className="card-progress__track"><i style={{ width: `${percent}%` }} /></div>
                    <div className="row row--between">
                      <small>{formatIDR(card.spentThisMonth, { compact: true })} terpakai</small>
                      <small>dari {formatIDR(card.monthlyLimit, { compact: true })}</small>
                    </div>
                  </div>
                  <div className="card-item__actions">
                    <button
                      type="button"
                      className={`btn btn--sm ${card.frozen ? "btn--lime" : "btn--outline"}`}
                      onClick={() => update.mutate({ id: card.id, payload: { frozen: !card.frozen } })}
                      disabled={update.isPending}
                    >
                      <Snowflake size={15} /> {card.frozen ? "Aktifkan" : "Bekukan"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm btn--soft"
                      onClick={() => {
                        setLimitCard(card);
                        setLimitValue(String(card.monthlyLimit));
                      }}
                    >
                      <Settings2 size={15} /> Atur limit
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="card-security-grid">
        <div className="security-item">
          <span><LockKeyhole size={19} /></span>
          <div><strong>PIN untuk setiap transaksi</strong><p>Setiap pembayaran kartu tetap memerlukan konfirmasi PIN Anda.</p></div>
        </div>
        <div className="security-item">
          <span><ShieldCheck size={19} /></span>
          <div><strong>Kontrol limit bulanan</strong><p>Tetapkan batas pengeluaran agar anggaran tim tetap terjaga.</p></div>
        </div>
        <div className="security-item">
          <span><Sparkles size={19} /></span>
          <div><strong>Notifikasi real-time</strong><p>Setiap transaksi kartu langsung muncul di halaman transaksi.</p></div>
        </div>
        <div className="security-item">
          <span><Wallet size={19} /></span>
          <div><strong>Satu saldo untuk semua</strong><p>Kartu terhubung langsung ke saldo bisnis Sagara Anda.</p></div>
        </div>
      </div>

      <Modal
        open={Boolean(limitCard)}
        onClose={() => setLimitCard(null)}
        title="Atur limit bulanan"
        description={limitCard ? `${limitCard.brand} •••• ${limitCard.last4}` : undefined}
        footer={
          <>
            <button className="btn btn--outline" type="button" onClick={() => setLimitCard(null)}>Batal</button>
            <button
              className="btn"
              type="button"
              disabled={update.isPending || Number(limitValue) < 1_000_000}
              onClick={() =>
                limitCard &&
                update.mutate({
                  id: limitCard.id,
                  payload: { monthlyLimit: Math.round(Number(limitValue)) },
                })
              }
            >
              {update.isPending ? <Spinner /> : <CheckCircle2 size={16} />}
              Simpan limit
            </button>
          </>
        }
      >
        {limitCard && (
          <div className="stack" style={{ gap: 16 }}>
            <Field label="Limit bulanan" hint="Minimal Rp 1.000.000" htmlFor="limit">
              <Input
                id="limit"
                inputMode="numeric"
                value={limitValue ? new Intl.NumberFormat("id-ID").format(Number(limitValue) || 0) : ""}
                onChange={(event) => setLimitValue(event.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <Field label="Konfirmasi dengan PIN" hint="6 digit" htmlFor="cardPin">
              <Input
                id="cardPin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••••"
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <p className="muted" style={{ fontSize: 12 }}>
              <CreditCard size={14} /> Perubahan langsung berlaku pada siklus bulan ini.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
