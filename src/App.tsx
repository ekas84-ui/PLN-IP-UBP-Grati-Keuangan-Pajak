import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Database, Sparkles } from 'lucide-react';
import { auth, isAuthorizedUser } from './firebase';
import {
  INITIAL_BUDGET_LIMITS,
  PETTY_CASH_MIN_THRESHOLD,
} from './data/mockData';
import {
  BankGuarantee,
  MonthlyBudgetLimit,
  NavSection,
  PettyCashTransaction,
  TaxInvoiceRecord,
  TaxScheduleItem,
  VendorInvoice,
} from './types';
import { useLocalStorageState } from './hooks/useLocalStorageState';
import { getDaysDifference } from './utils/formatters';
import {
  addBankGuarantee,
  addPettyCash,
  addTaxInvoice,
  addTaxSchedule,
  addVendorInvoice,
  deleteBankGuarantee,
  deletePettyCash,
  deleteTaxInvoice,
  deleteTaxSchedule,
  deleteVendorInvoice,
  ensureUserProfile,
  resetAndSeedDemoData,
  saveBudgetLimits,
  subscribeBankGuarantees,
  subscribeBudgetSettings,
  subscribePettyCash,
  subscribeTaxInvoices,
  subscribeTaxSchedules,
  subscribeUserProfile,
  subscribeVendorInvoices,
  updateBankGuarantee,
  updatePettyCash,
  updateTaxInvoice,
  updateTaxSchedule,
  updateVendorInvoice,
  UserProfileDoc,
} from './services/firestoreService';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { VendorPaymentsModule } from './components/VendorPaymentsModule';
import { PettyCashModule } from './components/PettyCashModule';
import { TaxComplianceModule } from './components/TaxComplianceModule';
import { BankGuaranteeModule } from './components/BankGuaranteeModule';
import { Modal } from './components/Modal';
import { LoginScreen } from './components/LoginScreen';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useLocalStorageState<boolean>(
    'pln-grati-dark-mode',
    false
  );

  // Firebase Auth Readiness Gate
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);

  // Firestore-backed domain datasets
  const [invoices, setInvoices] = useState<VendorInvoice[]>([]);
  const [budgetLimits, setBudgetLimits] =
    useState<MonthlyBudgetLimit[]>(INITIAL_BUDGET_LIMITS);
  const [pettyCash, setPettyCash] = useState<PettyCashTransaction[]>([]);
  const [taxSchedules, setTaxSchedules] = useState<TaxScheduleItem[]>([]);
  const [taxInvoices, setTaxInvoices] = useState<TaxInvoiceRecord[]>([]);
  const [bankGuarantees, setBankGuarantees] = useState<BankGuarantee[]>([]);

  const [isSeeding, setIsSeeding] = useState(false);

  // Triggers to open "Add" modal from TopBar CTA
  const [vendorAddTrigger, setVendorAddTrigger] = useState(0);
  const [pettyCashAddTrigger, setPettyCashAddTrigger] = useState(0);
  const [taxAddTrigger, setTaxAddTrigger] = useState(0);
  const [bgAddTrigger, setBgAddTrigger] = useState(0);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Sync .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!isAuthorizedUser(currentUser)) {
        setUserProfile(null);
        setInvoices([]);
        setBudgetLimits(INITIAL_BUDGET_LIMITS);
        setPettyCash([]);
        setTaxSchedules([]);
        setTaxInvoices([]);
        setBankGuarantees([]);
      }
    });
    return unsubscribe;
  }, []);

  const authorized = isAuthorizedUser(user);
  const uid = authorized && user ? user.uid : null;

  // Ensure profile exists and subscribe to Firestore collections strictly after authReady, user, and email allowlist verification
  useEffect(() => {
    if (!authReady || !user || !uid || !authorized) return;

    let isCancelled = false;
    ensureUserProfile(user).then((profile) => {
      if (!isCancelled) {
        setUserProfile(profile);
      }
    });

    const unsubProfile = subscribeUserProfile(uid, (p) => {
      if (!isCancelled) setUserProfile(p);
    });
    const unsubBudget = subscribeBudgetSettings(uid, setBudgetLimits);
    const unsubInvoices = subscribeVendorInvoices(uid, setInvoices);
    const unsubPettyCash = subscribePettyCash(uid, setPettyCash);
    const unsubTaxSchedules = subscribeTaxSchedules(uid, setTaxSchedules);
    const unsubTaxInvoices = subscribeTaxInvoices(uid, setTaxInvoices);
    const unsubBg = subscribeBankGuarantees(uid, setBankGuarantees);

    return () => {
      isCancelled = true;
      unsubProfile();
      unsubBudget();
      unsubInvoices();
      unsubPettyCash();
      unsubTaxSchedules();
      unsubTaxInvoices();
      unsubBg();
    };
  }, [authReady, user, uid, authorized]);

  const urgentBgCount = useMemo(
    () =>
      bankGuarantees.filter((bg) => getDaysDifference(bg.expiryDate) < 30)
        .length,
    [bankGuarantees]
  );

  const pettyCashLow = useMemo(() => {
    const balance = pettyCash.reduce(
      (acc, tx) => (tx.type === 'Masuk' ? acc + tx.amount : acc - tx.amount),
      0
    );
    return balance < PETTY_CASH_MIN_THRESHOLD;
  }, [pettyCash]);

  const handlePrimaryAdd = () => {
    if (activeSection === 'overview' || activeSection === 'vendor') {
      setActiveSection('vendor');
      setVendorAddTrigger((n) => n + 1);
    } else if (activeSection === 'petty-cash') {
      setPettyCashAddTrigger((n) => n + 1);
    } else if (activeSection === 'tax') {
      setTaxAddTrigger((n) => n + 1);
    } else if (activeSection === 'bank-guarantee') {
      setBgAddTrigger((n) => n + 1);
    }
  };

  const handleLoadOrResetDemo = async () => {
    if (!uid || isSeeding) return;
    setIsSeeding(true);
    try {
      await resetAndSeedDemoData(uid);
      setIsResetModalOpen(false);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSignOut = () => signOut(auth);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Memuat sesi autentikasi PLN Indonesia Power UBP Grati...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />
    );
  }

  if (!authorized) {
    return (
      <LoginScreen
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        deniedEmail={user.email ?? 'Akun tanpa alamat email'}
        unverifiedEmail={!user.emailVerified}
      />
    );
  }

  const isEmptyWorkspace =
    userProfile !== null &&
    !userProfile.demoSeeded &&
    invoices.length === 0 &&
    pettyCash.length === 0 &&
    taxSchedules.length === 0 &&
    taxInvoices.length === 0 &&
    bankGuarantees.length === 0;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onResetDemoData={() => setIsResetModalOpen(true)}
        onSignOut={handleSignOut}
        userName={userProfile?.displayName || user.displayName}
        userEmail={user.email}
        urgentBgCount={urgentBgCount}
        pettyCashLow={pettyCashLow}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onPrimaryAdd={handlePrimaryAdd}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {isEmptyWorkspace && (
            <section className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#0072BC]/40 dark:border-[#0072BC]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="p-2.5 rounded-lg bg-[#0072BC]/10 text-[#0072BC] dark:text-[#FFD100] shrink-0">
                  <Database className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Database Firestore Anda Siap Digunakan
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Anda dapat langsung menambah transaksi baru, atau muat data simulasi realistis PLN IP UBP Grati dalam format Rupiah (IDR).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLoadOrResetDemo}
                disabled={isSeeding}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#0072BC] hover:bg-[#005A96] disabled:opacity-60 text-white whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4 text-[#FFD100]" />
                <span>
                  {isSeeding ? 'Memuat Data Simulasi...' : 'Muat Data Simulasi UBP Grati'}
                </span>
              </button>
            </section>
          )}

          {activeSection === 'overview' && (
            <OverviewView
              invoices={invoices}
              budgetLimits={budgetLimits}
              pettyCash={pettyCash}
              taxSchedules={taxSchedules}
              taxInvoices={taxInvoices}
              bankGuarantees={bankGuarantees}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'vendor' && (
            <VendorPaymentsModule
              invoices={invoices}
              budgetLimits={budgetLimits}
              onAddInvoice={(item) => addVendorInvoice(user.uid, item)}
              onUpdateInvoice={(updated) => updateVendorInvoice(updated)}
              onDeleteInvoice={(id) => deleteVendorInvoice(id)}
              onUpdateBudgetLimits={(limits) => saveBudgetLimits(user.uid, limits)}
              externalAddTrigger={vendorAddTrigger}
            />
          )}

          {activeSection === 'petty-cash' && (
            <PettyCashModule
              transactions={pettyCash}
              onAddTransaction={(item) => addPettyCash(user.uid, item)}
              onUpdateTransaction={(updated) => updatePettyCash(updated)}
              onDeleteTransaction={(id) => deletePettyCash(id)}
              externalAddTrigger={pettyCashAddTrigger}
            />
          )}

          {activeSection === 'tax' && (
            <TaxComplianceModule
              taxSchedules={taxSchedules}
              taxInvoices={taxInvoices}
              onAddSchedule={(item) => addTaxSchedule(user.uid, item)}
              onUpdateSchedule={(updated) => updateTaxSchedule(updated)}
              onDeleteSchedule={(id) => deleteTaxSchedule(id)}
              onAddFaktur={(item) => addTaxInvoice(user.uid, item)}
              onUpdateFaktur={(updated) => updateTaxInvoice(updated)}
              onDeleteFaktur={(id) => deleteTaxInvoice(id)}
              externalAddTrigger={taxAddTrigger}
            />
          )}

          {activeSection === 'bank-guarantee' && (
            <BankGuaranteeModule
              bankGuarantees={bankGuarantees}
              onAddGuarantee={(item) => addBankGuarantee(user.uid, item)}
              onUpdateGuarantee={(updated) => updateBankGuarantee(updated)}
              onDeleteGuarantee={(id) => deleteBankGuarantee(id)}
              externalAddTrigger={bgAddTrigger}
            />
          )}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            PLN Indonesia Power · Unit Bisnis Pembangkitan Grati
          </span>
          <span>
            Dashboard Monitoring Keuangan &amp; Kepatuhan Pajak
          </span>
        </footer>
      </div>

      {/* Modal Konfirmasi Reset Data */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => {
          if (!isSeeding) setIsResetModalOpen(false);
        }}
        title="Reset Data Simulasi di Cloud Firestore?"
        subtitle="Semua data transaksi Anda akan diganti ulang dengan dataset simulasi awal UBP Grati di Firestore."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={isSeeding}
            onClick={() => setIsResetModalOpen(false)}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSeeding}
            onClick={handleLoadOrResetDemo}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0072BC] hover:bg-[#005A96] disabled:opacity-60 text-white"
          >
            {isSeeding ? 'Memproses...' : 'Ya, Reset Data Awal'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
