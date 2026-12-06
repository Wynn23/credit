import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { BackupPayload, EnrichedCredit } from '../types/models';
import { formatDateID, getTodayISO } from '../utils/format';

async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string,
  shareTitle: string,
): Promise<{ savedPath: string; shared: boolean }> {
  if (Capacitor.isNativePlatform()) {
    // Save into Documents/CreditManager and share from Cache so Android permissions stay seamless
    let savedPath = filename;
    try {
      const docResult = await Filesystem.writeFile({
        path: `CreditManager/${filename}`,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      savedPath = docResult.uri;
    } catch {
      // Fallback to Cache if Documents isn't writable on certain Android 13+ scoped storage configs
    }

    const cacheResult = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    try {
      await Share.share({
        title: shareTitle,
        text: `${shareTitle} (${filename})`,
        url: cacheResult.uri,
        dialogTitle: shareTitle,
      });
      return { savedPath: savedPath || cacheResult.uri, shared: true };
    } catch {
      return { savedPath: savedPath || cacheResult.uri, shared: false };
    }
  }

  // Web download fallback
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { savedPath: filename, shared: false };
}

export async function exportDatabaseBackupFile(
  payload: BackupPayload,
): Promise<{ savedPath: string; shared: boolean }> {
  const filename = `CreditManager_Backup_${getTodayISO()}.json`;
  const json = JSON.stringify(payload, null, 2);
  return exportTextFile(filename, json, 'application/json', 'Backup Database Credit Manager');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportReceivablesCsv(
  credits: EnrichedCredit[],
): Promise<{ savedPath: string; shared: boolean }> {
  const headers = [
    'Pelanggan',
    'No HP',
    'Barang Kredit',
    'Kategori',
    'Tipe',
    'Harga Total',
    'DP',
    'Pokok Utang',
    'Sudah Dibayar',
    'Sisa Utang',
    'Tunggakan',
    'Status',
    'Jatuh Tempo Berikutnya',
    'Tanggal Mulai',
  ];

  const statusMap = {
    active: 'Aktif',
    due_soon: 'Jatuh Tempo',
    overdue: 'Menunggak',
    paid: 'Lunas',
  };

  const rows = credits.map((c) =>
    [
      c.customerName,
      c.customerPhone,
      c.itemName,
      c.itemCategory,
      c.paymentType === 'fixed' ? `Cicilan Tetap (${c.tenorMonths} bln)` : 'Fleksibel',
      c.totalPrice,
      c.downPayment,
      c.principalAmount,
      c.totalPaid,
      c.remainingDebt,
      c.overdueAmount,
      statusMap[c.status],
      c.nextDueDate ? formatDateID(c.nextDueDate) : 'Lunas',
      formatDateID(c.startDate),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const filename = `CreditManager_Laporan_${getTodayISO()}.csv`;
  return exportTextFile(filename, csvContent, 'text/csv;charset=utf-8', 'Laporan Piutang Credit Manager');
}
