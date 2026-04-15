import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.job.create({
    data: {
      companyName: "Acme Analytics",
      region: "North America",
      status: "COMPLETED",
      reportMd: "# Competitive Intelligence Brief\n\nSeed report example.",
      reportJson: {
        company: "Acme Analytics",
        topCompetitors: [],
        recentSignals: [],
        messagingSummary: {
          targetAudience: [],
          valueProps: [],
          differentiation: [],
          weaknesses: []
        },
        assessment: { opportunities: [], risks: [] },
        markdown: "# Competitive Intelligence Brief\n\nSeed report example."
      }
    }
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
