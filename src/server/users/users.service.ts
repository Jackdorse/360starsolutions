import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@server/prisma/prisma.service';
import { ReferralTreeService } from '@server/engines/referral-tree/referral-tree.service';
import { AuditService } from '@server/engines/audit/audit.service';
import { BusinessConfigService } from '@server/business-config/business-config.service';
import { Role, UserStatus, Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { MlmService } from '@server/engines/mlm/mlm.service';
import { InvestorsService } from '@server/engines/investors/investors.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly referralTreeService: ReferralTreeService,
    private readonly auditService: AuditService,
    private readonly businessConfigService: BusinessConfigService,
    private readonly mlmService: MlmService,
    private readonly investorsService: InvestorsService,
  ) {}

  async getUsers(search?: string, role?: Role, status?: UserStatus, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where: any = {};

    if (role) where.role = role;
    if (status) {
      where.status = status;
    } else {
      where.status = { not: 'DELETED' };
    }
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { customId: { contains: search, mode: 'insensitive' } },
        { referralCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          customId: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          referralCode: true,
          parentId: true,
  
          createdAt: true,
          disabledAt: true,
          firstName: true,
          lastName: true,
          dob: true,
          addressBuilding: true,
          addressArea: true,
          addressCity: true,
          addressDistrict: true,
          addressPincode: true,
          addressState: true,
          bankAccountName: true,
          bankAccountNumber: true,
          bankName: true,
          bankBranch: true,
          bankIfsc: true,
          contributions: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      lastPage: Math.ceil(total / limit),
    };
  }

  async checkCircularReference(userId: string, proposedParentId: string): Promise<boolean> {
    if (userId === proposedParentId) return true;
    let currentId: string | null = proposedParentId;
    while (currentId) {
      const parent: { parentId: string | null } | null = await this.prisma.user.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      });
      if (!parent) break;
      if (parent.parentId === userId) return true;
      currentId = parent.parentId;
    }
    return false;
  }

  async validateUserData(data: any) {
    const errors: Record<string, string> = {};

    // Trim whitespace
    const firstName = typeof data.firstName === 'string' ? data.firstName.trim() : '';
    const lastName = typeof data.lastName === 'string' ? data.lastName.trim() : '';
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const phone = typeof data.phone === 'string' ? data.phone.replace(/[^0-9+]/g, '') : '';

    // Address combination
    const building = typeof data.addressBuilding === 'string' ? data.addressBuilding.trim() : '';
    const area = typeof data.addressArea === 'string' ? data.addressArea.trim() : '';
    const city = typeof data.addressCity === 'string' ? data.addressCity.trim() : '';
    const district = typeof data.addressDistrict === 'string' ? data.addressDistrict.trim() : '';
    const state = typeof data.addressState === 'string' ? data.addressState.trim() : '';
    const pincode = typeof data.addressPincode === 'string' ? data.addressPincode.trim() : '';
    const combinedAddress = [building, area, city, district, state, pincode].filter(Boolean).join(', ');

    // First name validation
    if (!firstName) {
      errors.firstName = 'First name is required';
    } else {
      const alphaRegex = /^[A-Za-z]+$/;
      if (!alphaRegex.test(firstName)) {
        errors.firstName = 'Only alphabets allowed';
      } else if (firstName.length < 2 || firstName.length > 50) {
        errors.firstName = 'First name must be between 2 and 50 characters';
      }
    }

    // Last name validation
    if (!lastName) {
      errors.lastName = 'Last name is required';
    } else {
      const alphaRegex = /^[A-Za-z]+$/;
      if (!alphaRegex.test(lastName)) {
        errors.lastName = 'Only alphabets allowed';
      } else if (lastName.length < 2 || lastName.length > 50) {
        errors.lastName = 'Last name must be between 2 and 50 characters';
      }
    }

    // Date of birth validation
    if (!data.dob) {
      errors.dob = 'Date of birth is required';
    } else {
      const dobDate = new Date(data.dob);
      if (isNaN(dobDate.getTime())) {
        errors.dob = 'Must be valid date format';
      } else {
        const today = new Date();
        if (dobDate > today) {
          errors.dob = 'Cannot be a future date';
        } else {
          let age = today.getFullYear() - dobDate.getFullYear();
          const m = today.getMonth() - dobDate.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
            age--;
          }
          if (age < 18) {
            errors.dob = 'User must be 18 years or older';
          }
        }
      }
    }

    // Email validation
    if (!email) {
      errors.email = 'Email address is required';
      errors.emailId = 'Email address is required';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        errors.email = 'Email format is invalid';
        errors.emailId = 'Email format is invalid';
      } else {
        const existingEmail = await this.prisma.user.findFirst({
          where: { email },
        });
        if (existingEmail) {
          errors.email = 'Email address already exists';
          errors.emailId = 'Email address already exists';
        }
      }
    }

    // Phone validation
    if (!phone) {
      errors.phone = 'Phone number is required';
      errors.phoneNumber = 'Phone number is required';
    } else {
      const digitsOnly = phone.replace('+', '');
      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        errors.phone = 'Phone number must be between 10 and 15 digits';
        errors.phoneNumber = 'Phone number must be between 10 and 15 digits';
      } else {
        const existingPhone = await this.prisma.user.findFirst({
          where: { phone },
        });
        if (existingPhone) {
          errors.phone = 'Phone number already exists';
          errors.phoneNumber = 'Phone number already exists';
        }
      }
    }

    // Address validation
    if (!combinedAddress || combinedAddress.length < 10) {
      errors.address = 'Complete address must be at least 10 characters';
    } else if (combinedAddress.length > 255) {
      errors.address = 'Complete address must not exceed 255 characters';
    }

    // Referrer validation
    if (data.referrerId) {
      const parentUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { id: data.referrerId },
            { customId: data.referrerId },
            { referralCode: data.referrerId },
            { email: data.referrerId },
          ],
        },
      });

      if (!parentUser) {
        errors.referrerId = 'Referrer not found';
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
      sanitized: {
        firstName,
        lastName,
        email,
        phone,
      },
    };
  }

  async createUser(data: any, adminId: string) {
    // Run validators
    const validation = await this.validateUserData(data);
    if (!validation.isValid) {
      throw new BadRequestException({
        success: false,
        errors: validation.errors,
      });
    }

    // Sanitize & Normalize properties
    data.firstName = validation.sanitized.firstName;
    data.lastName = validation.sanitized.lastName;
    data.email = validation.sanitized.email;
    data.phone = validation.sanitized.phone;

    // Validate IFSC Code format if present
    if (data.bankIfsc) {
      const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
      if (!ifscRegex.test(data.bankIfsc)) {
        throw new BadRequestException({
          success: false,
          errors: { bankIfsc: 'Invalid IFSC format. Expected pattern: ABCD0123456' },
        });
      }
    }

    // Fetch parent user
    let parentUser = null;
    if (data.referrerId) {
      parentUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { id: data.referrerId },
            { customId: data.referrerId },
            { referralCode: data.referrerId },
            { email: data.referrerId }
          ]
        }
      });
    }

    // Auto generate custom User ID using sequential generator
    const customId = await this.businessConfigService.generateNextUserId();
    const referralCode = randomBytes(4).toString('hex').toUpperCase();

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash,
        name: `${data.firstName || ''} ${data.lastName || ''}`.trim() || data.name || '',
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phone: data.phone,
        dob: data.dob ? new Date(data.dob) : null,
        role: data.role ?? 'USER',
        status: data.status ?? 'ACTIVE',
        customId,
        referralCode,
        addressBuilding: data.addressBuilding || '',
        addressArea: data.addressArea || '',
        addressCity: data.addressCity || '',
        addressDistrict: data.addressDistrict || '',
        addressPincode: data.addressPincode || '',
        addressState: data.addressState || '',
        bankAccountName: data.bankAccountName || '',
        bankAccountNumber: data.bankAccountNumber || '',
        bankName: data.bankName || '',
        bankBranch: data.bankBranch || '',
        bankIfsc: data.bankIfsc || '',
      },
    });

    if (parentUser) {
      await this.referralTreeService.assignParent(user.id, parentUser.id);
    }

    // Save Contribution & Investment records if contribution details are provided
    if (data.contributionAmount && Number(data.contributionAmount) > 0) {
      const validityMonths = data.validityMonths ? Number(data.validityMonths) : 12;
      const contribution = await this.prisma.contribution.create({
        data: {
          userId: user.id,
          amount: new Prisma.Decimal(data.contributionAmount),
          mode: data.contributionMode || 'Cash',
          date: data.contributionDate ? new Date(data.contributionDate) : new Date(),
          issuedAgreement: !!data.issuedAgreement,
          issuedCheque: !!data.issuedCheque,
          status: 'APPROVED',
          validityMonths,
        }
      });

      // Also create an active Investment record so they start earning
      await this.prisma.investment.create({
        data: {
          userId: user.id,
          amount: new Prisma.Decimal(data.contributionAmount),
          dailyProfitRate: new Prisma.Decimal('0.0033'),
          status: 'ACTIVE',
          startDate: data.contributionDate ? new Date(data.contributionDate) : new Date(),
          validityMonths,
        }
      });

      // Sync contribution summary and automatically classify user as Investor
      await this.investorsService.syncInvestorProfileAndSummary(user.id);

      // Process MLM thresholds
      await this.mlmService.processContributionMlm(contribution.id);
    }

    await this.auditService.logAction({
      userId: adminId,
      action: 'ADMIN_CREATE_USER',
      entityType: 'User',
      entityId: user.id,
      newValue: JSON.stringify({ email: user.email, role: user.role, customId: user.customId }),
    });

    return user;
  }

  async updateUser(id: string, updates: any, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Validate IFSC format if provided
    if (updates.bankIfsc) {
      const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
      if (!ifscRegex.test(updates.bankIfsc)) {
        throw new BadRequestException('Invalid IFSC format. Expected pattern: ABCD0123456');
      }
    }

    // Handle referral circular reference checks
    let parentUser = null;
    if (updates.referrerId !== undefined) {
      if (updates.referrerId) {
        parentUser = await this.prisma.user.findFirst({
          where: {
            OR: [
              { id: updates.referrerId },
              { customId: updates.referrerId },
              { referralCode: updates.referrerId },
              { email: updates.referrerId }
            ]
          }
        });
        if (!parentUser) {
          throw new BadRequestException('Referrer not found');
        }

        if (parentUser.id === id) {
          throw new BadRequestException('Cannot refer yourself');
        }

        const isCircular = await this.checkCircularReference(id, parentUser.id);
        if (isCircular) {
          throw new BadRequestException('Circular referral detected. This assignment is not allowed.');
        }
      }
    }

    const oldData = { ...user };
    const data: any = {};

    // Copy updates to clean data object
    const fields = [
      'email', 'name', 'phone', 'role', 'status', 'firstName', 'lastName', 'dob',
      'addressBuilding', 'addressArea', 'addressCity', 'addressDistrict', 'addressPincode', 'addressState',
      'bankAccountName', 'bankAccountNumber', 'bankName', 'bankBranch', 'bankIfsc'
    ];
    for (const f of fields) {
      if (updates[f] !== undefined) {
        if (f === 'dob') {
          if (updates[f] === '' || updates[f] === null) {
            data[f] = null;
          } else {
            const parsedDate = new Date(updates[f]);
            data[f] = isNaN(parsedDate.getTime()) ? null : parsedDate;
          }
        } else {
          data[f] = updates[f];
        }
      }
    }

    if (updates.status !== undefined) {
      if (updates.status === 'DISABLED') {
        data.disabledAt = new Date();
      } else if (updates.status === 'ACTIVE' || updates.status === 'RESTORED') {
        data.disabledAt = null;
      }
    }

    // Enforce name formatting
    if (updates.firstName !== undefined || updates.lastName !== undefined) {
      const fn = updates.firstName !== undefined ? updates.firstName : user.firstName;
      const ln = updates.lastName !== undefined ? updates.lastName : user.lastName;
      data.name = `${fn || ''} ${ln || ''}`.trim() || data.name || user.name;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
    });

    // Re-assign parent if changed
    if (updates.referrerId !== undefined) {
      if (updates.referrerId === null || updates.referrerId === '') {
        await this.prisma.user.update({
          where: { id },
          data: { parentId: null },
        });
      } else if (parentUser && parentUser.id !== user.parentId) {
        await this.referralTreeService.assignParent(id, parentUser.id);
      }
    }

    // Save contribution update if present
    if (updates.contributionAmount && Number(updates.contributionAmount) > 0) {
      const validityMonths = updates.validityMonths ? Number(updates.validityMonths) : 12;
      // Contributions are separate ledger records. We always insert a new record for contribution updates.
      const contribution = await this.prisma.contribution.create({
        data: {
          userId: id,
          amount: new Prisma.Decimal(updates.contributionAmount),
          mode: updates.contributionMode || 'Cash',
          date: updates.contributionDate ? new Date(updates.contributionDate) : new Date(),
          issuedAgreement: !!updates.issuedAgreement,
          issuedCheque: !!updates.issuedCheque,
          status: 'APPROVED',
          validityMonths,
        }
      });
      // Add corresponding active investment
      await this.prisma.investment.create({
        data: {
          userId: id,
          amount: new Prisma.Decimal(updates.contributionAmount),
          dailyProfitRate: new Prisma.Decimal('0.0033'),
          status: 'ACTIVE',
          startDate: updates.contributionDate ? new Date(updates.contributionDate) : new Date(),
          validityMonths,
        }
      });

      // Sync contribution summary and automatically classify user as Investor
      await this.investorsService.syncInvestorProfileAndSummary(id);

      // Process MLM thresholds
      await this.mlmService.processContributionMlm(contribution.id);
    }

    await this.auditService.logAction({
      userId: adminId,
      action: 'UPDATE_USER',
      entityType: 'User',
      entityId: id,
      oldValue: JSON.stringify(oldData),
      newValue: JSON.stringify(updates),
    });

    return updated;
  }

  async setStatus(id: string, status: UserStatus, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const data: any = { status };
    if (status === 'DISABLED') {
      data.disabledAt = new Date();
    } else if (status === 'ACTIVE' || status === 'RESTORED') {
      data.disabledAt = null;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data,
    });

    await this.auditService.logAction({
      userId: adminId,
      action: `SET_STATUS_${status}`,
      entityType: 'User',
      entityId: id,
      oldValue: user.status,
      newValue: status,
    });

    return updated;
  }

  async resetPassword(id: string, newPasswordText: string, adminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordHash = await argon2.hash(newPasswordText);

    await this.prisma.user.update({
      where: { id },
      data: { passwordHash },
    });

    // Create Audit Log
    await this.auditService.logAction({
      userId: adminId,
      action: 'RESET_PASSWORD',
      entityType: 'User',
      entityId: id,
      newValue: 'Password successfully reset by Admin',
    });

    // Send Notification to user
    await this.prisma.notification.create({
      data: {
        userId: id,
        title: 'Password Reset',
        message: 'Your account password has been successfully reset by an Administrator.',
        type: 'SECURITY',
        priority: 'HIGH',
      },
    });

    return { success: true };
  }

  async changeMyPassword(userId: string, currentPasswordText: string, newPasswordText: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const isValid = await argon2.verify(user.passwordHash, currentPasswordText);
    if (!isValid) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await argon2.hash(newPasswordText);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await this.prisma.notification.create({
      data: {
        userId,
        title: 'Password Changed',
        message: 'Your account password has been successfully updated.',
        type: 'SECURITY',
        priority: 'HIGH',
      },
    });

    return { success: true };
  }

  async getDashboardMetrics(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        customId: true,
        role: true,
        investorProfile: { select: { investorType: true, status: true } }
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const contributions = await this.prisma.contribution.aggregate({
      where: { userId, status: 'APPROVED' },
      _sum: { amount: true },
    });

    const profits = await this.prisma.profitLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    });

    const commissions = await this.prisma.commissionLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    });

    const totalApprovedContribution = Number(contributions._sum.amount || 0);
    const profitSharingOwn = Number(profits._sum.amount || 0);
    const profitSharingReferral = Number(commissions._sum.amount || 0);
    
    // Calculate Distribution Dates
    const today = new Date();
    let lastDistributionDate = new Date(today.getFullYear(), today.getMonth(), 1);
    let nextDistributionDate = new Date(today.getFullYear(), today.getMonth(), 16);
    
    if (today.getDate() < 16) {
      lastDistributionDate = new Date(today.getFullYear(), today.getMonth() - 1, 16);
      nextDistributionDate = new Date(today.getFullYear(), today.getMonth(), 16);
    } else {
      lastDistributionDate = new Date(today.getFullYear(), today.getMonth(), 16);
      nextDistributionDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    }

    return {
      user: {
        name: user.name || user.email,
        customId: user.customId || user.id.split('-')[0].toUpperCase(),
        accountType: totalApprovedContribution > 0 ? 'Investor' : 'Non-Investor',
      },
      metrics: {
        totalApprovedContribution,
        profitSharingOwn,
        profitSharingReferral,
        totalProfitReceived: profitSharingOwn + profitSharingReferral,
        lastDistributionDate: lastDistributionDate.toISOString(),
        nextDistributionDate: nextDistributionDate.toISOString(),
      }
    };
  }

  async getReferralTree(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        customId: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const children = await this.referralTreeService.getFullDownline(userId);

    return {
      user,
      downline: children,
    };
  }

  async getProfileDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        parent: { select: { customId: true, email: true, name: true } },
        investorProfile: true,
      }
    });

    if (!user) throw new NotFoundException('User not found');

    const contributions = await this.prisma.contribution.aggregate({
      where: { userId, status: 'APPROVED' },
      _sum: { amount: true },
    });

    const accountType = Number(contributions._sum.amount || 0) > 0 ? 'Investor' : 'Non-Investor';

    return {
      userId: user.id,
      customId: user.customId || user.id.split('-')[0].toUpperCase(),
      investorId: user.investorProfile?.id || '-',
      name: user.name || user.email,
      email: user.email,
      phone: user.phone || 'N/A',
      address: [user.addressBuilding, user.addressArea, user.addressCity, user.addressDistrict, user.addressState, user.addressPincode].filter(Boolean).join(', ') || 'N/A',
      bankDetails: {
        accountName: user.bankAccountName || 'N/A',
        accountNumber: user.bankAccountNumber || 'N/A',
        bankName: user.bankName || 'N/A',
        branch: user.bankBranch || 'N/A',
        ifsc: user.bankIfsc || 'N/A',
      },
      referrer: user.parent ? `${user.parent.name || user.parent.email} (${user.parent.customId || 'No ID'})` : 'None',
      accountType,
      status: user.status,
    };
  }

  async getMeProfits(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.profitLedger.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.profitLedger.count({ where: { userId } }),
    ]);
    return { data, total, page, lastPage: Math.ceil(total / limit) };
  }

  async getMeCommissions(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.commissionLedger.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { fromInvestment: { include: { user: { select: { email: true } } } } },
      }),
      this.prisma.commissionLedger.count({ where: { userId } }),
    ]);
    return { data, total, page, lastPage: Math.ceil(total / limit) };
  }

  async getMePayouts(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.payoutDetail.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { batch: true },
      }),
      this.prisma.payoutDetail.count({ where: { userId } }),
    ]);
    return { data, total, page, lastPage: Math.ceil(total / limit) };
  }
}

