import React, { useEffect, useMemo, useState } from 'react';
import { Trash2, Plus, UtensilsCrossed, RefreshCw } from 'lucide-react';
import { getCampusMap } from '../../services/campus';
import { addAdminDish, createAdminStall, deleteAdminStall, getAdminStalls, uploadAdminImage } from '../../services/adminCatalog';
import type { CampusMapData } from '../../services/campus';
import type { Stall } from '../../types';

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#47745a]';

export const AdminCatalogPanel: React.FC = () => {
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [placeId, setPlaceId] = useState('canteen-ziteng');
  const [floorNumber, setFloorNumber] = useState(1);
  const [name, setName] = useState('');
  const [windowNumber, setWindowNumber] = useState('');
  const [averagePrice, setAveragePrice] = useState('');
  const [openHours, setOpenHours] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [shopPhotos, setShopPhotos] = useState('');
  const [menuPhotos, setMenuPhotos] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('');
  const [dishTaste, setDishTaste] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [dishImage, setDishImage] = useState('');
  const [addingDishFor, setAddingDishFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const selectedPlace = useMemo(() => mapData?.places.find((item) => item.id === placeId), [mapData, placeId]);

  const refresh = async () => {
    const [map, catalog] = await Promise.all([getCampusMap('shnu-fengxian'), getAdminStalls()]);
    setMapData(map);
    setStalls(catalog);
    if (!map.places.some((item) => item.id === placeId)) setPlaceId(map.places[0]?.id || '');
  };

  const uploadPhoto = async (file: File | undefined, applyUrl: (url: string) => void) => {
    if (!file) return;
    setBusy(true);
    setMessage('正在上传图片…');
    try {
      const uploaded = await uploadAdminImage(file);
      applyUrl(uploaded.url);
      setMessage('图片已上传。');
    } catch (error) { setMessage(error instanceof Error ? error.message : '图片上传失败。'); }
    finally { setBusy(false); }
  };

  useEffect(() => { refresh().catch((error) => setMessage(error instanceof Error ? error.message : '无法读取资料。')); }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const split = (value: string) => value.split(/[,，、\n]+/).map((part) => part.trim()).filter(Boolean);
    const parsedPrice = Number(averagePrice) || 0;
    const dishes = dishName.trim() ? [{
      id: '', stallId: '', stallName: '', name: dishName.trim(), price: Number(dishPrice) || 0,
      taste: dishTaste.trim(), tasteTags: split(dishTaste), ingredients: split(ingredients), spicyLevel: 0 as const,
      rating: 0, reviewCount: 0, recommendationRate: 0, imageUrl: dishImage.trim(), isAuditApproved: true,
      mealTypes: ['breakfast', 'lunch', 'dinner', 'snack'] as Array<'breakfast' | 'lunch' | 'dinner' | 'snack'>,
    }] : [];
    try {
      const created = await createAdminStall({
        placeId,
        floorNumber,
        stall: {
          name: name.trim(), windowNumber: windowNumber.trim(), tags: split(tags), averagePrice: parsedPrice,
          rating: 0, tasteScore: 0, portionScore: 0, valueScore: 0, openHours: openHours.trim(),
          description: description.trim(), coverImage: coverImage.trim(), shopPhotos: split(shopPhotos), menuPhotos: split(menuPhotos), dishes,
        },
      });
      setStalls((current) => [created, ...current]);
      window.dispatchEvent(new Event('chisha:catalog-updated'));
      setName(''); setWindowNumber(''); setAveragePrice(''); setOpenHours(''); setDescription(''); setTags('');
      setCoverImage(''); setShopPhotos(''); setMenuPhotos(''); setDishName(''); setDishPrice(''); setDishTaste(''); setIngredients(''); setDishImage('');
      setMessage('窗口资料已保存，地图和窗口列表已更新。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存失败，请重试。');
    } finally { setBusy(false); }
  };

  const remove = async (stall: Stall) => {
    if (!window.confirm(`删除“${stall.name}”及其菜单？`)) return;
    try {
      await deleteAdminStall(stall.id);
      setStalls((current) => current.filter((item) => item.id !== stall.id));
      window.dispatchEvent(new Event('chisha:catalog-updated'));
      setMessage('窗口资料已删除。');
    } catch (error) { setMessage(error instanceof Error ? error.message : '删除失败。'); }
  };

  const submitAdditionalDish = async (event: React.FormEvent, stall: Stall) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const split = (value: string) => value.split(/[,，、\n]+/).map((part) => part.trim()).filter(Boolean);
    try {
      const dish = await addAdminDish(stall.id, { name: dishName, price: Number(dishPrice), taste: dishTaste, tasteTags: split(dishTaste), ingredients: split(ingredients), imageUrl: dishImage });
      setStalls((current) => current.map((item) => item.id === stall.id ? { ...item, dishes: [...item.dishes, dish] } : item));
      window.dispatchEvent(new Event('chisha:catalog-updated'));
      setDishName(''); setDishPrice(''); setDishTaste(''); setIngredients(''); setDishImage('');
      setAddingDishFor(null);
      setMessage(`已给“${stall.name}”添加菜品。`);
    } catch (error) { setMessage(error instanceof Error ? error.message : '保存菜品失败。'); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6">
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
      <div className="mb-4"><h3 className="font-bold text-slate-900">录入窗口与菜单</h3><p className="mt-1 text-xs text-slate-500">保存后写入本地服务数据，并显示在对应地点与楼层。</p></div>
      <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-semibold text-slate-600">餐饮地点<select value={placeId} onChange={(event) => { const place = mapData?.places.find((item) => item.id === event.target.value); setPlaceId(event.target.value); setFloorNumber(place?.floors[0]?.number ?? 0); }} className={`${fieldClass} mt-1.5`}>{(mapData?.places || []).map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-600">楼层<select value={floorNumber} onChange={(event) => setFloorNumber(Number(event.target.value))} className={`${fieldClass} mt-1.5`}>{(selectedPlace?.floors || []).map((floor) => <option key={floor.number} value={floor.number}>{floor.label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-600">窗口名称<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：黄山菜饭" className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600">窗口位置<input required value={windowNumber} onChange={(event) => setWindowNumber(event.target.value)} placeholder="例如：一楼 03 号窗口" className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600">人均价格<input type="number" min="0" step="0.5" value={averagePrice} onChange={(event) => setAveragePrice(event.target.value)} placeholder="如 18" className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600">营业时间<input value={openHours} onChange={(event) => setOpenHours(event.target.value)} placeholder="如 10:30–13:30" className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600 sm:col-span-2">风味标签（逗号分隔）<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="家常菜，实惠，微辣" className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600 sm:col-span-2">窗口简介<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className={`${fieldClass} mt-1.5`}/></label>
        <label className="text-xs font-semibold text-slate-600">窗口照片<input value={coverImage} onChange={(event) => setCoverImage(event.target.value)} placeholder="图片路径或 URL" className={`${fieldClass} mt-1.5`}/><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadPhoto(file, setCoverImage); }} className="mt-2 block w-full text-xs text-slate-500"/></label>
        <label className="text-xs font-semibold text-slate-600">店铺照片路径或 URL<input value={shopPhotos} onChange={(event) => setShopPhotos(event.target.value)} placeholder="多个地址用逗号分隔" className={`${fieldClass} mt-1.5`}/><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadPhoto(file, (url) => setShopPhotos((current) => current ? `${current}, ${url}` : url)); }} className="mt-2 block w-full text-xs text-slate-500"/></label>
        <label className="text-xs font-semibold text-slate-600 sm:col-span-2">菜单照片路径或 URL<input value={menuPhotos} onChange={(event) => setMenuPhotos(event.target.value)} placeholder="图片路径或 URL" className={`${fieldClass} mt-1.5`}/><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadPhoto(file, (url) => setMenuPhotos((current) => current ? `${current}, ${url}` : url)); }} className="mt-2 block w-full text-xs text-slate-500"/></label>
        <div className="sm:col-span-2 border-t border-slate-200 pt-4 mt-1">
          <p className="text-sm font-semibold text-slate-800">先添加一道菜（可选）</p>
          <div className="grid sm:grid-cols-2 gap-3 mt-3">
            <label className="text-xs font-semibold text-slate-600">菜名<input value={dishName} onChange={(event) => setDishName(event.target.value)} className={`${fieldClass} mt-1.5`}/></label>
            <label className="text-xs font-semibold text-slate-600">价格<input type="number" min="0" step="0.5" value={dishPrice} onChange={(event) => setDishPrice(event.target.value)} className={`${fieldClass} mt-1.5`}/></label>
            <label className="text-xs font-semibold text-slate-600">味道描述<input value={dishTaste} onChange={(event) => setDishTaste(event.target.value)} className={`${fieldClass} mt-1.5`}/></label>
            <label className="text-xs font-semibold text-slate-600">主要食材<input value={ingredients} onChange={(event) => setIngredients(event.target.value)} placeholder="多个食材用逗号分隔" className={`${fieldClass} mt-1.5`}/></label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">菜品照片<input value={dishImage} onChange={(event) => setDishImage(event.target.value)} placeholder="图片路径或 URL" className={`${fieldClass} mt-1.5`}/><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadPhoto(file, setDishImage); }} className="mt-2 block w-full text-xs text-slate-500"/></label>
          </div>
        </div>
        {message && <p role="status" className="sm:col-span-2 text-xs text-[#234b39]">{message}</p>}
        <button disabled={busy || !selectedPlace} className="sm:col-span-2 flex items-center justify-center gap-2 rounded-xl bg-[#234b39] py-3 text-sm font-semibold text-white hover:bg-[#193c2c] disabled:opacity-50"><Plus className="w-4 h-4"/>{busy ? '正在保存…' : '保存窗口资料'}</button>
      </form>
      <p className="mt-3 text-[11px] text-slate-400">支持 JPG、PNG、WEBP、GIF，单张不超过 8 MB。上传图片保存在本地数据目录，备份 <code>.data/</code> 时会一并备份。</p>
    </section>

    <section>
      <div className="flex items-center justify-between gap-2 mb-3"><h3 className="font-bold text-slate-900">已录入窗口 <span className="text-sm font-normal text-slate-500">{stalls.length}</span></h3><button onClick={() => refresh().catch((error) => setMessage(error instanceof Error ? error.message : '刷新失败'))} className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#234b39]"><RefreshCw className="w-3.5 h-3.5"/>刷新</button></div>
      {stalls.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 py-9 text-center text-sm text-slate-500">还没有录入窗口</div> : <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">{stalls.map((stall) => <div key={stall.id} className="p-3.5">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#eaf0eb] text-[#234b39] grid place-items-center"><UtensilsCrossed className="w-4 h-4"/></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{stall.areaName} · {stall.name}</p><p className="mt-0.5 text-xs text-slate-500">{stall.windowNumber} · {stall.dishes.length} 道菜</p></div>
          <button onClick={() => { setAddingDishFor(addingDishFor === stall.id ? null : stall.id); setDishName(''); setDishPrice(''); setDishTaste(''); setIngredients(''); setDishImage(''); }} className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#47745a] hover:bg-[#eaf0eb]">添加菜品</button>
          <button onClick={() => remove(stall)} aria-label={`删除${stall.name}`} className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="w-4 h-4"/></button>
        </div>
        {addingDishFor === stall.id && <form onSubmit={(event) => submitAdditionalDish(event, stall)} className="mt-3 grid sm:grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
          <input required value={dishName} onChange={(event) => setDishName(event.target.value)} placeholder="菜品名称" className={fieldClass}/>
          <input required type="number" min="0" step="0.5" value={dishPrice} onChange={(event) => setDishPrice(event.target.value)} placeholder="价格（元）" className={fieldClass}/>
          <input value={dishTaste} onChange={(event) => setDishTaste(event.target.value)} placeholder="味道描述" className={fieldClass}/>
          <input value={ingredients} onChange={(event) => setIngredients(event.target.value)} placeholder="食材，逗号分隔" className={fieldClass}/>
          <input value={dishImage} onChange={(event) => setDishImage(event.target.value)} placeholder="菜品图片路径或 URL" className={`${fieldClass} sm:col-span-2`}/>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadPhoto(file, setDishImage); }} className="text-xs text-slate-500 sm:col-span-2"/>
          <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={() => setAddingDishFor(null)} className="rounded-lg px-3 py-2 text-xs text-slate-500">取消</button><button disabled={busy} className="rounded-lg bg-[#234b39] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">保存菜品</button></div>
        </form>}
      </div>)}</div>}
    </section>
  </div>;
};
