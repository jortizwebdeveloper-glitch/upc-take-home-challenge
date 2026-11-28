import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { Category } from './category.entity';

@Entity({ name: 'subcategories' })
@Unique('uq_subcategories_category_code', ['categoryCode', 'code'])
@Check(
  'ck_subcategories_code_normalized',
  `"code" = upper(btrim("code")) AND "code" <> ''`,
)
export class Subcategory {
  @PrimaryColumn({
    name: 'code',
    type: 'varchar',
    length: 20,
    primaryKeyConstraintName: 'pk_subcategories',
  })
  readonly code!: string;

  @Column({ name: 'category_code', type: 'varchar', length: 20 })
  readonly categoryCode!: string;

  @ManyToOne(() => Category, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'category_code',
    foreignKeyConstraintName: 'fk_subcategories_category',
  })
  category?: Category;
}
