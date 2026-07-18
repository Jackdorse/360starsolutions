"use client";

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import { motion } from 'framer-motion';
import { BarChart3, Users, DollarSign, Wallet, FileDown, Database, Loader2 } from 'lucide-react';

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'users' | 'investments' | 'profits' | 'commissions'>('users');

  // Dashboard Summary Metrics
  const { data: metrics, isLoading: loadingMetrics } = useQuery({
    queryKey: ['adminDashboardMetrics'],
    queryFn: async () => {
      const res = await api.get('/admin/reports/dashboard');
      return res.data;
    }
  });

  // Active Tab Data Queries
  const { data: reportData, isLoading: loadingReport } = useQuery({
    queryKey: ['adminReport', activeTab],
    queryFn: async () => {
      const res = await api.get(`/admin/reports/${activeTab}`);
      return res.data;
    }
  });

  const handleExport = async (type: string) => {
    try {
      const res = await api.get('/admin/reports/export', {
        params: { type },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast({ title: "CSV Report Generated", description: `Successfully exported the latest ${type} ledger database.`, type: "success" });
    } catch (err) {
      toast({ title: "Export Failed", description: "Error generating or downloading the CSV ledger.", type: "error" });
    }
  };

  if (loadingMetrics) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
        <p className="text-sm font-semibold">Retrieving system diagnostics...</p>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }} 
      animate={{ opacity: 1, y: 0 }} 
      className="space-y-8 max-w-7xl mx-auto"
    >
      {/* Title */}
      <div className="border-b border-border pb-6">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Enterprise Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">High-level financial diagnostics and audit reporting logs</p>
      </div>

      {/* Metrics Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-card p-6 rounded-2xl border border-border flex items-center justify-between shadow-sm hover:shadow-elevated transition-shadow">
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Users</h3>
            <p className="text-3xl font-bold text-foreground mt-1">{metrics?.totalUsers || 0}</p>
          </div>
          <div className="p-3 bg-brand-info/10 rounded-xl text-brand-info">
            <Users size={24} />
          </div>
        </div>

        <div className="bg-card p-6 rounded-2xl border border-border flex items-center justify-between shadow-sm hover:shadow-elevated transition-shadow">
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active Capital</h3>
            <p className="text-3xl font-bold text-foreground mt-1">${metrics?.totalActiveInvestments?.toLocaleString() || '0'}</p>
          </div>
          <div className="p-3 bg-brand-primary/10 rounded-xl text-brand-primary">
            <BarChart3 size={24} />
          </div>
        </div>

        <div className="bg-card p-6 rounded-2xl border border-border flex items-center justify-between shadow-sm hover:shadow-elevated transition-shadow">
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Released Funds</h3>
            <p className="text-3xl font-bold text-foreground mt-1">${metrics?.totalReleasedFunds?.toLocaleString() || '0'}</p>
          </div>
          <div className="p-3 bg-brand-accent/10 rounded-xl text-brand-accent">
            <DollarSign size={24} />
          </div>
        </div>

        <div className="bg-card p-6 rounded-2xl border border-border flex items-center justify-between shadow-sm hover:shadow-elevated transition-shadow">
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Liabilities</h3>
            <p className="text-3xl font-bold text-foreground mt-1">${metrics?.totalPendingFunds?.toLocaleString() || '0'}</p>
          </div>
          <div className="p-3 bg-brand-warning/10 rounded-xl text-brand-warning">
            <Wallet size={24} />
          </div>
        </div>
      </div>

      {/* Profits summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-brand-primary/5 border border-brand-primary/20 p-6 rounded-2xl flex flex-col justify-between shadow-sm">
          <div>
            <h3 className="text-brand-primary font-bold text-base">Total System Profits</h3>
            <p className="text-4xl font-bold text-brand-primary mt-2">${metrics?.totalSystemProfits?.toLocaleString() || '0'}</p>
          </div>
          <p className="text-sm text-brand-primary/80 mt-4 font-medium">Calculated proration profits generated from active placements.</p>
        </div>
        
        <div className="bg-brand-success/5 border border-brand-success/20 p-6 rounded-2xl flex flex-col justify-between shadow-sm">
          <div>
            <h3 className="text-brand-success font-bold text-base">Total Commissions Dispatched</h3>
            <p className="text-4xl font-bold text-brand-success mt-2">${metrics?.totalSystemCommissions?.toLocaleString() || '0'}</p>
          </div>
          <p className="text-sm text-brand-success/80 mt-4 font-medium">Commissions generated across the 7-level referral hierarchy.</p>
        </div>
      </div>

      {/* Reports Section */}
      <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
        {/* Tab Buttons & Actions */}
        <div className="p-4 border-b border-border bg-secondary/30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 select-none">
          <div className="flex bg-secondary p-1 rounded-xl border border-border w-full sm:w-auto">
            {(['users', 'investments', 'profits', 'commissions'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg font-semibold text-sm capitalize transition-all cursor-pointer ${
                  activeTab === tab
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <button
            onClick={() => handleExport(activeTab)}
            className="border border-border bg-card hover:bg-secondary font-semibold text-sm px-4 py-2 rounded-lg transition-all flex items-center gap-2 cursor-pointer shadow-sm text-foreground"
          >
            <FileDown size={16} /> Export CSV
          </button>
        </div>

        {/* Tab Table Content */}
        <div className="p-1">
          {loadingReport ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
              <p className="text-sm font-medium">Retrieving report ledger...</p>
            </div>
          ) : !reportData || reportData.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Database className="w-8 h-8 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-semibold">No Records Found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {activeTab === 'users' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-secondary/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="px-6 py-4">User</th>
                      <th className="px-6 py-4">Role</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Active Placements</th>
                      <th className="px-6 py-4">Active Capital</th>
                      <th className="px-6 py-4">Total Referrals</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm text-foreground font-medium">
                    {reportData.map((r: any) => (
                      <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-foreground">{r.name || 'N/A'}</div>
                          <div className="text-xs text-muted-foreground font-mono mt-1">{r.email}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                            r.role === 'SUPER_ADMIN' 
                              ? 'bg-brand-accent/10 text-brand-accent border-brand-accent/20' 
                              : r.role === 'ADMIN'
                              ? 'bg-brand-info/10 text-brand-info border-brand-info/20'
                              : 'bg-secondary text-muted-foreground border-border'
                          }`}>
                            {r.role}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold uppercase border ${
                            r.status === 'ACTIVE' || r.status === 'RESTORED'
                              ? 'bg-brand-success/10 text-brand-success border-brand-success/20' 
                              : 'bg-brand-warning/10 text-brand-warning border-brand-warning/20'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">{r.activeInvestmentsCount}</td>
                        <td className="px-6 py-4 font-semibold">${r.activeInvestmentsVolume.toFixed(2)}</td>
                        <td className="px-6 py-4">{r.referralsCount} users</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'investments' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-secondary/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="px-6 py-4">Investment ID</th>
                      <th className="px-6 py-4">User Email</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4">Daily Rate</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Start Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm text-foreground font-medium">
                    {reportData.map((r: any) => (
                      <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{r.id}</td>
                        <td className="px-6 py-4">{r.userEmail}</td>
                        <td className="px-6 py-4 font-semibold">${r.amount.toFixed(2)}</td>
                        <td className="px-6 py-4 font-semibold text-brand-primary">{(r.dailyProfitRate * 100).toFixed(2)}%</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold uppercase border ${
                            r.status === 'ACTIVE' 
                              ? 'bg-brand-success/10 text-brand-success border-brand-success/20' 
                              : 'bg-brand-warning/10 text-brand-warning border-brand-warning/20'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">{new Date(r.startDate).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'profits' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-secondary/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="px-6 py-4">Ledger ID</th>
                      <th className="px-6 py-4">User Email</th>
                      <th className="px-6 py-4">Cycle Period</th>
                      <th className="px-6 py-4">Eligible Days</th>
                      <th className="px-6 py-4">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm text-foreground font-medium">
                    {reportData.map((r: any) => (
                      <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{r.id}</td>
                        <td className="px-6 py-4">{r.userEmail}</td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {new Date(r.cycleStart).toLocaleDateString()} - {new Date(r.cycleEnd).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">{r.eligibleDays} days</td>
                        <td className="px-6 py-4 font-semibold text-brand-primary">+${r.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'commissions' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-secondary/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider border-b border-border">
                    <tr>
                      <th className="px-6 py-4">Commission ID</th>
                      <th className="px-6 py-4">Recipient</th>
                      <th className="px-6 py-4">From User</th>
                      <th className="px-6 py-4">Level</th>
                      <th className="px-6 py-4">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm text-foreground font-medium">
                    {reportData.map((r: any) => (
                      <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{r.id}</td>
                        <td className="px-6 py-4">{r.recipientEmail}</td>
                        <td className="px-6 py-4">{r.sourceEmail}</td>
                        <td className="px-6 py-4">
                          <span className="bg-brand-info/10 text-brand-info border border-brand-info/20 text-xs font-semibold px-2.5 py-1 rounded-md uppercase">
                            Level {r.level}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-semibold text-brand-primary">+${r.amount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
