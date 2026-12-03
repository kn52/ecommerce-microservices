
import {
  Body,
  Controller,
  Post,
  Get,
  Req,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
    constructor(private readonly paymentsService: PaymentsService) {}

    @Post()
    create(
        @Req() request: {
        user: { sub: number };
        headers: { authorization: string };
        },
        @Body() dto: CreatePaymentDto,
    ) {
        const token = request.headers.authorization.substring(7);

        return this.paymentsService.create(
        request.user.sub,
        token,
        dto,
        );
    }

    @Get()
    findAll(@Req() request: { user: { sub: number } }) {
        return this.paymentsService.findAll(request.user.sub);
    }

    @Get(':id')
        findOne(
        @Req() request: { user: { sub: number } },
        @Param('id', ParseIntPipe) id: number,
        ) {
        return this.paymentsService.findOne(request.user.sub, id);
    }
}
