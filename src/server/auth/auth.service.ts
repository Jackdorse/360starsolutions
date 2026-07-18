import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@server/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(email: string, password: string, referralCode?: string) {
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new BadRequestException('User already exists');
    }

    const passwordHash = await argon2.hash(password);
    
    // Generate a unique referral code for the new user
    const newReferralCode = randomBytes(4).toString('hex').toUpperCase();

    // Determine parent if referral code provided
    let parentId = null;

    if (referralCode) {
      const parent = await this.prisma.user.findUnique({ where: { referralCode } });
      if (!parent) {
        throw new BadRequestException('Invalid referral code');
      }
      
      parentId = parent.id;
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        referralCode: newReferralCode,
        parentId,
      }
    });

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, email: user.email, role: user.role }
    };
  }

  async login(email: string, pass: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, pass);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, email: user.email, role: user.role }
    };
  }

  async logout(token: string) {
    try {
      const decoded = this.jwtService.decode(token) as any;
      const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      await this.prisma.jwtBlacklist.upsert({
        where: { token },
        create: { token, expiresAt },
        update: { expiresAt },
      });
      return { success: true };
    } catch (e) {
      await this.prisma.jwtBlacklist.upsert({
        where: { token },
        create: { token, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
        update: {},
      });
      return { success: true };
    }
  }
}
