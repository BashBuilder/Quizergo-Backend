import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { postgresConnectionString } from "./config.js";

const adapter = new PrismaPg({ connectionString: postgresConnectionString });
const prisma = new PrismaClient({ adapter });

export { prisma };
