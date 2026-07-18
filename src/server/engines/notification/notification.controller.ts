import { Controller, Get, Post, Delete, Param, UseGuards, Request } from '@nestjs/common';
import { NotificationService } from '@server/engines/notification/notification.service';
import { JwtAuthGuard } from '@server/auth/jwt-auth.guard';

@Controller('users/me/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  async getNotifications(@Request() req: any) {
    return this.notificationService.getUserNotifications(req.user.id);
  }

  @Post('read-all')
  async markAllRead(@Request() req: any) {
    await this.notificationService.markAllAsRead(req.user.id);
    return { success: true };
  }

  @Post(':id/read')
  async markRead(@Request() req: any, @Param('id') id: string) {
    await this.notificationService.markAsRead(req.user.id, id);
    return { success: true };
  }

  @Post(':id/archive')
  async archiveNotification(@Request() req: any, @Param('id') id: string) {
    await this.notificationService.archiveNotification(req.user.id, id);
    return { success: true };
  }

  @Delete(':id')
  async deleteNotification(@Request() req: any, @Param('id') id: string) {
    await this.notificationService.deleteNotification(req.user.id, id);
    return { success: true };
  }
}
