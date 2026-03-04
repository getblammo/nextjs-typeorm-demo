import "reflect-metadata";
import { DataSource, Entity, PrimaryGeneratedColumn, Column, PrimaryColumn } from "typeorm";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "varchar" })
  name!: string;

  @Column({ type: "varchar", unique: true })
  email!: string;

  @Column({ type: "varchar" })
  passwordHash!: string;
}

@Entity("sessions")
export class Session {
  @PrimaryColumn({ type: "varchar" })
  id!: string;

  @Column({ type: "int" })
  userId!: number;

  @Column({ type: "timestamp" })
  expiresAt!: Date;
}

const databaseUrl =
  process.env.DATABASE_URL ||
  `postgres://${process.env.DB_USER || "postgres"}:${process.env.DB_PASSWORD || "postgres"}@${process.env.DB_HOST || "localhost"}:${process.env.DB_PORT || "5432"}/${process.env.DB_NAME || "app"}`;

export const AppDataSource = new DataSource({
  type: "postgres",
  url: databaseUrl,
  synchronize: true,
  logging: false,
  entities: [User, Session],
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

let initialized = false;

export async function ensureDB() {
  if (initialized) return;
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
  initialized = true;
}
