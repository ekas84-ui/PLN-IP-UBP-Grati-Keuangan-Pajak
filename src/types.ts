export type InvoiceStatus = 'Paid' | 'Pending' | 'Verifikasi';
export type AccountCategory = 'Operasi' | 'Investasi';

export interface VendorInvoice {
  id: string;
  invoiceNo: string;
  vendorName: string;
  description: string;
  category: AccountCategory;
  weekBucket: 'Minggu 1' | 'Minggu 2' | 'Minggu 3' | 'Minggu 4';
  amount: number;
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  poNumber: string;
}

export interface MonthlyBudgetLimit {
  category: AccountCategory;
  monthlyLimit: number;
}

export type PettyCashType = 'Masuk' | 'Keluar';

export interface PettyCashTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  receiptNo: string;
  description: string;
  pic: string;
  type: PettyCashType;
  amount: number;
  attachmentName?: string;
  notes?: string;
}

export type TaxType =
  | 'PPh 21'
  | 'PPh 22'
  | 'PPh 23'
  | 'PPh 4(2)'
  | 'PPN'
  | 'PNBP'
  | 'PDRD'
  | 'Bea Meterai';

export type TaxScheduleStatus = 'Sudah Lapor' | 'Sudah Setor' | 'Belum Setor' | 'Terlambat';

export interface TaxScheduleItem {
  id: string;
  taxType: TaxType;
  period: string;
  description: string;
  duePaymentDate: string; // YYYY-MM-DD
  dueFilingDate: string; // YYYY-MM-DD
  amountDue: number;
  amountPaid: number;
  status: TaxScheduleStatus;
  billingCode?: string;
}

export type CoretaxStatus = 'Valid' | 'Perlu Revisi' | 'Sudah Dilaporkan';

export interface TaxInvoiceRecord {
  id: string;
  fakturNumber: string;
  vendorName: string;
  npwp: string;
  invoiceDate: string; // YYYY-MM-DD
  dpp: number;
  ppn: number;
  coretaxStatus: CoretaxStatus;
  notes?: string;
}

export type GuaranteeType = 'Pelaksanaan' | 'Pemeliharaan' | 'Uang Muka';

export interface BankGuarantee {
  id: string;
  bgNumber: string;
  guaranteeType: GuaranteeType;
  vendorName: string;
  issuingBank: string;
  contractNumber: string;
  amount: number;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
}

export type NavSection =
  | 'overview'
  | 'vendor'
  | 'petty-cash'
  | 'tax'
  | 'bank-guarantee';
