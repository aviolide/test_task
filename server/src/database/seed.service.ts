import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.seedInitialUsers();
  }

  private async seedInitialUsers(): Promise<void> {
    const count = await this.prisma.user.count();
    if (count > 0) {
      this.logger.log('Database already seeded, skipping.');
      return;
    }

    const initialUsers = [
      { login: 'roma',  password: 'roma',  role: 'user' },
      { login: 'admin', password: 'admin', role: 'admin' },
    ];

    for (const { login, password, role } of initialUsers) {
      const password_hash = await bcrypt.hash(password, 10);
      await this.prisma.user.upsert({
        where:  { login },
        create: { login, password_hash, role },
        update: {},
      });
    }

    this.logger.log('Initial users seeded successfully.');
  }
}
