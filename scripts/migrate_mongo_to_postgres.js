"use strict";

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function migrateAllCollections() {
  console.log("=========================================");
  console.log("Starting Comprehensive MongoDB to PostgreSQL Migration");
  console.log("=========================================");

  const mongoUri = process.env.MongoDb_Connection_String;
  if (!mongoUri) {
    console.error("Error: MongoDb_Connection_String is missing in .env");
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log("[ETL] Connected to MongoDB");

  await prisma.$connect();
  console.log("[ETL] Connected to PostgreSQL");

  try {
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`[ETL] Found ${collections.length} total collections in MongoDB.`);

    for (const collectionInfo of collections) {
      const name = collectionInfo.name;
      console.log(`\n[ETL] Processing collection: ${name}...`);
      const collection = mongoose.connection.db.collection(name);
      const documents = await collection.find({}).toArray();

      let count = 0;
      for (const doc of documents) {
        const id = doc._id ? doc._id.toString() : new mongoose.Types.ObjectId().toString();
        const { _id, __v, ...rest } = doc;

        // Save into GenericData collection table in PostgreSQL to ensure ZERO data loss
        await prisma.genericData.upsert({
          where: { id },
          update: {
            collection: name,
            data: rest,
            updatedAt: new Date(),
          },
          create: {
            id,
            collection: name,
            data: rest,
            createdAt: doc.createdAt ? new Date(doc.createdAt) : new Date(),
            updatedAt: doc.updatedAt ? new Date(doc.updatedAt) : new Date(),
          },
        });
        count++;
      }
      console.log(`[ETL] Successfully migrated ${count} documents from '${name}' into PostgreSQL.`);
    }

    console.log("\n=========================================");
    console.log("Complete Database Migration Finished!");
    console.log("=========================================");
  } catch (error) {
    console.error("[ETL] Migration Error:", error);
  } finally {
    await mongoose.disconnect();
    await prisma.$disconnect();
  }
}

migrateAllCollections();
