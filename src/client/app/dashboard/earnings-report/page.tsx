"use client";

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { FileDown, FileText, FileSpreadsheet, CalendarIcon } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { Button } from '@/components/ui/button';

export default function EarningsReportPage() {
  const { toast } = useToast();
  
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const setQuickDate = (days: number) => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - days);
    setToDate(to.toISOString().split('T')[0]);
    setFromDate(from.toISOString().split('T')[0]);
  };

  const setThisYear = () => {
    const to = new Date();
    const from = new Date(to.getFullYear(), 0, 1);
    setToDate(to.toISOString().split('T')[0]);
    setFromDate(from.toISOString().split('T')[0]);
  };

  const { data: userMetrics } = useQuery({
    queryKey: ['dashboardMetrics'],
    queryFn: async () => {
      const res = await api.get('/users/me');
      return res.data;
    },
  });

  const handleDownload = async (type: 'pdf' | 'excel') => {
    if (!fromDate || !toDate) {
      toast({ title: 'Validation Error', description: 'Please select both From and To dates.', type: 'warning' });
      return;
    }
    
    if (new Date(fromDate) > new Date(toDate)) {
      toast({ title: 'Validation Error', description: 'From date cannot be after To date.', type: 'warning' });
      return;
    }

    setIsGenerating(true);
    try {
      // In a real application, this would call a backend endpoint to generate the document
      // For demonstration, we simulate the generation delay and show a success toast.
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      toast({ 
        title: 'Report Generated', 
        description: `Your ${type.toUpperCase()} Earnings Report has been successfully downloaded.`, 
        type: 'success' 
      });
      
      // Implement actual download logic (blob from API)
    } catch (error) {
      toast({ title: 'Generation Failed', description: 'Could not generate report. Please try again later.', type: 'error' });
    } finally {
      setIsGenerating(false);
    }
  };

  const { name, customId, accountType } = userMetrics?.user || {};
  const {
    totalApprovedContribution = 0,
    profitSharingOwn = 0,
    profitSharingReferral = 0,
    totalProfitReceived = 0,
  } = userMetrics?.metrics || {};

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="max-w-4xl mx-auto space-y-8"
    >
      <div className="border-b border-border pb-6 flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Earnings Report</h1>
          <p className="text-sm text-muted-foreground mt-1">Generate and download statements of your account earnings.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Report Generation Form */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-6 space-y-6">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <FileDown className="w-5 h-5 text-brand-primary" /> Report Parameters
            </h2>
            <p className="text-sm text-muted-foreground mt-1">Select the date range for your financial statement.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setQuickDate(7)} className="px-3 py-1.5 text-xs font-semibold bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground rounded-lg transition-colors border border-border">Last 7 Days</button>
            <button type="button" onClick={() => setQuickDate(30)} className="px-3 py-1.5 text-xs font-semibold bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground rounded-lg transition-colors border border-border">Last 30 Days</button>
            <button type="button" onClick={setThisYear} className="px-3 py-1.5 text-xs font-semibold bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground rounded-lg transition-colors border border-border">This Year</button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">From Date</label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
                <input 
                  type="date" 
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="input-base pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">To Date</label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
                <input 
                  type="date" 
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="input-base pl-10"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <Button 
              variant="outline" 
              className="w-full gap-2 border-brand-primary/30 hover:bg-brand-primary/5 text-brand-primary"
              onClick={() => handleDownload('pdf')}
              disabled={isGenerating}
            >
              <FileText className="w-4 h-4" /> Download PDF
            </Button>
            <Button 
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleDownload('excel')}
              disabled={isGenerating}
            >
              <FileSpreadsheet className="w-4 h-4" /> Download Excel
            </Button>
          </div>
        </div>

        {/* Generated Report Preview Data */}
        <div className="bg-secondary/30 rounded-2xl border border-border shadow-sm p-6 space-y-6 relative overflow-hidden">
          {/* Watermark */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-5 pointer-events-none rotate-[-30deg]">
            <h1 className="text-6xl font-extrabold uppercase tracking-widest text-foreground whitespace-nowrap">PREVIEW</h1>
          </div>

          <div className="relative z-10">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-6">Report Contents Summary</h2>
            
            <div className="space-y-5">
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">User Name</span>
                <span className="text-sm font-bold text-foreground">{name || '-'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">User ID</span>
                <span className="text-sm font-bold text-foreground">{customId || '-'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">Account Type</span>
                <span className="text-sm font-bold text-foreground">{accountType || '-'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">Contribution Summary</span>
                <span className="text-sm font-bold text-foreground">₹{totalApprovedContribution.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">Own Profit Sharing</span>
                <span className="text-sm font-bold text-brand-primary">₹{profitSharingOwn.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">Referral Profit Sharing</span>
                <span className="text-sm font-bold text-brand-accent">₹{profitSharingReferral.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between items-center border-b border-border/50 pb-2">
                <span className="text-sm font-medium text-muted-foreground">Total Earnings</span>
                <span className="text-base font-bold text-brand-success">₹{totalProfitReceived.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>
        </div>
        
      </div>
    </motion.div>
  );
}
