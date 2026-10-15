import React from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  const { setIsAdminModalOpen } = useApp();
  return <footer className="mt-16 border-t border-[#e9e8e2] bg-white/60">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row justify-between gap-3 text-xs text-slate-500">
      <span className="font-semibold text-slate-700">吃啥 · 和同学一起找到合口味的一餐</span>
      <div className="flex items-center justify-between gap-4">
        <span>上海师范大学奉贤校区</span>
        <button onClick={() => setIsAdminModalOpen(true)} className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700 transition"><ShieldCheck className="w-3.5 h-3.5"/>管理员登录</button>
      </div>
    </div>
  </footer>;
};
