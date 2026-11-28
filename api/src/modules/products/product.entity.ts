import {
  Check,
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Subcategory } from '../catalog/subcategory.entity';

@Entity({ name: 'products' })
@Index('uq_products_upc_code_active', ['upcCode'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Check('ck_products_upc_code', `"upc_code" ~ '^[0-9]{12}$'`)
@Check('ck_products_description_not_blank', `btrim("upc_description") <> ''`)
@Check('ck_products_dates', `"updated_date" >= "date_added"`)
@Check(
  'ck_products_deleted_pair',
  `("deleted_at" IS NULL) = ("deleted_by" IS NULL)`,
)
export class Product {
  @PrimaryGeneratedColumn('identity', {
    name: 'id',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'pk_products',
  })
  readonly id!: number;

  @Column({ name: 'upc_code', type: 'char', length: 12 })
  upcCode!: string;

  @Column({ name: 'upc_description', type: 'varchar', length: 255 })
  upcDescription!: string;

  @Column({ name: 'category_code', type: 'varchar', length: 20 })
  categoryCode!: string;

  @Column({ name: 'subcategory_code', type: 'varchar', length: 20 })
  subcategoryCode!: string;

  @ManyToOne(() => Subcategory, { onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'category_code',
      referencedColumnName: 'categoryCode',
      foreignKeyConstraintName: 'fk_products_subcategory',
    },
    {
      name: 'subcategory_code',
      referencedColumnName: 'code',
      foreignKeyConstraintName: 'fk_products_subcategory',
    },
  ])
  subcategory?: Subcategory;

  @Column({ name: 'date_added', type: 'timestamptz' })
  dateAdded!: Date;

  @Column({ name: 'added_by', type: 'varchar', length: 254 })
  addedBy!: string;

  @Column({ name: 'updated_date', type: 'timestamptz' })
  updatedDate!: Date;

  @Column({ name: 'modified_by', type: 'varchar', length: 254 })
  modifiedBy!: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @Column({ name: 'deleted_by', type: 'varchar', length: 254, nullable: true })
  deletedBy!: string | null;

  @Column({ name: 'source_id', type: 'integer', nullable: true })
  sourceId!: number | null;
}
