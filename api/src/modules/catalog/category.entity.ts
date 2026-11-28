import { Check, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'categories' })
@Check(
  'ck_categories_code_normalized',
  `"code" = upper(btrim("code")) AND "code" <> ''`,
)
export class Category {
  @PrimaryColumn({
    name: 'code',
    type: 'varchar',
    length: 20,
    primaryKeyConstraintName: 'pk_categories',
  })
  readonly code!: string;
}
