import { Controller, Get, Param, Patch, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { InvestorsService } from '@server/engines/investors/investors.service';
import { JwtAuthGuard } from '@server/auth/jwt-auth.guard';
import { RolesGuard, Roles } from '@server/auth/roles.guard';

@Controller('investors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InvestorsController {
  constructor(private readonly investorsService: InvestorsService) {}

  private checkAccess(req: any, targetUserId: string) {
    const isSelf = targetUserId === req.user.id;
    const isAdmin = req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN';
    if (!isSelf && !isAdmin) {
      throw new ForbiddenException('You do not have permission to access this resource.');
    }
  }

  @Patch('contributions/:id/approve')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async approveContribution(@Param('id') id: string) {
    return this.investorsService.approveContribution(id);
  }

  @Patch('contributions/:id/reject')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async rejectContribution(@Param('id') id: string) {
    return this.investorsService.rejectContribution(id);
  }

  @Get(':userId/profile')
  async getProfile(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getInvestorProfile(targetId);
  }

  @Get(':userId/tree')
  async getInvestorTree(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getInvestorTree(targetId);
  }

  @Get(':userId/business-volume')
  async getBusinessVolume(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getBusinessVolume(targetId);
  }

  @Get(':userId/level-eligibility')
  async getLevelEligibility(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getLevelEligibility(targetId);
  }

  @Get(':userId/referral-volume')
  async getReferralVolume(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getReferralVolume(targetId);
  }

  @Get(':userId/investor-profit-summary')
  async getInvestorProfitSummary(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getInvestorProfitSummary(targetId);
  }

  @Get(':userId/referral-profit-summary')
  async getReferralProfitSummary(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getReferralProfitSummary(targetId);
  }

  @Get(':userId/level-wise-profit-sharing')
  async getLevelWiseProfitSharing(@Param('userId') userId: string, @Request() req: any) {
    const targetId = userId === 'me' ? req.user.id : userId;
    this.checkAccess(req, targetId);
    return this.investorsService.getLevelWiseProfitSharing(targetId);
  }
}
