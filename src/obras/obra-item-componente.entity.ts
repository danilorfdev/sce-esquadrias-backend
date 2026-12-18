import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ComponenteBase } from '../esquadrias/componente-base';
import { ObraItem } from './obra-item.entity';

/** E = linha da esquadria, C = linha do contramarco. */
export type OrigemComponente = 'E' | 'C';

/**
 * Composicao do item da obra (COMPOBRA do SCE antigo): copia das linhas do modelo feita
 * quando o item e criado. Alterar o modelo depois nao muda orcamentos ja feitos, e a
 * composicao de um item pode ser ajustada so naquela obra.
 */
@Entity('obras_itens_componentes')
export class ObraItemComponente extends ComponenteBase {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ObraItem, (i) => i.componentes, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  item: ObraItem;

  @Column({ type: 'varchar', length: 1 })
  origem: OrigemComponente;
}
