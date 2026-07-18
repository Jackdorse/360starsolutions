import { Controller, Get, Post, Put, Patch, Param, Body, Query, UseGuards, Request, HttpStatus, HttpCode, ForbiddenException, BadRequestException, Delete } from '@nestjs/common';
import { UsersService } from '@server/users/users.service';
import { JwtAuthGuard } from '@server/auth/jwt-auth.guard';
import { RolesGuard, Roles } from '@server/auth/roles.guard';
import { Role, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getProfile(@Request() req: any) {
    return this.usersService.getDashboardMetrics(req.user.id);
  }

  @Get('me/profile')
  async getProfileDetails(@Request() req: any) {
    return this.usersService.getProfileDetails(req.user.id);
  }


  @Get('me/referral-tree')
  async getReferralTree(@Request() req: any) {
    return this.usersService.getReferralTree(req.user.id);
  }

  @Get('me/profits')
  async getMeProfits(@Request() req: any, @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.usersService.getMeProfits(req.user.id, Number(page), Number(limit));
  }

  @Get('me/commissions')
  async getMeCommissions(@Request() req: any, @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.usersService.getMeCommissions(req.user.id, Number(page), Number(limit));
  }

  @Get('me/payouts')
  async getMePayouts(@Request() req: any, @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.usersService.getMePayouts(req.user.id, Number(page), Number(limit));
  }

  @Post('me/change-password')
  async changeMyPassword(@Request() req: any, @Body() body: any) {
    if (!body.currentPassword || !body.newPassword) {
      throw new BadRequestException('Both current and new passwords are required');
    }
    return this.usersService.changeMyPassword(req.user.id, body.currentPassword, body.newPassword);
  }

  @Get()
  @Roles('ADMIN', 'SUPER_ADMIN')
  async getUsers(
    @Query('search') search?: string,
    @Query('role') role?: Role,
    @Query('status') status?: UserStatus,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    return this.usersService.getUsers(search, role, status, Number(page), Number(limit));
  }

  @Post()
  @Roles('ADMIN', 'SUPER_ADMIN')
  async createUser(@Request() req: any, @Body() body: any) {
    const passwordHash = await argon2.hash(body.password || 'TemporaryPassword123!');
    return this.usersService.createUser({
      ...body,
      passwordHash,
    }, req.user.id);
  }

  @Put(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  async updateUser(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    return this.usersService.updateUser(id, body, req.user.id);
  }

  @Patch(':id/disable')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async disableUser(@Request() req: any, @Param('id') id: string) {
    return this.usersService.setStatus(id, 'DISABLED', req.user.id);
  }

  @Patch(':id/enable')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async enableUser(@Request() req: any, @Param('id') id: string) {
    // Find the user status first. If user is in AUTO_ARCHIVED, only SUPER_ADMIN can restore/enable them.
    const user = await this.usersService.getUsers(undefined, undefined, undefined, 1, 1).then(res => {
      // Direct query to prisma is cleaner since getUsers returns a paginated list
      return this.usersService.checkCircularReference(id, id).then(() => {
        // Just load user via prisma from service context
        // Let's implement it inside the controller using usersService prisma context
        return (this.usersService as any).prisma.user.findUnique({ where: { id } });
      });
    });

    if (user?.status === 'AUTO_ARCHIVED' && req.user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admin can restore archived users');
    }

    const nextStatus = user?.status === 'AUTO_ARCHIVED' ? 'RESTORED' : 'ACTIVE';
    return this.usersService.setStatus(id, nextStatus as any, req.user.id);
  }

  @Post(':id/reset-password')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    if (!body.password) {
      throw new ForbiddenException('New password is required');
    }
    return this.usersService.resetPassword(id, body.password, req.user.id);
  }

  @Delete(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async deleteUser(@Request() req: any, @Param('id') id: string) {
    return this.usersService.setStatus(id, 'DELETED', req.user.id);
  }

  @Patch(':id/block')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async blockUser(@Request() req: any, @Param('id') id: string) {
    return this.usersService.setStatus(id, 'BLOCKED', req.user.id);
  }

  @Patch(':id/unblock')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async unblockUser(@Request() req: any, @Param('id') id: string) {
    return this.usersService.setStatus(id, 'ACTIVE', req.user.id);
  }
}

