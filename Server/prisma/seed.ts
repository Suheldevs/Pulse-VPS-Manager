import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_COMMANDS = [
  { name: 'PM2 Restart All', command: 'pm2 restart all', category: 'pm2' },
  { name: 'PM2 Logs', command: 'pm2 logs --lines 100', category: 'pm2' },
  { name: 'Nginx Restart', command: 'systemctl restart nginx', category: 'nginx' },
  { name: 'Docker PS', command: 'docker ps', category: 'docker' },
];

async function main(): Promise<void> {
  for (const cmd of DEFAULT_COMMANDS) {
    const exists = await prisma.commandTemplate.findFirst({ where: { name: cmd.name } });
    if (!exists) await prisma.commandTemplate.create({ data: cmd });
  }
  // eslint-disable-next-line no-console
  console.log('✅ Seeded default command templates');
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
