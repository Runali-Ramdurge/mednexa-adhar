import React, { useState, useEffect } from 'react';
import { Users, Plus, Bike, Power, CheckCircle2, AlertCircle, Phone, Mail, Package } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminDeliveryFleetPage = () => {
  const [personnel, setPersonnel] = useState([]);
  const [dispatchOrders, setDispatchOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create agent modal
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [agentForm, setAgentForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    vehicleType: 'Motorcycle',
    vehicleNumber: '',
  });

  // Assign order modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const getEntityId = (entity) => entity?._id || entity?.id || entity?.userId || '';
  const getAgentName = (agent) => agent?.name
    || agent?.fullName
    || [agent?.firstName, agent?.lastName].filter(Boolean).join(' ').trim()
    || agent?.email
    || 'Delivery Agent';

  const fetchData = async () => {
    try {
      setLoading(true);
      const [personnelRes, ordersRes] = await Promise.all([
        api.get('/delivery/personnel'),
        api.get('/orders?orderStatus=CONFIRMED,PREPARING,READY_FOR_DISPATCH,DELIVERY_FAILED&limit=50'),
      ]);

      if (personnelRes.data?.success) setPersonnel(personnelRes.data.personnel);
      if (ordersRes.data?.success) setDispatchOrders(ordersRes.data.orders);
    } catch (err) {
      console.error('Failed to load delivery fleet', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateAgent = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await api.post('/delivery/personnel', agentForm);
      if (res.data?.success) {
        setMsg(`Delivery person ${agentForm.name} created successfully.`);
        setAgentModalOpen(false);
        setAgentForm({
          name: '',
          email: '',
          password: '',
          phone: '',
          vehicleType: 'Motorcycle',
          vehicleNumber: '',
        });
        fetchData();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create delivery person.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      await api.patch(`/delivery/personnel/${id}/status`);
      fetchData();
    } catch (err) {
      alert('Failed to update agent status.');
    }
  };

  const handleOpenAssign = (agent) => {
    setSelectedAgent(agent);
    setSelectedOrderId(getEntityId(dispatchOrders[0]));
    setErrorMsg('');
    setAssignModalOpen(true);
  };

  const handleAssignOrder = async (e) => {
    e.preventDefault();
    const deliveryPersonId = getEntityId(selectedAgent);
    if (submitting || !selectedOrderId || !deliveryPersonId) {
      if (!submitting && !deliveryPersonId) {
        setErrorMsg('The selected delivery person has no valid database ID. Refresh the fleet and try again.');
      }
      return;
    }

    const agentName = getAgentName(selectedAgent);

    try {
      setSubmitting(true);
      const res = await api.post('/delivery/assign', {
        orderId: selectedOrderId,
        deliveryPersonId,
      });

      if (res.data?.success) {
        setMsg(`Order assigned to ${agentName} successfully.`);
        setAssignModalOpen(false);
        fetchData();
      }
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      const detailedMsg = Array.isArray(serverErrors) && serverErrors.length > 0
        ? serverErrors.join(', ')
        : (err.response?.data?.message || 'Failed to assign order.');
      setErrorMsg(detailedMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Delivery Fleet Management</h1>
          <p className="text-xs text-slate-500 mt-1">Manage delivery personnel accounts, vehicle assignments, and order dispatches</p>
        </div>

        <Button
          onClick={() => {
            setErrorMsg('');
            setAgentModalOpen(true);
          }}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Add Delivery Agent
        </Button>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {/* Fleet Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading delivery fleet..." />
        ) : personnel.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No delivery personnel registered yet. Click above to create delivery staff accounts.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-4">Delivery Agent</th>
                  <th className="p-4">Contact</th>
                  <th className="p-4">Vehicle Details</th>
                  <th className="p-4">Fleet Status</th>
                  <th className="p-4">Account</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {personnel.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                          <Bike className="w-4 h-4" />
                        </div>
                        <div>
                        <span className="font-bold text-slate-900 block">{getAgentName(p)}</span>
                          <span className="text-[10px] text-slate-400">ROLE: DELIVERY_PERSON</span>
                        </div>
                      </div>
                    </td>

                    <td className="p-4 text-slate-600">
                      <p className="font-semibold">{p.phone}</p>
                      <p className="text-[11px] text-slate-400">{p.email}</p>
                    </td>

                    <td className="p-4 text-slate-700">
                      <span className="font-semibold block">{p.vehicleType || 'Motorcycle'}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{p.vehicleNumber || 'Unregistered'}</span>
                    </td>

                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        p.deliveryStatus === 'ON_DELIVERY' ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {p.deliveryStatus || 'IDLE'}
                      </span>
                    </td>

                    <td className="p-4">
                      <Badge color={p.isActive ? 'emerald' : 'slate'} size="xs">
                        {p.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                    </td>

                    <td className="p-4 text-right space-x-2">
                      {p.isActive && dispatchOrders.length > 0 && (
                        <Button
                          onClick={() => handleOpenAssign(p)}
                          variant="primary"
                          size="sm"
                          icon={Package}
                        >
                          Assign Order
                        </Button>
                      )}

                      <button
                        onClick={() => handleToggleStatus(getEntityId(p))}
                        className={`p-1.5 rounded-md ${
                          p.isActive ? 'text-emerald-600 hover:text-rose-600' : 'text-slate-400 hover:text-emerald-600'
                        }`}
                        title={p.isActive ? 'Deactivate Account' : 'Activate Account'}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Delivery Agent Modal */}
      <Modal
        isOpen={agentModalOpen}
        onClose={() => setAgentModalOpen(false)}
        title="Add Delivery Agent Account"
      >
        <form onSubmit={handleCreateAgent} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Agent Full Name *</label>
            <input
              type="text"
              required
              value={agentForm.name}
              onChange={(e) => setAgentForm({ ...agentForm, name: e.target.value })}
              placeholder="e.g. Suresh Kumar"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={agentForm.email}
                onChange={(e) => setAgentForm({ ...agentForm, email: e.target.value })}
                placeholder="suresh@example.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
              <input
                type="tel"
                required
                value={agentForm.phone}
                onChange={(e) => setAgentForm({ ...agentForm, phone: e.target.value })}
                placeholder="+91 98765 00003"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Vehicle Type</label>
              <input
                type="text"
                value={agentForm.vehicleType}
                onChange={(e) => setAgentForm({ ...agentForm, vehicleType: e.target.value })}
                placeholder="e.g. Motorcycle, Scooter, Electric Bike"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Vehicle Number</label>
              <input
                type="text"
                value={agentForm.vehicleNumber}
                onChange={(e) => setAgentForm({ ...agentForm, vehicleNumber: e.target.value.toUpperCase() })}
                placeholder="KA-01-AB-1234"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 uppercase font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Login Password * (Min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={agentForm.password}
              onChange={(e) => setAgentForm({ ...agentForm, password: e.target.value })}
              placeholder="••••••••"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button onClick={() => setAgentModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Create Agent Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Order Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={`Assign Dispatch Order to ${getAgentName(selectedAgent)}`}
      >
        <form onSubmit={handleAssignOrder} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Select Order for Delivery Assignment *</label>
            {dispatchOrders.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs">
                No unassigned orders are currently available. Orders must be confirmed, preparing, or ready for dispatch.
              </div>
            ) : (
              <select
                required
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
              >
                {dispatchOrders.map((ord) => {
                  const orderId = getEntityId(ord);
                  return (
                  <option key={orderId} value={orderId}>
                    #{ord.orderNumber} — To: {ord.shippingAddress?.recipientName} ({ord.shippingAddress?.city}) • ₹{(ord.totalMinor / 100).toFixed(2)}
                  </option>
                  );
                })}
              </select>
            )}
          </div>

          <p className="text-slate-500 text-[11px]">
            Assigning will update the order to <strong>ASSIGNED</strong> and notify the delivery agent in real-time.
          </p>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button onClick={() => setAssignModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submitting}
              disabled={submitting || !selectedOrderId || dispatchOrders.length === 0}
            >
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
