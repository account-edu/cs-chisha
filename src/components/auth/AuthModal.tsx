import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TasteProfile } from '../../types';
import { loginUser } from '../../services/auth';
import {
  LogIn,
  GraduationCap,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Ticket
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authModalMode,
    openAuthModal,
    setIsAdminModalOpen,
    login,
    registerWithInvite,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);

  // Form State
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [loginStudentId, setLoginStudentId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [department, setDepartment] = useState('信息科学技术学院');
  const [spicyPreference, setSpicyPreference] = useState<TasteProfile['spicyPreference']>('微辣');
  const [dislikedText, setDislikedText] = useState('香菜');
  const [budgetMax, setBudgetMax] = useState(25);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthModalOpen) {
      setMode(authModalMode);
      setErrorMsg('');
    }
  }, [isAuthModalOpen, authModalMode]);

  if (!isAuthModalOpen) return null;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (registerPassword.length < 8) { setErrorMsg('密码至少需要 8 位。'); return; }
    setSubmitting(true);

    const disliked = dislikedText
      .split(/[,，、 ]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const initialProfile: TasteProfile = {
      spicyPreference,
      favoriteFlavors: ['清淡', '鲜香'],
      dislikedIngredients: disliked,
      budgetRange: [10, budgetMax],
      dietaryGoal: '常规均衡',
    };

    const res = await registerWithInvite(inviteCodeInput.trim(), name.trim(), 'student', studentId.trim(), department.trim(), initialProfile, registerPassword);
    if (!res.success) setErrorMsg(res.message);
    else setRegisterPassword('');
    setSubmitting(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const result = await loginUser(loginStudentId.trim(), loginPassword);
      if (!result.authenticated || !result.user) throw new Error('登录失败，请检查学号和密码。');
      login(result.user);
      setLoginPassword('');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '登录失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto border border-slate-100">
        {/* Header Tabs */}
        <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                mode === 'login'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              学生登录
            </button>
            <button
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1 ${
                mode === 'register'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>专属邀请码注册</span>
            </button>
          </div>
          <button
            onClick={closeAuthModal}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-lg"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6">
          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="text-center py-2">
                <span className="text-4xl block mb-2">🍱</span>
                <h3 className="text-lg font-extrabold text-slate-900">登录 吃啥 ChiSha</h3>
                <p className="text-xs text-slate-500 mt-1">
                  校园美食真实评价与 AI 智能推荐平台
                </p>
              </div>

              {errorMsg && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-100 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">学号</label>
                <input
                  type="text"
                  value={loginStudentId}
                  onChange={(event) => setLoginStudentId(event.target.value)}
                  autoComplete="username"
                  required
                  className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">密码</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(event) => setLoginPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <button disabled={submitting} className="w-full py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-1.5">
                <LogIn className="w-4 h-4" />
                <span>{submitting ? '正在登录…' : '登录'}</span>
              </button>

              <div className="pt-3 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setLoginPassword('');
                    closeAuthModal();
                    setIsAdminModalOpen(true);
                  }}
                  className="mb-2 px-3 py-2 text-xs font-bold text-[#234b39] hover:underline"
                >
                  管理员登录
                </button>
                <p className="text-xs text-slate-500">
                  还没有内测账号？
                  <button
                    onClick={() => {
                      setMode('register');
                      setErrorMsg('');
                    }}
                    className="text-orange-600 font-bold ml-1 hover:underline"
                  >
                    凭线下内测邀请码注册 ➔
                  </button>
                </p>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-orange-600" />
                  <span>内测邀请注册通道</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  当前处于早期封闭内测期，仅限持有负责人统一发放邀请码的师生注册
                </p>
              </div>

              {/* Error message */}
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* 1. Invite Code Input */}
              <div className="bg-orange-50/60 p-3.5 rounded-2xl border border-orange-200">
                <label className="block text-xs font-bold text-orange-950 mb-1">
                  🔑 邀请码 *：
                </label>
                <input
                  type="text"
                  required
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="输入邀请码..."
                  className="w-full text-xs p-2.5 bg-white border border-orange-300 rounded-xl font-mono uppercase font-bold text-slate-900 focus:outline-hidden"
                />

              </div>

              {/* 3. Name & Student ID */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    真实姓名 / 常用昵称 *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：陈同学"
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    学号
                  </label>
                  <input
                    type="text"
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="如: 230121****"
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">设置密码（至少 8 位）</label>
                <input type="password" required minLength={8} autoComplete="new-password" value={registerPassword} onChange={(event) => setRegisterPassword(event.target.value)} className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden" />
              </div>

              {/* 4. Department */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">院系 / 部门</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="例如：数学科学学院"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              {/* 5. Initial Taste Setup */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                  <span>初始口味档案 (AI自动调优)：</span>
                </span>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">辣度耐受</label>
                    <select
                      value={spicyPreference}
                      onChange={(e) => setSpicyPreference(e.target.value as any)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <option value="不辣">不辣 (完全无辣)</option>
                      <option value="微辣">微辣 (下饭微辛)</option>
                      <option value="中辣">中辣 (无辣不欢)</option>
                      <option value="特辣">特辣 (嗜辣狂人)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">单餐最高预算(元)</label>
                    <input
                      type="number"
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(parseInt(e.target.value) || 20)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">忌口食材 (逗号分隔)</label>
                  <input
                    type="text"
                    value={dislikedText}
                    onChange={(e) => setDislikedText(e.target.value)}
                    placeholder="如: 香菜, 葱蒜, 肥肉"
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Submit */}
              <button disabled={submitting}
                type="submit"
                className="w-full py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? '正在创建账号…' : '验证内测码并注册'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
