import React, { useState } from 'react';
import { User, MapPin, Phone, Mail, Plus, Trash2, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';

export const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [newAddress, setNewAddress] = useState({
    recipientName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    landmark: '',
    city: '',
    state: 'Karnataka',
    postalCode: '',
    isDefault: false,
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await api.put('/auth/profile', profileData);
      if (res.data?.success) {
        await refreshUser();
        setEditingProfile(false);
        setMsg('Profile updated successfully.');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await api.post('/auth/addresses', newAddress);
      if (res.data?.success) {
        await refreshUser();
        setAddressModalOpen(false);
        setNewAddress({
          recipientName: user?.name || '',
          phone: user?.phone || '',
          street: '',
          landmark: '',
          city: '',
          state: 'Karnataka',
          postalCode: '',
          isDefault: false,
        });
        setMsg('Address added successfully.');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add address.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAddress = async (id) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      await api.delete(`/auth/addresses/${id}`);
      await refreshUser();
    } catch (err) {
      alert('Failed to delete address.');
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await api.put(`/auth/addresses/${id}/default`);
      await refreshUser();
    } catch (err) {
      alert('Failed to set default address.');
    }
  };

  const addresses = user?.addresses || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Account & Addresses</h1>
        <p className="text-xs text-slate-500 mt-1">Manage your customer profile, contact details, and saved delivery locations</p>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {/* Profile Details Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-lg">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">{user?.name}</h3>
              <span className="inline-block px-2 py-0.5 mt-0.5 text-[10px] font-bold bg-teal-50 text-teal-700 rounded-full border border-teal-200">
                ROLE: {user?.role}
              </span>
            </div>
          </div>

          <Button
            onClick={() => setEditingProfile(!editingProfile)}
            variant="outline"
            size="sm"
          >
            {editingProfile ? 'Cancel' : 'Edit Profile'}
          </Button>
        </div>

        {editingProfile ? (
          <form onSubmit={handleUpdateProfile} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileData.name}
                  onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="submit" variant="primary" size="sm" isLoading={loading}>
                Save Changes
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-400 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email Address</span>
              <p className="font-semibold text-slate-800">{user?.email}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl space-y-1">
              <span className="text-slate-400 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Mobile Phone</span>
              <p className="font-semibold text-slate-800">{user?.phone || 'Not provided'}</p>
            </div>
          </div>
        )}
      </div>

      {/* Address Book */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900">Saved Delivery Addresses</h3>
            <p className="text-xs text-slate-500 mt-0.5">Manage delivery addresses for seamless checkout</p>
          </div>
          <Button
            onClick={() => setAddressModalOpen(true)}
            variant="primary"
            size="sm"
            icon={Plus}
          >
            Add Address
          </Button>
        </div>

        {addresses.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            No saved addresses. Add a delivery address to enable home delivery checkout.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr._id}
                className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs relative flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-800">{addr.recipientName}</span>
                    {addr.isDefault && (
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                  </p>
                  <p className="text-slate-400 mt-2">Phone: {addr.phone}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                  {!addr.isDefault ? (
                    <button
                      onClick={() => handleSetDefault(addr._id)}
                      className="text-[11px] font-semibold text-teal-600 hover:underline"
                    >
                      Make Default
                    </button>
                  ) : <span />}

                  <button
                    onClick={() => handleDeleteAddress(addr._id)}
                    className="p-1 text-slate-400 hover:text-rose-500 rounded"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Address Modal */}
      <Modal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        title="Add New Delivery Address"
      >
        <form onSubmit={handleAddAddress} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Recipient Name</label>
              <input
                type="text"
                required
                value={newAddress.recipientName}
                onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded p-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                required
                value={newAddress.phone}
                onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded p-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-600 mb-1">Street Address / House No.</label>
            <input
              type="text"
              required
              value={newAddress.street}
              onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded p-2"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-600 mb-1">City</label>
              <input
                type="text"
                required
                value={newAddress.city}
                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded p-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">State</label>
              <input
                type="text"
                required
                value={newAddress.state}
                onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded p-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Postal Code</label>
              <input
                type="text"
                required
                value={newAddress.postalCode}
                onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded p-2"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={newAddress.isDefault}
              onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
              className="text-teal-600 rounded"
            />
            <span>Set as default shipping address</span>
          </label>

          <div className="flex justify-end gap-2 pt-3">
            <Button onClick={() => setAddressModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={loading}>
              Save Address
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
