const {PrismaClient} = require('@prisma/client');
const {PrismaPg} = require('@prisma/adapter-pg');

(async () => {
  try {
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    const boards = await prisma.board.findMany({ orderBy: { createdAt: 'desc' } });
    console.log('OK', JSON.stringify(boards));
    await prisma.$disconnect();
  } catch (e) {
    console.error('ERR', e);
    process.exit(1);
  }
})();
