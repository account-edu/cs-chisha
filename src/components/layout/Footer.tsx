import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck, ExternalLink, X } from 'lucide-react';

export const Footer: React.FC = () => {
  const { setIsAdminModalOpen } = useApp();
  const [isResearchModalOpen, setIsResearchModalOpen] = useState(false);

  return (
    <>
      <footer className="mt-20 border-t border-[#e3e5d9] bg-[#eeefe6] text-[#758268]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsResearchModalOpen(true)}
              className="inline-flex items-center gap-1 font-semibold text-[#566d4d] hover:text-[#e66e4d] transition"
            >
              调研来源 ↗
            </button>
            <button
              onClick={() => setIsAdminModalOpen(true)}
              className="inline-flex items-center gap-1 text-[#78856e] hover:text-[#253a32] transition"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              后台管理
            </button>
          </div>

          <div className="flex items-center gap-2 font-medium text-[#425a45] text-center">
            <span className="text-[#829578] text-base">❋</span>
            <strong>三餐有着落，日子有滋味。</strong>
            <span className="hidden sm:inline">从奉贤的这一顿开始</span>
          </div>

          <p className="text-[11px] text-[#77836e] text-center md:text-right">
            上海师范大学 · 奉贤校园食堂与店铺指南
          </p>
        </div>
      </footer>

      {/* Research Sources Modal (PR 1 Style) */}
      {isResearchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-[#f8f7f2] border border-[#dce1d1] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl p-6 relative text-[#253a32]">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#e7e8df]">
              <div>
                <p className="text-[10px] tracking-widest font-semibold text-[#647660]">CHISHA · RESEARCH & EVIDENCE</p>
                <h3 className="text-lg font-bold">奉贤食堂调研与来源出处</h3>
              </div>
              <button
                onClick={() => setIsResearchModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#eff0e7] flex items-center justify-center text-[#7f996a] hover:bg-[#e4e6da]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-[#566b4e]">
              <div className="grid grid-cols-3 gap-2 p-3 bg-[#eaf0e1] rounded-xl text-center">
                <div><strong className="block text-xl font-serif text-[#253a32]">4</strong><span>处食堂目录</span></div>
                <div><strong className="block text-xl font-serif text-[#253a32]">3</strong><span>条官方资料</span></div>
                <div><strong className="block text-xl font-serif text-[#253a32]">0</strong><span>份现场核验</span></div>
              </div>

              <div className="p-3 bg-white border border-[#e7e8df] rounded-xl space-y-1">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] bg-[#eaf1e1] text-[#678447]">官方目录</span>
                <h4 className="font-bold text-sm text-[#253a32]">奉贤饮食中心 · 食堂服务介绍</h4>
                <p>覆盖紫藤苑、金桂苑、玉兰苑、海棠苑及云餐厅楼层信息。</p>
                <a
                  href="https://houqin.shnu.edu.cn/fxys/list.htm"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#234d40] font-semibold hover:underline mt-1"
                >
                  访问后勤官网来源 <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="p-3 bg-[#f7f1e4] border border-[#eadebf] rounded-xl text-[11px] text-[#9b7f48]">
                <strong>当前数据边界说明：</strong>
                <p className="mt-1">
                  目前官方目录为静态整理，价格、营业时间与现场实际供应尚未现场核验。欢迎同学们通过“资料共建”补充真实线索。
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
