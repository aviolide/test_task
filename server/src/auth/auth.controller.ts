import { Controller, Post, Body, UnauthorizedException, Inject } from '@nestjs/common';
import { AuthRequest, AuthResponse } from '@roundsquares/contract';
import { IAuthService, AUTH_SERVICE } from './interfaces/auth.service.interface';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AUTH_SERVICE) private readonly authService: IAuthService) {}

  @Post()
  async login(@Body() dto: AuthRequest): Promise<AuthResponse> {
    const user = await this.authService.validateUser(dto.username, dto.password);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    return this.authService.login(user);
  }
}
