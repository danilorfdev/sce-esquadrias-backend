import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CadastroService } from './cadastro.service';
import { Cliente } from './cliente.entity';
import { CreateClienteDto } from './dto/create-cliente.dto';

@Injectable()
export class ClientesService extends CadastroService<CreateClienteDto> {
  constructor(@InjectRepository(Cliente) repositorio: Repository<Cliente>) {
    super(repositorio, 'cliente');
  }
}
