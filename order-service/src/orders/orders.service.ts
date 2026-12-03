
import {
  BadGatewayException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { firstValueFrom } from 'rxjs';

import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { AxiosError } from 'axios';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrderStatus } from '@prisma/client';
import { OrderStatusEnum } from './dto/update-order-status.dto';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async create(userId: number, dto: CreateOrderDto) {
    // 1. Get product details
    let product;

    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${process.env.PRODUCT_SERVICE_URL}/products/${dto.productId}`,
        ),
      );

      product = response.data;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        if (error.response?.status === 404) {
          throw new NotFoundException('Product not found');
        }
      }

      throw new ServiceUnavailableException(
        'Product Service is unavailable',
      );
    }

    // 2. Reserve stock in Product Service
    try {
      await firstValueFrom(
        this.httpService.post(
          `${process.env.PRODUCT_SERVICE_URL}/products/${dto.productId}/reserve`,
          { quantity: dto.quantity },
        ),
      );
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        if (error.response?.status === 409) {
          throw new ConflictException('Insufficient stock');
        }

        if (error.response?.status === 404) {
          throw new NotFoundException('Product not found');
        }
      }

      throw new ServiceUnavailableException(
        'Could not reserve product stock',
      );
    }

    // 3. Create order
    try {
      const totalAmount = new Prisma.Decimal(product.price).mul(
        dto.quantity,
      );

      return await this.prisma.order.create({
        data: {
          userId,
          productId: product.id,
          productName: product.name,
          quantity: dto.quantity,
          unitPrice: new Prisma.Decimal(product.price),
          totalAmount,
          status: 'PENDING',
        },
      });
    } catch (error) {
      // 4. If order creation fails, release reserved stock
      try {
        await firstValueFrom(
          this.httpService.post(
            `${process.env.PRODUCT_SERVICE_URL}/products/${dto.productId}/release`,
            { quantity: dto.quantity },
          ),
        );
      } catch {
        // Log this failure in production and reconcile inventory.
      }

      throw error;
    }
  }


  // GET ALL ORDERS FOR LOGGED-IN USER
  async findAll(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET ORDER BY ID
  async findOne(id: number, userId: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  // UPDATE ORDER
  async update(
    userId: number,
    id: number,
    dto: UpdateOrderDto,
  ) {
    // 1. Find customer's pending order
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        userId,
        status: 'PENDING',
      },
    });

    if (!order) {
      throw new NotFoundException('Pending order not found');
    }

    const newProductId = dto.productId ?? order.productId;
    const newQuantity = dto.quantity ?? order.quantity;

    const productChanged = newProductId !== order.productId;
    const quantityChanged = newQuantity !== order.quantity;

    // 2. Get new product details
    let product;

    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${process.env.PRODUCT_SERVICE_URL}/products/${newProductId}`,
        ),
      );

      product = response.data;
    } catch (error: unknown) {
      if (error instanceof AxiosError &&
          error.response?.status === 404) {
        throw new NotFoundException('Product not found');
      }

      throw new ServiceUnavailableException(
        'Product Service is unavailable',
      );
    }

    // 3. Calculate stock adjustment
    let reservedNewStock = false;
    let releasedOldStock = false;

    const reserveQuantity = productChanged
      ? newQuantity
      : Math.max(0, newQuantity - order.quantity);

    const releaseQuantity = productChanged
      ? order.quantity
      : Math.max(0, order.quantity - newQuantity);

    // 4. Reserve new/additional stock
    if (reserveQuantity > 0) {
      try {
        await firstValueFrom(
          this.httpService.post(
            `${process.env.PRODUCT_SERVICE_URL}/products/${newProductId}/reserve`,
            { quantity: reserveQuantity },
          ),
        );

        reservedNewStock = true;
      } catch (error: unknown) {
        if (error instanceof AxiosError &&
            error.response?.status === 409) {
          throw new ConflictException('Insufficient stock');
        }

        if (error instanceof AxiosError &&
            error.response?.status === 404) {
          throw new NotFoundException('Product not found');
        }

        throw new ServiceUnavailableException(
          'Could not reserve product stock',
        );
      }
    }

    // 5. Release old/excess stock
    if (releaseQuantity > 0) {
      try {
        await firstValueFrom(
          this.httpService.post(
            `${process.env.PRODUCT_SERVICE_URL}/products/${order.productId}/release`,
            { quantity: releaseQuantity },
          ),
        );

        releasedOldStock = true;
      } catch {
        // Compensate by returning newly reserved stock.
        if (reservedNewStock) {
          try {
            await firstValueFrom(
              this.httpService.post(
                `${process.env.PRODUCT_SERVICE_URL}/products/${newProductId}/release`,
                { quantity: reserveQuantity },
              ),
            );
          } catch {
            // Log for inventory reconciliation.
          }
        }

        throw new ServiceUnavailableException(
          'Could not release old product stock',
        );
      }
    }

    // 6. Update order in database
    try {
      const unitPrice = new Prisma.Decimal(product.price);
      const totalAmount = unitPrice.mul(newQuantity);

      return await this.prisma.order.update({
        where: { id: order.id },
        data: {
          productId: newProductId,
          productName: product.name,
          quantity: newQuantity,
          unitPrice,
          totalAmount,
        },
      });
    } catch (error) {
      // Compensate stock changes if database update fails.
      if (releasedOldStock) {
        try {
          await firstValueFrom(
            this.httpService.post(
              `${process.env.PRODUCT_SERVICE_URL}/products/${order.productId}/reserve`,
              { quantity: releaseQuantity },
            ),
          );
        } catch {
          // Log for inventory reconciliation.
        }
      }

      if (reservedNewStock) {
        try {
          await firstValueFrom(
            this.httpService.post(
              `${process.env.PRODUCT_SERVICE_URL}/products/${newProductId}/release`,
              { quantity: reserveQuantity },
            ),
          );
        } catch {
          // Log for inventory reconciliation.
        }
      }

      throw error;
    }
  }


  // DELETE ORDER
  async remove(userId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        userId,
        status: 'PENDING',
      },
    });

    if (!order) {
      throw new NotFoundException('Pending order not found');
    }

    // Release reserved stock
    try {
      await firstValueFrom(
        this.httpService.post(
          `${process.env.PRODUCT_SERVICE_URL}/products/${order.productId}/release`,
          { quantity: order.quantity },
        ),
      );
    } catch {
      throw new ServiceUnavailableException(
        'Could not release product stock',
      );
    }

    // Delete order
    return this.prisma.order.delete({
      where: { id: order.id },
    });
  }

  // CANCEL PENDING ORDER
  async cancel(userId: number, id: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
        userId,
        status: 'PENDING',
      },
    });

    if (!order) {
      throw new NotFoundException('Pending order not found');
    }

    // Atomically claim the cancellation to prevent duplicate stock releases.
    const result = await this.prisma.order.updateMany({
      where: {
        id,
        userId,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
      },
    });

    if (result.count === 0) {
      throw new ConflictException('Order is already cancelled or cannot be cancelled');
    }

    // Release reserved stock.
    try {
      await firstValueFrom(
        this.httpService.post(
          `${process.env.PRODUCT_SERVICE_URL}/products/${order.productId}/release`,
          { quantity: order.quantity },
        ),
      );
    } catch {
      // Restore pending status if stock release fails.
      await this.prisma.order.updateMany({
        where: {
          id,
          userId,
          status: 'CANCELLED',
        },
        data: {
          status: 'PENDING',
        },
      });

      throw new ServiceUnavailableException(
        'Could not release product stock. Cancellation failed.',
      );
    }

    return this.prisma.order.findUnique({
      where: { id },
    });
  }

  async updateStatus(id: number, status:  OrderStatusEnum) {
    const order = await this.prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const allowedTransitions: Record<string, string[]> = {
      PENDING: ['CONFIRMED', 'CANCELLED', 'FAILED'],
      CONFIRMED: ['SHIPPED', 'CANCELLED'],
      SHIPPED: ['DELIVERED'],
      DELIVERED: [],
      CANCELLED: [],
      FAILED: [],
    };

    if (!allowedTransitions[order.status]?.includes(status)) {
      throw new ConflictException(
        `Cannot change order status from ${order.status} to ${status}`,
      );
    }

    return this.prisma.order.update({
      where: { id },
      data: { status: status as OrderStatus },
    });
  }
}
