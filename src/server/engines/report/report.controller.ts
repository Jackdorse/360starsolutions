import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { ReportService } from '@server/engines/report/report.service';
import { JwtAuthGuard } from '@server/auth/jwt-auth.guard';
import { RolesGuard, Roles } from '@server/auth/roles.guard';
import * as express from 'express';

@Controller('admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Get('dashboard')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getDashboardMetrics() {
    return this.reportService.getAdminDashboardMetrics();
  }

  @Get('users')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getUsersReport() {
    return this.reportService.getUsersReport();
  }

  @Get('investments')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getInvestmentsReport() {
    return this.reportService.getInvestmentsReport();
  }

  @Get('profits')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getProfitsReport() {
    return this.reportService.getProfitsReport();
  }

  @Get('commissions')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getCommissionsReport() {
    return this.reportService.getCommissionsReport();
  }

  @Get('export')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async exportReport(@Query('type') type: string, @Res() res: express.Response) {
    const file = await this.reportService.getExportFile(type);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${file.filename}`);
    return res.status(200).send(file.data);
  }
}

