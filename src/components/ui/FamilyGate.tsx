import { useState } from 'react';
import { ShieldCheck, KeyRound, Home, Sparkles, PlusCircle, LogIn, Cloud, HardDrive } from 'lucide-react';
import { useFinanceStore } from '../../store/useFinanceStore';

export function FamilyGate() {
  const { joinFamily, createFamily, cloudMode, inviteRequired, loading, error, clearError } =
    useFinanceStore();
  const isCloud = cloudMode === 'neon' || cloudMode === 'supabase';
  const [tab, setTab] = useState<'join' | 'create'>('join');

  const [code, setCode] = useState('NHA-WINIE');
  const [pin, setPin] = useState('1234');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'join') {
      await joinFamily(code, pin);
    } else {
      await createFamily(code, familyName, pin, undefined, inviteCode);
    }
  };

  const handleGenerateCode = () => {
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    setCode(`GD-${rand}`);
    clearError();
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center p-4 bg-gradient-to-br from-sky-200 via-indigo-100 to-emerald-100 overflow-y-auto">
      {/* Decorative soft blobs */}
      <div className="pointer-events-none fixed -top-24 -left-24 w-72 h-72 rounded-full bg-sky-300/40 blur-3xl" />
      <div className="pointer-events-none fixed -bottom-24 -right-24 w-80 h-80 rounded-full bg-rose-300/40 blur-3xl" />

      <div className="relative z-10 w-full max-w-md bg-white/85 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/70 p-6 sm:p-7">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-white flex items-center justify-center shadow-lg mb-3">
            <Home className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">
            Đảo Chi Tiêu 3D
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Mỗi gia đình có <strong>Mã riêng + PIN bí mật</strong> để đồng bộ riêng tư
          </p>

          <div
            className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              isCloud
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isCloud ? (
              <>
                <Cloud className="w-3.5 h-3.5" /> Đang đồng bộ cả nhà
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5" /> Đang lưu trên máy này
              </>
            )}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => {
              setTab('join');
              clearError();
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              tab === 'join'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <LogIn className="w-4 h-4" /> Vào gia đình
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setCode('');
              setPin('');
              clearError();
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              tab === 'create'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <PlusCircle className="w-4 h-4" /> Tạo gia đình mới
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'create' && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">
                Tên gia đình
              </label>
              <input
                type="text"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="VD: Nhà bé Winie"
                required
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-semibold text-slate-800"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                Mã nhà mình
              </label>
              {tab === 'create' && (
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Tạo mã ngẫu nhiên
                </button>
              )}
            </div>
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="VD: NHA-WINIE"
                required
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-bold tracking-wider uppercase text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">
              Mã PIN bảo mật (4–6 số)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                required
                minLength={4}
                maxLength={8}
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-bold tracking-widest text-slate-800"
              />
            </div>
          </div>

          {tab === 'create' && inviteRequired && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">
                Mã mời tạo sổ
              </label>
              <input
                type="password"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Nhập mã mời từ chủ app"
                required
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-bold text-slate-800"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-sm shadow-lg shadow-sky-500/25 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading
              ? 'Đang kiểm tra...'
              : tab === 'join'
                ? 'Vào sổ chi tiêu →'
                : 'Tạo sổ mới →'}
          </button>
        </form>

        {!isCloud && tab === 'join' && (
          <div className="mt-4 pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500">
              Mã mẫu có sẵn: <span className="font-bold text-slate-700">NHA-WINIE</span> • PIN:{' '}
              <span className="font-bold text-slate-700">1234</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Bạn có thể chuyển sang tab &ldquo;Tạo gia đình mới&rdquo; để thử tách dữ liệu theo mã khác.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
