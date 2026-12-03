
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import * as amqp from 'amqplib';

export interface PaymentCompletedEvent {
  event: string;
  paymentId: number;
  orderId: number;
  userId: number;
  amount: string;
  status: string;
  createdAt: Date;
}

@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);

  private connection!: amqp.ChannelModel;
  private channel!: amqp.Channel;

  private readonly exchange = 'payment.events';

  async onModuleInit() {
    const rabbitmqUrl = process.env.RABBITMQ_URL;

    if (!rabbitmqUrl) {
      throw new Error('RABBITMQ_URL is not configured');
    }

    this.connection = await amqp.connect(rabbitmqUrl);
    this.channel = await this.connection.createChannel();

    await this.channel.assertExchange(this.exchange, 'fanout', {
      durable: true,
    });

    this.logger.log('RabbitMQ connected successfully');
    this.logger.log(`Exchange ready: ${this.exchange}`);
  }

  async publishPaymentCompleted(data: PaymentCompletedEvent) {
    const published = this.channel.publish(
      this.exchange,
      '',
      Buffer.from(JSON.stringify(data)),
      {
        persistent: true,
        contentType: 'application/json',
      },
    );

    this.logger.log(
      `PaymentCompleted published for order ${data.orderId}. Buffer available: ${published}`,
    );
  }

  async onModuleDestroy() {
    await this.channel?.close();
    await this.connection?.close();
  }
}
