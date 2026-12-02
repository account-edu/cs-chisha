import React, { useEffect, useState } from 'react';
import { Building2, GraduationCap, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  createAdminCampus,
  createAdminUniversity,
  deleteAdminCampus,
  deleteAdminUniversity,
  getAdminUniversities,
} from '../../services/universities';
import type { University } from '../../types';

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#47745a]';

export const AdminUniversityPanel: React.FC = () => {
  const [universities, setUniversities] = useState<University[]>([]);
  const [univName, setUnivName] = useState('');
  const [univShortName, setUnivShortName] = useState('');
  const [univCity, setUnivCity] = useState('');

  const [targetUnivId, setTargetUnivId] = useState('shnu');
  const [campusName, setCampusName] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const notifyUpdated = () => window.dispatchEvent(new Event('chisha:universities-updated'));

  const refresh = async () => {
    const list = await getAdminUniversities();
    setUniversities(list);
    if (!list.some((item) => item.id === targetUnivId)) {
      setTargetUnivId(list[0]?.id || '');
    }
  };

  useEffect(() => {
    refresh().catch((error) => {
      setErrorMsg(error instanceof Error ? error.message : '无法加载大学与校区列表。');
    });
  }, []);

  const handleAddUniversity = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setErrorMsg('');
    try {
      const created = await createAdminUniversity({
        name: univName.trim(),
        shortName: univShortName.trim(),
        city: univCity.trim(),
      });
      setUniversities((current) => [...current, created]);
      setTargetUnivId(created.id);
      setUnivName('');
      setUnivShortName('');
      setUnivCity('');
      notifyUpdated();
      setMessage(`已录入大学「${created.name}」，现在可继续为其录入校区。`);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '录入大学失败。');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCampus = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!targetUnivId) {
      setErrorMsg('请先选择所属大学。');
      return;
    }
    setBusy(true);
    setMessage('');
    setErrorMsg('');
    try {
      const { universityId, campus } = await createAdminCampus(targetUnivId, {
        name: campusName.trim(),
      });
      setUniversities((current) =>
        current.map((univ) =>
          univ.id === universityId ? { ...univ, campuses: [...univ.campuses, campus] } : univ
        )
      );
      setCampusName('');
      notifyUpdated();
      const parentName = universities.find((u) => u.id === universityId)?.name || '';
      setMessage(`已为「${parentName}」录入校区「${campus.name}」。`);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '录入校区失败。');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUniversity = async (univ: University) => {
    if (!window.confirm(`确定删除大学「${univ.name}」及其下属校区吗？`)) return;
    setBusy(true);
    setMessage('');
    setErrorMsg('');
    try {
      await deleteAdminUniversity(univ.id);
      setUniversities((current) => {
        const next = current.filter((item) => item.id !== univ.id);
        if (targetUnivId === univ.id) setTargetUnivId(next[0]?.id || '');
        return next;
      });
      notifyUpdated();
      setMessage(`已删除大学「${univ.name}」。`);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '删除大学失败。');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCampus = async (univ: University, campusId: string, name: string) => {
    if (!window.confirm(`确定删除「${univ.name} · ${name}」吗？`)) return;
    setBusy(true);
    setMessage('');
    setErrorMsg('');
    try {
      await deleteAdminCampus(univ.id, campusId);
      setUniversities((current) =>
        current.map((item) =>
          item.id === univ.id
            ? { ...item, campuses: item.campuses.filter((c) => c.id !== campusId) }
            : item
        )
      );
      notifyUpdated();
      setMessage(`已删除校区「${name}」。`);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '删除校区失败。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {(message || errorMsg) && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-xs font-medium border ${
            errorMsg
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-emerald-50 text-[#234b39] border-emerald-200'
          }`}
        >
          {errorMsg || message}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {/* Step 1: Add University */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
              <GraduationCap className="w-4 h-4 text-[#234b39]" />
              <span>1. 录入大学</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              先录入大学名称，保存后可在前台顶栏下方“大学”浮窗中搜索并切换。
            </p>
          </div>
          <form onSubmit={handleAddUniversity} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600">
              大学名称 *
              <input
                required
                value={univName}
                onChange={(event) => setUnivName(event.target.value)}
                placeholder="例如：复旦大学"
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-600">
                简称（可选）
                <input
                  value={univShortName}
                  onChange={(event) => setUnivShortName(event.target.value)}
                  placeholder="例如：复旦"
                  className={`${fieldClass} mt-1.5`}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                城市（可选）
                <input
                  value={univCity}
                  onChange={(event) => setUnivCity(event.target.value)}
                  placeholder="例如：上海"
                  className={`${fieldClass} mt-1.5`}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#234b39] py-2.5 text-sm font-semibold text-white hover:bg-[#193c2c] disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>添加大学</span>
            </button>
          </form>
        </section>

        {/* Step 2: Add Campus belonging to a University */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
              <Building2 className="w-4 h-4 text-[#234b39]" />
              <span>2. 录入校区（隶属大学）</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              校区隶属于大学，请先选择所属大学，再填写校区名称并录入。
            </p>
          </div>
          <form onSubmit={handleAddCampus} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-600">
              所属大学 *
              <select
                required
                value={targetUnivId}
                onChange={(event) => setTargetUnivId(event.target.value)}
                className={`${fieldClass} mt-1.5`}
              >
                {universities.map((univ) => (
                  <option key={univ.id} value={univ.id}>
                    {univ.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              校区名称 *
              <input
                required
                value={campusName}
                onChange={(event) => setCampusName(event.target.value)}
                placeholder="例如：徐汇校区 / 邯郸校区"
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            <button
              type="submit"
              disabled={busy || !targetUnivId}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#234b39] py-2.5 text-sm font-semibold text-white hover:bg-[#193c2c] disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>添加校区</span>
            </button>
          </form>
        </section>
      </div>

      {/* Existing Universities & Campuses */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-bold text-slate-900 text-sm">
            已录入大学与校区{' '}
            <span className="text-xs font-normal text-slate-500">{universities.length} 所大学</span>
          </h3>
          <button
            type="button"
            onClick={() => refresh().catch(() => setErrorMsg('刷新失败'))}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#234b39]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            刷新
          </button>
        </div>

        <div className="space-y-3">
          {universities.map((univ) => (
            <div key={univ.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#eaf0eb] text-[#234b39] grid place-items-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {univ.name}
                      {univ.shortName && univ.shortName !== univ.name ? (
                        <span className="ml-1.5 text-xs font-normal text-slate-500">
                          ({univ.shortName})
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {[univ.city, `${univ.campuses.length} 个校区`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                {univ.id !== 'shnu' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteUniversity(univ)}
                    aria-label={`删除${univ.name}`}
                    className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="mt-3 pl-10 flex flex-wrap gap-2">
                {univ.campuses.length === 0 ? (
                  <span className="text-xs text-slate-400">暂未录入校区</span>
                ) : (
                  univ.campuses.map((campus) => (
                    <span
                      key={campus.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs text-slate-700 border border-slate-200"
                    >
                      <span>{campus.name}</span>
                      {campus.isPilot && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-semibold">
                          试点
                        </span>
                      )}
                      {campus.id !== 'shnu-fengxian' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCampus(univ, campus.id, campus.name)}
                          aria-label={`删除${campus.name}`}
                          className="text-slate-400 hover:text-rose-600 ml-0.5"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
