import { Module } from '@nestjs/common';
import { UsersController } from '@server/users/users.controller';
import { UsersService } from '@server/users/users.service';
import { UsersScheduler } from '@server/users/users.scheduler';
import { PrismaModule } from '@server/prisma/prisma.module';
import { ReferralTreeModule } from '@server/engines/referral-tree/referral-tree.module';
import { AuditModule } from '@server/engines/audit/audit.module';
import { BusinessConfigModule } from '@server/business-config/business-config.module';
import { MlmModule } from '@server/engines/mlm/mlm.module';
import { InvestorsModule } from '@server/engines/investors/investors.module';

@Module({
  imports: [PrismaModule, ReferralTreeModule, AuditModule, BusinessConfigModule, MlmModule, InvestorsModule],
  controllers: [UsersController],
  providers: [UsersService, UsersScheduler],
  exports: [UsersService],
})
export class UsersModule {}
