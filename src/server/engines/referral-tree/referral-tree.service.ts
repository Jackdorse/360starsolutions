import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@server/prisma/prisma.service';

@Injectable()
export class ReferralTreeService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Adds a user to the tree under a specific parent.
   * Ensures no cyclic references dynamically.
   */
  async assignParent(userId: string, parentId: string) {
    if (userId === parentId) {
      throw new BadRequestException('Self-referral is not allowed.');
    }

    const parent = await this.prisma.user.findUnique({
      where: { id: parentId },
      select: { id: true, parentId: true }
    });

    if (!parent) {
      throw new BadRequestException('Parent not found.');
    }

    // Check for circular dependency dynamically
    let currentParentId = parent.parentId;
    while (currentParentId) {
      if (currentParentId === userId) {
        throw new BadRequestException('Circular referral detected.');
      }
      const ancestor = await this.prisma.user.findUnique({
        where: { id: currentParentId },
        select: { parentId: true }
      });
      currentParentId = ancestor?.parentId || null;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        parentId
      }
    });

    // Sync with ReferralRelationship table to enforce single source of truth
    await this.prisma.referralRelationship.upsert({
      where: { childId: userId },
      create: {
        parentId,
        childId: userId,
        referralDate: new Date(),
        status: 'ACTIVE'
      },
      update: {
        parentId,
        status: 'ACTIVE'
      }
    });

    return updated;
  }

  /**
   * Retrieves the direct children of a user.
   */
  async getChildren(userId: string) {
    return this.prisma.user.findMany({
      where: { parentId: userId },
      select: {
        id: true,
        email: true,
        referralCode: true,
      }
    });
  }

  /**
   * Retrieves the full downline of a user up to 7 levels dynamically.
   */
  async getFullDownline(userId: string) {
    const downline: any[] = [];
    let currentLevelIds = [userId];
    let currentDepth = 1;

    while (currentLevelIds.length > 0 && currentDepth <= 7) {
      const children = await this.prisma.user.findMany({
        where: { parentId: { in: currentLevelIds } },
        orderBy: { createdAt: 'asc' }
      });
      
      if (children.length === 0) break;
      
      children.forEach(child => {
        (child as any).relativeDepth = currentDepth;
        downline.push(child);
      });

      currentLevelIds = children.map(c => c.id);
      currentDepth++;
    }

    return downline;
  }
}
