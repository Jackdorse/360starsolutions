"use client";

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useToast } from '@/components/ui/ToastProvider';
import { useConfirm } from '@/components/ui/ConfirmModal';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Megaphone, Plus, Edit3, Trash2, X, Check, Calendar, Clock, AlertTriangle, Loader2 
} from 'lucide-react';

export default function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { toast } = useToast();
  const { confirm } = useConfirm();

  // States
  const [isOpen, setIsOpen] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<any>(null);
  
  const [form, setForm] = useState({
    title: '',
    content: '',
    imageUrl: '',
    attachmentUrl: '',
    priority: 'MEDIUM',
    audience: 'EVERYONE',
    targetUserId: '',
    pinned: false,
    scheduledFor: '',
    expiresAt: '',
    status: 'PUBLISHED',
  });

  // Fetch announcements list
  const { data: announcements, isLoading } = useQuery({
    queryKey: ['adminAnnouncements'],
    queryFn: async () => {
      const res = await api.get('/admin/announcements');
      return res.data;
    },
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      await api.post('/admin/announcements', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminAnnouncements'] });
      setIsOpen(false);
      resetForm();
      toast({ title: "Announcement Published", description: "Your message has been created and published.", type: "success" });
    },
    onError: (err: any) => {
      toast({ title: "Operation Failed", description: err.response?.data?.message || 'Error creating announcement', type: "error" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      await api.put(`/admin/announcements/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminAnnouncements'] });
      setIsOpen(false);
      resetForm();
      toast({ title: "Announcement Updated", description: "Changes saved and updated in the system.", type: "success" });
    },
    onError: (err: any) => {
      toast({ title: "Operation Failed", description: err.response?.data?.message || 'Error updating announcement', type: "error" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/admin/announcements/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminAnnouncements'] });
      toast({ title: "Announcement Archived", description: "Selected post has been archived.", type: "success" });
    },
    onError: (err: any) => {
      toast({ title: "Operation Failed", description: err.response?.data?.message || 'Error archiving announcement', type: "error" });
    },
  });

  const resetForm = () => {
    setSelectedAnnouncement(null);
    setForm({
      title: '',
      content: '',
      imageUrl: '',
      attachmentUrl: '',
      priority: 'MEDIUM',
      audience: 'EVERYONE',
      targetUserId: '',
      pinned: false,
      scheduledFor: '',
      expiresAt: '',
      status: 'PUBLISHED',
    });
  };

  const handleEdit = (ann: any) => {
    setSelectedAnnouncement(ann);
    setForm({
      title: ann.title,
      content: ann.content,
      imageUrl: ann.imageUrl || '',
      attachmentUrl: ann.attachmentUrl || '',
      priority: ann.priority,
      audience: ann.audience,
      targetUserId: ann.targetUserId || '',
      pinned: ann.pinned,
      scheduledFor: ann.scheduledFor ? new Date(ann.scheduledFor).toISOString().substring(0, 16) : '',
      expiresAt: ann.expiresAt ? new Date(ann.expiresAt).toISOString().substring(0, 16) : '',
      status: ann.status,
    });
    setIsOpen(true);
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Archive Announcement",
      description: "Are you sure you want to archive this announcement? It will be removed from all active feeds.",
      confirmText: "Archive",
      variant: "danger"
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleSubmit = () => {
    if (!form.title || !form.content) {
      toast({ title: "Inputs Required", description: "Title and Content fields are required.", type: "warning" });
      return;
    }

    const payload: any = {
      ...form,
      scheduledFor: form.scheduledFor || null,
      expiresAt: form.expiresAt || null,
    };

    if (selectedAnnouncement) {
      updateMutation.mutate({ id: selectedAnnouncement.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }} 
      animate={{ opacity: 1, y: 0 }} 
      className="space-y-8 max-w-7xl mx-auto"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border-subtle pb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
            <Megaphone className="w-7 h-7 text-brand-primary" /> Announcement System
          </h1>
          <p className="text-xs text-muted-foreground dark:text-gray-400 mt-1">Publish and schedule targeted notifications and pin priority messages to specific user roles.</p>
        </div>
        <button
          onClick={() => { resetForm(); setIsOpen(true); }}
          className="bg-brand-primary hover:bg-brand-primary/95 text-white font-bold px-5 py-3 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        >
          <Plus size={14} /> Compose Announcement
        </button>
      </div>

      {/* Grid List Table */}
      <div className="bg-white dark:bg-card rounded-3xl border border-border-subtle shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
            <p className="text-xs font-semibold">Loading announcements...</p>
          </div>
        ) : announcements?.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Megaphone className="w-12 h-12 mx-auto mb-3 opacity-30 text-brand-primary" />
            <p className="text-xs font-bold">No Announcements Published</p>
            <p className="text-[10px] text-muted-foreground/75 mt-0.5">Click "Compose Announcement" to publish your first post.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-muted/15 border-b border-border-subtle text-muted-foreground text-[10px] font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Title / Summary</th>
                  <th className="px-6 py-4">Audience</th>
                  <th className="px-6 py-4">Priority</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Scheduled For</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-xs text-gray-700 dark:text-gray-300 font-medium">
                {announcements?.map((a: any) => (
                  <tr key={a.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 select-none">
                        {a.pinned && (
                          <span className="bg-amber-100 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 text-[8px] font-extrabold px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-900/40 uppercase tracking-wide shrink-0">
                            Pinned
                          </span>
                        )}
                        <span className="font-extrabold text-gray-900 dark:text-white">{a.title}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate max-w-xs mt-1">{a.content.replace(/<[^>]*>/g, '')}</p>
                    </td>
                    <td className="px-6 py-4 font-bold text-[10px] text-muted-foreground uppercase tracking-wider">{a.audience}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase
                        ${a.priority === 'HIGH' ? 'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border-red-100 dark:border-red-900/40' : ''}
                        ${a.priority === 'MEDIUM' ? 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-900/40' : ''}
                        ${a.priority === 'LOW' ? 'bg-gray-50 dark:bg-secondary/40 text-gray-700 dark:text-gray-300 border-border-subtle' : ''}
                      `}>
                        {a.priority}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase
                        ${a.status === 'PUBLISHED' ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40' : ''}
                        ${a.status === 'DRAFT' ? 'bg-gray-50 dark:bg-secondary/40 text-gray-700 dark:text-gray-300 border-border-subtle' : ''}
                        ${a.status === 'ARCHIVED' ? 'bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border-red-100' : ''}
                      `}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={12} /> 
                        {a.scheduledFor ? new Date(a.scheduledFor).toLocaleDateString() : 'Immediate'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-1.5 select-none">
                      <button onClick={() => handleEdit(a)} className="p-2 hover:bg-muted dark:hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-all cursor-pointer" title="Edit"><Edit3 size={14} /></button>
                      <button onClick={() => handleDelete(a.id)} className="p-2 hover:bg-red-50 hover:text-red-650 rounded-xl text-muted-foreground transition-all cursor-pointer" title="Archive"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Compose/Edit Modal Drawer Dialog */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }} 
              className="bg-white dark:bg-card rounded-3xl max-w-lg w-full shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] border border-border-subtle"
            >
              <div className="p-6 border-b border-border-subtle flex justify-between items-center bg-muted/10">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">{selectedAnnouncement ? 'Edit Announcement' : 'Compose Announcement'}</h3>
                  <p className="text-[10px] text-muted-foreground">Broadcast notifications across roles</p>
                </div>
                <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-muted dark:hover:bg-secondary rounded-lg text-muted-foreground transition-all cursor-pointer"><X size={16} /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Announcement Title *</label>
                  <input type="text" value={form.title} onChange={e => setForm({...form, title: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35" placeholder="System Maintenance / Corporate Alert" />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Message Content *</label>
                  <textarea value={form.content} onChange={e => setForm({...form, content: e.target.value})} rows={5} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35 font-sans" placeholder="Detail the bulletin update..." />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Priority Level</label>
                    <select value={form.priority} onChange={e => setForm({...form, priority: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl bg-white dark:bg-card text-xs font-bold text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand-primary cursor-pointer">
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Audience Target</label>
                    <select value={form.audience} onChange={e => setForm({...form, audience: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl bg-white dark:bg-card text-xs font-bold text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand-primary cursor-pointer">
                      <option value="EVERYONE">Everyone (All Roles)</option>
                      <option value="ADMINS">Administrators Only</option>
                      <option value="USERS">Standard Users Only</option>
                      <option value="INDIVIDUAL_USER">Specific Individual User</option>
                    </select>
                  </div>
                </div>

                {form.audience === 'INDIVIDUAL_USER' && (
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Target User ID / Email *</label>
                    <input type="text" value={form.targetUserId} onChange={e => setForm({...form, targetUserId: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl font-mono text-xs focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35" placeholder="User UUID or Email" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1"><Clock size={12} /> Schedule Publish Date</label>
                    <input type="datetime-local" value={form.scheduledFor} onChange={e => setForm({...form, scheduledFor: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none text-muted-foreground dark:bg-secondary/35" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1"><Clock size={12} /> Expire Date</label>
                    <input type="datetime-local" value={form.expiresAt} onChange={e => setForm({...form, expiresAt: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none text-muted-foreground dark:bg-secondary/35" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Cover Image URL (Optional)</label>
                    <input type="text" value={form.imageUrl} onChange={e => setForm({...form, imageUrl: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none dark:bg-secondary/35" placeholder="http://..." />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Attachment URL (Optional)</label>
                    <input type="text" value={form.attachmentUrl} onChange={e => setForm({...form, attachmentUrl: e.target.value})} className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none dark:bg-secondary/35" placeholder="http://..." />
                  </div>
                </div>

                <div className="pt-2 select-none">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={form.pinned} onChange={e => setForm({...form, pinned: e.target.checked})} className="rounded text-brand-primary focus:ring-brand-primary w-4.5 h-4.5" />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Pin to top of target user dashboard feeds</span>
                  </label>
                </div>
              </div>

              <div className="p-4 border-t border-border-subtle bg-muted/10 flex justify-end gap-3 select-none">
                <button onClick={() => setIsOpen(false)} className="px-4 py-2.5 border border-border-subtle rounded-xl hover:bg-muted text-xs font-bold text-gray-500 cursor-pointer">Cancel</button>
                <button onClick={handleSubmit} className="px-6 py-2.5 bg-brand-primary hover:bg-brand-primary/95 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer uppercase tracking-wider">
                  {selectedAnnouncement ? 'Save Changes' : 'Publish'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
