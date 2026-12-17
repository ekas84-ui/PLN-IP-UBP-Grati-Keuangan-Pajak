import React, { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, LogOut, Moon, ShieldAlert, ShieldCheck, Sun } from 'lucide-react';
import { ACCESS_DENIED_MESSAGE, auth, googleProvider } from '../firebase';

interface LoginScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  deniedEmail?: string | null;
  unverifiedEmail?: boolean;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  isDark,
  onToggleTheme,
  deniedEmail = null,
  unverifiedEmail = false,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Jendela masuk Google ditutup sebelum proses selesai.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Browser memblokir popup masuk Google. Izinkan popup untuk situs ini lalu coba lagi.'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal masuk dengan akun Google. Silakan coba kembali.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setErrorMsg(null);
    await signOut(auth);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#0072BC] shrink-0"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M13.5 2L5 13.5H11.5L10.5 22L19 10.5H12.5L13.5 2Z"
                fill="#FFD100"
              />
            </svg>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              PLN Indonesia Power
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Unit Bisnis Pembangkitan Grati
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-[#FFD100]" />
              <span>Tema Terang</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#0072BC]" />
              <span>Tema Gelap</span>
            </>
          )}
        </button>
      </div>

      <main className="max-w-md w-full mx-auto my-8 p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
        {deniedEmail ? (
          <>
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Autentikasi Terbatas</span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-rose-700 dark:text-rose-400">
                {ACCESS_DENIED_MESSAGE}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Akun <span className="font-mono-tabular font-semibold">{deniedEmail}</span>{' '}
                {unverifiedEmail
                  ? 'belum memiliki email terverifikasi.'
                  : 'tidak terdaftar pada daftar pengguna yang diizinkan untuk mengakses dashboard PLN Indonesia Power UBP Grati.'}
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0072BC] hover:bg-[#005A96] disabled:opacity-60 text-white transition-colors"
              >
                <span>
                  {isLoading ? 'Memproses...' : 'Masuk dengan Akun Google Lain'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#0072BC] dark:text-[#FFD100]">
                Portal Keuangan &amp; Kepatuhan Pajak
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Dashboard Monitoring Keuangan &amp; Pajak UBP Grati
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Masuk dengan akun Google terverifikasi yang terdaftar untuk mengakses sinkronisasi database Cloud Firestore, monitoring tagihan vendor, kas kecil, Coretax, dan bank garansi.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold bg-[#0072BC] hover:bg-[#005A96] disabled:opacity-60 text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0072BC]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1H12.18V13.83H18.69C18.36 17.64 15.19 19.27 12.19 19.27C8.36 19.27 5 16.25 5 12C5 7.9 8.2 4.73 12.2 4.73C15.29 4.73 17.1 6.7 17.1 6.7L19 4.72C19 4.72 16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12C2.03 17.05 6.16 22 12.25 22C17.6 22 21.5 18.33 21.5 12.91C21.5 11.76 21.35 11.1 21.35 11.1Z"
                />
              </svg>
              <span>{isLoading ? 'Memproses Masuk...' : 'Masuk dengan Google'}</span>
            </button>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#0072BC] dark:text-[#FFD100] shrink-0" />
              <span>Akses terbatas hanya untuk email terverifikasi yang terdaftar.</span>
            </div>
          </>
        )}
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500 dark:text-slate-400">
        PLN Indonesia Power · Unit Bisnis Pembangkitan Grati · Pasuruan, Jawa Timur
      </footer>
    </div>
  );
};
