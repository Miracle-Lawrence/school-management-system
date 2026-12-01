#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/6ec270b461e4fec571c0aa71a8bbabfee2d7132119e5c524f988af3588f33efc/contract';
import startContract from '../../snapshots/6ec270b461e4fec571c0aa71a8bbabfee2d7132119e5c524f988af3588f33efc/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/edceb10993b37549264af2857da037c002f0ea9d3299464ee44615a3bdac7d27/contract';
import endContract from '../../snapshots/edceb10993b37549264af2857da037c002f0ea9d3299464ee44615a3bdac7d27/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'PlatformAdminCommission',
        columns: [
          col('adminId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('commissionAmount', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('commissionRate', 'numeric', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('currency', 'text', {
            notNull: true,
            default: lit('NGN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('paidAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('paidById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('paymentAmount', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('paymentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('schoolId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'PlatformAdminCommission_status_check_50d0035a',
            "\"status\" IN ('PENDING', 'PAID')",
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'PlatformSetting',
        column: col('commissionRate', 'numeric', {
          notNull: true,
          default: lit('0'),
          codecRef: { codecId: 'pg/numeric@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'School',
        column: col('referredByAdminId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'PlatformAdminCommission',
        constraint: 'PlatformAdminCommission_paymentId_key',
        columns: ['paymentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlatformAdminCommission',
        index: 'PlatformAdminCommission_adminId_idx_530179db',
        columns: ['adminId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlatformAdminCommission',
        index: 'PlatformAdminCommission_adminId_status_idx_ec4292c5',
        columns: ['adminId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlatformAdminCommission',
        index: 'PlatformAdminCommission_paidById_idx_406e50ef',
        columns: ['paidById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlatformAdminCommission',
        index: 'PlatformAdminCommission_schoolId_idx_82b454d7',
        columns: ['schoolId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'PlatformAdminCommission',
        index: 'PlatformAdminCommission_status_createdAt_idx_58610442',
        columns: ['status', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'School',
        index: 'School_referredByAdminId_idx_b3ab38b0',
        columns: ['referredByAdminId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlatformAdminCommission',
        foreignKey: {
          name: 'PlatformAdminCommission_adminId_fkey',
          columns: ['adminId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlatformAdminCommission',
        foreignKey: {
          name: 'PlatformAdminCommission_schoolId_fkey',
          columns: ['schoolId'],
          references: { schema: 'public', table: 'School', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlatformAdminCommission',
        foreignKey: {
          name: 'PlatformAdminCommission_paymentId_fkey',
          columns: ['paymentId'],
          references: { schema: 'public', table: 'PlatformSubscriptionPayment', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PlatformAdminCommission',
        foreignKey: {
          name: 'PlatformAdminCommission_paidById_fkey',
          columns: ['paidById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'School',
        foreignKey: {
          name: 'School_referredByAdminId_fkey',
          columns: ['referredByAdminId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
