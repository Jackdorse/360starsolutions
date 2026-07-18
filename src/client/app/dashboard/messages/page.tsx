"use client";

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useToast } from '@/components/ui/ToastProvider';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Inbox, Send, File, Star, Plus, X, Search, Paperclip, Reply, ArrowRight, CornerUpLeft, Trash, Loader2, StarOff
} from 'lucide-react';

export default function DashboardMessagesPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { toast } = useToast();

  // States
  const [currentFolder, setCurrentFolder] = useState<'inbox' | 'sent' | 'drafts' | 'starred'>('inbox');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  
  // Compose modal state
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeForm, setComposeForm] = useState({
    recipientId: '',
    subject: '',
    body: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Reply state
  const [replyBody, setReplyBody] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);

  // Fetch threads list based on current active folder
  const { data: messages, isLoading: isListLoading } = useQuery({
    queryKey: ['messages', currentFolder, search],
    queryFn: async () => {
      let endpoint = '/messages/inbox';
      if (currentFolder === 'sent') {
        endpoint = '/messages/sent';
      } else if (currentFolder === 'drafts') {
        endpoint = '/messages/drafts';
      }
      const res = await api.get(endpoint, {
        params: { folder: currentFolder, search: search || undefined },
      });
      return res.data;
    },
  });

  // Fetch single thread conversation messages
  const { data: threadMessages, isLoading: isThreadLoading } = useQuery({
    queryKey: ['thread', selectedThreadId],
    queryFn: async () => {
      const res = await api.get(`/messages/${selectedThreadId}`);
      return res.data;
    },
    enabled: !!selectedThreadId,
  });

  // Send Message Mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ payload, file }: { payload: any; file: File | null }) => {
      const formData = new FormData();
      formData.append('recipientId', payload.recipientId);
      formData.append('subject', payload.subject);
      formData.append('content', payload.body); // backend uses 'content'
      if (payload.parentMessageId) {
        formData.append('parentMessageId', payload.parentMessageId);
      }
      if (payload.isDraft) {
        formData.append('isDraft', 'true');
      }
      if (file) {
        formData.append('file', file);
      }

      await api.post('/messages', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: (_: any, variables: any) => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      if (selectedThreadId) {
        queryClient.invalidateQueries({ queryKey: ['thread', selectedThreadId] });
      }
      setIsComposeOpen(false);
      resetComposeForm();
      setReplyBody('');
      setReplyFile(null);
      toast({
        title: variables.payload.isDraft ? "Draft Saved" : "Message Dispatched",
        description: variables.payload.isDraft ? "Message saved to drafts folder." : "Your message has been sent successfully.",
        type: "success"
      });
    },
    onError: (err: any) => {
      toast({
        title: "Dispatch Error",
        description: err.response?.data?.message || 'Error processing message transmission.',
        type: "error"
      });
    },
  });

  // Star message thread mutation
  const toggleStarMutation = useMutation({
    mutationFn: async ({ messageId, star }: { messageId: string; star: boolean }) => {
      await api.patch(`/messages/${messageId}/flags`, { starred: star });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      if (selectedThreadId) {
        queryClient.invalidateQueries({ queryKey: ['thread', selectedThreadId] });
      }
    },
  });

  const resetComposeForm = () => {
    setComposeForm({ recipientId: '', subject: '', body: '' });
    setSelectedFile(null);
  };

  const handleSendCompose = (isDraft: boolean) => {
    if (!isDraft && (!composeForm.recipientId || !composeForm.subject || !composeForm.body)) {
      toast({ title: "Fields Required", description: "Please enter recipient, subject, and content.", type: "warning" });
      return;
    }
    sendMessageMutation.mutate({
      payload: { ...composeForm, isDraft },
      file: selectedFile,
    });
  };

  const handleSendReply = () => {
    if (!replyBody) return;
    sendMessageMutation.mutate({
      payload: {
        recipientId: threadMessages?.senderEmail === user?.email ? threadMessages?.recipientEmail : threadMessages?.senderEmail,
        subject: `Re: ${threadMessages?.subject}`,
        body: replyBody,
        parentMessageId: selectedThreadId,
      },
      file: replyFile,
    });
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto flex flex-col h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border-subtle pb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight">Messaging Center</h1>
          <p className="text-xs text-muted-foreground dark:text-gray-400 mt-1">Connect with account managers, referrers, and system administrators.</p>
        </div>
        <button
          onClick={() => { resetComposeForm(); setIsComposeOpen(true); }}
          className="bg-brand-primary hover:bg-brand-primary/95 text-white font-bold px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        >
          <Plus size={14} /> New Message
        </button>
      </div>

      {/* Main Panel */}
      <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
        {/* Navigation Folders */}
        <div className="w-full lg:w-48 flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible shrink-0 pb-2 lg:pb-0 select-none">
          <button
            onClick={() => { setCurrentFolder('inbox'); setSelectedThreadId(null); }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold transition-all w-full shrink-0 cursor-pointer ${
              currentFolder === 'inbox' 
                ? 'bg-brand-primary/10 text-brand-primary font-extrabold border-l-2 border-brand-primary' 
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground border-l-2 border-transparent'
            }`}
          >
            <Inbox size={14} /> Inbox
          </button>
          <button
            onClick={() => { setCurrentFolder('sent'); setSelectedThreadId(null); }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold transition-all w-full shrink-0 cursor-pointer ${
              currentFolder === 'sent' 
                ? 'bg-brand-primary/10 text-brand-primary font-extrabold border-l-2 border-brand-primary' 
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground border-l-2 border-transparent'
            }`}
          >
            <Send size={14} /> Sent
          </button>
          <button
            onClick={() => { setCurrentFolder('drafts'); setSelectedThreadId(null); }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold transition-all w-full shrink-0 cursor-pointer ${
              currentFolder === 'drafts' 
                ? 'bg-brand-primary/10 text-brand-primary font-extrabold border-l-2 border-brand-primary' 
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground border-l-2 border-transparent'
            }`}
          >
            <File size={14} /> Drafts
          </button>
          <button
            onClick={() => { setCurrentFolder('starred'); setSelectedThreadId(null); }}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold transition-all w-full shrink-0 cursor-pointer ${
              currentFolder === 'starred' 
                ? 'bg-brand-primary/10 text-brand-primary font-extrabold border-l-2 border-brand-primary' 
                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground border-l-2 border-transparent'
            }`}
          >
            <Star size={14} /> Starred
          </button>
        </div>

        {/* Dual pane card */}
        <div className="flex-1 flex flex-col md:flex-row bg-white dark:bg-card rounded-3xl border border-border-subtle shadow-sm overflow-hidden h-full">
          {/* Threads List Pane */}
          <div className="w-full md:w-80 border-r border-border-subtle flex flex-col h-full shrink-0">
            <div className="p-4 border-b border-border-subtle relative bg-muted/5">
              <Search className="absolute left-7 top-6.5 text-muted-foreground w-3.5 h-3.5" />
              <input
                type="text"
                placeholder="Search threads..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-border-subtle rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/40"
              />
            </div>
            
            <div className="flex-1 overflow-y-auto divide-y divide-border-subtle custom-scrollbar">
              {isListLoading ? (
                <div className="flex flex-col gap-4 p-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="space-y-2 animate-pulse">
                      <div className="h-3 bg-muted rounded w-1/3"></div>
                      <div className="h-2.5 bg-muted rounded w-2/3"></div>
                      <div className="h-2 bg-muted rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : messages?.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground select-none">
                  <Inbox className="w-8 h-8 mx-auto mb-2 opacity-30 text-brand-primary" />
                  <p className="text-xs font-bold">No Messages</p>
                  <p className="text-[10px] text-muted-foreground/75 mt-0.5">Empty folder directory.</p>
                </div>
              ) : (
                messages?.map((m: any) => {
                  const isUnread = !m.isRead && m.recipientEmail === user?.email;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setSelectedThreadId(m.parentMessageId || m.id)}
                      className={`p-4 cursor-pointer hover:bg-muted/15 transition-all space-y-1 border-l-2 ${
                        selectedThreadId === (m.parentMessageId || m.id) 
                          ? 'bg-muted/25 dark:bg-secondary/35 border-brand-primary' 
                          : 'border-transparent'
                      } ${isUnread ? 'bg-brand-primary/5' : ''}`}
                    >
                      <div className="flex justify-between items-center text-[9px] text-muted-foreground font-bold tracking-wide">
                        <span className="truncate max-w-[120px]">
                          {m.senderEmail === user?.email ? `To: ${m.recipientEmail}` : `From: ${m.senderEmail}`}
                        </span>
                        <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className={`text-xs ${isUnread ? 'font-extrabold text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'} line-clamp-1`}>
                        {m.subject}
                      </div>
                      <div className="text-[10px] text-muted-foreground/90 line-clamp-1 leading-normal">
                        {m.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Thread Details Pane */}
          <div className="flex-1 flex flex-col h-full overflow-hidden min-h-[300px] bg-muted/5">
            {selectedThreadId ? (
              isThreadLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <Loader2 className="animate-spin text-brand-primary w-6 h-6" />
                  <p className="text-xs font-semibold">Loading conversation feed...</p>
                </div>
              ) : (
                <div className="flex flex-col h-full overflow-hidden">
                  {/* Active Thread Title Header */}
                  <div className="p-4 border-b border-border-subtle flex justify-between items-center bg-white dark:bg-card">
                    <div>
                      <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Conversation</h4>
                      <h3 className="text-xs font-extrabold text-gray-900 dark:text-white mt-1 leading-tight">{threadMessages?.[0]?.subject}</h3>
                    </div>
                    <div>
                      <button
                        onClick={() => toggleStarMutation.mutate({ messageId: selectedThreadId, star: !threadMessages?.[0]?.isStarred })}
                        className="p-2 hover:bg-muted dark:hover:bg-secondary rounded-xl text-muted-foreground hover:text-amber-500 transition-colors cursor-pointer"
                        title="Star / Unstar"
                      >
                        {threadMessages?.[0]?.isStarred ? <Star className="fill-amber-400 text-amber-500" size={15} /> : <StarOff size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Message Bubble Flow */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {threadMessages?.map((msg: any) => {
                      const isOwn = msg.senderEmail === user?.email;
                      return (
                        <div key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} space-y-1`}>
                          <div className="text-[8px] text-muted-foreground font-extrabold px-1 tracking-wide uppercase select-none">
                            {isOwn ? 'You' : msg.senderEmail} • {new Date(msg.createdAt).toLocaleString()}
                          </div>
                          <div className={`p-3.5 rounded-2xl max-w-md text-xs leading-relaxed border ${
                            isOwn 
                              ? 'bg-brand-primary/10 border-brand-primary/20 text-emerald-950 dark:text-emerald-300 rounded-tr-none' 
                              : 'bg-white dark:bg-card border-border-subtle text-gray-800 dark:text-gray-200 rounded-tl-none'
                          }`}>
                            {msg.body}

                            {/* Attachments */}
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-3.5 pt-2 border-t border-border-subtle space-y-1.5">
                                {msg.attachments.map((att: any) => (
                                  <a
                                    key={att.id}
                                    href={`http://localhost:3002${att.filePath}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1.5 text-[9px] font-extrabold text-brand-primary underline hover:no-underline select-none"
                                  >
                                    <Paperclip size={10} /> {att.fileName}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Message Reply Composer */}
                  {currentFolder !== 'drafts' && (
                    <div className="p-4 border-t border-border-subtle bg-white dark:bg-card flex flex-col gap-3 shrink-0">
                      <div className="flex gap-2.5 items-end">
                        <textarea
                          placeholder="Type reply message content..."
                          value={replyBody}
                          onChange={e => setReplyBody(e.target.value)}
                          rows={2}
                          className="flex-1 p-3 border border-border-subtle rounded-2xl text-xs bg-muted/20 focus:bg-white dark:focus:bg-card focus:outline-none focus:ring-1 focus:ring-brand-primary font-sans text-gray-800 dark:text-white"
                        />
                        <button
                          onClick={handleSendReply}
                          disabled={sendMessageMutation.isPending}
                          className="bg-brand-primary hover:bg-brand-primary/95 text-white p-3.5 rounded-2xl transition-all shadow-md shrink-0 cursor-pointer"
                        >
                          <CornerUpLeft size={15} />
                        </button>
                      </div>
                      <div className="flex justify-between items-center text-[10px] select-none">
                        <label className="flex items-center gap-1 font-bold text-muted-foreground hover:text-brand-primary cursor-pointer transition-all">
                          <Paperclip size={11} /> Attachment File
                          <input type="file" onChange={e => setReplyFile(e.target.files?.[0] || null)} className="hidden" />
                        </label>
                        {replyFile && <span className="font-mono text-muted-foreground bg-muted dark:bg-secondary px-2.5 py-0.5 rounded-md border border-border-subtle">{replyFile.name}</span>}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground select-none">
                <Inbox className="w-12 h-12 opacity-35 mb-2 text-brand-primary" />
                <p className="text-xs font-bold">Select Conversation</p>
                <p className="text-[10px] text-muted-foreground/75 mt-0.5">Click a thread from the left pane to view correspondence.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compose Message Drawer Dialog */}
      <AnimatePresence>
        {isComposeOpen && (
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }} 
              className="bg-white dark:bg-card rounded-3xl max-w-lg w-full shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] border border-border-subtle"
            >
              <div className="p-6 border-b border-border-subtle flex justify-between items-center bg-muted/10">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">Compose Message</h3>
                  <p className="text-[10px] text-muted-foreground">Send correspondence across nodes</p>
                </div>
                <button onClick={() => setIsComposeOpen(false)} className="p-1 hover:bg-muted dark:hover:bg-secondary rounded-lg text-muted-foreground transition-all cursor-pointer"><X size={16} /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Recipient Email or ID *</label>
                  <input
                    type="text"
                    required
                    value={composeForm.recipientId}
                    onChange={e => setComposeForm({...composeForm, recipientId: e.target.value})}
                    className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35"
                    placeholder="manager@example.com or USR000001"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Subject Title *</label>
                  <input
                    type="text"
                    required
                    value={composeForm.subject}
                    onChange={e => setComposeForm({...composeForm, subject: e.target.value})}
                    className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35"
                    placeholder="Inquiry regarding cycle ROI yields"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Message Body *</label>
                  <textarea
                    required
                    value={composeForm.body}
                    onChange={e => setComposeForm({...composeForm, body: e.target.value})}
                    rows={5}
                    className="w-full px-4 py-2.5 border border-border-subtle rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary dark:bg-secondary/35 font-sans"
                    placeholder="Provide details..."
                  />
                </div>
                <div className="space-y-1.5 select-none">
                  <label className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground hover:text-brand-primary cursor-pointer transition-all">
                    <Paperclip size={13} /> Add Attachment File
                    <input type="file" onChange={e => setSelectedFile(e.target.files?.[0] || null)} className="hidden" />
                  </label>
                  {selectedFile && <span className="text-[9px] font-mono text-muted-foreground bg-muted dark:bg-secondary px-2.5 py-0.5 rounded border border-border-subtle mt-2 inline-block">{selectedFile.name}</span>}
                </div>
              </div>

              <div className="p-4 border-t border-border-subtle bg-muted/10 flex justify-between select-none">
                <button
                  onClick={() => handleSendCompose(true)}
                  disabled={sendMessageMutation.isPending}
                  className="px-4 py-2.5 border border-border-subtle rounded-xl hover:bg-muted dark:hover:bg-secondary text-xs font-bold text-gray-600 dark:text-gray-300 cursor-pointer"
                >
                  Save Draft
                </button>
                <div className="flex gap-2">
                  <button onClick={() => setIsComposeOpen(false)} className="px-4 py-2.5 border border-border-subtle rounded-xl hover:bg-muted text-xs font-bold text-gray-500 cursor-pointer">Cancel</button>
                  <button 
                    onClick={() => handleSendCompose(false)} 
                    disabled={sendMessageMutation.isPending}
                    className="px-5 py-2.5 bg-brand-primary hover:bg-brand-primary/95 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer uppercase tracking-wider"
                  >
                    {sendMessageMutation.isPending ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
