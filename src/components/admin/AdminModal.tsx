import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { AdminCatalogPanel } from './AdminCatalogPanel';
import { AdminMenuImportPanel } from './AdminMenuImportPanel';
import { AdminMenuReviewPanel } from './AdminMenuReviewPanel';
import { AdminUniversityPanel } from './AdminUniversityPanel';
import { createAdminInvites, getAdminInvites } from '../../services/adminCatalog';
import type { InviteCode } from '../../types';
import { checkAdminSession, loginAdmin, logoutAdmin } from '../../services/admin';
import {
  ShieldCheck,
  Ticket,
  ClipboardList,
  AlertTriangle,
  Plus,
  Check,
  X,
  Copy,
  Trash2,
  Sparkles
} from 'lucide-react';

export const AdminModal: React.FC = () => {
  const {
    isAdminModalOpen,
    setIsAdminModalOpen,
    isAdminAuthenticated,
    setIsAdminAuthenticated,
    submissions,
    auditSubmission,
    reports,
    resolveReport,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'universities' | 'catalog' | 'menu_import' | 'menu_review' | 'invites' | 'submissions' | 'reports'>('catalog');
  const [serverInvites, setServerInvites] = useState<InviteCode[]>([]);

  // Generator inputs
  const [genPrefix, setGenPrefix] = useState('SHNU26-FX');
  const [genCount, setGenCount] = useState(5);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');
  const [checkingAdminSession, setCheckingAdminSession] = useState(false);
  const closeAdminModal = () => {
    setIsAdminAuthenticated(false);
    setIsAdminModalOpen(false);
  };

  useEffect(() => {
    if (!isAdminModalOpen || isAdminAuthenticated) return;
    let active = true;
    setCheckingAdminSession(true);
    checkAdminSession().then((session) => {
      if (active && session.authenticated) setIsAdminAuthenticated(true);
    }).catch(() => undefined).finally(() => { if (active) setCheckingAdminSession(false); });
    return () => { active = false; };
  }, [isAdminModalOpen, isAdminAuthenticated, setIsAdminAuthenticated]);

  useEffect(() => {
    if (!isAdminModalOpen || !isAdminAuthenticated) return;
    getAdminInvites().then(setServerInvites).catch(() => setServerInvites([]));
  }, [isAdminModalOpen, isAdminAuthenticated]);

  if (!isAdminModalOpen) return null;

  if (!isAdminAuthenticated) return (
    <div className="fixed inset-0 z-[70] bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 sm:p-7 border border-slate-100">
        <div className="flex items-start justify-between">
          <div><span className="w-11 h-11 rounded-2xl bg-[#eaf0eb] text-[#234b39] grid place-items-center"><ShieldCheck className="w-5 h-5"/></span><h2 className="mt-4 text-xl font-bold text-slate-900">管理员登录</h2><p className="mt-1 text-sm text-slate-500">登录后可管理邀请码、菜单投稿和评价举报。</p></div>
          <button onClick={closeAdminModal} className="p-2 rounded-full text-slate-400 hover:bg-slate-100" aria-label="关闭"><X className="w-4 h-4"/></button>
        </div>
        <form onSubmit={async (event) => {
          event.preventDefault();
          setAdminLoginError('');
          try {
            const session = await loginAdmin(adminUsername.trim(), adminPassword);
            if (!session.authenticated) throw new Error('账号或密码不正确。');
            setIsAdminAuthenticated(true);
            setAdminPassword('');
          } catch (error) {
            setAdminLoginError(error instanceof Error ? error.message : '管理员登录失败，请稍后再试。');
          }
        }} className="mt-6 space-y-3">
          <label className="block text-xs font-semibold text-slate-600">管理员账号<input value={adminUsername} onChange={(event) => setAdminUsername(event.target.value)} autoComplete="username" required className="mt-1.5 w-full px-3 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-[#47745a] text-sm"/></label>
          <label className="block text-xs font-semibold text-slate-600">密码<input type="password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} autoComplete="current-password" required className="mt-1.5 w-full px-3 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-[#47745a] text-sm"/></label>
          {adminLoginError && <p role="alert" className="text-xs text-rose-600">{adminLoginError}</p>}
          {!adminLoginError && !checkingAdminSession && <p className="text-[11px] text-slate-400">使用管理员账号登录。</p>}
          <button disabled={checkingAdminSession} className="w-full mt-2 py-3 rounded-xl bg-[#234b39] hover:bg-[#193c2c] disabled:opacity-60 text-white text-sm font-semibold transition">{checkingAdminSession ? '正在检查登录状态…' : '登录并进入管理'}</button>
        </form>
      </div>
    </div>
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createAdminInvites(genPrefix.trim(), genCount);
      setServerInvites((current) => [...created, ...current]);
      showToast(`已生成 ${created.length} 个内测邀请码`, 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : '邀请码生成失败', 'error'); }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    showToast(`邀请码 ${code} 已复制`, 'success');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');
  const pendingReports = reports.filter((r) => r.status === 'pending');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-xl">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">吃啥 · 内容管理</h2>
                <span className="text-[10px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                  管理入口
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">食堂窗口录入、邀请码与社区管理</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={async () => {
              try { await logoutAdmin(); } finally { setIsAdminAuthenticated(false); setIsAdminModalOpen(false); }
            }} className="text-xs text-slate-400 hover:text-white underline underline-offset-4">退出管理员</button>
            <button onClick={closeAdminModal} className="text-slate-400 hover:text-white p-1.5 rounded-lg text-lg" aria-label="关闭">✕</button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-slate-100 px-6 py-2.5 flex items-center gap-2 border-b border-slate-200 shrink-0 overflow-x-auto text-xs font-bold">
          <button onClick={() => setActiveTab('universities')} className={`px-4 py-2 rounded-xl transition ${activeTab === 'universities' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
            <span>大学与校区</span>
          </button>
          <button onClick={() => setActiveTab('catalog')} className={`px-4 py-2 rounded-xl transition ${activeTab === 'catalog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
            <span>食堂与窗口</span>
          </button>
          <button onClick={() => setActiveTab('menu_import')} className={`px-4 py-2 rounded-xl transition ${activeTab === 'menu_import' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
            <span>XLSX 批量导入 (M04)</span>
          </button>
          <button onClick={() => setActiveTab('menu_review')} className={`px-4 py-2 rounded-xl transition ${activeTab === 'menu_review' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
            <span>菜单核验 (M05)</span>
          </button>
          <button
            onClick={() => setActiveTab('invites')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
              activeTab === 'invites'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ticket className="w-3.5 h-3.5 text-orange-600" />
            <span>邀请码 ({serverInvites.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 relative ${
              activeTab === 'submissions'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 text-amber-600" />
            <span>菜单投稿</span>
            {pendingSubmissions.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                {pendingSubmissions.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 relative ${
              activeTab === 'reports'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>评价举报</span>
            {pendingReports.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
                {pendingReports.length}
              </span>
            )}
          </button>

        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'universities' && <AdminUniversityPanel />}
          {activeTab === 'catalog' && <AdminCatalogPanel />}
          {activeTab === 'menu_import' && <AdminMenuImportPanel />}
          {activeTab === 'menu_review' && <AdminMenuReviewPanel />}

          {/* TAB 1: INVITE CODES */}
          {activeTab === 'invites' && (
            <div className="space-y-6">
              {/* Generator Box */}
              <div className="bg-orange-50/60 p-5 rounded-2xl border border-orange-200">
                <h3 className="text-xs font-bold text-orange-950 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                  <span>按规则批量生成内测邀请码 (用于线下活动/海报定向发放)</span>
                </h3>

                <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">试点高校/食堂</label>
                    <input
                      type="text"
                      readOnly
                      value="上海师范大学 · 奉贤校区"
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      规则编码前缀 (如 SHNU26-FX)
                    </label>
                    <input
                      type="text"
                      required
                      value={genPrefix}
                      onChange={(e) => setGenPrefix(e.target.value.toUpperCase())}
                      className="w-full p-2.5 bg-white border border-orange-300 rounded-xl font-mono uppercase font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">生成数量</label>
                    <select
                      value={genCount}
                      onChange={(e) => setGenCount(parseInt(e.target.value))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-medium"
                    >
                      <option value={3}>3 个</option>
                      <option value={5}>5 个 (推荐)</option>
                      <option value={10}>10 个</option>
                      <option value={20}>20 个</option>
                    </select>
                  </div>

                  <div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>执行批量生成</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Codes Table */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">邀请码清单与使用台账</span>
                  <span className="text-slate-400">共 {serverInvites.length} 条记录</span>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  {serverInvites.map((code) => (
                    <div
                      key={code.id}
                      className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-sm text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                          {code.code}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-800">
                            {code.university} · {code.canteen}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            发放日期: {code.issuedDate} · 领用人: {code.issuedTo || '统一宣讲包'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            code.status === 'used'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {code.status === 'used' ? `已激活 (${code.usedBy})` : '待发放激活'}
                        </span>

                        <button
                          onClick={() => handleCopy(code.code)}
                          className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition"
                          title="复制邀请码"
                        >
                          {copiedCode === code.code ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CROWDSOURCE SUBMISSIONS AUDIT */}
          {activeTab === 'submissions' && (
            <div className="space-y-4">
              <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 text-xs text-amber-900">
                <span className="font-bold">审核规则说明：</span>
                用户自主提交的新菜品、修改建议与菜单实拍，需后台管理员确认后方可上线全网展示。审核通过将立即录入对应档口菜单！
              </div>

              {submissions.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">暂无待审核菜品</div>
              ) : (
                <div className="space-y-3">
                  {submissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <img
                          src={sub.imageUrl}
                          alt={sub.dishName}
                          className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-200"
                        />
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {sub.dishName}
                            </span>
                            <span className="text-orange-600 font-extrabold text-sm">
                              ¥{sub.price}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                sub.status === 'pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : sub.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {sub.status === 'pending'
                                ? '待审核'
                                : sub.status === 'approved'
                                ? '已审核通过上线'
                                : '已驳回'}
                            </span>
                          </div>

                          <p className="text-slate-600">
                            所属档口：<b>{sub.stallName}</b>
                          </p>
                          <p className="text-slate-500">
                            口味特征：{sub.taste} · 食材：{sub.ingredients.join(', ')}
                          </p>
                          {sub.auditNotes && (
                            <p className="text-slate-400 italic">附言: “{sub.auditNotes}”</p>
                          )}
                          <p className="text-[10px] text-slate-400">
                            提交人: {sub.submittedBy} · 提交时间: {sub.submittedAt}
                          </p>
                        </div>
                      </div>

                      {/* Audit Actions */}
                      {sub.status === 'pending' && (
                        <div className="flex sm:flex-col gap-2 shrink-0 w-full sm:w-auto">
                          <button
                            onClick={() => auditSubmission(sub.id, 'approved')}
                            className="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>通过并正式发布</span>
                          </button>
                          <button
                            onClick={() => auditSubmission(sub.id, 'rejected')}
                            className="flex-1 px-4 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>驳回</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: REPORT & MALICIOUS REVIEW MODERATION */}
          {activeTab === 'reports' && (
            <div className="space-y-4">
              <div className="bg-rose-50 p-3.5 rounded-2xl border border-rose-200 text-xs text-rose-900">
                <span className="font-bold">差评治理机制：</span>
                同学评论区晒图与评价免审即发。对于疑似同行恶意抹黑、推销广告或违规差评，同学点击“举报”后在此处集中处置。
                <b>一键点击【确认违规并删除】即可将恶意评论彻底移出社区！</b>
              </div>

              {reports.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">社区秩序良好，暂无举报</div>
              ) : (
                <div className="space-y-3">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs flex flex-col sm:flex-row items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 text-xs flex-1">
                        <div className="flex items-center gap-2">
                          <span className="bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-md text-[11px]">
                            {rep.reason}
                          </span>
                          <span className="font-semibold text-slate-700">
                            针对档口: {rep.stallName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              rep.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : rep.status === 'approved_delete'
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {rep.status === 'pending'
                              ? '待处置'
                              : rep.status === 'approved_delete'
                              ? '已处置删除评论'
                              : '已驳回'}
                          </span>
                        </div>

                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-800">
                          <p className="font-semibold text-[11px] text-slate-400 mb-0.5">
                            被举报评价片段：
                          </p>
                          <p className="italic">“{rep.targetContent}”</p>
                        </div>

                        {rep.description && (
                          <p className="text-rose-700 text-[11px]">
                            举报补充说明: {rep.description}
                          </p>
                        )}

                        <p className="text-[10px] text-slate-400">
                          举报人: {rep.reporterName} · 提交时间: {rep.reportedAt}
                        </p>
                      </div>

                      {/* Moderation Actions */}
                      {rep.status === 'pending' && (
                        <div className="flex sm:flex-col gap-2 shrink-0 w-full sm:w-auto">
                          <button
                            onClick={() => resolveReport(rep.id, 'delete_review')}
                            className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-xs"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>确认违规并删除此评价</span>
                          </button>
                          <button
                            onClick={() => resolveReport(rep.id, 'dismiss')}
                            className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                          >
                            驳回举报 (评价正常)
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}


        </div>
      </div>
    </div>
  );
};
