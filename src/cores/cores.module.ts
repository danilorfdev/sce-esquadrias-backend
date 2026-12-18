import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cor } from './cor.entity';
import { CoresController } from './cores.controller';
import { CoresService } from './cores.service';

@Module({
  imports: [TypeOrmModule.forFeature([Cor])],
  controllers: [CoresController],
  providers: [CoresService],
})
export class CoresModule {}
