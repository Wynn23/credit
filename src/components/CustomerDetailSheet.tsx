import React, { useMemo, useState } from 'react';
import { MapPin, Pencil, Phone, Plus, Trash2, CreditCard } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { warningHaptic } from '../services/haptics';
import type { EnrichedCredit, EnrichedCustomer } from '../types/models';
import { formatDateID, formatRupiah } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusBadge } from './StatusBadge';

interface CustomerDetailSheetProps {
  customer: EnrichedCustomer | null;
  onClose: () => void;
  onEditCustomer: (customer: EnrichedCustomer) => void;
  onAddCreditForCustomer: (customerId: string) => void;
  onSelectCredit: (credit: EnrichedCredit) => void;
  onPayCredit: (creditId: string) => void;
}

export const CustomerDetailSheet: React.FC<CustomerDetailSheetProps> = ({
  customer,
  onClose,
  onEditCustomer,
  onAddCreditForCustomer,
  onSelectCredit,
  onPayCredit,
}) => {
  const { enrichedCredits, removeCustomer, showToast } = useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const customerCredits = useMemo(
    () =>
      customer
        ? enrichedCredits.filter((c) => c.customerId === customer.id)
        : [],
    [customer, enrichedCredits],
  );

  if (!customer) return null;

  const handleDelete = async () => {
    await removeCustomer(customer.id);
    await warningHaptic();
    showToast(`Pelanggan "${customer.name}" dihapus.`, 'info');
    setConfirmDelete(false);
    onClose();
  };

  return (
    <>
      <BottomSheet
        open={Boolean(customer)}
        onClose={onClose}
        title={customer.name}
        subtitle={`${customer.creditsCount} kredit tercatat • ${customer.activeCreditsCount} aktif`}
      >
        <div className="space-y-4">
          {/* Contact & Debt Summary */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.05] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 text-xs text-[#C4CFDF]">
                {customer.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="font-mono-num">{customer.phone}</span>
                  </div>
                )}
                {customer.address && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>{customer.address}</span>
                  </div>
                )}
                {customer.notes && (
                  <p className="pt-1 text-[#94A3B8]">{customer.notes}</p>
                )}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditCustomer(customer);
                  }}
                  aria-label="Edit pelanggan"
                  className="android-press flex h-10 w-10 items-center justify-center rounded-xl border border-white/8 bg-white/[0.04] text-[#C4CFDF]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Hapus pelanggan"
                  className="android-press flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/8 pt-3">
              <div>
                <p className="text-[11px] text-[#94A3B8]">Total Sisa Utang</p>
                <p className="font-mono-num text-base font-extrabold text-[#F3F6FB]">
                  {formatRupiah(customer.totalRemainingDebt)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Total Tunggakan</p>
                <p
                  className={`font-mono-num text-base font-extrabold ${
                    customer.totalOverdueAmount > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {formatRupiah(customer.totalOverdueAmount)}
                </p>
              </div>
            </div>
          </div>

          {/* Add Credit for this Customer */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddCreditForCustomer(customer.id);
            }}
            className="android-press flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl gradient-primary px-4 text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Kredit untuk {customer.name.split(' ')[0]}
          </button>

          {/* Customer's Credits List */}
          <div>
            <h3 className="mb-2.5 text-sm font-bold text-[#F3F6FB]">
              Daftar Kredit ({customerCredits.length})
            </h3>
            {customerCredits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/8 bg-black/20 px-4 py-7 text-center">
                <CreditCard className="mx-auto h-7 w-7 text-[#6B7A92]" aria-hidden="true" />
                <p className="mt-2 text-xs text-[#94A3B8]">
                  Pelanggan ini belum memiliki catatan kredit.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {customerCredits.map((credit) => (
                  <div
                    key={credit.id}
                    className="rounded-2xl border border-white/8 bg-black/30 p-3.5"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        onClose();
                        onSelectCredit(credit);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onClose();
                          onSelectCredit(credit);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="truncate text-sm font-bold text-[#F3F6FB]">
                            {credit.itemName}
                          </h4>
                          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                            {credit.paymentType === 'fixed'
                              ? `Cicilan Tetap ${credit.paidInstallmentsCount}/${credit.tenorMonths}`
                              : 'Pembayaran Fleksibel'}{' '}
                            • Tempo {credit.nextDueDate ? formatDateID(credit.nextDueDate) : 'Lunas'}
                          </p>
                        </div>
                        <StatusBadge
                          status={credit.status}
                          overdueDays={credit.overdueDays}
                          daysUntil={credit.daysUntilNextDue}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="text-[#94A3B8]">
                          Sisa:{' '}
                          <strong className="font-mono-num text-[#F3F6FB]">
                            {formatRupiah(credit.remainingDebt)}
                          </strong>
                        </span>
                        <span className="font-mono-num text-emerald-400">
                          {credit.progressPercent}%
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className={`h-full rounded-full ${
                            credit.status === 'overdue' ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${credit.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    {credit.remainingDebt > 0 && (
                      <div className="mt-3 flex justify-end gap-2 border-t border-white/6 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectCredit(credit);
                          }}
                          className="android-press min-h-9 rounded-xl border border-white/8 bg-white/[0.04] px-3 text-xs font-semibold text-[#C4CFDF]"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onPayCredit(credit.id);
                          }}
                          className="android-press min-h-9 rounded-xl bg-emerald-500/20 px-3 text-xs font-bold text-emerald-300"
                        >
                          Catat Bayar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus Pelanggan?"
        description={`Menghapus "${customer.name}" akan ikut menghapus ${customer.creditsCount} kredit dan seluruh riwayat pembayarannya dari SQLite.`}
        confirmLabel="Hapus Permanen"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
};
