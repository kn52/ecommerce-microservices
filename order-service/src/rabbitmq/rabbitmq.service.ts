
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import * as amqp from 'amqplib';
import { PrismaService } from '../prisma/prisma.service';

interface PaymentCompletedEvent {
  event: string;
  paymentId: number;
  orderId: number;
  userId: number;
  amount: string;
  status: string;
  createdAt: string;
}

@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);

  private connection!: amqp.ChannelModel;
  private channel!: amqp.Channel;

  private readonly exchange = 'payment.events';
  private readonly queue = 'order.payment.completed';

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const rabbitmqUrl = process.env.RABBITMQ_URL;

    if (!rabbitmqUrl) {
      throw new Error('RABBITMQ_URL is not configured');
    }

    this.connection = await amqp.connect(rabbitmqUrl);
    this.channel = await this.connection.createChannel();

    // Create fanout exchange
    await this.channel.assertExchange(this.exchange, 'fanout', {
      durable: true,
    });

    // Create Order Service queue
    await this.channel.assertQueue(this.queue, {
      durable: true,
    });

    // Bind queue to exchange
    await this.channel.bindQueue(
      this.queue,
      this.exchange,
      '',
    );

    await this.channel.prefetch(1);

    this.logger.log('RabbitMQ connected successfully');
    this.logger.log(`Listening to queue: ${this.queue}`);

    // Consume payment events
    await this.channel.consume(this.queue, async (message) => {
      if (!message) return;

      try {
        const data: PaymentCompletedEvent = JSON.parse(
          message.content.toString(),
        );

        this.logger.log(
          `Received PaymentCompleted for order ${data.orderId}`,
        );

        // Validate event
        if (
          data.event !== 'PaymentCompleted' ||
          !Number.isInteger(data.orderId) ||
          data.orderId < 1 ||
          data.status !== 'SUCCESS'
        ) {
          this.logger.error('Invalid payment event');

          this.channel.nack(message, false, false);
          return;
        }

        // Update only pending orders
        const result = await this.prisma.order.updateMany({
          where: {
            id: data.orderId,
            status: 'PENDING',
          },
          data: {
            status: 'CONFIRMED',
          },
        });

        if (result.count === 1) {
          this.logger.log(
            `Order ${data.orderId} confirmed successfully`,
          );
        } else {
          this.logger.warn(
            `Order ${data.orderId} was not updated. It may not exist or may already be processed.`,
          );
        }

        // Acknowledge successfully processed event
        this.channel.ack(message);
      } catch (error) {
        this.logger.error(
          'Failed to process payment event',
          error instanceof Error ? error.stack : String(error),
        );

        // Requeue if processing fails
        this.channel.nack(message, false, true);
      }
    });
  }

  async onModuleDestroy() {
    await this.channel?.close();
    await this.connection?.close();
  }
}
