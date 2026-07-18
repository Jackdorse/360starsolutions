import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@server/prisma/prisma.service';
import { convertToCSV } from '@server/engines/report/reports-export.utility';

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  async getAdminDashboardMetrics() {
    const totalUsers = await this.prisma.user.count();
    
    const activeInvestments = await this.prisma.investment.aggregate({
      where: { status: 'ACTIVE' },
      _sum: { amount: true },
    });

    const totalProfits = await this.prisma.profitLedger.aggregate({
      _sum: { amount: true },
    });

    const totalCommissions = await this.prisma.commissionLedger.aggregate({
      _sum: { amount: true },
    });

    const releasedBatches = await this.prisma.payoutBatch.aggregate({
      where: { status: 'RELEASED' },
      _sum: { totalAmount: true },
    });

    const pendingBatches = await this.prisma.payoutBatch.aggregate({
      where: { status: { in: ['PENDING', 'REVIEWED', 'APPROVED'] } },
      _sum: { totalAmount: true },
    });

    return {
      totalUsers,
      totalActiveInvestments: Number(activeInvestments._sum.amount || 0),
      totalSystemProfits: Number(totalProfits._sum.amount || 0),
      totalSystemCommissions: Number(totalCommissions._sum.amount || 0),
      totalReleasedFunds: Number(releasedBatches._sum.totalAmount || 0),
      totalPendingFunds: Number(pendingBatches._sum.totalAmount || 0),
    };
  }

  async getUsersReport() {
    const users = await this.prisma.user.findMany({
      include: {
        investments: { where: { status: 'ACTIVE' } },
        children: true,
      },
    });

    return users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone ?? '',
      role: u.role,
      status: u.status,
      activeInvestmentsCount: u.investments.length,
      activeInvestmentsVolume: u.investments.reduce((sum, inv) => sum + Number(inv.amount), 0),
      referralsCount: u.children.length,
      createdAt: u.createdAt,
    }));
  }

  async getInvestmentsReport() {
    const investments = await this.prisma.investment.findMany({
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return investments.map(i => ({
      id: i.id,
      userEmail: i.user.email,
      userName: i.user.name,
      amount: Number(i.amount),
      dailyProfitRate: Number(i.dailyProfitRate),
      status: i.status,
      startDate: i.startDate,
      createdAt: i.createdAt,
    }));
  }

  async getProfitsReport() {
    const profits = await this.prisma.profitLedger.findMany({
      include: { user: { select: { email: true } }, investment: { select: { amount: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return profits.map(p => ({
      id: p.id,
      userEmail: p.user.email,
      investmentAmount: Number(p.investment.amount),
      cycleStart: p.cycleStart,
      cycleEnd: p.cycleEnd,
      eligibleDays: p.eligibleDays,
      amount: Number(p.amount),
      createdAt: p.createdAt,
    }));
  }

  async getCommissionsReport() {
    const commissions = await this.prisma.commissionLedger.findMany({
      include: {
        user: { select: { email: true } },
        fromInvestment: { include: { user: { select: { email: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return commissions.map(c => ({
      id: c.id,
      recipientEmail: c.user.email,
      sourceEmail: c.fromInvestment?.user?.email || 'N/A',
      investmentAmount: c.fromInvestment ? Number(c.fromInvestment.amount) : 0,
      level: c.level,
      rate: Number(c.rate),
      amount: Number(c.amount),
      status: c.status,
      createdAt: c.createdAt,
    }));
  }

  async getExportFile(type: string): Promise<{ data: string; filename: string }> {
    let reportData: any[] = [];
    const date = new Date().toISOString().split('T')[0];

    switch (type) {
      case 'users':
        reportData = await this.getUsersReport();
        break;
      case 'investments':
        reportData = await this.getInvestmentsReport();
        break;
      case 'profits':
        reportData = await this.getProfitsReport();
        break;
      case 'commissions':
        reportData = await this.getCommissionsReport();
        break;
      default:
        throw new BadRequestException('Invalid report type');
    }

    const csv = convertToCSV(reportData);
    return {
      data: csv,
      filename: `${type}_report_${date}.csv`,
    };
  }
}

