
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto) {

    const email = loginDto.email.trim().toLowerCase();

    // Find customer by email
    const user = await this.prisma.user.findUnique({
      where: {
        email,
      },
    });

    // Verify customer exists
    if (!user) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    // Compare submitted password with stored hash
    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    // Generate JWT token
    const payload = {
      sub: user.id,
      email: user.email,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      message: 'Login successful',
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 900,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }
}
