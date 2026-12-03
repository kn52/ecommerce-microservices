import { Module } from '@nestjs/common';
import { RabbitmqService } from './rabbitmq.service';
  import { MailModule } from '../mail/mail.module';

@Module({
  imports: [MailModule],
  providers: [RabbitmqService],
})
export class RabbitmqModule {}