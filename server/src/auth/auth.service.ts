import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { IAuthService } from './interfaces/auth.service.interface';

@Injectable()
export class AuthService implements IAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(username: string, password: string): Promise<{ login: string; role: string } | null> {
    const user = await this.prisma.user.findUnique({ where: { login: username } });

    if (user) {
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return null;
      return { login: user.login, role: user.role };
    }

    // Auto-create user on first login
    const password_hash = await bcrypt.hash(password, 10);
    const role = username === 'Nikita' ? 'nikita' : username === 'admin' ? 'admin' : 'user';
    const newUser = await this.prisma.user.create({ data: { login: username, password_hash, role } });
    return { login: newUser.login, role: newUser.role };
  }

  async login(user: { login: string; role: string }): Promise<{ access_token: string }> {
    const payload = { username: user.login, sub: user.login, role: user.role };
    return { access_token: this.jwtService.sign(payload) };
  }
}
