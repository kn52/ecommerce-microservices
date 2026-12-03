
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
  ConflictException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

@Injectable()
export class PaymentsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly httpService: HttpService,
        private rabbitmqService: RabbitmqService,
    ) {}

    async create(userId: number, token: string, dto: CreatePaymentDto) {
        // 1. Fetch order from Order Service
        let order;

        try {
        const response = await firstValueFrom(
            this.httpService.get(
            `${process.env.ORDER_SERVICE_URL}/orders/${dto.orderId}`,
            {
                headers: {
                    // Forward the customer's JWT
                    Authorization: `Bearer ${token}`,
                },
            },
            ),
        );

        order = response.data;
        } catch (error: unknown) {
        if (error instanceof AxiosError) {
            if (error.response?.status === 404) {
                throw new NotFoundException('Order not found');
            }

            if (error.response?.status === 401) {
                throw new BadRequestException('Order authentication failed');
            }
        }

        throw new ServiceUnavailableException(
            'Order Service is unavailable',
        );
        }

        // 2. Verify order ownership
        if (order.userId !== userId) {
            throw new NotFoundException('Order not found');
        }

        // 3. Only pending orders can be paid
        if (order.status !== 'PENDING') {
            throw new ConflictException('Order is not pending');
        }

        // 4. Check existing payment
        const existingPayment = await this.prisma.payment.findFirst({
            where: { orderId: dto.orderId },
        });

        if (existingPayment) {
            throw new ConflictException('Payment already exists for this order');
        }

        // 5. Mock payment processing
        const paymentSuccessful = true;

        const payment = await this.prisma.payment.create({
            data: {
                orderId: dto.orderId,
                userId,
                amount: order.totalAmount,
                status: paymentSuccessful ? 'SUCCESS' : 'FAILED',
                transactionId: `MOCK-${Date.now()}`,
            },
        });

        console.log('Payment saved:', payment.id);

        await this.rabbitmqService.publishPaymentCompleted({
            event: 'PaymentCompleted',
            paymentId: payment.id,
            orderId: payment.orderId,
            userId: payment.userId,
            amount: payment.amount.toString(),
            status: payment.status,
            createdAt: payment.createdAt,
        });

        console.log('RabbitMQ event publishing completed');

        return payment;
    }


    async findAll(userId: number) {
        return this.prisma.payment.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findOne(userId: number, id: number) {
        const payment = await this.prisma.payment.findFirst({
            where: {
                id,
                userId,
            },
        });

        if (!payment) {
            throw new NotFoundException('Payment not found');
        }

        return payment;
    }
}
