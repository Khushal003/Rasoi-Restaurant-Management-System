import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useFetch from '../../hooks/useFetch.js';
import { api, assetUrl } from '../../services/api.js';
import Sheet from '../../components/Sheet.jsx';
import ImagePicker from '../../components/ImagePicker.jsx';
import { Empty, Field, Loader, Notice, PageHead, SearchBar } from '../../components/ui.jsx';

// Existing menu screen (categories, items, availability switch, add/edit sheets) with three additions:
// photos on items (link or upload), a search box and a category filter, and a contained scrolling list.
export default function OwnerMenu() {
  const { data, loading, reload } = useFetch('/menu');
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null); // null | 'category' | {} (new item) | { item }
  const [filterOpen, setFilterOpen] = useState(false);
  const [catFilter, setCatFilter] = useState('all');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const cats = data?.categories || [];

  useEffect(() => {
    if (params.get('add') && data) {
      setEditing(cats.length ? {} : 'category');
      setParams({}, { replace: true });
    }
  }, [params, data, cats.length, setParams]);

  async function toggle(item, key) {
    setErr('');
    try {
      await api(`/menu/items/${item._id}`, { method: 'PATCH', body: { [key]: !item[key] } });
    } catch (e) {
      setErr(e.message);
    }
    reload();
  }
  const done = () => { setEditing(null); reload(); };

  const needle = q.trim().toLowerCase();
  const shown = useMemo(
    () => cats
      .filter((c) => catFilter === 'all' || c._id === catFilter)
      .map((c) => ({ ...c, items: c.items.filter((i) => !needle || i.name.toLowerCase().includes(needle)) }))
      .filter((c) => c.items.length || (!needle && catFilter !== 'all')),
    [cats, catFilter, needle]
  );

  return (
    <>
      <PageHead title="Menu" />
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="btn btn-outline" onClick={() => setEditing('category')}>+ Category</button>
        <button className="btn btn-primary" onClick={() => setEditing({})}>+ Item</button>
      </div>
      <SearchBar value={q} onChange={setQ} placeholder="Search dishes" onFilter={() => setFilterOpen(true)} filterActive={catFilter !== 'all'} />
      {catFilter !== 'all' && (
        <div className="chips"><button className="chip on" onClick={() => setCatFilter('all')}>{cats.find((c) => c._id === catFilter)?.name} ✕</button></div>
      )}
      {err && <Notice type="error">{err}</Notice>}
      {loading && !data && <Loader />}
      {data && cats.length === 0 && <Empty title="No menu yet" text="Add a category, then add items to it." />}

      <div className="scrollbox menu-scroll">
        {data && cats.length > 0 && shown.length === 0 && <Empty title="No dishes found" text="Try a different search or filter." />}
        {shown.map((c) => (
          <section className="card" key={c._id}>
            <h3>{c.name} <span className="muted sm">({c.items.length})</span></h3>
            {c.items.length === 0 && <p className="muted sm">No items yet</p>}
            {c.items.map((i) => (
              <div className="menu-item" key={i._id}>
                <div className="menu-thumb">{i.imageUrl ? <img src={assetUrl(i.imageUrl)} alt="" loading="lazy" /> : i.name[0]}</div>
                <button className="grow left" onClick={() => setEditing({ item: i })}>
                  <div className="item-name"><span className={`veg ${i.isVeg ? 'v' : 'n'}`} />{i.name}</div>
                  <b className="price">₹{i.price}</b>
                  {!i.isActive && <span className="pill pill-grey">Inactive</span>}
                </button>
                <label className="avail">
                  <span className="muted sm">{i.isAvailable ? 'In stock' : 'Out'}</span>
                  <input type="checkbox" className="switch" checked={i.isAvailable} onChange={() => toggle(i, 'isAvailable')} />
                </label>
              </div>
            ))}
          </section>
        ))}
      </div>

      {editing === 'category' && <CategorySheet count={cats.length} onClose={() => setEditing(null)} onSaved={done} />}
      {editing && editing !== 'category' && <ItemSheet item={editing.item} categories={cats} onClose={() => setEditing(null)} onSaved={done} />}
      {filterOpen && (
        <Sheet title="Filter by category" onClose={() => setFilterOpen(false)} footer={<button className="btn btn-primary btn-block" onClick={() => setFilterOpen(false)}>Done</button>}>
          <div className="chips wrap">
            <button className={`chip ${catFilter === 'all' ? 'on' : ''}`} onClick={() => setCatFilter('all')}>All</button>
            {cats.map((c) => <button key={c._id} className={`chip ${catFilter === c._id ? 'on' : ''}`} onClick={() => setCatFilter(c._id)}>{c.name}</button>)}
          </div>
        </Sheet>
      )}
    </>
  );
}

function CategorySheet({ count, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  async function save() {
    try {
      await api('/menu/categories', { method: 'POST', body: { name, sortOrder: count } });
      onSaved();
    } catch (e) {
      setErr(e.message);
    }
  }
  return (
    <Sheet title="New category" onClose={onClose} footer={<button className="btn btn-primary btn-block" disabled={!name.trim()} onClick={save}>Save</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Category name"><input className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Soups" /></Field>
    </Sheet>
  );
}

function ItemSheet({ item, categories, onClose, onSaved }) {
  const isNew = !item;
  const [f, setF] = useState({
    name: item?.name || '',
    categoryId: item?.category || categories[0]?._id || '',
    price: item?.price ?? '',
    description: item?.description || '',
    isVeg: item?.isVeg ?? true,
    prepNotes: item?.prepNotes || '',
    isActive: item?.isActive ?? true,
    imageUrl: item?.imageUrl || '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    setBusy(true);
    setErr('');
    const body = { name: f.name, description: f.description, price: Number(f.price), isVeg: f.isVeg, prepNotes: f.prepNotes, category: f.categoryId, imageUrl: f.imageUrl };
    try {
      if (isNew) await api('/menu/items', { method: 'POST', body });
      else await api(`/menu/items/${item._id}`, { method: 'PATCH', body: { ...body, isActive: f.isActive } });
      onSaved();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <Sheet title={isNew ? 'New menu item' : 'Edit menu item'} onClose={onClose} tall footer={<button className="btn btn-primary btn-block" disabled={busy || !f.name || f.price === '' || !f.categoryId} onClick={save}>Save</button>}>
      {err && <Notice type="error">{err}</Notice>}
      <ImagePicker label="Photo" value={f.imageUrl} onChange={(v) => set('imageUrl', v)} />
      <Field label="Name"><input className="input" maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
      <div className="grid2">
        <Field label="Category">
          <select className="input" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        </Field>
        <Field label="Price (₹)"><input className="input" type="number" min="0" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
      </div>
      <Field label="Description"><input className="input" maxLength={300} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="Preparation notes"><input className="input" maxLength={200} value={f.prepNotes} onChange={(e) => set('prepNotes', e.target.value)} /></Field>
      <label className="check-row"><span>Vegetarian</span><input type="checkbox" className="switch" checked={f.isVeg} onChange={(e) => set('isVeg', e.target.checked)} /></label>
      {!isNew && <label className="check-row"><span>Active on menu</span><input type="checkbox" className="switch" checked={f.isActive} onChange={(e) => set('isActive', e.target.checked)} /></label>}
    </Sheet>
  );
}
