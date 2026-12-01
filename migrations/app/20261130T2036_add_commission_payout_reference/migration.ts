#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4dd64c536644d115669d1fee0314f0474c51b36867dabe2b227fbc99ed7501c7/contract';
import endContract from '../../snapshots/4dd64c536644d115669d1fee0314f0474c51b36867dabe2b227fbc99ed7501c7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/edceb10993b37549264af2857da037c002f0ea9d3299464ee44615a3bdac7d27/contract';
import startContract from '../../snapshots/edceb10993b37549264af2857da037c002f0ea9d3299464ee44615a3bdac7d27/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'PlatformAdminCommission',
        column: col('payoutReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
