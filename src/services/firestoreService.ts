import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  INITIAL_BANK_GUARANTEES,
  INITIAL_BUDGET_LIMITS,
  INITIAL_PETTY_CASH,
  INITIAL_TAX_INVOICES,
  INITIAL_TAX_SCHEDULE,
  INITIAL_VENDOR_INVOICES,
} from '../data/mockData';
import {
  BankGuarantee,
  MonthlyBudgetLimit,
  PettyCashTransaction,
  TaxInvoiceRecord,
  TaxScheduleItem,
  VendorInvoice,
} from '../types';

const QUERY_LIMIT = 100;

function createSafeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function clampStr(val: string | undefined, maxLen: number, fallback = ''): string {
  const clean = (val ?? fallback).trim();
  return clean.slice(0, maxLen);
}

function clampNum(val: number): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  role: 'staff';
  demoSeeded: boolean;
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        email: String(data.email ?? user.email ?? ''),
        displayName: String(data.displayName ?? user.displayName ?? 'Pengguna UBP Grati'),
        role: 'staff',
        demoSeeded: Boolean(data.demoSeeded),
      };
    }

    const profilePayload = {
      uid: user.uid,
      email: clampStr(user.email ?? '', 200, 'user@plnindonesiapower.co.id'),
      displayName: clampStr(user.displayName ?? '', 120, 'Pengguna UBP Grati'),
      role: 'staff' as const,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profilePayload);
    return {
      uid: profilePayload.uid,
      email: profilePayload.email,
      displayName: profilePayload.displayName,
      role: 'staff',
      demoSeeded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        uid,
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? 'Pengguna UBP Grati'),
        role: 'staff',
        demoSeeded: Boolean(data.demoSeeded),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeBudgetSettings(
  uid: string,
  onData: (limits: MonthlyBudgetLimit[]) => void
): Unsubscribe {
  const path = 'budget_settings';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(10)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(INITIAL_BUDGET_LIMITS);
        return;
      }
      const data = snapshot.docs[0].data();
      onData([
        { category: 'Operasi', monthlyLimit: Number(data.operasiLimit) || 2_800_000_000 },
        { category: 'Investasi', monthlyLimit: Number(data.investasiLimit) || 1_950_000_000 },
      ]);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveBudgetLimits(
  uid: string,
  limits: MonthlyBudgetLimit[]
): Promise<void> {
  const docId = `budget-${uid}`;
  const path = `budget_settings/${docId}`;
  const ref = doc(db, 'budget_settings', docId);
  const operasiLimit = Math.max(
    1,
    clampNum(limits.find((l) => l.category === 'Operasi')?.monthlyLimit ?? 2_800_000_000)
  );
  const investasiLimit = Math.max(
    1,
    clampNum(limits.find((l) => l.category === 'Investasi')?.monthlyLimit ?? 1_950_000_000)
  );

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        operasiLimit,
        investasiLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        operasiLimit,
        investasiLimit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeVendorInvoices(
  uid: string,
  onData: (items: VendorInvoice[]) => void
): Unsubscribe {
  const path = 'vendor_invoices';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VendorInvoice[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          invoiceNo: String(data.invoiceNo ?? ''),
          vendorName: String(data.vendorName ?? ''),
          description: String(data.description ?? ''),
          category: data.category === 'Investasi' ? 'Investasi' : 'Operasi',
          weekBucket: data.weekBucket ?? 'Minggu 1',
          amount: Number(data.amount ?? 0),
          dueDate: String(data.dueDate ?? ''),
          status: data.status ?? 'Verifikasi',
          poNumber: String(data.poNumber ?? ''),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addVendorInvoice(
  uid: string,
  item: Omit<VendorInvoice, 'id'>
): Promise<void> {
  const id = createSafeId('inv');
  const path = `vendor_invoices/${id}`;
  try {
    await setDoc(doc(db, 'vendor_invoices', id), {
      ownerId: uid,
      invoiceNo: clampStr(item.invoiceNo, 80),
      vendorName: clampStr(item.vendorName, 160),
      description: clampStr(item.description, 300),
      category: item.category,
      weekBucket: item.weekBucket,
      amount: clampNum(item.amount),
      dueDate: clampStr(item.dueDate, 10),
      status: item.status,
      poNumber: clampStr(item.poNumber, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVendorInvoice(item: VendorInvoice): Promise<void> {
  const path = `vendor_invoices/${item.id}`;
  try {
    await updateDoc(doc(db, 'vendor_invoices', item.id), {
      invoiceNo: clampStr(item.invoiceNo, 80),
      vendorName: clampStr(item.vendorName, 160),
      description: clampStr(item.description, 300),
      category: item.category,
      weekBucket: item.weekBucket,
      amount: clampNum(item.amount),
      dueDate: clampStr(item.dueDate, 10),
      status: item.status,
      poNumber: clampStr(item.poNumber, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVendorInvoice(id: string): Promise<void> {
  const path = `vendor_invoices/${id}`;
  try {
    await deleteDoc(doc(db, 'vendor_invoices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePettyCash(
  uid: string,
  onData: (items: PettyCashTransaction[]) => void
): Unsubscribe {
  const path = 'petty_cash';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PettyCashTransaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date ?? ''),
          receiptNo: String(data.receiptNo ?? ''),
          description: String(data.description ?? ''),
          pic: String(data.pic ?? ''),
          type: data.type === 'Masuk' ? 'Masuk' : 'Keluar',
          amount: Number(data.amount ?? 0),
          attachmentName: data.attachmentName ? String(data.attachmentName) : '',
          notes: data.notes ? String(data.notes) : '',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addPettyCash(
  uid: string,
  item: Omit<PettyCashTransaction, 'id'>
): Promise<void> {
  const id = createSafeId('pc');
  const path = `petty_cash/${id}`;
  try {
    await setDoc(doc(db, 'petty_cash', id), {
      ownerId: uid,
      date: clampStr(item.date, 10),
      receiptNo: clampStr(item.receiptNo, 80),
      description: clampStr(item.description, 300),
      pic: clampStr(item.pic, 120),
      type: item.type,
      amount: clampNum(item.amount),
      attachmentName: clampStr(item.attachmentName, 200),
      notes: clampStr(item.notes, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePettyCash(item: PettyCashTransaction): Promise<void> {
  const path = `petty_cash/${item.id}`;
  try {
    await updateDoc(doc(db, 'petty_cash', item.id), {
      date: clampStr(item.date, 10),
      receiptNo: clampStr(item.receiptNo, 80),
      description: clampStr(item.description, 300),
      pic: clampStr(item.pic, 120),
      type: item.type,
      amount: clampNum(item.amount),
      attachmentName: clampStr(item.attachmentName, 200),
      notes: clampStr(item.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePettyCash(id: string): Promise<void> {
  const path = `petty_cash/${id}`;
  try {
    await deleteDoc(doc(db, 'petty_cash', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTaxSchedules(
  uid: string,
  onData: (items: TaxScheduleItem[]) => void
): Unsubscribe {
  const path = 'tax_schedules';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TaxScheduleItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          taxType: data.taxType ?? 'PPh 21',
          period: String(data.period ?? ''),
          description: String(data.description ?? ''),
          duePaymentDate: String(data.duePaymentDate ?? ''),
          dueFilingDate: String(data.dueFilingDate ?? ''),
          amountDue: Number(data.amountDue ?? 0),
          amountPaid: Number(data.amountPaid ?? 0),
          status: data.status ?? 'Belum Setor',
          billingCode: data.billingCode ? String(data.billingCode) : '',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addTaxSchedule(
  uid: string,
  item: Omit<TaxScheduleItem, 'id'>
): Promise<void> {
  const id = createSafeId('tax');
  const path = `tax_schedules/${id}`;
  try {
    await setDoc(doc(db, 'tax_schedules', id), {
      ownerId: uid,
      taxType: item.taxType,
      period: clampStr(item.period, 60),
      description: clampStr(item.description, 300),
      duePaymentDate: clampStr(item.duePaymentDate, 10),
      dueFilingDate: clampStr(item.dueFilingDate, 10),
      amountDue: clampNum(item.amountDue),
      amountPaid: clampNum(item.amountPaid),
      status: item.status,
      billingCode: clampStr(item.billingCode, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaxSchedule(item: TaxScheduleItem): Promise<void> {
  const path = `tax_schedules/${item.id}`;
  try {
    await updateDoc(doc(db, 'tax_schedules', item.id), {
      taxType: item.taxType,
      period: clampStr(item.period, 60),
      description: clampStr(item.description, 300),
      duePaymentDate: clampStr(item.duePaymentDate, 10),
      dueFilingDate: clampStr(item.dueFilingDate, 10),
      amountDue: clampNum(item.amountDue),
      amountPaid: clampNum(item.amountPaid),
      status: item.status,
      billingCode: clampStr(item.billingCode, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaxSchedule(id: string): Promise<void> {
  const path = `tax_schedules/${id}`;
  try {
    await deleteDoc(doc(db, 'tax_schedules', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTaxInvoices(
  uid: string,
  onData: (items: TaxInvoiceRecord[]) => void
): Unsubscribe {
  const path = 'tax_invoices';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TaxInvoiceRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          fakturNumber: String(data.fakturNumber ?? ''),
          vendorName: String(data.vendorName ?? ''),
          npwp: String(data.npwp ?? ''),
          invoiceDate: String(data.invoiceDate ?? ''),
          dpp: Number(data.dpp ?? 0),
          ppn: Number(data.ppn ?? 0),
          coretaxStatus: data.coretaxStatus ?? 'Valid',
          notes: data.notes ? String(data.notes) : '',
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addTaxInvoice(
  uid: string,
  item: Omit<TaxInvoiceRecord, 'id'>
): Promise<void> {
  const id = createSafeId('fp');
  const path = `tax_invoices/${id}`;
  try {
    await setDoc(doc(db, 'tax_invoices', id), {
      ownerId: uid,
      fakturNumber: clampStr(item.fakturNumber, 60),
      vendorName: clampStr(item.vendorName, 160),
      npwp: clampStr(item.npwp, 40),
      invoiceDate: clampStr(item.invoiceDate, 10),
      dpp: clampNum(item.dpp),
      ppn: clampNum(item.ppn),
      coretaxStatus: item.coretaxStatus,
      notes: clampStr(item.notes, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaxInvoice(item: TaxInvoiceRecord): Promise<void> {
  const path = `tax_invoices/${item.id}`;
  try {
    await updateDoc(doc(db, 'tax_invoices', item.id), {
      fakturNumber: clampStr(item.fakturNumber, 60),
      vendorName: clampStr(item.vendorName, 160),
      npwp: clampStr(item.npwp, 40),
      invoiceDate: clampStr(item.invoiceDate, 10),
      dpp: clampNum(item.dpp),
      ppn: clampNum(item.ppn),
      coretaxStatus: item.coretaxStatus,
      notes: clampStr(item.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaxInvoice(id: string): Promise<void> {
  const path = `tax_invoices/${id}`;
  try {
    await deleteDoc(doc(db, 'tax_invoices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBankGuarantees(
  uid: string,
  onData: (items: BankGuarantee[]) => void
): Unsubscribe {
  const path = 'bank_guarantees';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BankGuarantee[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          bgNumber: String(data.bgNumber ?? ''),
          guaranteeType: data.guaranteeType ?? 'Pelaksanaan',
          vendorName: String(data.vendorName ?? ''),
          issuingBank: String(data.issuingBank ?? ''),
          contractNumber: String(data.contractNumber ?? ''),
          amount: Number(data.amount ?? 0),
          startDate: String(data.startDate ?? ''),
          expiryDate: String(data.expiryDate ?? ''),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addBankGuarantee(
  uid: string,
  item: Omit<BankGuarantee, 'id'>
): Promise<void> {
  const id = createSafeId('bg');
  const path = `bank_guarantees/${id}`;
  try {
    await setDoc(doc(db, 'bank_guarantees', id), {
      ownerId: uid,
      bgNumber: clampStr(item.bgNumber, 80),
      guaranteeType: item.guaranteeType,
      vendorName: clampStr(item.vendorName, 160),
      issuingBank: clampStr(item.issuingBank, 120),
      contractNumber: clampStr(item.contractNumber, 80),
      amount: clampNum(item.amount),
      startDate: clampStr(item.startDate, 10),
      expiryDate: clampStr(item.expiryDate, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBankGuarantee(item: BankGuarantee): Promise<void> {
  const path = `bank_guarantees/${item.id}`;
  try {
    await updateDoc(doc(db, 'bank_guarantees', item.id), {
      bgNumber: clampStr(item.bgNumber, 80),
      guaranteeType: item.guaranteeType,
      vendorName: clampStr(item.vendorName, 160),
      issuingBank: clampStr(item.issuingBank, 120),
      contractNumber: clampStr(item.contractNumber, 80),
      amount: clampNum(item.amount),
      startDate: clampStr(item.startDate, 10),
      expiryDate: clampStr(item.expiryDate, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBankGuarantee(id: string): Promise<void> {
  const path = `bank_guarantees/${id}`;
  try {
    await deleteDoc(doc(db, 'bank_guarantees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seeds or resets initial realistic IDR demo data for PLN IP UBP Grati
 * strictly triggered by explicit user click.
 */
export async function resetAndSeedDemoData(uid: string): Promise<void> {
  const collectionsToClear = [
    'vendor_invoices',
    'petty_cash',
    'tax_schedules',
    'tax_invoices',
    'bank_guarantees',
  ] as const;

  try {
    const deleteBatch = writeBatch(db);
    for (const colName of collectionsToClear) {
      const snap = await getDocs(
        query(collection(db, colName), where('ownerId', '==', uid), limit(QUERY_LIMIT))
      );
      snap.docs.forEach((d) => deleteBatch.delete(d.ref));
    }
    await deleteBatch.commit();

    const seedBatch = writeBatch(db);
    const now = serverTimestamp();

    const operasiLimit =
      INITIAL_BUDGET_LIMITS.find((b) => b.category === 'Operasi')?.monthlyLimit ??
      2_800_000_000;
    const investasiLimit =
      INITIAL_BUDGET_LIMITS.find((b) => b.category === 'Investasi')?.monthlyLimit ??
      1_950_000_000;

    seedBatch.set(doc(db, 'budget_settings', `budget-${uid}`), {
      ownerId: uid,
      operasiLimit,
      investasiLimit,
      createdAt: now,
      updatedAt: now,
    });

    INITIAL_VENDOR_INVOICES.forEach((inv) => {
      const id = createSafeId('inv');
      seedBatch.set(doc(db, 'vendor_invoices', id), {
        ownerId: uid,
        invoiceNo: clampStr(inv.invoiceNo, 80),
        vendorName: clampStr(inv.vendorName, 160),
        description: clampStr(inv.description, 300),
        category: inv.category,
        weekBucket: inv.weekBucket,
        amount: clampNum(inv.amount),
        dueDate: clampStr(inv.dueDate, 10),
        status: inv.status,
        poNumber: clampStr(inv.poNumber, 80),
        createdAt: now,
        updatedAt: now,
      });
    });

    INITIAL_PETTY_CASH.forEach((pc) => {
      const id = createSafeId('pc');
      seedBatch.set(doc(db, 'petty_cash', id), {
        ownerId: uid,
        date: clampStr(pc.date, 10),
        receiptNo: clampStr(pc.receiptNo, 80),
        description: clampStr(pc.description, 300),
        pic: clampStr(pc.pic, 120),
        type: pc.type,
        amount: clampNum(pc.amount),
        attachmentName: clampStr(pc.attachmentName, 200),
        notes: clampStr(pc.notes, 400),
        createdAt: now,
        updatedAt: now,
      });
    });

    INITIAL_TAX_SCHEDULE.forEach((tax) => {
      const id = createSafeId('tax');
      seedBatch.set(doc(db, 'tax_schedules', id), {
        ownerId: uid,
        taxType: tax.taxType,
        period: clampStr(tax.period, 60),
        description: clampStr(tax.description, 300),
        duePaymentDate: clampStr(tax.duePaymentDate, 10),
        dueFilingDate: clampStr(tax.dueFilingDate, 10),
        amountDue: clampNum(tax.amountDue),
        amountPaid: clampNum(tax.amountPaid),
        status: tax.status,
        billingCode: clampStr(tax.billingCode, 60),
        createdAt: now,
        updatedAt: now,
      });
    });

    INITIAL_TAX_INVOICES.forEach((fp) => {
      const id = createSafeId('fp');
      seedBatch.set(doc(db, 'tax_invoices', id), {
        ownerId: uid,
        fakturNumber: clampStr(fp.fakturNumber, 60),
        vendorName: clampStr(fp.vendorName, 160),
        npwp: clampStr(fp.npwp, 40),
        invoiceDate: clampStr(fp.invoiceDate, 10),
        dpp: clampNum(fp.dpp),
        ppn: clampNum(fp.ppn),
        coretaxStatus: fp.coretaxStatus,
        notes: clampStr(fp.notes, 400),
        createdAt: now,
        updatedAt: now,
      });
    });

    INITIAL_BANK_GUARANTEES.forEach((bg) => {
      const id = createSafeId('bg');
      seedBatch.set(doc(db, 'bank_guarantees', id), {
        ownerId: uid,
        bgNumber: clampStr(bg.bgNumber, 80),
        guaranteeType: bg.guaranteeType,
        vendorName: clampStr(bg.vendorName, 160),
        issuingBank: clampStr(bg.issuingBank, 120),
        contractNumber: clampStr(bg.contractNumber, 80),
        amount: clampNum(bg.amount),
        startDate: clampStr(bg.startDate, 10),
        expiryDate: clampStr(bg.expiryDate, 10),
        createdAt: now,
        updatedAt: now,
      });
    });

    seedBatch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      updatedAt: now,
    });

    await seedBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed_batch');
  }
}
