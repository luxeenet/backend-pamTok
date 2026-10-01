"use strict";

/**
 * Database abstraction layer supporting PostgreSQL (via Prisma v7 / pg)
 * with backward-compatible MongoDB interface fallback.
 */

const { PrismaClient } = require("@prisma/client");
const mongoose = require("mongoose");

let prismaInstance = null;

function getPrismaClient() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
}

async function connectDatabase() {
  const pgConnectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  const mongoConnectionString = process.env.MongoDb_Connection_String;

  if (pgConnectionString) {
    try {
      console.log("[DB] Connecting to PostgreSQL (Prisma 7)...");
      const prisma = getPrismaClient();
      await prisma.$connect();
      console.log("[DB] PostgreSQL Connected Successfully.");
      return { type: "postgres", client: prisma };
    } catch (error) {
      console.error("[DB] PostgreSQL Connection Failed:", error.message);
    }
  }

  if (mongoConnectionString) {
    try {
      console.log("[DB] Fallback: Connecting to MongoDB...");
      await mongoose.connect(mongoConnectionString);
      console.log("[DB] MongoDB Connected Successfully.");
      return { type: "mongodb", client: mongoose };
    } catch (error) {
      console.error("[DB] MongoDB Connection Failed:", error.message);
      throw error;
    }
  }

  throw new Error("No database connection string configured (POSTGRES_URL / DATABASE_URL or MongoDb_Connection_String).");
}

module.exports = {
  connectDatabase,
  getPrismaClient,
};
