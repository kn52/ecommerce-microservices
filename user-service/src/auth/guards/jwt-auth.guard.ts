
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';

interface JwtPayload {
  sub: number;
  email: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {

  constructor(
    private readonly jwtService: JwtService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {

    const request = context.switchToHttp().getRequest();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Authentication token is required',
      );
    }

    const token = authorization.substring(7);

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(
        token,
      );

      request.user = payload;

      return true;

    } catch {
      throw new UnauthorizedException(
        'Invalid or expired token',
      );
    }
  }
}
