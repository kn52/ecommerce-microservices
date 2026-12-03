
import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // CREATE ORDER
  @Post()
  create(
    @Req() request: { user: { sub: number } },
    @Body() dto: CreateOrderDto,
  ) {
    return this.ordersService.create(request.user.sub, dto);
  }

  // GET ALL ORDERS
  @Get()
  findAll(@Req() request: { user: { sub: number } }) {
    return this.ordersService.findAll(request.user.sub);
  }

  // GET ORDER BY ID
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: { sub: number } },
  ) {
    return this.ordersService.findOne(id, request.user.sub);
  }

  // UPDATE ORDER
  @Put(':id')
  update(
    @Req() request: { user: { sub: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderDto,
  ) {
    return this.ordersService.update(
      request.user.sub,
      id,
      dto,
    );
  }

  // DELETE ORDER
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: { sub: number } },
  ) {
    return this.ordersService.remove(id, request.user.sub);
  }

  // CANCEL ORDER
  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: { sub: number } },
  ) {
    return this.ordersService.cancel(request.user.sub, id);
  }

  // CANCEL ORDER
  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto.status);
  }
}
