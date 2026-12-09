import { useState } from 'react';
import useFetch from '../hooks/useFetch.js';
import { api } from '../services/api.js';
import TopBar from '../components/TopBar.jsx';
import Sheet from '../components/Sheet.jsx';
import { Loader, Notice, Empty, Field } from '../components/ui.jsx';

export default function MenuPage() {
  const { data, loading, reload } = useFetch('/menu');
  const [editing, setEditing] = useState(null); // null | 'category' | {} (new item) | {item}
  const [err, setErr] = useState('');
  const cats = data?.categories || [];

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

  return (
    <>
      <TopBar title="Menu" />
      <main className="page">
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="btn btn-outline" onClick={() => setEditing('category')}>+ Category</button>
          <button className="btn btn-primary" onClick={() => setEditing({})}>+ Item</button>
        </div>
        {err && <Notice type="error">{err}</Notice>}
        {loading && !data && <Loader />}
        {data && cats.length === 0 && <Empty title="No menu yet" text="Add a category, then add items to it." />}

        {cats.map((c) => (
          <section className="card" key={c._id}>
            <h3>{c.name} <span className="muted small">({c.items.length})</span></h3>
            {c.items.length === 0 && <p className="muted small">No items yet</p>}
            {c.items.map((i) => (
              <div className="menu-item" key={i._id}>
                <div className="menu-thumb">{i.name[0]}</div>
                <button className="grow left" onClick={() => setEditing({ item: i })}>
                  <div className="item-name"><span className={`veg ${i.isVeg ? 'v' : 'n'}`} />{i.name}</div>
                  <b className="price">₹{i.price}</b>
                  {!i.isActive && <span className="pill pill-grey">Inactive</span>}
                </button>
                <label className="avail">
                  <span className="muted small">{i.isAvailable ? 'In stock' : 'Out'}</span>
                  <input type="checkbox" className="switch" checked={i.isAvailable} onChange={() => toggle(i, 'isAvailable')} />
                </label>
              </div>
            ))}
          </section>
        ))}
      </main>

      {editing === 'category' && <CategorySheet count={cats.length} onClose={() => setEditing(null)} onSaved={done} />}
      {editing && editing !== 'category' && (
        <ItemSheet item={editing.item} categories={cats} onClose={() => setEditing(null)} onSaved={done} />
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
    <Sheet title="New category" onClose={onClose} footer={<button className="btn btn-primary" disabled={!name.trim()} onClick={save}>Save</button>}>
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
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  async function save() {
    setBusy(true);
    setErr('');
    const body = {
      name: f.name,
      description: f.description,
      price: Number(f.price),
      isVeg: f.isVeg,
      prepNotes: f.prepNotes,
      category: f.categoryId,
    };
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
    <Sheet
      title={isNew ? 'New menu item' : 'Edit menu item'}
      onClose={onClose}
      footer={<button className="btn btn-primary" disabled={busy || !f.name || f.price === ''} onClick={save}>Save</button>}
    >
      {err && <Notice type="error">{err}</Notice>}
      <Field label="Name"><input className="input" maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
      <Field label="Category">
        <select className="input" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Price (₹)"><input className="input" type="number" min="0" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
      <Field label="Description"><input className="input" maxLength={300} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="Preparation notes"><input className="input" maxLength={200} value={f.prepNotes} onChange={(e) => set('prepNotes', e.target.value)} /></Field>
      <label className="check-row">
        <span>Vegetarian</span>
        <input type="checkbox" className="switch" checked={f.isVeg} onChange={(e) => set('isVeg', e.target.checked)} />
      </label>
      {!isNew && (
        <label className="check-row">
          <span>Active on menu</span>
          <input type="checkbox" className="switch" checked={f.isActive} onChange={(e) => set('isActive', e.target.checked)} />
        </label>
      )}
    </Sheet>
  );
}
