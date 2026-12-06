import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { successHaptic } from '../services/haptics';
import type { Customer } from '../types/models';
import { BottomSheet } from './BottomSheet';

interface CustomerFormSheetProps {
  open: boolean;
  initialCustomer?: Customer | null;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

export const CustomerFormSheet: React.FC<CustomerFormSheetProps> = ({
  open,
  initialCustomer,
  onClose,
  onSaved,
}) => {
  const { saveCustomer, showToast } = useAppData();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initialCustomer?.name ?? '');
    setPhone(initialCustomer?.phone ?? '');
    setAddress(initialCustomer?.address ?? '');
    setNotes(initialCustomer?.notes ?? '');
    setError('');
  }, [open, initialCustomer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama pelanggan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await saveCustomer({
        id: initialCustomer?.id,
        name,
        phone,
        address,
        notes,
      });
      await successHaptic();
      showToast(
        initialCustomer ? 'Data pelanggan diperbarui.' : 'Pelanggan baru ditambahkan.',
      );
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initialCustomer ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
      subtitle="Simpan data pelanggan secara lokal di SQLite"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cust-name" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Nama Lengkap <span className="text-rose-400">*</span>
          </label>
          <input
            id="cust-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Contoh: Budi Santoso"
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="cust-phone" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Nomor HP / WhatsApp
          </label>
          <input
            id="cust-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Contoh: 081234567890"
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="cust-address" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Alamat
          </label>
          <input
            id="cust-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Contoh: Jl. Merdeka No. 14"
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="cust-notes" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Catatan Pribadi
          </label>
          <textarea
            id="cust-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferensi tanggal bayar, referensi, dll."
            className="w-full rounded-2xl border border-white/8 bg-black/30 px-4 py-3 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="android-press flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl gradient-primary px-5 text-sm font-extrabold disabled:opacity-50"
        >
          <UserCheck className="h-4 w-4" aria-hidden="true" />
          {submitting
            ? 'Menyimpan...'
            : initialCustomer
              ? 'Simpan Perubahan'
              : 'Simpan Pelanggan'}
        </button>
      </form>
    </BottomSheet>
  );
};
