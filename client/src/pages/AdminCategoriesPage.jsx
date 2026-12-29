import React, { useState, useEffect } from 'react';
import { Tags, Plus, Edit2, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminCategoriesPage = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Pill');
  const [imageFile, setImageFile] = useState(null);
  const [imageSource, setImageSource] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await api.get('/categories');
      if (res.data?.success) setCategories(res.data.categories);
    } catch (err) {
      console.error('Failed to load categories', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenModal = (cat = null) => {
    if (cat) {
      setEditingCat(cat);
      setName(cat.name);
      setDescription(cat.description || '');
      setIcon(cat.icon || 'Pill');
      setImageSource(cat.imageSource || '');
    } else {
      setEditingCat(null);
      setName('');
      setDescription('');
      setIcon('Pill');
      setImageSource('');
    }
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      let categoryId = editingCat?._id;
      if (editingCat) {
        await api.put(`/categories/${editingCat._id}`, { name, description, icon, imageSource, imageAlt: `${name} category` });
        setMsg('Category updated successfully.');
      } else {
        const response = await api.post('/categories', { name, description, icon, imageSource, imageAlt: `${name} category` });
        categoryId = response.data?.category?._id;
        setMsg('Category created successfully.');
      }
      if (imageFile && categoryId) {
        const formData = new FormData();
        formData.append('image', imageFile);
        const upload = await api.post('/categories/upload-image', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        await api.put(`/categories/${categoryId}`, { images: [upload.data.imageUrl], imageSource, imageAlt: `${name} category` });
      }
      setModalOpen(false);
      fetchCategories();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save category.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/categories/${id}`);
      fetchCategories();
    } catch (err) {
      alert('Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Medicine Categories</h1>
          <p className="text-xs text-slate-500 mt-1">Organize catalogue by therapeutic classifications</p>
        </div>

        <Button onClick={() => handleOpenModal()} variant="primary" size="sm" icon={Plus}>
          Add Category
        </Button>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading categories..." />
        ) : (
          <div className="divide-y divide-slate-100">
            {categories.map((cat) => (
              <div key={cat._id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors text-xs">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{cat.name}</h4>
                  <p className="text-slate-500 mt-0.5">{cat.description || 'No description provided'}</p>
                  <span className="text-[10px] text-slate-400 font-mono">slug: {cat.slug}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenModal(cat)}
                    className="p-1.5 text-slate-400 hover:text-teal-600 rounded"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(cat._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add New Category'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pain Relief & Analgesics"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Category image</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
            <p className="text-[11px] text-slate-500 mt-1">Use a genuine, licensed category image. Maximum 3 MB.</p>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Image source / attribution</label>
            <input
              type="url"
              value={imageSource}
              onChange={(e) => setImageSource(e.target.value)}
              placeholder="https://source.example/image"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Therapeutic uses..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              {editingCat ? 'Update Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
